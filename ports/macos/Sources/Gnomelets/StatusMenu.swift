import AppKit

/// The menu-bar presence — the macOS counterpart to indicator.js.
final class StatusMenu: NSObject, NSMenuDelegate {
    private let statusItem: NSStatusItem
    private let manager: Manager
    private let hideItem: NSMenuItem
    private let dragItem: NSMenuItem
    private let dockItem: NSMenuItem
    private let charactersMenu = NSMenu()
    private let countMenu = NSMenu()
    private let sizeMenu = NSMenu()

    private static let countChoices = [1, 2, 3, 5, 8, 12, 20]
    /// Heights in points; used exactly as given.
    private static let sizeChoices: [(name: String, points: CGFloat)] = [
        ("Tiny", 32), ("Small", 48), ("Medium", 64), ("Large", 88), ("Huge", 120),
    ]

    init(manager: Manager) {
        self.manager = manager
        self.statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        self.hideItem = NSMenuItem(
            title: "Hide Gnomelets",
            action: #selector(toggleHidden),
            keyEquivalent: ""
        )
        self.dragItem = NSMenuItem(
            title: "Allow Dragging",
            action: #selector(toggleDragging),
            keyEquivalent: ""
        )
        self.dockItem = NSMenuItem(
            title: "Walk on Dock",
            action: #selector(toggleWalkOnDock),
            keyEquivalent: ""
        )
        super.init()

        if let button = statusItem.button {
            if let icon = SpriteSet.load(SpriteSet.availableTypes().first ?? "")?.frames.first {
                icon.size = NSSize(width: 18, height: 18)
                button.image = icon
            } else {
                button.title = "G"  // fallback so the item is always visible
            }
            button.toolTip = "Gnomelets"
        }

        let menu = NSMenu()

        let respawn = NSMenuItem(title: "Respawn", action: #selector(respawn), keyEquivalent: "")
        respawn.target = self
        menu.addItem(respawn)

        hideItem.target = self
        menu.addItem(hideItem)

        menu.addItem(.separator())

        // Which characters may spawn, and how many — the prefs.js settings that
        // matter most, reachable without a settings window.
        let charactersItem = NSMenuItem(title: "Characters", action: nil, keyEquivalent: "")
        charactersItem.submenu = charactersMenu
        menu.addItem(charactersItem)

        let countItem = NSMenuItem(title: "How Many", action: nil, keyEquivalent: "")
        countItem.submenu = countMenu
        menu.addItem(countItem)

        let sizeItem = NSMenuItem(title: "Size", action: nil, keyEquivalent: "")
        sizeItem.submenu = sizeMenu
        menu.addItem(sizeItem)

        menu.addItem(.separator())

        // --safe pins interaction off for the whole run, so don't offer a
        // toggle that wouldn't do anything.
        if manager.isSafeMode {
            dragItem.title = "Dragging (off — safe mode)"
            dragItem.isEnabled = false
        } else {
            dragItem.target = self
        }
        menu.addItem(dragItem)

        dockItem.target = self
        menu.addItem(dockItem)

        menu.addItem(.separator())

        let quit = NSMenuItem(title: "Quit Gnomelets", action: #selector(quit), keyEquivalent: "q")
        quit.target = self
        menu.addItem(quit)

        menu.delegate = self
        statusItem.menu = menu
        buildCharactersMenu()
        buildCountMenu()
        buildSizeMenu()
        refreshHideItem()
        refreshDragItem()
        refreshDockItem()
    }

    /// Permission can be granted while we're running, so re-check on open.
    func menuWillOpen(_ menu: NSMenu) {
        refreshDockItem()
    }

    // MARK: - Population menus

    private func buildCharactersMenu() {
        charactersMenu.removeAllItems()

        let all = NSMenuItem(title: "All", action: #selector(selectAllCharacters), keyEquivalent: "")
        all.target = self
        charactersMenu.addItem(all)
        charactersMenu.addItem(.separator())

        for type in SpriteSet.availableTypes() {
            let item = NSMenuItem(title: type, action: #selector(toggleCharacter(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = type
            charactersMenu.addItem(item)
        }
        refreshCharactersMenu()
    }

    private func refreshCharactersMenu() {
        // An empty selection means "all types" — show every box ticked.
        let selected = Settings.selectedTypes
        for item in charactersMenu.items {
            guard let type = item.representedObject as? String else { continue }
            item.state = (selected.isEmpty || selected.contains(type)) ? .on : .off
        }
        charactersMenu.items.first?.state = selected.isEmpty ? .on : .off
    }

    private func buildCountMenu() {
        countMenu.removeAllItems()
        for n in Self.countChoices {
            let item = NSMenuItem(title: "\(n)", action: #selector(setCount(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = n
            countMenu.addItem(item)
        }
        refreshCountMenu()
    }

    private func refreshCountMenu() {
        for item in countMenu.items {
            guard let n = item.representedObject as? Int else { continue }
            item.state = (n == Settings.count) ? .on : .off
        }
    }

    private func buildSizeMenu() {
        sizeMenu.removeAllItems()
        for choice in Self.sizeChoices {
            let item = NSMenuItem(title: choice.name, action: #selector(setSize(_:)), keyEquivalent: "")
            item.target = self
            item.representedObject = choice.points
            sizeMenu.addItem(item)
        }
        refreshSizeMenu()
    }

    private func refreshSizeMenu() {
        for item in sizeMenu.items {
            guard let points = item.representedObject as? CGFloat else { continue }
            item.state = (points == Settings.scale) ? .on : .off
        }
    }

    @objc private func setSize(_ sender: NSMenuItem) {
        guard let points = sender.representedObject as? CGFloat else { return }
        manager.setScale(points)
        refreshSizeMenu()
    }

    @objc private func toggleCharacter(_ sender: NSMenuItem) {
        guard let type = sender.representedObject as? String else { return }
        let all = SpriteSet.availableTypes()
        // Start from the effective set, so unticking one of "all" keeps the rest.
        var selected = Settings.selectedTypes.isEmpty ? all : Settings.selectedTypes
        if selected.contains(type) {
            selected.removeAll { $0 == type }
        } else {
            selected.append(type)
        }
        // Never leave nothing selected — that would spawn an empty screen.
        Settings.selectedTypes = selected.isEmpty ? all : selected
        refreshCharactersMenu()
        manager.respawnAll()
    }

    @objc private func selectAllCharacters() {
        Settings.selectedTypes = []
        refreshCharactersMenu()
        manager.respawnAll()
    }

    @objc private func setCount(_ sender: NSMenuItem) {
        guard let n = sender.representedObject as? Int else { return }
        manager.setCount(n)
        refreshCountMenu()
    }

    // MARK: - Actions

    @objc private func respawn() {
        manager.respawnAll()
    }

    @objc private func toggleHidden() {
        manager.toggleHidden()
        refreshHideItem()
    }

    @objc private func toggleDragging() {
        manager.setInteractionEnabled(!Settings.allowInteraction)
        refreshDragItem()
    }

    @objc private func toggleWalkOnDock() {
        manager.setWalkOnDock(!Settings.walkOnDock)
        refreshDockItem()
    }

    @objc private func quit() {
        NSApp.terminate(nil)
    }

    private func refreshHideItem() {
        hideItem.title = manager.isHidden ? "Show Gnomelets" : "Hide Gnomelets"
    }

    private func refreshDragItem() {
        dragItem.state = manager.isInteractionEnabled ? .on : .off
    }

    private func refreshDockItem() {
        dockItem.state = manager.isWalkOnDockEnabled ? .on : .off
        dockItem.title = manager.isMissingDockPermission
            ? "Walk on Dock — needs Accessibility"
            : "Walk on Dock"
    }
}
