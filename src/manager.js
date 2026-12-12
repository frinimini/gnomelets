import GObject from 'gi://GObject';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import GdkPixbuf from 'gi://GdkPixbuf';
import Meta from 'gi://Meta';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import { Gnomelet } from './gnomelet.js';
import { ClaudePet } from './claude-pet.js';
import { ClaudeStateWatcher } from './claude-state-watcher.js';
import {
    isWindowMaximized,
    UPDATE_INTERVAL_MS,
    State,
    CHASE_MATRIX,
    CHASE_TRIGGER_DISTANCE,
    CHASE_END_DISTANCE,
    CHASE_MAX_DURATION_TICKS,
    SOCIAL_RULES,
    SOCIAL_TRIGGER_DISTANCE,
    CLAUDE_MAX_PETS
} from './utils.js';

const CLAUDE_RESOURCE = 'Claude';
const FRAME_COUNT = 32; // 0..13 base convention, 14..31 optional extended frames (Claude pet)

/**
 * GnomeletManager Class
 * Orchestrates the lifecycle of all characters and global resources.
 */
export const GnomeletManager = GObject.registerClass(
    class GnomeletManager extends GObject.Object {
        _init(settings, openPrefs) {
            super._init();
            this._gnomelets = [];
            this._claudePets = [];
            this._claudeWatcher = null;
            this._claudeLoading = false;
            this._claudeMissing = false;
            this._settings = settings;
            this._openPrefs = openPrefs;
            this._windows = [];
            this._timerId = 0;
            this._cancellable = null;

            // Resource cache: { [type: string]: { frames: GIcon[], w: int, h: int } }
            this._resources = {};
            this._cacheFile = GLib.get_user_cache_dir() + '/gnomelets-state.json';
            this._pendingState = null;
            this._isPaused = !this._settings.get_boolean('is-enabled');
        }

        /**
         * Helper to resolve the correct folder for a given type name asynchronously.
         */
        _resolveImageFolderAsync(typeName, callback) {
            if (!typeName) {
                callback(null);
                return;
            }

            let file = Gio.File.new_for_uri(import.meta.url);
            let imagesDir = file.get_parent().get_child('images');
            let typeDir = imagesDir.get_child(typeName);

            typeDir.query_info_async(
                Gio.FILE_ATTRIBUTE_STANDARD_TYPE,
                Gio.FileQueryInfoFlags.NONE,
                GLib.PRIORITY_DEFAULT,
                null,
                (obj, res) => {
                    try {
                        let info = obj.query_info_finish(res);
                        if (info.get_file_type() === Gio.FileType.DIRECTORY) {
                            callback(typeDir);
                        } else {
                            callback(null);
                        }
                    } catch (e) {
                        callback(null);
                    }
                }
            );
        }

        /**
         * Loads frames 0..31 of one type folder (missing frames are null).
         */
        _loadType(typeName) {
            if (this._resources[typeName]) return Promise.resolve(); // Already loaded

            return new Promise((resolve) => {
                this._resolveImageFolderAsync(typeName, async (typeDir) => {
                    if (!typeDir) { resolve(); return; }

                    let frames = [];
                    let frameW = 0;
                    let frameH = 0;
                    let anySuccess = false;

                    const loadFrame = (index) => {
                        return new Promise((r) => {
                            let imgFile = typeDir.get_child(`${index}.png`);
                            imgFile.read_async(GLib.PRIORITY_DEFAULT, this._cancellable, (file, res) => {
                                try {
                                    let stream = file.read_finish(res);
                                    GdkPixbuf.Pixbuf.new_from_stream_async(stream, this._cancellable, (source, res2) => {
                                        try {
                                            let pixbuf = GdkPixbuf.Pixbuf.new_from_stream_finish(res2);
                                            stream.close(null);
                                            r({
                                                valid: true,
                                                w: pixbuf.get_width(),
                                                h: pixbuf.get_height(),
                                                icon: new Gio.FileIcon({ file: imgFile })
                                            });
                                        } catch (e) {
                                            try { stream.close(null); } catch (err) { }
                                            r({ valid: false });
                                        }
                                    });
                                } catch (e) {
                                    r({ valid: false });
                                }
                            });
                        });
                    };

                    let promises = [];
                    for (let i = 0; i < FRAME_COUNT; i++) promises.push(loadFrame(i));

                    let results = await Promise.all(promises);
                    for (let res of results) {
                        if (res && res.valid) {
                            frames.push(res.icon);
                            if (frameW === 0) {
                                frameW = res.w;
                                frameH = res.h;
                            }
                            anySuccess = true;
                        } else {
                            frames.push(null);
                        }
                    }

                    if (anySuccess && frameW > 0 && frameH > 0) {
                        this._resources[typeName] = { frames, w: frameW, h: frameH };
                    }
                    resolve();
                });
            });
        
        }

        /**
         * Loads resources and spawns gnomelets.
         */
        async _loadResourcesAndSpawn(hardReset = false) {
            let types = this._settings.get_strv('gnomelet-type');
            if (!types || types.length === 0) types = ['Santa'];

            // Load all selected types
            await Promise.all(types.map(t => this._loadType(t)));

            if (hardReset) this._hardReset();
            else this._spawnGnomelets(null);

            this._syncClaudePets();
        }

        get isVisualizationEnabled() {
            return !this._isPaused;
        }

        /**
         * Toggles the visualization state.
         */
        toggleVisualization() {
            let current = this._settings.get_boolean('is-enabled');
            this._settings.set_boolean('is-enabled', !current);
        }

        /**
         * Starts the update timer if not already running.
         * Prevents duplicate timers and ensures single source of truth.
         */
        _startTimer() {
            if (this._timerId) return;

            this._timerId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, UPDATE_INTERVAL_MS, () => {
                this._tick();
                return GLib.SOURCE_CONTINUE;
            });
        }

        /**
         * Stops the update timer if running.
         */
        _stopTimer() {
            if (this._timerId) {
                GLib.source_remove(this._timerId);
                this._timerId = 0;
            }
        }

        /**
         * Enables manager, listeners, and the main timer.
         */
        enable() {
            this._cancellable = new Gio.Cancellable();
            this._settings.connectObject('changed', this._onSettingsChanged.bind(this), this);

            // Monitor system scale changes
            let themeContext = St.ThemeContext.get_for_stage(global.stage);
            if (themeContext) {
                themeContext.connectObject('notify::scale-factor',
                    () => this._updateScale(), this);
            }

            // Async load: Start loading state asynchronously.
            // The gnomelets will spawn in the callback.
            this._loadStateAsync();

            if (!this._isPaused) {
                this._startTimer();
            }
        }

        _onSettingsChanged(settings, key) {
            if (key === 'gnomelet-count') this._updateCount();
            else if (key === 'gnomelet-scale') this._updateScale();
            else if (key === 'gnomelet-type') {
                // Trigger async load and reset
                this._loadResourcesAndSpawn(true);
            } else if (key === 'reset-trigger') {
                this._hardReset();
            } else if (key === 'is-enabled') {
                this._updateEnabledState();
            } else if (key === 'allow-interaction' || key === 'explode-on-click') {
                this._updateInteractions();
            } else if (key === 'jump-power') {
                this._updateJumpPower();
            } else if (key === 'claude-pet-count') {
                this._claudeMissing = false;
                this._syncClaudePets();
            } else if (key === 'claude-session-sync') {
                this._updateClaudeWatcher();
            }
        }

        /**
         * Disables everything and saves current state.
         */
        disable() {
            // Cancel any pending async load
            if (this._cancellable) {
                this._cancellable.cancel();
                this._cancellable = null;
            }

            let themeContext = St.ThemeContext.get_for_stage(global.stage);
            if (themeContext) {
                themeContext.disconnectObject(this);
            }

            this._saveState();
            this._stopTimer();

            this._settings.disconnectObject(this);
            this._destroyClaudePets();
            this._destroyGnomelets();
            this._resources = {};
        }

        /**
         * Loads saved state from JSON cache file asynchronously.
         * When done, it triggers resource loading, then spawning.
         */
        _loadStateAsync() {
            let file = Gio.File.new_for_path(this._cacheFile);

            file.load_contents_async(this._cancellable, (obj, res) => {
                let savedState = null;
                try {
                    let [success, contents, etag] = obj.load_contents_finish(res);
                    if (success) {
                        let decoder = new TextDecoder('utf-8');
                        savedState = JSON.parse(decoder.decode(contents));
                    }
                } catch (e) {
                    // Ignore cancellation errors or missing files
                    if (e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED)) return;
                }

                this._pendingState = savedState;
                this._loadResourcesAndSpawn(false);
            });
        }

        /**
         * Saves the state of all characters to file.
         */
        _saveState() {
            try {
                let data = this._gnomelets.map(p => p.serialize());
                // NOTE: Using synchronous write on disable is generally accepted 
                // because we need to ensure state is saved before the extension object dies.
                GLib.file_set_contents(this._cacheFile, JSON.stringify(data));
            } catch (e) { }
        }

        _updateScale() {
            for (let p of [...this._gnomelets, ...this._claudePets]) {
                p.updateScale();
            }
        }

        _updateJumpPower() {
            for (let p of [...this._gnomelets, ...this._claudePets]) {
                p.updateJumpPower();
            }
        }

        _hardReset() {
            this._destroyGnomelets();
            this._destroyClaudePets();
            try {
                let f = Gio.File.new_for_path(this._cacheFile);
                // This delete is synchronous but very fast and rare (user triggered).
                if (f.query_exists(null)) f.delete(null);
            } catch (e) { }
            this._spawnGnomelets(null);
            this._syncClaudePets();
        }

        /**
         * Adds or removes characters based on settings count.
         */
        _pickResource(typeName = null) {
            if (typeName && this._resources[typeName]) {
                let res = this._resources[typeName];
                return { type: typeName, frames: res.frames, w: res.w, h: res.h };
            }

            // Random from selected
            let selectedTypes = this._settings.get_strv('gnomelet-type');
            if (!selectedTypes || selectedTypes.length === 0) selectedTypes = ['Santa'];
            // Filter those that are actually loaded
            let valid = selectedTypes.filter(t => this._resources[t]);

            // If none of selected are loaded just return null.
            if (valid.length === 0) return null;

            let t = valid[Math.floor(Math.random() * valid.length)];
            let res = this._resources[t];
            return { type: t, frames: res.frames, w: res.w, h: res.h };
        }

        /**
         * Picks the selected+loaded character that is currently least present
         * on screen (ties broken at random). Spawning each new gnomelet this way
         * keeps the population evenly spread — select four and ask for four and
         * you get one of each, and it stays balanced as the count changes.
         */
        _pickBalancedResource() {
            let selectedTypes = this._settings.get_strv('gnomelet-type');
            if (!selectedTypes || selectedTypes.length === 0) selectedTypes = ['Santa'];
            let valid = selectedTypes.filter(t => this._resources[t]);
            if (valid.length === 0) return null;

            let counts = {};
            for (let t of valid) counts[t] = 0;
            for (let g of this._gnomelets) {
                if (counts[g.typeName] !== undefined) counts[g.typeName]++;
            }

            let min = Math.min(...valid.map(t => counts[t]));
            let leastUsed = valid.filter(t => counts[t] === min);
            let t = leastUsed[Math.floor(Math.random() * leastUsed.length)];
            let res = this._resources[t];
            return { type: t, frames: res.frames, w: res.w, h: res.h };
        }

        /**
         * Adds or removes characters based on settings count.
         */
        _updateCount() {
            if (this._isPaused) return;
            let count = this._settings.get_int('gnomelet-count');
            let current = this._gnomelets.length;

            if (count > current) {
                for (let i = 0; i < (count - current); i++) {
                    let res = this._pickBalancedResource();
                    if (!res) break;
                    // Bind resource provider
                    let provider = (t) => this._pickResource(t);
                    this._gnomelets.push(new Gnomelet(res.type, res.frames, res.w, res.h, this._settings, provider, this._openPrefs));
                }
            } else if (count < current) {
                for (let i = 0; i < (current - count); i++) {
                    let p = this._gnomelets.pop();
                    p.destroy();
                }
            }
        }

        _spawnGnomelets(savedState) {
            if (this._isPaused) return;
            if (!this._cancellable || this._cancellable.is_cancelled()) return;

            let count = this._settings.get_int('gnomelet-count');

            // Ensure we have at least one resource loaded
            let res = this._pickResource();
            if (!res) {
                this._loadResourcesAndSpawn(false);
                return;
            }

            if (this._gnomelets.length > 0) this._destroyGnomelets();

            let stateToUse = savedState || this._pendingState;
            this._pendingState = null;

            // Shared provider reference
            let provider = (t) => this._pickResource(t);

            for (let i = 0; i < count; i++) {
                // Priority: Saved Type -> balanced pick
                let specificType = null;
                if (stateToUse && stateToUse[i] && stateToUse[i].type) {
                    specificType = stateToUse[i].type;
                }

                // A saved character keeps its identity; otherwise pick the least
                // represented type so the population spreads evenly.
                let instanceRes = specificType ? this._pickResource(specificType) : this._pickBalancedResource();

                if (!instanceRes) instanceRes = this._pickBalancedResource(); // Fallback if the saved type is no longer available
                if (!instanceRes) break;

                let p = new Gnomelet(instanceRes.type, instanceRes.frames, instanceRes.w, instanceRes.h, this._settings, provider, this._openPrefs);
                if (stateToUse && stateToUse[i]) p.deserialize(stateToUse[i]);
                this._gnomelets.push(p);
            }
            console.log(`Gnomelets: ${new Date().toTimeString().slice(0, 8)} spawned ${this._gnomelets.length} gnomelets (monitors: ${Main.layoutManager.monitors.length})`);
        }

        _destroyGnomelets() {
            for (let p of this._gnomelets) p.destroy();
            this._gnomelets = [];
        }

        // --- Claude pets (independent of gnomelet-type / gnomelet-count) ---

        /**
         * Brings the number of Claude pets in line with `claude-pet-count`.
         * Idempotent; does nothing while paused or disabled.
         */
        _syncClaudePets() {
            if (this._isPaused || !this._cancellable || this._cancellable.is_cancelled()) {
                this._updateClaudeWatcher();
                return;
            }

            let want = Math.max(0, Math.min(CLAUDE_MAX_PETS, this._settings.get_int('claude-pet-count')));

            if (want > 0 && !this._resources[CLAUDE_RESOURCE]) {
                if (!this._claudeLoading && !this._claudeMissing) {
                    this._claudeLoading = true;
                    this._loadType(CLAUDE_RESOURCE).then(() => {
                        this._claudeLoading = false;
                        if (!this._resources[CLAUDE_RESOURCE]) this._claudeMissing = true;
                        this._syncClaudePets();
                    });
                }
                return;
            }

            while (this._claudePets.length < want) {
                let res = this._resources[CLAUDE_RESOURCE];
                this._claudePets.push(new ClaudePet(res.frames, res.w, res.h, this._settings, {
                    spawnPet: () => this._spawnClaudePet(),
                    dismissPet: (pet) => this._dismissClaudePet(pet),
                }));
            }
            while (this._claudePets.length > want) {
                this._claudePets.pop().destroy();
            }

            this._updateClaudeWatcher();
        }

        _spawnClaudePet() {
            let count = this._settings.get_int('claude-pet-count');
            if (count >= CLAUDE_MAX_PETS) return;
            this._settings.set_int('claude-pet-count', Math.min(CLAUDE_MAX_PETS, count + 1));
        }

        _dismissClaudePet(pet) {
            let idx = this._claudePets.indexOf(pet);
            if (idx < 0) return;
            this._claudePets.splice(idx, 1);
            pet.destroy();
            this._settings.set_int('claude-pet-count', this._claudePets.length);
            this._updateClaudeWatcher();
        }

        _destroyClaudePets() {
            for (let p of this._claudePets) p.destroy();
            this._claudePets = [];
            this._updateClaudeWatcher();
        }

        /**
         * Creates/destroys the state-file watcher according to the
         * `claude-session-sync` setting and whether any Claude pet exists.
         */
        _updateClaudeWatcher() {
            let want = !this._isPaused && this._cancellable && !this._cancellable.is_cancelled() &&
                this._claudePets.length > 0 && this._settings.get_boolean('claude-session-sync');

            if (want && !this._claudeWatcher) {
                this._claudeWatcher = new ClaudeStateWatcher((state, message) => {
                    for (let p of [...this._claudePets]) p.applySessionState(state, message);
                });
                this._claudeWatcher.start();
            } else if (!want && this._claudeWatcher) {
                this._claudeWatcher.destroy();
                this._claudeWatcher = null;
            }
        }

        /**
         * Scans for dock/panel identifiers to determine collision and z-ordering.
         * Supports Dash to Dock and Dash to Panel.
         */
        _scanForDocks(allowDock, dockSupportMode) {
            if (dockSupportMode === 'none') return { dockContainer: null, dockWindows: [] };

            let dockContainer = null;
            let dockWindows = [];

            let uiChildren = Main.layoutManager.uiGroup.get_children();

            for (let child of uiChildren) {
                if (!child.visible && !child.mapped) continue;

                // --- 1. Dash to Dock Support ---
                if (dockSupportMode === 'dash-to-dock' && child.constructor?.name === 'DashToDock') {
                    dockContainer = child;
                    if (allowDock) {
                        // DashSlideContainer is the main non-transparent container for the dock
                        if (child.last_child?.constructor?.name === 'DashSlideContainer') {
                            let [x, y] = child.last_child.get_transformed_position();
                            let [w, h] = child.last_child.get_transformed_size();
                            if (w > 0 && h > 0) {
                                let rect = {
                                    x: Math.floor(x),
                                    y: Math.floor(y),
                                    width: Math.floor(w),
                                    height: Math.floor(h)
                                };
                                dockWindows.push({ rect, actor: child.last_child, isDock: true });
                            }
                        }
                    }
                    // Prefer Dash to Dock if found
                    break;
                }

                // --- 2. Dash to Panel Support ---
                if (dockSupportMode === 'dash-to-panel') {
                    let isDashToPanel = child.first_child?.first_child?.style_class?.startsWith('dashtopanelPanel');

                    if (isDashToPanel) {
                        dockContainer = child; // The container in uiGroup is the reference for Z-Order
                        let panelActor = child.first_child?.first_child;
                        if (allowDock && panelActor) {
                            let [x, y] = panelActor.get_transformed_position();
                            let [w, h] = panelActor.get_transformed_size();
                            if (w > 0 && h > 0) {
                                let rect = {
                                    x: Math.floor(x),
                                    y: Math.floor(y),
                                    width: Math.floor(w),
                                    height: Math.floor(h)
                                };
                                dockWindows.push({ rect, actor: panelActor, isDock: true });
                            }
                        }
                        break;
                    }
                }
            }

            return { dockContainer, dockWindows };
        }

        /**
         * Distance between the centres of two gnomelets.
         */
        _getDistance(g1, g2) {
            let dx = (g2._x + g2._displayW / 2) - (g1._x + g1._displayW / 2);
            let dy = (g2._y + g2._displayH / 2) - (g1._y + g1._displayH / 2);
            return Math.sqrt(dx * dx + dy * dy);
        }

        /**
         * A chase ends when either side stopped chasing/fleeing (dragged, fell,
         * menu), they got too far apart, or it lasted long enough.
         */
        _shouldEndChase(pursuer, prey) {
            if (pursuer._state !== State.CHASING || prey._state !== State.FLEEING) return true;
            if (this._getDistance(pursuer, prey) > CHASE_END_DISTANCE) return true;
            return pursuer._interactionTicks >= CHASE_MAX_DURATION_TICKS;
        }

        _startChase(pursuer, prey) {
            pursuer._state = State.CHASING;
            pursuer._interactionPartner = prey;
            pursuer._interactionTicks = 0;

            prey._state = State.FLEEING;
            prey._interactionPartner = pursuer;
            prey._interactionTicks = 0;
        }

        /**
         * Ends and starts chases and social acts between gnomelets (chase rules by
         * ki11e6/gnomelets, social acts by arunpravinnn/gnomelets).
         */
        _checkInteractions() {
            // Existing chases may end, even if interactions were just switched off.
            // A pair that is no longer chaser + prey (dragged, frozen from the
            // menu, respawned, ...) is broken up too.
            for (let p of this._gnomelets) {
                if (p._socialCooldown > 0) p._socialCooldown--;
                let q = p._interactionPartner;
                if (!q) continue;
                if (p._state === State.INTERACTING) {
                    if (q._state !== State.INTERACTING || q._interactionPartner !== p) p._clearInteraction();
                    continue;
                }
                let pair = null;
                if (p._state === State.CHASING && q._state === State.FLEEING) pair = [p, q];
                else if (p._state === State.FLEEING && q._state === State.CHASING) pair = [q, p];
                if (!pair || this._shouldEndChase(pair[0], pair[1])) p._clearInteraction();
            }

            if (!this._settings.get_boolean('pet-interactions')) return;

            // Only characters on the ground, not held still by the menu, take part
            let available = g => !g._interactionPartner && !g._isFrozen &&
                (g._state === State.WALKING || g._state === State.RUNNING || g._state === State.IDLE);

            for (let pursuer of this._gnomelets) {
                if (!available(pursuer)) continue;
                let preyTypes = CHASE_MATRIX[pursuer._typeName];
                if (!preyTypes) continue;

                for (let prey of this._gnomelets) {
                    if (prey === pursuer || !available(prey)) continue;
                    if (!preyTypes.includes(prey._typeName)) continue;
                    if (this._getDistance(pursuer, prey) > CHASE_TRIGGER_DISTANCE) continue;

                    // About 1% per tick, so roughly a 20% chance per second
                    if (Math.random() > 0.01) continue;

                    this._startChase(pursuer, prey);
                    break; // one chase at a time per pursuer
                }
            }

            // Social acts (fight, gift, steal, present) between characters that meet
            let ready = g => available(g) && g._socialCooldown === 0;
            for (let a of this._gnomelets) {
                if (!ready(a)) continue;
                for (let b of this._gnomelets) {
                    if (b === a || !ready(b)) continue;
                    let rule = SOCIAL_RULES.find(r => r.initiator === a._typeName && r.receiver === b._typeName);
                    if (!rule) continue;

                    // Side by side on roughly the same level
                    let dx = Math.abs((a._x + a._displayW / 2) - (b._x + b._displayW / 2));
                    if (dx > SOCIAL_TRIGGER_DISTANCE) continue;
                    if (Math.abs(a._y - b._y) > a._displayH * 1.5) continue;

                    // About 2% per tick, so roughly a 35% chance per second
                    if (Math.random() > 0.02) continue;

                    a._startSocial(b, rule.behaviour, 'initiator');
                    b._startSocial(a, rule.behaviour, 'receiver');
                    break; // one act at a time per character
                }
            }
        }

        /**
         * Tick function executed every loop to gather windows and update character states.
         */
        _tick() {
            try {
                this._windows = [];
                let actors = global.window_group.get_children();
                let focusWindow = global.display.focus_window;
                let floorMode = this._settings.get_string('floor-z-order');

                // Helper to check maximization
                const isMax = (w) => {
                    if (!w || w.minimized || w.get_window_type() !== Meta.WindowType.NORMAL) {
                        return false;
                    }

                    // Exclude Desktop Icons NG (DING) invisible window
                    if (w.gtk_application_object_path === '/com/rastersoft/ding') {
                        return false;
                    }

                    return isWindowMaximized(w);
                };

                // 1. Gather Key Indices
                let focusedIndex = -1;
                let maximizedIndices = [];

                for (let i = 0; i < actors.length; i++) {
                    let actor = actors[i];
                    if (!actor.visible || !actor.meta_window) continue;

                    if (actor.meta_window === focusWindow) {
                        focusedIndex = i;
                    }
                    if (isMax(actor.meta_window)) {
                        maximizedIndices.push(i);
                    }
                }

                // 2. Determine Filter Bounds & Background Mode
                // We want to accept windows with index I where: minIndex < I < maxIndex
                let minIndex = -1;
                let maxIndex = actors.length;
                let forceBackground = false;

                let focusedIsMaximized = (focusedIndex !== -1) && isMax(actors[focusedIndex].meta_window);

                if (floorMode === 'partial') {
                    if (focusedIsMaximized) {
                        // PARTIAL (Maximized Focus):
                        // Range: (Previous Max) < I < (Focused Max)
                        // If no previous max, minIndex = -1.
                        forceBackground = true;
                        maxIndex = focusedIndex;

                        // Find closest max index smaller than focusedIndex
                        let prevMax = -1;
                        for (let idx of maximizedIndices) {
                            if (idx < focusedIndex) prevMax = idx;
                            else break; // maximizingIndices is sorted ascending because we pushed in loop I=0..N
                        }
                        minIndex = prevMax;

                    } else {
                        // PARTIAL (Unmaximized Focus) -> Acts like ALLOW
                        forceBackground = false;
                        if (maximizedIndices.length > 0) {
                            // Occlusion: Ignore windows below the TOPMOST maximized window
                            minIndex = maximizedIndices[maximizedIndices.length - 1];
                        }
                    }
                } else if (floorMode === 'disallow') {
                    // DISALLOW:
                    // Range: I < (Bottommost Max)
                    if (maximizedIndices.length > 0) {
                        forceBackground = true;
                        maxIndex = maximizedIndices[0]; // First one found is bottommost
                    } else {
                        forceBackground = false; // No maximized windows, behave normally
                    }

                } else {
                    // ALLOW:
                    // Range: I > (Topmost Max) (Occlusion logic)
                    forceBackground = false;
                    if (maximizedIndices.length > 0) {
                        minIndex = maximizedIndices[maximizedIndices.length - 1];
                    }
                }

                // 3. Collect Valid Windows
                for (let i = 0; i < actors.length; i++) {
                    // Strict bounds check
                    if (i <= minIndex || i >= maxIndex) continue;

                    let actor = actors[i];
                    if (!actor.visible || !actor.meta_window) continue;

                    // Exclude DING from collision surfaces
                    if (actor.meta_window.gtk_application_object_path === '/com/rastersoft/ding') continue;

                    if (actor.meta_window.minimized || isMax(actor.meta_window)) continue;

                    let rect = actor.meta_window.get_frame_rect();
                    this._windows.push({ rect, actor });
                }

                // 4. Find Docks (Dash to Dock / Dash to Panel)
                let allowDock = true;
                let hasMaximized = maximizedIndices.length > 0;

                if (hasMaximized) {
                    if (floorMode === 'disallow') {
                        allowDock = false;
                    } else if (floorMode === 'partial') {
                        // Only allow if focused window exists and is NOT maximized
                        let focusedUnique = (focusedIndex !== -1);
                        if (!focusedUnique || focusedIsMaximized) {
                            allowDock = false;
                        }
                    }
                }

                let dockSupportMode = this._settings.get_string('dock-support');
                // Use the new modular scanner
                let { dockContainer, dockWindows } = this._scanForDocks(allowDock, dockSupportMode);
                if (dockWindows.length > 0) {
                    this._windows.push(...dockWindows);
                }

                this._checkInteractions();

                for (let p of this._gnomelets) p.update(this._windows, forceBackground, dockContainer);
                for (let p of this._claudePets) p.update(this._windows, forceBackground, dockContainer);
            } catch (e) {
                console.error(e);
            }
        }

        _updateInteractions() {
            for (let p of this._gnomelets) {
                p._updateInteraction();
            }
        }

        /**
         * Updates the enabled state of the extension.
         */
        _updateEnabledState() {
            let enabled = this._settings.get_boolean('is-enabled');
            this._isPaused = !enabled;

            if (this._isPaused) {
                this._stopTimer();
                this._destroyGnomelets();
                this._destroyClaudePets();
            } else {
                this._startTimer();
                // If we have pending state (e.g. from initial load), it will be used.
                // Otherwise, normal spawn.
                this._spawnGnomelets(null);
                this._syncClaudePets();
            }
        }
    });
