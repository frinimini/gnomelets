import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import GLib from 'gi://GLib';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

import { DOOM_TYPES, SLAYER_TYPES } from './utils.js';

export default class DesktopGnomeletsPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        // One tab per topic; each page shows an icon next to its title in the header bar
        const makePage = (title, icon) => {
            const tab = new Adw.PreferencesPage({ title, icon_name: icon });
            window.add(tab);
            return tab;
        };
        const pageChars = makePage('Characters', 'emoji-people-symbolic');
        const pageDisplay = makePage('Display', 'video-display-symbolic');
        const pageBehavior = makePage('Behavior', 'input-gaming-symbolic');
        const pagePacks = makePage('Packs', 'applications-games-symbolic');
        const pageAdvanced = makePage('Advanced', 'emblem-system-symbolic');
        window.set_default_size(960, 760);
        window.set_search_enabled(true);

        const groupChars = new Adw.PreferencesGroup({ title: 'Characters', description: 'Who lives on your desktop' });
        const groupDisplay = new Adw.PreferencesGroup({ title: 'Window and Display', description: 'Where gnomelets appear and how smoothly they move' });
        const groupBehavior = new Adw.PreferencesGroup({ title: 'Behavior', description: 'How gnomelets act and react' });
        pageChars.add(groupChars);
        pageDisplay.add(groupDisplay);
        pageBehavior.add(groupBehavior);

        // Gnomelet Character Group
        const charExpander = new Adw.ExpanderRow({
            title: 'Gnomelet Characters',
            subtitle: 'Select which gnomelets to display',
        });
        groupChars.add(charExpander);

        // Dynamic listing of gnomelet types
        const file = Gio.File.new_for_uri(import.meta.url);
        const imagesDir = file.get_parent().get_child('images');

        imagesDir.enumerate_children_async(
            'standard::name,standard::type',
            Gio.FileQueryInfoFlags.NONE,
            GLib.PRIORITY_DEFAULT,
            null,
            (obj, res) => {
                let types = [];
                try {
                    let enumerator = obj.enumerate_children_finish(res);
                    let info;
                    while ((info = enumerator.next_file(null))) {
                        if (info.get_file_type() === Gio.FileType.DIRECTORY && info.get_name() !== 'Claude') {
                            types.push(info.get_name());
                        }
                    }
                } catch (e) {
                    console.error('Failed to list gnomelet types:', e);
                }

                types.sort();
                if (types.length === 0) types.push('Santa');

                // Get currently selected types (array of strings)
                let currentTypes = settings.get_strv('gnomelet-type');
                // Handle case where migration from string might have left it empty or weird, though schema handles default.
                // Let's assume it works or returns default.

                // Ensure we have a set for easier lookup
                let selectedSet = new Set(currentTypes);

                // The two hero variants work as a toggle: ticking one unticks the other
                const checks = {};
                types.forEach(type => {
                    const row = new Adw.ActionRow({ title: type });
                    const check = new Gtk.CheckButton({
                        active: selectedSet.has(type),
                        valign: Gtk.Align.CENTER,
                    });
                    checks[type] = check;

                    // Garden Pack characters only show while the Garden Pack is on
                    if (DOOM_TYPES.includes(type)) {
                        settings.bind('doom-pack', row, 'visible', Gio.SettingsBindFlags.GET);
                    }

                    check.connect('toggled', () => {
                        let current = new Set(settings.get_strv('gnomelet-type'));
                        const others = check.active && SLAYER_TYPES.includes(type)
                            ? SLAYER_TYPES.filter(t => t !== type) : [];
                        if (check.active) {
                            current.add(type);
                            others.forEach(t => current.delete(t));
                        } else {
                            current.delete(type);
                        }
                        settings.set_strv('gnomelet-type', [...current]);
                        others.forEach(t => { if (checks[t]?.active) checks[t].active = false; });
                    });

                    row.add_suffix(check);
                    charExpander.add_row(row);
                });
            }
        );

        // Gnomelet Count Row
        const countRow = new Adw.ActionRow({ title: 'Number of Gnomelets' });
        const countSpin = new Gtk.SpinButton({
            adjustment: new Gtk.Adjustment({
                lower: 1,
                upper: 20,
                step_increment: 1,
            }),
            valign: Gtk.Align.CENTER,
        });
        settings.bind('gnomelet-count', countSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
        countRow.add_suffix(countSpin);
        groupChars.add(countRow);

        // Gnomelet Scale Row
        const scaleRow = new Adw.ActionRow({ title: 'Gnomelet Size (px)' });
        const scaleSpin = new Gtk.SpinButton({
            adjustment: new Gtk.Adjustment({
                lower: 32,
                upper: 256,
                step_increment: 8,
            }),
            valign: Gtk.Align.CENTER,
        });
        settings.bind('gnomelet-scale', scaleSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
        scaleRow.add_suffix(scaleSpin);
        groupChars.add(scaleRow);

        // Jump Power Row
        const jumpRow = new Adw.ActionRow({ title: 'Jump Power' });
        const jumpSpin = new Gtk.SpinButton({
            adjustment: new Gtk.Adjustment({
                lower: 10,
                upper: 50,
                step_increment: 1,
            }),
            valign: Gtk.Align.CENTER,
        });
        settings.bind('jump-power', jumpSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
        jumpRow.add_suffix(jumpSpin);
        groupBehavior.add(jumpRow);

        // Spawn offset from top
        const spawnOffsetRow = new Adw.ActionRow({ title: 'Spawn Offset from Top' });
        const spawnOffsetSpin = new Gtk.SpinButton({
            adjustment: new Gtk.Adjustment({ lower: 0, upper: 100, step_increment: 10 }),
            numeric: true,
            valign: Gtk.Align.CENTER
        });
        settings.bind('spawn-offset', spawnOffsetSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
        spawnOffsetRow.add_suffix(spawnOffsetSpin);
        groupDisplay.add(spawnOffsetRow);

        // In Front of Maximized (mapped to floor-z-order)
        const zOrderRow = new Adw.ComboRow({
            title: 'In Front of Maximized',
            subtitle: 'Choose behavior regarding maximized windows',
            model: new Gtk.StringList({
                strings: ['Allow (Overlay)', 'Partial (Behind Focused)', 'Disallow (Behind Any)'],
            }),
        });

        // Map config strings to index
        const orderMap = {
            'allow': 0,
            'partial': 1,
            'disallow': 2
        };
        const indexMap = ['allow', 'partial', 'disallow'];

        // Set initial selection
        let currentOrder = settings.get_string('floor-z-order');
        if (orderMap.hasOwnProperty(currentOrder)) {
            zOrderRow.set_selected(orderMap[currentOrder]);
        } else {
            zOrderRow.set_selected(0); // Default allow
        }

        zOrderRow.connect('notify::selected', () => {
            let idx = zOrderRow.selected;
            if (idx >= 0 && idx < indexMap.length) {
                settings.set_string('floor-z-order', indexMap[idx]);
            }
        });

        groupDisplay.add(zOrderRow);

        // In Front of Dock (mapped to dock-z-order)
        const dockZOrderRow = new Adw.ActionRow({
            title: 'In Front of Dock',
            subtitle: 'If enabled, gnomelets appear in front of "Dash to Dock (Ubuntu Dock)" or "Dash to Panel"',
        });
        const dockZOrderSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
        });
        settings.bind('dock-z-order', dockZOrderSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        dockZOrderRow.add_suffix(dockZOrderSwitch);
        groupDisplay.add(dockZOrderRow);

        // Dock Support
        const dockSupportRow = new Adw.ComboRow({
            title: 'Dock Support',
            subtitle: 'Select explicit support for a dock extension',
            model: new Gtk.StringList({
                strings: ['None', 'Dash to Dock', 'Dash to Panel'],
            }),
        });

        const dockSupportMap = ['none', 'dash-to-dock', 'dash-to-panel'];
        const dockSupportInverseMap = {
            'none': 0,
            'dash-to-dock': 1,
            'dash-to-panel': 2
        };

        let currentDockSupport = settings.get_string('dock-support');
        if (dockSupportInverseMap.hasOwnProperty(currentDockSupport)) {
            dockSupportRow.set_selected(dockSupportInverseMap[currentDockSupport]);
        } else {
            dockSupportRow.set_selected(0); // Default None
        }

        dockSupportRow.connect('notify::selected', () => {
            let idx = dockSupportRow.selected;
            if (idx >= 0 && idx < dockSupportMap.length) {
                settings.set_string('dock-support', dockSupportMap[idx]);
            }
        });

        groupDisplay.add(dockSupportRow);

        // Allow Interaction
        const interactionRow = new Adw.ActionRow({
            title: 'Allow Interaction',
            subtitle: 'Enable dragging gnomelets and the right-click menu',
        });
        const interactionSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
        });
        settings.bind('allow-interaction', interactionSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        interactionRow.add_suffix(interactionSwitch);
        groupBehavior.add(interactionRow);

        // Motion frame rate
        const fpsValues = [30, 60, 120];
        const fpsRow = new Adw.ComboRow({
            title: 'Motion Frame Rate',
            subtitle: 'How smoothly characters move; speeds stay the same',
            model: new Gtk.StringList({ strings: ['30 FPS', '60 FPS', '120 FPS'] }),
        });
        fpsRow.set_selected(Math.max(0, fpsValues.indexOf(settings.get_int('motion-fps'))));
        fpsRow.connect('notify::selected', () => {
            settings.set_int('motion-fps', fpsValues[fpsRow.get_selected()]);
        });
        groupDisplay.add(fpsRow);

        // Pet Interactions (chase system by ki11e6/gnomelets)
        const petRow = new Adw.ActionRow({
            title: 'Pet Interactions',
            subtitle: 'Characters chase, fight, give gifts and more when they meet',
        });
        const petSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
        });
        settings.bind('pet-interactions', petSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        petRow.add_suffix(petSwitch);
        groupBehavior.add(petRow);

        // Wrap Around Screen Edges
        const wrapRow = new Adw.ActionRow({
            title: 'Wrap Around Screen Edges',
            subtitle: 'Reappear on the other side when walking off the screen; off keeps them on screen',
        });
        const wrapSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
        });
        settings.bind('wrap-edges', wrapSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        wrapRow.add_suffix(wrapSwitch);
        groupBehavior.add(wrapRow);

        // Behavior probabilities (idea and layout from 6MA-606/gnomelets)
        const probGroup = new Adw.PreferencesGroup({
            title: 'Behavior Probabilities',
            description: 'Relative chance of each action when a gnomelet picks what to do next.',
        });
        pageBehavior.add(probGroup);

        const addProbRow = (title, key, lower = 0, upper = 100) => {
            const row = new Adw.ActionRow({ title });
            const spin = new Gtk.SpinButton({
                adjustment: new Gtk.Adjustment({
                    lower,
                    upper,
                    step_increment: 1,
                }),
                valign: Gtk.Align.CENTER,
            });
            settings.bind(key, spin, 'value', Gio.SettingsBindFlags.DEFAULT);
            row.add_suffix(spin);
            probGroup.add(row);
        };

        addProbRow('Walk', 'walk-probability');
        addProbRow('Run', 'run-probability');
        addProbRow('Idle', 'idle-probability');
        addProbRow('Sleep', 'sleep-probability');
        addProbRow('Run Speed', 'run-speed', 4, 15);

        // Show Indicator
        const indicatorRow = new Adw.ActionRow({
            title: 'Show Menu Indicator',
            subtitle: 'Show the gnomelet menu in the top bar',
        });
        const indicatorSwitch = new Gtk.Switch({
            valign: Gtk.Align.CENTER,
        });
        settings.bind('show-indicator', indicatorSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        indicatorRow.add_suffix(indicatorSwitch);
        groupDisplay.add(indicatorRow);

        // Gore Group (death options by marcomilone/gnomelets)
        const goreGroup = new Adw.PreferencesGroup({ title: 'Gore' });
        pageAdvanced.add(goreGroup);

        const addGoreSwitch = (title, subtitle, key) => {
            const row = new Adw.ActionRow({ title, subtitle });
            const sw = new Gtk.Switch({ valign: Gtk.Align.CENTER });
            settings.bind(key, sw, 'active', Gio.SettingsBindFlags.DEFAULT);
            row.add_suffix(sw);
            goreGroup.add(row);
        };
        addGoreSwitch('Death by Fall', 'Gnomelets splat when they land after falling more than half the screen height', 'death-by-high-falls');
        addGoreSwitch('Death by Click', 'Gnomelets explode when left-clicked, then respawn', 'explode-on-click');

        // Actions Group
        const actionsGroup = new Adw.PreferencesGroup({ title: 'Actions' });
        pageAdvanced.add(actionsGroup);

        const openFolderRow = new Adw.ActionRow({
            title: 'Open Images Folder',
            subtitle: 'Add or remove custom character folders here',
        });
        const openFolderButton = new Gtk.Button({
            label: 'Open Folder',
            valign: Gtk.Align.CENTER,
        });
        openFolderButton.connect('clicked', () => {
            const file = Gio.File.new_for_uri(import.meta.url);
            const imagesDir = file.get_parent().get_child('images');
            try {
                Gio.AppInfo.launch_default_for_uri(imagesDir.get_uri(), null);
            } catch (e) {
                console.error('Failed to open images folder:', e);
            }
        });
        openFolderRow.add_suffix(openFolderButton);
        actionsGroup.add(openFolderRow);

        const respawnRow = new Adw.ActionRow({ title: 'Reset State' });
        const respawnButton = new Gtk.Button({
            label: 'Respawn Gnomelets',
            valign: Gtk.Align.CENTER,
        });

        respawnButton.connect('clicked', () => {
            // Toggle the boolean value to trigger a change signal
            let current = settings.get_boolean('reset-trigger');
            settings.set_boolean('reset-trigger', !current);
        });

        respawnRow.add_suffix(respawnButton);
        actionsGroup.add(respawnRow);

        // Garden Pack Group (engine from carlosbrito92/doomelets, original characters)
        const doomGroup = new Adw.PreferencesGroup({
            title: 'Garden Pack',
            description: 'Optional night garden characters (Thimble, Thornling, Puffweed, Nimbus, Glim, Truffle, Dot). Off by default. Once on, tick them in the character list above.',
        });
        pagePacks.add(doomGroup);

        const doomPackRow = new Adw.ActionRow({
            title: 'Enable Garden Pack',
            subtitle: 'Adds the Garden Pack characters to the character list',
        });
        const doomPackSwitch = new Gtk.Switch({ valign: Gtk.Align.CENTER });
        settings.bind('doom-pack', doomPackSwitch, 'active', Gio.SettingsBindFlags.DEFAULT);
        doomPackRow.add_suffix(doomPackSwitch);
        doomGroup.add(doomPackRow);

        const addDoomSwitch = (key, title, subtitle) => {
            const row = new Adw.ActionRow({ title, subtitle });
            const sw = new Gtk.Switch({ valign: Gtk.Align.CENTER });
            settings.bind(key, sw, 'active', Gio.SettingsBindFlags.DEFAULT);
            settings.bind('doom-pack', row, 'sensitive', Gio.SettingsBindFlags.GET);
            row.add_suffix(sw);
            doomGroup.add(row);
        };
        addDoomSwitch('doom-combat', 'Combat',
            'Thimble chases the weeds with a watering can; weeds and rain clouds throw things back');
        addDoomSwitch('doom-portals', 'Portals From New Windows',
            'Opening a window sometimes lets a weed out of a swirling portal on top of it');
        addDoomSwitch('doom-window-events', 'React To Windows',
            'Garden Pack characters nearby stop and look when a window opens, closes or minimizes');
        addDoomSwitch('doom-cursor', 'Cursor Reactions',
            'They notice and stare at the pointer, Nimbus follows it, Thimble guards it');
        addDoomSwitch('doom-pet-critters', 'Pet Companions',
            'Thimble stops to pet regular characters that pass by');

        // Claude Agent Pet Group (from raghavburtony-creator/gnomelets)
        const claudeGroup = new Adw.PreferencesGroup({
            title: 'Claude Agent Pet',
            description: 'An optional interactive pet that reacts to your Claude session. Off by default.',
        });
        pagePacks.add(claudeGroup);

        const claudeCountRow = new Adw.ActionRow({
            title: 'Number of Claude Pets',
            subtitle: 'Spawned in addition to the regular gnomelets (0 to 5)',
        });
        const claudeCountSpin = new Gtk.SpinButton({
            adjustment: new Gtk.Adjustment({ lower: 0, upper: 5, step_increment: 1 }),
            numeric: true,
            valign: Gtk.Align.CENTER,
        });
        settings.bind('claude-pet-count', claudeCountSpin, 'value', Gio.SettingsBindFlags.DEFAULT);
        claudeCountRow.add_suffix(claudeCountSpin);
        claudeGroup.add(claudeCountRow);

        const addClaudeSwitch = (key, title, subtitle) => {
            const row = new Adw.ActionRow({ title, subtitle });
            const sw = new Gtk.Switch({ valign: Gtk.Align.CENTER });
            settings.bind(key, sw, 'active', Gio.SettingsBindFlags.DEFAULT);
            row.add_suffix(sw);
            claudeGroup.add(row);
        };
        addClaudeSwitch('claude-chat-enabled', 'Enable Claude Chat',
            'Let the pet run the local "claude -p" CLI (headless) when you ask it a question');
        addClaudeSwitch('focus-mode', 'Focus Mode',
            'The Claude pet sits quietly on window edges: no walking, no random jumps');
        addClaudeSwitch('claude-session-sync', 'Sync With Claude Session',
            'React to state updates written to /tmp/gnomelets-claude-state.json');

        // Colored icon badges: one color per tab, so related rows are easy to spot
        const css = new Gtk.CssProvider();
        css.load_from_string(`
            .gl-badge { padding: 7px; border-radius: 9px; margin: 2px 4px 2px 0; }
            .gl-chars { color: #e8820e; background: alpha(#e8820e, 0.16); }
            .gl-display { color: #2f7fe0; background: alpha(#2f7fe0, 0.16); }
            .gl-behavior { color: #2fa84f; background: alpha(#2fa84f, 0.16); }
            .gl-packs { color: #9b59d0; background: alpha(#9b59d0, 0.16); }
            .gl-adv { color: #d6455d; background: alpha(#d6455d, 0.16); }
        `);
        Gtk.StyleContext.add_provider_for_display(
            Gdk.Display.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION);
        const badge = (icon, category) => {
            const img = new Gtk.Image({ icon_name: icon });
            img.add_css_class('gl-badge');
            img.add_css_class(`gl-${category}`);
            return img;
        };

        // Icons in front of the main rows
        charExpander.add_prefix(badge('emoji-people-symbolic', 'chars'));
        countRow.add_prefix(badge('view-grid-symbolic', 'chars'));
        scaleRow.add_prefix(badge('zoom-in-symbolic', 'chars'));
        spawnOffsetRow.add_prefix(badge('go-top-symbolic', 'display'));
        zOrderRow.add_prefix(badge('window-maximize-symbolic', 'display'));
        dockZOrderRow.add_prefix(badge('view-sort-descending-symbolic', 'display'));
        dockSupportRow.add_prefix(badge('view-dual-symbolic', 'display'));
        indicatorRow.add_prefix(badge('view-list-symbolic', 'display'));
        fpsRow.add_prefix(badge('speedometer-symbolic', 'display'));
        jumpRow.add_prefix(badge('go-up-symbolic', 'behavior'));
        interactionRow.add_prefix(badge('input-mouse-symbolic', 'behavior'));
        petRow.add_prefix(badge('face-smile-symbolic', 'behavior'));
        wrapRow.add_prefix(badge('object-flip-horizontal-symbolic', 'behavior'));
        openFolderRow.add_prefix(badge('folder-open-symbolic', 'adv'));
        respawnRow.add_prefix(badge('view-refresh-symbolic', 'adv'));
        doomPackRow.add_prefix(badge('applications-games-symbolic', 'packs'));
        claudeCountRow.add_prefix(badge('avatar-default-symbolic', 'packs'));
    }
}