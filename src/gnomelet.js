import GObject from 'gi://GObject';
import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import {
    State,
    GRAVITY,
    WALK_SPEED,
    isWindowMaximized,
    UPDATE_INTERVAL_MS,
    CHASE_SPEED_MULTIPLIER,
    FLEE_SPEED_MULTIPLIER,
    SOCIAL_DURATION_TICKS,
    SOCIAL_COOLDOWN_TICKS,
    DOOM_TYPES,
    CURIOSITY_RANGE,
    CURIOSITY_NOTICE_TICKS,
    CURIOSITY_STARE_TICKS,
    IDLE_VARIANT_MIN_TICKS,
    NOTICE_PAUSE_TICKS
} from './utils.js';
import { IdleScheduler, Curiosity, facingToward } from './behavior.js';
import { placeActor, resetMotion } from './motion.js';

/**
 * Gnomelet Class
 * Represents a single animated character on the screen.
 * Uses pre-sliced images loaded by the Manager.
 */
export const Gnomelet = GObject.registerClass(
    class Gnomelet extends GObject.Object {
        _init(typeName, frameImages, frameWidth, frameHeight, settings, resourceProvider, openPrefs) {
            super._init();

            this._typeName = typeName;
            this._settings = settings;
            this._resourceProvider = resourceProvider;
            this._openPrefs = openPrefs;
            // Pack characters always glide between the 20 Hz ticks; the rest follow the setting
            this._alwaysSmooth = DOOM_TYPES.includes(typeName);

            // --- State Initialization ---
            this._state = State.FALLING;
            this._vx = 0; // Velocity X
            this._vy = 0; // Velocity Y
            this._isFrozen = false; // Forced idle state ("Stay Idle" menu item)
            this._fallStartY = null; // Where the current fall began (null = not falling)
            this._interactionPartner = null; // Chase/flee partner (set by the manager)
            this._interactionTicks = 0; // How long the current chase or social act has lasted
            this._socialBehaviour = null; // 'fight' | 'gift' | 'steal' | 'present' while INTERACTING
            this._socialRole = null; // 'initiator' | 'receiver'
            this._socialCooldown = 0; // Ticks before this character can start another social act
            this._isSplatted = false;
            this._godMode = false; // Short immunity after a respawn
            this._skipSplat = true; // The first landing after (re)spawning never splats

            // --- Doom pack: combat (hp 0 = invulnerable, which every regular character is) ---
            this._hp = 0;
            this._maxHp = 0;
            this._isDead = false;
            this._stunTimer = 0;
            this._stunDuration = 8;
            this._deathTimer = 0;
            this._deathDuration = 25;
            this._spawnTimer = 0;
            this._markedForRemoval = false;

            // --- Doom pack: idle variations and pointer curiosity (see behavior.js) ---
            this._idleVariants = [];        // subclasses: [{ name, weight, cooldown }]; name null = just breathe
            this._idleSched = null;
            this._idleSchedFor = null;
            this._wasIdle = false;
            this._idleVariant = null;
            this._idleVariantTicks = 0;
            this._stareReaction = null;     // animation played when the pointer stares back ('look', 'taunt'...)
            this._pointer = null;           // { x, y, dist, level, still }
            this._animName = null;
            this._animClock = 0;
            this._curiosity = new Curiosity({
                range: CURIOSITY_RANGE,
                noticeTicks: CURIOSITY_NOTICE_TICKS,
                stareTicks: CURIOSITY_STARE_TICKS,
            });

            // --- Animation State ---
            this._frame = 0; // Current sprite frame index
            this._animationTimer = 0; // Counter for animation timing
            this._savedFacing = Math.random() > 0.5; // Initial Direction
            this._idleTimer = 0; // Countdown for how long to stay idle

            // --- Configurable Dimensions ---
            this._frameWidth = frameWidth;
            this._frameHeight = frameHeight;

            // --- Image Resources ---
            this._frameImages = frameImages;

            // --- Dimensions and Scale ---
            // Calculate initial dimensions accounting for interface scale
            let iconSize = this._updateDimensions();

            this._randomizeStartPos();

            // --- Actor Setup (St.Icon) ---
            // NOTE: St.Icon handles scaling better when using only icon_size.
            // We avoid explicit width/height to prevent conflicts with internal icon management.
            this._icon = new St.Icon({
                visible: true,
                reactive: false,
                icon_size: iconSize,
                style: 'padding: 0px; object-fit: fill;',
            });

            this.actor = new St.Widget({
                visible: true,
                reactive: false,
                layout_manager: new Clutter.BinLayout(),
            });
            this.actor.add_child(this._icon);

            // Set initial frame content
            if (this._frameImages.length > 0 && this._frameImages[0]) {
                this._icon.set_gicon(this._frameImages[0]);
            }

            this.actor._delegate = this; // Fix for DND source identification

            // Set initial layer based on context (Fix for maximized window visibility)
            this._resetLayer();
            this._placeActor(true);

            // Context menu on right click (needs the actor to be reactive, i.e. Allow Interaction on)
            this.actor.connect('button-press-event', (actor, event) => {
                if (event.get_button() === 3) {
                    this._showContextMenu(event);
                    return Clutter.EVENT_STOP;
                }
                return Clutter.EVENT_PROPAGATE;
            });

            this._updateInteraction();
            this.updateJumpPower();
            this._updateAnimation();
        }

        /**
         * Shows a context menu for the gnomelet at the mouse position.
         * Menu design by 6MA-606 (6MA-606/gnomelets).
         */
        _showContextMenu(event) {
            if (this._menu) {
                this._menu.close();
            }

            let [x, y] = event.get_coords();
            let dummy = new Clutter.Actor({ x, y });
            Main.uiGroup.add_child(dummy);

            this._menu = new PopupMenu.PopupMenu(dummy, 0, St.Side.TOP);
            this._menu.actor.add_style_class_name('gnomelet-context-menu');
            Main.uiGroup.add_child(this._menu.actor);

            // The menu manager closes the menu when clicking outside it
            if (!this._menuManager) {
                this._menuManager = new PopupMenu.PopupMenuManager(this);
            }
            this._menuManager.addMenu(this._menu);

            let idleItem = new PopupMenu.PopupMenuItem(this._isFrozen ? 'Resume Movement' : 'Stay Idle');
            idleItem.connect('activate', () => {
                this._isFrozen = !this._isFrozen;
                if (this._isFrozen) {
                    this._state = State.IDLE;
                    this._vx = 0;
                    this._vy = 0;
                } else {
                    this._pickNewAction();
                }
            });
            this._menu.addMenuItem(idleItem);

            let respawnItem = new PopupMenu.PopupMenuItem('Respawn');
            respawnItem.connect('activate', () => this._respawn());
            this._menu.addMenuItem(respawnItem);

            this._menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

            let settingsItem = new PopupMenu.PopupMenuItem('Settings');
            settingsItem.connect('activate', () => {
                if (this._openPrefs) this._openPrefs();
            });
            this._menu.addMenuItem(settingsItem);

            this._menu.open();

            this._menu.connect('menu-closed', () => {
                this._menu.destroy();
                this._menu = null;
                dummy.destroy();
            });
        }

        get typeName() {
            return this._typeName;
        }

        // Property to define facing based on Velocity X
        get facingRight() {
            let sign = Math.sign(this._vx);
            if (sign !== 0 && !isNaN(sign)) {
                this._savedFacing = (sign > 0);
            }
            return this._savedFacing;
        }

        // Mock 'app' property to prevent crashes with gtk4-ding
        get app() {
            return null;
        }

        /**
         * Calculates dimensions based on settings and interface scale.
         * Returns the icon_size parameter to be used for St.Icon.
         */
        _updateDimensions() {
            const settingsScale = this._settings.get_int('gnomelet-scale');
            const themeContext = St.ThemeContext.get_for_stage(global.stage);
            const interfaceScale = themeContext ? themeContext.scale_factor : 1;

            // St.Icon applies the interface scale to the rendered size.
            // To ensure the visual size matches our expected logical size (settingsScale),
            // we must divide by the interface scale.
            let iconSizeParam = Math.floor(settingsScale / interfaceScale);
            if (iconSizeParam < 1) iconSizeParam = 1;

            // The actual visual height will be iconSizeParam * interfaceScale
            this._displayH = iconSizeParam * interfaceScale;

            // Update width based on aspect ratio
            this._displayW = Math.floor(this._displayH * (this._frameWidth / this._frameHeight));

            return iconSizeParam;
        }

        /**
         * Updates the gnomelet scale when settings change or interface scale changes.
         */
        updateScale() {
            let oldH = this._displayH;

            let iconSize = this._updateDimensions();

            // Update the visual size of the icon
            this._icon.set_icon_size(iconSize);

            // Adjust Y position so feet stay at the same ground level
            this._y = this._y + oldH - this._displayH;
            this._placeActor(true);
        }

        /**
         * Updates jump parameters from settings.
         */
        updateJumpPower() {
            let power = this._settings.get_int('jump-power');
            this._jumpVelocity = -Math.abs(power);
            // Re-calculate derived constants
            this._jumpReachX = (WALK_SPEED * 2) * Math.abs(this._jumpVelocity / GRAVITY);
            this._maxJumpHeight = (this._jumpVelocity * this._jumpVelocity) / (2 * GRAVITY);
        }

        /**
         * Doom pack: takes damage. hp 0 on the base class means invulnerable.
         */
        takeDamage(amount) {
            if (this._maxHp === 0 || this._isDead) return;
            this._hp = Math.max(0, this._hp - amount);
            this._state = State.STUNNED;
            this._stunTimer = this._stunDuration;
        }

        /**
         * Doom pack: called when the death animation ends. By default the character
         * respawns; Doom subclasses override it to remove the character.
         */
        _onDeathComplete() {
            this._isDead = false;
            this._hp = this._maxHp;
            this._respawn();
        }

        /**
         * Updates the interaction mode (dragging) based on settings.
         */
        _updateInteraction() {
            let allowInteraction = this._settings.get_boolean('allow-interaction');
            let explodeOnClick = this._settings.get_boolean('explode-on-click');

            // The actor only receives mouse events (dragging, right-click menu,
            // explode on click) while it is reactive. We don't remove the
            // draggable instance as it's bound to the actor, but reactivity
            // controls the mouse events.
            this.actor.reactive = allowInteraction || explodeOnClick;

            // If allowed and not yet draggable, make it draggable
            if (allowInteraction && !this._draggable) {
                this._draggable = DND.makeDraggable(this.actor);
                this._dragBeginId = this._draggable.connect('drag-begin', this._onDragBegin.bind(this));
                this._dragEndId = this._draggable.connect('drag-end', this._onDragEnd.bind(this));
            }

            // Explode on click uses the button release, so a drag is not a click
            if (explodeOnClick) {
                if (!this._clickHandlerId) {
                    this._clickHandlerId = this.actor.connect('button-release-event', this._onClicked.bind(this));
                }
            } else if (this._clickHandlerId) {
                this.actor.disconnect(this._clickHandlerId);
                this._clickHandlerId = null;
            }
        }

        /**
         * Left click while "Death by Click" is on: splat and respawn.
         * Ignored right after a drag, and while the character is immune.
         */
        _onClicked(actor, event) {
            if (event.get_button() !== Clutter.BUTTON_PRIMARY) return Clutter.EVENT_PROPAGATE;
            if (this._state === State.DRAGGING || this._dragOverlay) return Clutter.EVENT_STOP;
            if (this._lastDragEndTime && (Date.now() - this._lastDragEndTime) < 300) return Clutter.EVENT_STOP;
            if (this._godMode || this._isSplatted) return Clutter.EVENT_STOP;

            this._splat(0);
            return Clutter.EVENT_STOP;
        }

        /**
         * Particle splat, then the character comes back from the top shortly after.
         * fallHeight is 0 for a click (particles fly in all directions).
         */
        _splat(fallHeight) {
            this._clearInteraction();
            this._isSplatted = true;
            this._createSplatEffect(fallHeight);
            this.actor.visible = false;

            this._splatTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 400, () => {
                this._splatTimeoutId = null;
                if (this.actor) {
                    this.actor.visible = true;
                    this._respawn();
                }
                return GLib.SOURCE_REMOVE;
            });
        }

        /**
         * Starts a social act (fight, gift, steal, present) with a partner.
         */
        _startSocial(partner, behaviour, role) {
            this._interactionPartner = partner;
            this._interactionTicks = 0;
            this._socialBehaviour = behaviour;
            this._socialRole = role;
            this._state = State.INTERACTING;
            this._vx = 0;
            this.actor.set_pivot_point(0.5, 1.0); // sway around the feet
        }

        /**
         * Leaves a social act: undoes the wobble and starts the cooldown.
         */
        _endSocial() {
            this._socialBehaviour = null;
            this._socialRole = null;
            this._socialCooldown = SOCIAL_COOLDOWN_TICKS;
            this._vx = 0;
            if (this.actor) {
                this.actor.rotation_angle_z = 0;
                this._icon.translation_y = 0;
            }
            this._state = State.WALKING;
            this._pickNewAction();
        }

        /**
         * Drives one tick of a social act (from update()).
         */
        _tickSocial() {
            let partner = this._interactionPartner;
            let t = ++this._interactionTicks;
            let partnerCX = partner._x + partner._displayW / 2;
            let myCX = this._x + this._displayW / 2;
            this._savedFacing = partnerCX > myCX; // face the partner
            this._vx = 0;
            let initiator = this._socialRole === 'initiator';

            switch (this._socialBehaviour) {
                case 'fight':
                    this._icon.translation_y = Math.abs(Math.sin(t * 0.5)) * -3;
                    this.actor.rotation_angle_z = Math.sin(t * 0.6) * 8;
                    this._x += Math.sin(t * 0.8) * 2.5;
                    break;
                case 'gift':
                    this._icon.translation_y = initiator
                        ? (Math.floor(t / 30) % 2 === 0 ? 0 : 6) // the giver bobs down
                        : Math.abs(Math.sin(t * 0.25)) * -8;     // the receiver bounces
                    break;
                case 'steal':
                    if (initiator) {
                        // Creep up on the victim, but do not stand on top of it
                        if (Math.abs(partnerCX - myCX) > 30)
                            this._vx = Math.sign(partnerCX - myCX) * WALK_SPEED * 0.5;
                        this._icon.translation_y = 4;
                    } else {
                        this.actor.rotation_angle_z = Math.sin(t * 0.9) * 6;
                        this._icon.translation_y = Math.sin(t * 0.7) * 2;
                    }
                    break;
                case 'present':
                    if (initiator) {
                        this.actor.rotation_angle_z = Math.sin(t * 0.05) * 2;
                    } else {
                        let bow = t % 60; // dip down, rise up, pause
                        if (bow < 20) this._icon.translation_y = (bow / 20) * 8;
                        else if (bow < 40) this._icon.translation_y = 8 - ((bow - 20) / 20) * 8;
                        else this._icon.translation_y = 0;
                    }
                    break;
            }

            if (t >= SOCIAL_DURATION_TICKS) this._clearInteraction();
        }

        /**
         * Ends a chase, flee or social act for this character and its partner,
         * returning both to normal behavior (unless something else already
         * changed their state).
         */
        _clearInteraction() {
            let partner = this._interactionPartner;
            this._interactionPartner = null;
            this._interactionTicks = 0;

            let partnerLinked = partner && partner._interactionPartner === this;
            if (partnerLinked) {
                partner._interactionPartner = null;
                partner._interactionTicks = 0;
            }

            if (this._state === State.INTERACTING) {
                this._endSocial();
            } else if (this._state === State.CHASING || this._state === State.FLEEING) {
                this._state = State.WALKING;
                this._pickNewAction();
            }

            if (partnerLinked) {
                if (partner._state === State.INTERACTING) {
                    partner._endSocial();
                } else if (partner._state === State.CHASING || partner._state === State.FLEEING) {
                    partner._state = State.WALKING;
                    partner._pickNewAction();
                }
            }
        }

        _onDragBegin() {
            resetMotion(this.actor);
            this._clearInteraction();
            this._state = State.DRAGGING;
            this._vx = 0;
            this._vy = 0;
            this._updateAnimation();
            this._dragHistory = []; // Initialize drag history for momentum calculation
            this._dropTime = 0;

            // Create a full-screen transparent overlay to capture the drop event
            // This prevents the shell crash caused by unhiding the source actor from pick
            this._dragOverlay = new Clutter.Actor({
                width: global.stage.width,
                height: global.stage.height,
                reactive: true
            });
            this._dragOverlay._delegate = this; // Route drag events to this Gnomelet instance
            Main.layoutManager.uiGroup.add_child(this._dragOverlay);
        }

        handleDragOver(source, actor, x, y) {
            // Track mouse history for momentum calculation
            if (!this._dragHistory) this._dragHistory = [];

            // Limit history to last ~300ms or 10 points to keep it relevant
            const now = Date.now();
            this._dragHistory.push({ x, y, time: now });

            // Prune old history
            const HISTORY_LIMIT_MS = 200;
            while (this._dragHistory.length > 0 && now - this._dragHistory[0].time > HISTORY_LIMIT_MS) {
                this._dragHistory.shift();
            }

            // We accept drag over from ourselves (or potentially others if we wanted)
            return DND.DragMotionResult.MOVE_DROP;
        }

        acceptDrop(source, actor, x, y, time) {
            // Update internal coordinates
            this._x = actor.x;
            this._y = actor.y;
            this._dropTime = time; // Capture drop time for momentum check

            // CRITICAL: Reparent to window_group to save it from dnd.js auto-destruction.
            // dnd.js attempts to destroy the drag actor if it is found in Main.uiGroup after a successful drop.
            // We temporarily move it to window_group to bypass that check.
            let parent = this.actor.get_parent();
            if (parent === Main.layoutManager.uiGroup) {
                Main.layoutManager.removeChrome(this.actor);
            } else if (parent) {
                parent.remove_child(this.actor);
            }
            global.window_group.add_child(this.actor);

            this._placeActor(true);

            return true;
        }

        _onDragEnd() {
            resetMotion(this.actor);
            if (this._dragOverlay) {
                this._dragOverlay.destroy();
                this._dragOverlay = null;
            }

            // Update internal coordinates to match where the actor ended up
            this._x = this.actor.x;
            this._y = this.actor.y;

            // Reset visual transforms that might be corrupted by external DND logic
            this.actor.rotation_angle_z = 0;
            this.actor.scale_y = 1;
            this.actor.scale_x = 1; // Ensure container is not flipped
            this.actor.opacity = 255;

            // Re-apply correct facing (scale_x)
            this._icon.set_pivot_point(0.5, 0.5);
            this._icon.scale_x = this.facingRight ? 1 : -1;

            this._state = State.FALLING;

            // Calculate and apply momentum from drag
            const momentum = this._calculateMomentum();
            this._vx = momentum.vx;
            this._vy = momentum.vy;

            // Now that the drag flow is complete and dnd.js is satisfied, 
            // put the actor back in the correct layer (which might be uiGroup).
            this._resetLayer();

            // A click right after a drag must not count; a drop from high up can splat
            this._lastDragEndTime = Date.now();
            this._fallStartY = this._y;
            this._skipSplat = false;
        }

        /**
         * Calculates velocity based on drag history.
         * Returns values in pixels/frame (consistent with update loop).
         */
        _calculateMomentum() {
            if (!this._dragHistory || this._dragHistory.length < 2) {
                return { vx: 0, vy: 0 };
            }

            const last = this._dragHistory[this._dragHistory.length - 1];

            // If the last drag event was too long ago (e.g. user paused before dropping), 
            // momentum should be zero.
            if (this._dropTime && (this._dropTime - last.time > 100)) {
                return { vx: 0, vy: 0 };
            }

            // Look back ~100ms for a good average, but ensure we have at least 2 points
            let prev = this._dragHistory[0];

            // Try to find a sample roughly 50-100ms ago
            for (let i = this._dragHistory.length - 2; i >= 0; i--) {
                const sample = this._dragHistory[i];
                const dt = last.time - sample.time;
                if (dt >= 50 && dt <= 150) {
                    prev = sample;
                    break;
                }
            }

            const dt = last.time - prev.time;
            if (dt <= 0) return { vx: 0, vy: 0 };

            // Calculate pixels per ms
            const vX_ms = (last.x - prev.x) / dt;
            const vY_ms = (last.y - prev.y) / dt;

            // Convert to pixels per frame (50ms)
            // Scaling factor can be tweaked for "feel". 
            // 1.0 would be mathematically correct if the update loop was perfectly timed and physics were continuous.
            // A slight boost might make it feel more "swishy".
            const SCALE_FACTOR = 0.25;

            let vx = vX_ms * UPDATE_INTERVAL_MS * SCALE_FACTOR;
            let vy = vY_ms * UPDATE_INTERVAL_MS * SCALE_FACTOR;

            // Clamp max velocity to prevent exploding offscreen
            const MAX_VELOCITY = 50;
            vx = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, vx));
            vy = Math.max(-MAX_VELOCITY, Math.min(MAX_VELOCITY, vy));

            return { vx, vy };
        }

        /**
         * Serializes the state for persistence
         */
        serialize() {
            // Chase/flee is ephemeral, so save it as walking
            let serializeState = this._state;
            if (serializeState === State.CHASING || serializeState === State.FLEEING ||
                serializeState === State.INTERACTING) {
                serializeState = State.WALKING;
            }
            return {
                type: this._typeName,
                x: this._x,
                y: this._y,
                vx: this._vx,
                vy: this._vy,
                state: serializeState,
                facing: this._savedFacing,
                idleTimer: this._idleTimer,
                hp: this._hp
            };
        }

        /**
         * Restores saved state
         */
        deserialize(data) {
            if (!data) return;


            // Handle type change if the saved state has a different gnomelet type
            if (data.type && data.type !== this._typeName && this._resourceProvider) {
                let res = this._resourceProvider(data.type);
                if (res) {
                    this._typeName = res.type;
                    this._frameImages = res.frames;
                    this._frameWidth = res.w;
                    this._frameHeight = res.h;
                    this.updateScale();
                }
            }

            if (data.x !== undefined) this._x = data.x;
            if (data.y !== undefined) this._y = data.y;
            if (data.vx !== undefined) this._vx = data.vx;
            if (data.vy !== undefined) this._vy = data.vy;
            if (data.state !== undefined) this._state = data.state;
            if (data.facing !== undefined) this._savedFacing = data.facing;
            if (data.idleTimer !== undefined) this._idleTimer = data.idleTimer;
            if (data.hp !== undefined) this._hp = data.hp;

            this._placeActor(true);
            this.setFrame(this._frame); // Refresh frame in case type changed
        }

        /**
         * Main update loop for the gnomelet.
         */
        update(windows, forceBackground, dockContainer, allEntities = [], projectiles = []) {
            if (!this.actor) return; // Guard against updates after destruction
            // No monitor yet (e.g. a nested shell still starting, or a display being re-plugged)
            if (!Main.layoutManager.primaryMonitor) return;
            this._onTickBefore(windows); // Subclass hook (no-op for plain gnomelets)
            if (!this.actor) return;
            if (this._state === State.DRAGGING) {
                this._updateAnimation();
                this._onTickAfter();
                return;
            }

            // --- Doom pack: combat state guards (never true for regular characters) ---
            if (this._isDead) {
                this._deathTimer--;
                if (this._deathTimer <= 0) this._onDeathComplete();
                this._updateAnimation();
                return;
            }

            if (this._state === State.STUNNED) {
                this._stunTimer--;
                if (this._stunTimer <= 0) {
                    if (this._hp <= 0) {
                        this._state = State.DYING;
                        this._deathTimer = this._deathDuration;
                        this._isDead = true;
                    } else {
                        this._pickNewAction();
                    }
                }
                this._updateAnimation();
                return;
            }

            if (this._state === State.SPAWNING) {
                this._spawnTimer--;
                if (this._spawnTimer <= 0) this._pickNewAction();
                this._updateAnimation();
                return;
            }

            // Social act: act it out, creeping toward the partner for a steal
            if (this._state === State.INTERACTING) {
                if (this._interactionPartner && this._interactionPartner.actor) this._tickSocial();
                else this._clearInteraction();
            }

            // Chase / flee: head toward or away from the partner
            if ((this._state === State.CHASING || this._state === State.FLEEING) && this._interactionPartner) {
                this._interactionTicks++;
                let partner = this._interactionPartner;
                let dx = (partner._x + partner._displayW / 2) - (this._x + this._displayW / 2);
                if (this._state === State.CHASING) {
                    this._vx = (dx > 0 ? 1 : -1) * WALK_SPEED * CHASE_SPEED_MULTIPLIER;
                } else {
                    this._vx = (dx > 0 ? -1 : 1) * WALK_SPEED * FLEE_SPEED_MULTIPLIER;
                }
            }

            // Physics (Gravity)
            if (this._state === State.FALLING || this._state === State.JUMPING) {
                this._vy += GRAVITY;
            }

            // Stop movement if idle (prevents sliding)
            if (this._state === State.IDLE || this._state === State.SLEEP) {
                this._vx = 0;
            }

            // Update Position
            let prevY = this._y;
            this._x += this._vx;
            this._y += this._vy;

            // Determine current monitor based on "feet" position
            let feetX = this._x + this._displayW / 2;
            let feetY = this._y + this._displayH;

            // Find monitors containing the X coordinate
            let monitors = Main.layoutManager.monitors.filter(m => feetX >= m.x && feetX < m.x + m.width);

            let currentMonitor = null;
            if (monitors.length === 0) {
                currentMonitor = Main.layoutManager.primaryMonitor;
            } else if (monitors.length === 1) {
                currentMonitor = monitors[0];
            } else {
                // Handle vertically stacked monitors
                monitors.sort((a, b) => a.y - b.y);
                currentMonitor = monitors.find(m => feetY < m.y + m.height);
                if (!currentMonitor) currentMonitor = monitors[monitors.length - 1];
            }

            let floorY = currentMonitor.y + currentMonitor.height;

            // Ceiling collision to prevent jumping off-screen and disappearing
            if (this._y < currentMonitor.y) {
                this._y = currentMonitor.y;
                this._vy = 0;
            }

            // --- Logic: Reposition if walking off floor ---
            let onFloorLevel = (this._y + this._displayH) >= floorY - 10;

            if (onFloorLevel && this._settings.get_boolean('wrap-edges')) {
                // Walk off one edge and reappear at the other — the desktop
                // wraps around, so a character keeps its identity instead of
                // respawning as a new random one. With wrapping off, the
                // wall bounce below keeps characters on screen.
                if (this._x > global.stage.width) {
                    this._x = -this._displayW;
                } else if (this._x < -this._displayW) {
                    this._x = global.stage.width;
                }
            } else {
                // Routine Wall Bounce when in air or on windows
                let maxX = global.stage.width - this._displayW;
                if (this._x < 0) {
                    this._x = 0;
                    this._vx *= -1;
                } else if (this._x > maxX) {
                    this._x = maxX;
                    this._vx *= -1;
                }
            }

            // --- Collision Detection ---
            let onGround = false;
            let landedOnWindow = null;

            if (this._vy >= 0) { // Only collide if falling downwards
                for (let win of windows) {
                    let rect = win.rect;

                    // Hitbox: Feet within window width AND close to top edge
                    let prevFeetY = prevY + this._displayH;
                    let inHorizontalRange = (feetX >= rect.x) && (feetX <= rect.x + rect.width);
                    let inVerticalRange = (feetY >= rect.y) && (prevFeetY <= rect.y + 25);

                    if (inHorizontalRange && inVerticalRange) {
                        this._y = rect.y - this._displayH;
                        this._vy = 0;
                        onGround = true;
                        landedOnWindow = win;
                        break;
                    }
                }

                // Allow landing on screen bottom (Floor)
                if (!landedOnWindow) {
                    if (feetY >= floorY) {
                        this._y = floorY - this._displayH;
                        this._vy = 0;
                        onGround = true;
                    }
                }
            }

            // --- Fall tracking and "Death by Fall" ---
            if ((this._state === State.FALLING || this._state === State.JUMPING) && this._vy >= 0 && this._fallStartY === null) {
                this._fallStartY = this._y;
            }
            if (onGround) {
                let fallHeight = (this._fallStartY === null) ? 0 : this._y - this._fallStartY;
                let immune = this._skipSplat || this._godMode || this._isSplatted;
                this._fallStartY = null;
                this._skipSplat = false;
                if (!immune && this._settings.get_boolean('death-by-high-falls') && fallHeight > global.stage.height * 0.5) {
                    this._splat(fallHeight);
                    return;
                }
            }

            // --- Z-Ordering / Layering Logic ---
            if (landedOnWindow && !landedOnWindow.isDock) {
                // If on a window, it must be in the same group to be ordered relative to it
                let parent = this.actor.get_parent();
                if (parent !== global.window_group) {
                    if (parent === Main.layoutManager.uiGroup) {
                        Main.layoutManager.removeChrome(this.actor);
                    } else if (parent) {
                        parent.remove_child(this.actor);
                    }
                    global.window_group.add_child(this.actor);
                }

                global.window_group.set_child_above_sibling(this.actor, landedOnWindow.actor);

            } else {
                // If on the floor, apply calculated Z-order preference (passed from Manager)
                let parent = this.actor.get_parent();

                if (!forceBackground) {
                    if (parent !== Main.layoutManager.uiGroup) {
                        if (parent) parent.remove_child(this.actor);
                        Main.layoutManager.addChrome(this.actor);
                    }

                    // Handle Dash-to-Dock Z-Order
                    // Only reorder if the dock is actually a sibling in uiGroup
                    if (dockContainer && this.actor.get_parent() === Main.layoutManager.uiGroup &&
                        dockContainer.get_parent() === Main.layoutManager.uiGroup) {

                        let dockOrder = this._settings.get_boolean('dock-z-order');
                        if (dockOrder) {
                            // In Front of Dash to Dock
                            Main.layoutManager.uiGroup.set_child_above_sibling(this.actor, dockContainer);
                        } else {
                            // Default: Behind Dash to Dock
                            Main.layoutManager.uiGroup.set_child_below_sibling(this.actor, dockContainer);
                        }
                    }
                } else {
                    // Background Group
                    let bgGroup = Main.layoutManager._backgroundGroup;
                    if (bgGroup && parent !== bgGroup) {
                        if (parent === Main.layoutManager.uiGroup) {
                            Main.layoutManager.removeChrome(this.actor);
                        } else if (parent) {
                            parent.remove_child(this.actor);
                        }
                        bgGroup.add_child(this.actor);
                    }
                }
            }

            // --- State Machine Transitions ---
            if (onGround) {
                // On ground
                if (this._state === State.FALLING || this._state === State.JUMPING) {
                    this._vy = 0;
                    this._pickNewAction();
                }
            } else {
                // Not on ground
                if (this._state !== State.JUMPING) {
                    // Logic: If we were walking and now we are not on ground, we are walking off an edge.
                    let jumped = false;
                    if (this._state === State.WALKING || this._state === State.RUNNING) {
                        // "Jump for falling": Chance to jump when reaching the edge
                        if (Math.random() < 0.5) {
                            this._performJump();
                            jumped = true;
                        }
                    }

                    if (!jumped) {
                        // Falling off an edge ends any chase or social act
                        if (this._state === State.CHASING || this._state === State.FLEEING ||
                            this._state === State.INTERACTING) {
                            this._clearInteraction();
                        }
                        this._state = State.FALLING;
                    }
                }
            }

            // --- AI Behavior ---
            if (this._state === State.WALKING || this._state === State.RUNNING) {
                this._idleTimer = 0;
                // Chance to stop walking
                if (Math.random() < 0.02) {
                    this._state = State.IDLE;
                    this._vx = 0;
                    this._idleTimer = Math.random() * 60 + 20;
                }

                // Logic: "Jump only when useful" - Check for window overhead
                let canJump = false;

                // Let's recalculate precise feet position after collision adjustments
                let currFeetY = this._y + this._displayH;
                let currFeetX = this._x + this._displayW / 2;

                for (let win of windows) {
                    // Skip the window we are currently standing on
                    if (landedOnWindow && win === landedOnWindow) continue;

                    let rect = win.rect;

                    let effectiveMinX = rect.x;
                    let effectiveMaxX = rect.x + rect.width;

                    // Check if window is horizontally within range of our feet
                    // We extend the "virtual" window size if we are approaching it from the side
                    if (currFeetX < rect.x && this.facingRight) {
                        effectiveMinX -= this._jumpReachX;
                    } else if (currFeetX > rect.x + rect.width && !this.facingRight) {
                        effectiveMaxX += this._jumpReachX;
                    }

                    if (currFeetX >= effectiveMinX && currFeetX <= effectiveMaxX) {
                        // Check if window is vertically above us and reachable
                        // Window top (rect.y) must be less than feet (currFeetY)
                        let dist = currFeetY - rect.y;
                        if (dist > 0 && dist <= this._maxJumpHeight) {
                            // Only jump if we can actually fit on top of the target window 
                            // without being blocked by the screen top (ceiling)
                            if (rect.y - this._displayH >= currentMonitor.y) {
                                canJump = true;
                                break;
                            }
                        }
                    }
                }

                // If useful, chance to jump
                if (canJump) {
                    if (Math.random() < 0.25) {
                        this._performJump();
                    }
                }

            } else if (this._state === State.IDLE || this._state === State.SLEEP) {
                this._vx = 0;
                this._idleTimer--;
                if (this._idleTimer <= 0) {
                    this._pickNewAction();
                }
            }

            this._updateAnimation();
            this._placeActor();
            this._onTickAfter(); // Subclass hook (no-op for plain gnomelets)
        }

        /**
         * Subclass hook (Claude pet): called at the start of every tick, before physics.
         */
        _onTickBefore(windows) { }

        /**
         * Subclass hook: called at the end of every tick, after the actor was positioned.
         */
        _onTickAfter() { }

        /**
         * Subclass hook: return a frame index to override the default frame
         * selection, or null to use the default state-based selection.
         */
        _frameOverride() {
            return null;
        }

        /**
         * Protected: explicitly set the facing direction (used when vx is 0).
         */
        _setFacing(right) {
            this._savedFacing = !!right;
        }

        /** Places the actor; Doom characters glide between ticks unless `snap`. */
        _placeActor(snap = false) {
            // Gliding is drawn by the compositor at the display's refresh rate (60, 120 Hz...)
            if (this._alwaysSmooth || this._settings.get_boolean('smooth-motion')) {
                placeActor(this.actor, Math.floor(this._x), Math.floor(this._y), snap);
            } else {
                this.actor.set_position(Math.floor(this._x), Math.floor(this._y));
            }
        }

        /** Doom pack: a boolean Doom option from the settings. */
        _doomOption(key) {
            return this._settings.get_boolean(key);
        }

        /** Manifest animation name for this tick: the state's, or a rolled idle variation. */
        _animationName() {
            const once = this._transitionAnimation();
            return once ?? this._withIdleVariant(this._stateAnimationName());
        }

        _scheduler() {
            if (!this._idleSched || this._idleSchedFor !== this._idleVariants) {
                this._idleSched = new IdleScheduler(this._idleVariants);
                this._idleSchedFor = this._idleVariants;
            }
            return this._idleSched;
        }

        /** Plays an idle variation now, if the character has that animation and stands still. */
        _playIdleVariant(name) {
            const anim = this._frameImages?.animations?.[name];
            if (!anim || this._state !== State.IDLE || this._idleVariant) return false;
            this._idleVariant = name;
            this._idleVariantTicks = Math.ceil(anim.frames.length * anim.ticks);
            this._idleTimer = Math.max(this._idleTimer, this._idleVariantTicks + 20);
            this._wasIdle = true;
            return true;
        }

        /**
         * When it stops, sometimes plays a variation (reload, look around, ...).
         * Variations only exist if the character's manifest has that animation.
         */
        _withIdleVariant(name) {
            if (this._state !== State.IDLE) {
                this._wasIdle = false;
                this._idleVariant = null;
                return name;
            }
            if (!this._wasIdle) {
                this._wasIdle = true;
                this._idleVariant = null;
                // Short pauses are combat waits: they only breathe
                if (this._idleTimer >= IDLE_VARIANT_MIN_TICKS && this._idleVariants.length) {
                    const choice = this._scheduler().pick(n => !!this._frameImages?.animations?.[n]);
                    if (choice) this._playIdleVariant(choice);
                }
            }
            if (this._idleVariant && this._idleVariantTicks-- > 0) return this._idleVariant;
            this._idleVariant = null;
            return name;
        }

        /**
         * Called by the manager every tick with the pointer position.
         * Works out the curiosity level and reacts when it changes.
         */
        observePointer(px, py, still = 0) {
            if (!this.actor) return;
            this._idleSched?.tick();
            const cx = this._x + this._displayW / 2, cy = this._y + this._displayH / 2;
            const dist = Math.hypot(px - cx, py - cy);
            const before = this._curiosity.level;
            const level = this._curiosity.update(dist);
            this._pointer = { x: px, y: py, dist, level, still };
            if (this._state === State.IDLE && level >= 1) {
                this._savedFacing = facingToward(cx, px, this._savedFacing);
            }
            if (level === 2 && before < 2 && this._stareReaction) {
                this._playIdleVariant(this._stareReaction);
            }
        }

        /**
         * Something happened at (px, py), such as a window opening or closing: stop and look.
         * Only walking or idle characters react.
         */
        notice(px, py) {
            if (!this.actor || this._isDead) return false;
            if (this._state !== State.WALKING && this._state !== State.IDLE) return false;
            const cx = this._x + this._displayW / 2;
            this._savedFacing = facingToward(cx, px, this._savedFacing);
            this._state = State.IDLE;
            this._vx = 0;
            this._idleTimer = Math.max(this._idleTimer, NOTICE_PAUSE_TICKS);
            this._wasIdle = false;
            this._idleVariant = null;
            this._playIdleVariant(this._stareReaction);
            return true;
        }

        /** Fades in. */
        _fadeIn(ms = 400) {
            this.actor.opacity = 0;
            this.actor.save_easing_state();
            this.actor.set_easing_duration(ms);
            this.actor.set_easing_mode(Clutter.AnimationMode.EASE_OUT_QUAD);
            this.actor.opacity = 255;
            this.actor.restore_easing_state();
        }

        /**
         * Arrives by landing on top of a window (portal exit).
         * Returns the character's centre, where the portal should open.
         */
        arriveAt(rect) {
            this._x = rect.x + Math.random() * Math.max(1, rect.width - this._displayW);
            this._y = rect.y - this._displayH;
            this._vx = 0;
            this._vy = 0;
            this._state = State.SPAWNING;
            this._spawnTimer = 8;
            this._fadeIn();
            this._placeActor(true);
            return { x: this._x + this._displayW / 2, y: this._y + this._displayH / 2 };
        }

        /** Walks in from one edge of the primary monitor. */
        enterFromEdge(fromLeft) {
            const monitor = Main.layoutManager.primaryMonitor;
            this._x = fromLeft
                ? monitor.x - this._displayW * 0.7
                : monitor.x + monitor.width - this._displayW * 0.3;
            this._y = monitor.y + monitor.height - this._displayH;
            this._vx = (fromLeft ? 1 : -1) * WALK_SPEED;
            this._vy = 0;
            this._savedFacing = fromLeft;
            this._state = State.WALKING;
            this._placeActor(true);
        }

        /** Name of the manifest animation for the current state. */
        /**
         * One-off animation after a change of state: waking up after sleep and
         * touching down after a fall. Only characters whose manifest has it.
         */
        _transitionAnimation() {
            const prev = this._animState;
            this._animState = this._state;
            if (prev !== this._state) {
                let name = null;
                if (this._state === State.IDLE || this._state === State.WALKING) {
                    if (prev === State.SLEEP) name = 'wake';
                    else if (prev === State.FALLING) name = 'land';
                }
                const anim = name && this._frameImages?.animations?.[name];
                this._transition = anim ? name : null;
                this._transitionTicks = anim ? anim.frames.length * anim.ticks : 0;
            }
            if (this._transition && this._transitionTicks-- > 0) return this._transition;
            this._transition = null;
            return null;
        }

        _stateAnimationName() {
            switch (this._state) {
                case State.CHASING:
                case State.FLEEING:
                case State.RUNNING:    return 'run';
                case State.FLOATING:   return 'float';
                case State.SLEEP:      return this._frameImages?.animations?.sleep ? 'sleep' : 'idle';
                case State.IDLE:
                case State.INTERACTING: return 'idle';
                case State.JUMPING:    return 'jump';
                case State.FALLING:    return 'fall';
                case State.THROWING:
                case State.SHOOTING:   return 'attack';
                case State.STUNNED:    return 'hurt';
                case State.DYING:      return 'death';
                case State.GLORY_KILL: return 'glory';
                case State.PETTING:    return 'pet';
                case State.DRAGGING:   return 'held';
                default:               return 'walk';
            }
        }

        /**
         * Determines if the gnomelet should be in the background layer.
         */
        _isBackgroundMode() {
            let floorMode = this._settings.get_string('floor-z-order');
            if (floorMode === 'allow') return false;

            let focusWindow = global.display.focus_window;
            let focusedIsMaximized = focusWindow && isWindowMaximized(focusWindow);

            if (floorMode === 'partial') {
                return focusedIsMaximized;
            }

            // Disallow logic: Background if ANY visible window is maximized
            if (focusedIsMaximized) return true;

            let actors = global.window_group.get_children();
            for (let actor of actors) {
                if (actor.visible && actor.meta_window && !actor.meta_window.minimized &&
                    actor.meta_window.get_window_type() === Meta.WindowType.NORMAL &&
                    isWindowMaximized(actor.meta_window)) {
                    return true;
                }
            }
            return false;
        }

        /**
         * Sets the initial layer for the actor based on the floor z-order setting.
         */
        _resetLayer() {
            let spawnInBackground = this._isBackgroundMode();
            let parent = this.actor.get_parent();

            if (spawnInBackground) {
                let bgGroup = Main.layoutManager._backgroundGroup;
                if (bgGroup && parent !== bgGroup) {
                    if (parent === Main.layoutManager.uiGroup) {
                        Main.layoutManager.removeChrome(this.actor);
                    } else if (parent) {
                        parent.remove_child(this.actor);
                    }
                    bgGroup.add_child(this.actor);
                }
            } else {
                if (parent !== Main.layoutManager.uiGroup) {
                    if (parent) parent.remove_child(this.actor);
                    Main.layoutManager.addChrome(this.actor);
                }
            }
        }

        /**
         * Generates a random start position above one of the monitors.
         */
        _randomizeStartPos() {
            let monitors = Main.layoutManager.monitors;
            if (!monitors || monitors.length === 0) {
                this._x = Math.floor(Math.random() * (global.stage.width - this._displayW));
                this._y = 0;
            } else {
                let m = monitors[Math.floor(Math.random() * monitors.length)];
                this._x = Math.floor(m.x + Math.random() * (m.width - this._displayW));
                this._y = m.y;
            }

            let spawnOffset = this._settings.get_int('spawn-offset');
            this._y += spawnOffset;
        }

        /**
         * Decides the next action when on the ground.
         */
        _pickNewAction() {
            // Don't randomly change action mid-chase/flee
            if (this._interactionPartner) return;

            if (this._isFrozen) {
                this._state = State.IDLE;
                this._vx = 0;
                this._vy = 0;
                return;
            }

            // Weights come from the Behavior Probabilities settings
            const wProb = this._settings.get_int('walk-probability');
            const rProb = this._settings.get_int('run-probability');
            const iProb = this._settings.get_int('idle-probability');
            const sProb = this._settings.get_int('sleep-probability');
            const total = wProb + rProb + iProb + sProb;

            let r = Math.random() * (total || 100);
            let dir = (Math.random() > 0.5) ? 1 : -1;

            if (r < wProb) {
                this._state = State.WALKING;
                this._vx = dir * WALK_SPEED;
            } else if (r < wProb + rProb) {
                this._state = State.RUNNING;
                this._vx = dir * (this._settings.get_int('run-speed') || 6);
            } else if (r < wProb + rProb + iProb) {
                this._state = State.IDLE;
                this._idleTimer = Math.random() * 60 + 20;
            } else {
                this._state = State.SLEEP;
                this._idleTimer = Math.random() * 200 + 100; // Sleep longer than a normal idle
            }
        }

        /**
         * Drops the character back in from the top, keeping its identity.
         */
        _respawn() {
            this._clearInteraction();
            this._randomizeStartPos();
            this._vx = 0;
            this._vy = 0;
            this._state = State.FALLING;
            this._fallStartY = null;
            this._isSplatted = false;
            this._skipSplat = true; // the drop from the top is not a deadly fall

            // Short immunity so a fresh respawn can't be splatted or exploded at once
            this._godMode = true;
            if (this._godModeTimeoutId) GLib.source_remove(this._godModeTimeoutId);
            this._godModeTimeoutId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 2000, () => {
                this._godMode = false;
                this._godModeTimeoutId = null;
                return GLib.SOURCE_REMOVE;
            });

            this._resetLayer();
        }

        /**
         * Performs a jump.
         */
        _performJump() {
            this._state = State.JUMPING;
            this._vy = this._jumpVelocity;
            let dir = this.facingRight ? 1 : -1;
            this._vx = dir * WALK_SPEED * 2;
        }

        /**
         * Calculates the correct frame based on state and time.
         */
        _updateAnimation() {
            this._animationTimer++;
            let override = this._frameOverride();
            if (override !== null && override !== undefined) {
                this.setFrame(override);
                return;
            }

            // With a manifest (animations.json) every animation has its own frames and pace
            const animations = this._frameImages?.animations;
            if (animations) {
                const name = this._animationName();
                if (name !== this._animName) {
                    this._animName = name;
                    this._animClock = 0;
                } else {
                    this._animClock++;
                }
                const anim = animations[name] ?? animations.walk;
                if (anim) {
                    let i = Math.floor(this._animClock / anim.ticks);
                    i = anim.loop ? i % anim.frames.length : Math.min(i, anim.frames.length - 1);
                    this.setFrame(anim.frames[i]);
                    return;
                }
            }
            let frameIndex = 0;
            switch (this._state) {
                case State.WALKING:
                    let walkFrames = [0, 1, 2, 3];
                    let speed = 4; // Frame changes every 4 ticks
                    let idx = Math.floor(this._animationTimer / speed) % walkFrames.length;
                    frameIndex = walkFrames[idx];
                    break;
                case State.RUNNING:
                    // Frames 10-13 if the character has them, otherwise the walk frames
                    let runFrames = this._frameImages[10] ? [10, 11, 12, 13] : [0, 1, 2, 3];
                    let rIdx = Math.floor(this._animationTimer / 2) % runFrames.length;
                    frameIndex = runFrames[rIdx];
                    break;
                case State.CHASING:
                case State.FLEEING: {
                    // Run frames if the character has them, otherwise the walk frames faster
                    let pace = this._frameImages[10] ? [10, 11, 12, 13] : [0, 1, 2, 3];
                    let ticksPerFrame = (this._state === State.CHASING) ? 3 : 2;
                    frameIndex = pace[Math.floor(this._animationTimer / ticksPerFrame) % pace.length];
                    break;
                }
                case State.INTERACTING: {
                    let initiator = this._socialRole === 'initiator';
                    let slow = Math.floor(this._animationTimer / 15) % 2;
                    switch (this._socialBehaviour) {
                        case 'fight':
                            frameIndex = (Math.floor(this._animationTimer / 5) % 2) === 0 ? 2 : 3;
                            break;
                        case 'gift':
                            frameIndex = initiator ? 4 : [0, 4][slow];
                            break;
                        case 'steal':
                            frameIndex = initiator ? [0, 1][Math.floor(this._animationTimer / 10) % 2] : 4;
                            break;
                        case 'present':
                            frameIndex = initiator ? 4 : [4, 5][Math.floor(this._animationTimer / 20) % 2];
                            break;
                        default:
                            frameIndex = 4;
                    }
                    break;
                }
                case State.IDLE:
                    frameIndex = 4;
                    break;
                case State.SLEEP:
                    // Frames 8-9 if the character has them, otherwise the idle frame
                    let sleepFrames = this._frameImages[8] ? [8, 9] : [4];
                    let sIdx = Math.floor(this._animationTimer / 20) % sleepFrames.length;
                    frameIndex = sleepFrames[sIdx];
                    break;
                case State.JUMPING:
                case State.FALLING:
                    frameIndex = 5;
                    break;
                case State.DRAGGING:
                    // Cycle between two walking frames
                    let dragFrames = [1, 3];
                    if (this._frameImages[6] && this._frameImages[7]) {
                        dragFrames = [6, 7];
                    }
                    let dragSpeed = 8;
                    let dIdx = Math.floor(this._animationTimer / dragSpeed) % dragFrames.length;
                    frameIndex = dragFrames[dIdx];
                    break;
            }
            this.setFrame(frameIndex);
        }

        /**
         * Applies the frame and handles horizontal flipping (mirroring).
         */
        setFrame(frameIndex) {
            if (this._frame === frameIndex && this._lastFacing === this.facingRight) return;

            this._frame = frameIndex;
            this._lastFacing = this.facingRight;

            if (this._frameImages && this._frameImages[frameIndex]) {
                this._icon.set_gicon(this._frameImages[frameIndex]);
            }

            // Horizontal mirroring
            this._icon.set_pivot_point(0.5, 0.5);
            if (this.facingRight) {
                this._icon.scale_x = 1;
            } else {
                this._icon.scale_x = -1;
            }
        }

        /**
         * Particle splat at the character's feet. Effect by marcomilone
         * (marcomilone/gnomelets). fallHeight scales the burst for falls;
         * 0 (a click) sends particles in all directions.
         */
        _createSplatEffect(fallHeight) {
            try {
                const settingsScale = this._settings.get_int('gnomelet-scale');
                const PARTICLE_SIZE = Math.max(2, Math.floor(settingsScale / 10));
                const RED_SHADES = [
                    '#FF0000', '#FF1744', '#FF5252', '#EF5350', '#E53935',
                    '#D32F2F', '#C62828', '#B71C1C', '#8B0000'
                ];

                let parent = this.actor.get_parent() || Main.layoutManager.uiGroup;

                // All particles spawn at the base (feet) of the character
                const baseX = this._x + this._displayW / 2;
                const baseY = this._y + this._displayH;

                const burstCount = 5;
                const particlesPerBurst = 10;

                const createParticle = (angle, speed) => {
                    let size = PARTICLE_SIZE + Math.floor(Math.random() * 5);
                    let colorStr = RED_SHADES[Math.floor(Math.random() * RED_SHADES.length)];
                    let particle = new St.Widget({
                        width: size,
                        height: size,
                        style: 'background-color: ' + colorStr + '; border-radius: ' + Math.min(3, Math.floor(size / 2)) + 'px;',
                        x: baseX - (size / 2),
                        y: baseY - (size / 2),
                        visible: true,
                        reactive: false,
                        opacity: 220,
                    });
                    parent.add_child(particle);

                    let vx = Math.cos(angle) * speed * (0.8 + Math.random() * 0.6);
                    let vy = Math.sin(angle) * speed * (0.7 + Math.random() * 0.5) - 2;

                    // Higher falls splash harder
                    if (fallHeight !== 0)
                        vy = vy * fallHeight / global.stage.height * 1.5;

                    let reachedGround = false;
                    let fadeElapsed = 0;
                    let fadeDuration = 600 + Math.floor(Math.random() * 800);
                    let safetyMax = 4000;
                    let lifetime = 0;

                    GLib.timeout_add(GLib.PRIORITY_DEFAULT, 16, () => {
                        lifetime += 16;
                        if (lifetime > safetyMax) {
                            particle.destroy();
                            return GLib.SOURCE_REMOVE;
                        }

                        if (!reachedGround) {
                            particle.x += vx;
                            vy += GRAVITY * 0.18;
                            particle.y += vy;
                            vx *= 0.98;
                            if (particle.y >= baseY - (size / 2)) {
                                reachedGround = true;
                                particle.y = baseY - (size / 2);
                            }
                        } else {
                            fadeElapsed += 16;
                            particle.opacity = Math.max(0, 220 * (1 - (fadeElapsed / fadeDuration)));
                            particle.x += vx;
                            vx *= 0.94;
                            if (particle.opacity <= 5) {
                                particle.destroy();
                                return GLib.SOURCE_REMOVE;
                            }
                        }
                        return GLib.SOURCE_CONTINUE;
                    });
                };

                // Staggered bursts for a richer effect
                for (let burst = 0; burst < burstCount; burst++) {
                    GLib.timeout_add(GLib.PRIORITY_DEFAULT, burst * 40, () => {
                        for (let i = 0; i < particlesPerBurst; i++) {
                            let angle = (Math.PI * 2 * i) / particlesPerBurst + (Math.random() - 0.5) * 0.4;
                            let speed = 3 + Math.random() * 4;
                            if (fallHeight === 0) angle = Math.random() * Math.PI * 2;
                            createParticle(angle, speed);
                        }
                        return GLib.SOURCE_REMOVE;
                    });
                }
            } catch (e) {
                console.error('[Gnomelets] splat effect failed: ' + e.message);
            }
        }

        /**
         * Removes the actor and cleans up references.
         */
        destroy() {
            if (this._menu) this._menu.close();
            this._clearInteraction();

            if (this._godModeTimeoutId) {
                GLib.source_remove(this._godModeTimeoutId);
                this._godModeTimeoutId = null;
            }
            if (this._splatTimeoutId) {
                GLib.source_remove(this._splatTimeoutId);
                this._splatTimeoutId = null;
            }
            if (this._clickHandlerId && this.actor) {
                this.actor.disconnect(this._clickHandlerId);
                this._clickHandlerId = null;
            }

            if (this._draggable) {
                if (this._dragBeginId) this._draggable.disconnect(this._dragBeginId);
                if (this._dragEndId) this._draggable.disconnect(this._dragEndId);
                this._draggable = null;
            }

            if (this.actor) {
                let parent = this.actor.get_parent();
                if (parent === Main.layoutManager.uiGroup) {
                    Main.layoutManager.removeChrome(this.actor);
                } else if (parent) {
                    parent.remove_child(this.actor);
                }
                this.actor.destroy();
                this.actor = null;
            }
            this._frameImages = [];
        }
    });
