import AppKit

/// Orchestrates overlays, the shared tick, and the population — the macOS
/// counterpart to manager.js. Each character is assigned to one screen and
/// walks within it (Tier-1: no cross-screen travel).
final class Manager {
    private let options: LaunchOptions

    private var overlays: [OverlayWindow] = []
    private var gnomelets: [Gnomelet] = []
    private var spriteCache: [String: SpriteSet] = [:]
    private var timer: Timer?
    private var screenObserver: NSObjectProtocol?

    private var tickCount = 0
    private var isDraggingGnomelet = false
    private var loggedCapture: [Int: Bool] = [:]
    private var _lastDockLog = ""
    private var dockSimRects: [Int: CGRect] = [:]  // screen index → Dock rect (sim coords)

    /// Seeded from --count, but an explicit menu choice clears it so the user
    /// always wins over the launch flag.
    private var countOverride: Int?
    private var count: Int { countOverride ?? Settings.count }
    private var scale: CGFloat { Settings.scale }
    private var jumpPower: Int { Settings.jumpPower }
    private var spawnOffset: CGFloat { Settings.spawnOffset }

    private(set) var isHidden = false

    /// In safe mode the overlays never capture clicks, whatever the setting says.
    var isSafeMode: Bool { options.safe }

    /// Whether clicks are currently being captured over characters.
    var isInteractionEnabled: Bool { !options.safe && Settings.allowInteraction }

    /// --dock forces Dock tracking on for one run without touching the setting.
    var isWalkOnDockEnabled: Bool { options.dock || Settings.walkOnDock }

    /// Enabled but untrusted means the feature silently does nothing — the menu
    /// says so rather than leaving the user guessing.
    var isMissingDockPermission: Bool { isWalkOnDockEnabled && !DockTracker.hasPermission() }

    init(options: LaunchOptions = LaunchOptions()) {
        self.options = options
        self.countOverride = options.count
    }

    /// Change the on-screen size and respawn into it.
    func setScale(_ points: CGFloat) {
        Settings.scale = points
        respawnAll()
    }

    /// Change the population and respawn into it.
    func setCount(_ n: Int) {
        Settings.count = n
        countOverride = nil
        respawnAll()
    }

    func start() {
        buildOverlays()
        restoreOrSpawn()
        logResources()
        startTicking()
        setHidden(Settings.hidden)
        if isWalkOnDockEnabled {
            // Don't prompt here — AppDelegate explains and asks once, so that
            // launch can't stack our alert, the system prompt and System
            // Settings on top of each other.
            refreshDock()
        }

        screenObserver = NotificationCenter.default.addObserver(
            forName: NSApplication.didChangeScreenParametersNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.screensChanged()
        }
    }

    /// Missing sprites are silent — an empty screen, no crash — so record what
    /// was found. This is how a packaging mistake gets noticed.
    private func logResources() {
        let path = Resources.imagesURL?.path ?? "NOT FOUND"
        let types = SpriteSet.availableTypes().joined(separator: ", ")
        let spawned = gnomelets.map { $0.typeName }.joined(separator: ", ")
        Resources.log.notice(
            "images: \(path, privacy: .public) | types: [\(types, privacy: .public)] | spawned [\(spawned, privacy: .public)]"
        )
    }

    func stop() {
        timer?.invalidate()
        timer = nil
        if let screenObserver {
            NotificationCenter.default.removeObserver(screenObserver)
        }
        saveState()
        removeAllSprites()
        overlays.forEach { $0.orderOut(nil) }
        overlays = []
    }

    /// Respawn the whole population fresh (ignores saved positions).
    func respawnAll() {
        removeAllSprites()
        spawn(count)
    }

    func toggleHidden() {
        setHidden(!isHidden)
    }

    private func setHidden(_ hidden: Bool) {
        isHidden = hidden
        Settings.hidden = hidden
        applyOverlayVisibility()
    }

    /// Order overlays out or to the front to match `isHidden`. Called after any
    /// rebuild too, so a screen change (display sleep/wake) can't un-hide them.
    private func applyOverlayVisibility() {
        overlays.forEach { overlay in
            if isHidden {
                overlay.orderOut(nil)
            } else {
                overlay.orderFrontRegardless()
            }
        }
    }

    // MARK: - Persistence

    /// Device pixels per point for a screen, so sprites can be sized and placed
    /// on its pixel grid.
    private func backingScale(_ screenIndex: Int) -> CGFloat {
        guard screenIndex < NSScreen.screens.count else {
            return NSScreen.main?.backingScaleFactor ?? 2
        }
        return NSScreen.screens[screenIndex].backingScaleFactor
    }

    private func restoreOrSpawn() {
        let snapshots = StateStore.load()
        guard !snapshots.isEmpty else {
            spawn(count)
            return
        }
        for snapshot in snapshots {
            guard let sprites = cachedSprites(snapshot.type) else { continue }
            let gnomelet = Gnomelet(
                restoring: snapshot,
                spriteSet: sprites,
                scale: scale,
                jumpPower: jumpPower,
                spawnOffset: spawnOffset,
                backingScale: backingScale(snapshot.screenIndex)
            )
            if gnomelet.screenIndex >= overlays.count {
                gnomelet.screenIndex = 0
            }
            host(gnomelet)
            gnomelets.append(gnomelet)
        }
    }

    private func saveState() {
        StateStore.save(gnomelets.map { $0.snapshot() })
    }

    // MARK: - Population

    private func spawn(_ n: Int) {
        guard !overlays.isEmpty else { return }
        let all = SpriteSet.availableTypes()
        let selected = Settings.selectedTypes.filter { all.contains($0) }
        let types = selected.isEmpty ? all : selected
        guard !types.isEmpty else { return }

        // Deal types out round-robin from a shuffled deck rather than picking at
        // random each time: every selected character appears once before any
        // repeats, so asking for two never gives two of the same.
        var deck: [String] = []

        for _ in 0..<n {
            if deck.isEmpty { deck = types.shuffled() }
            let type = deck.removeFirst()
            guard let sprites = cachedSprites(type) else { continue }

            let screenIndex = Int.random(in: 0..<overlays.count)
            let gnomelet = Gnomelet(
                spriteSet: sprites,
                bounds: overlays[screenIndex].frame.size,
                scale: scale,
                jumpPower: jumpPower,
                spawnOffset: spawnOffset,
                backingScale: backingScale(screenIndex)
            )
            gnomelet.screenIndex = screenIndex
            host(gnomelet)
            gnomelets.append(gnomelet)
        }
    }

    private func cachedSprites(_ type: String) -> SpriteSet? {
        if let cached = spriteCache[type] { return cached }
        guard let loaded = SpriteSet.load(type) else { return nil }
        spriteCache[type] = loaded
        return loaded
    }

    private func host(_ gnomelet: Gnomelet) {
        overlays[gnomelet.screenIndex].contentView?.layer?.addSublayer(gnomelet.layer)
    }

    private func removeAllSprites() {
        gnomelets.forEach { $0.layer.removeFromSuperlayer() }
        gnomelets = []
    }

    // MARK: - Tick

    private func startTicking() {
        timer = Timer.scheduledTimer(withTimeInterval: Physics.tickInterval, repeats: true) { [weak self] _ in
            self?.tick()
        }
    }

    private func tick() {
        guard !overlays.isEmpty else { return }

        tickCount += 1
        // Re-read the Dock a couple of times a second — AX calls aren't free.
        if isWalkOnDockEnabled && tickCount % 10 == 0 {
            refreshDock()
        }

        CATransaction.begin()
        CATransaction.setDisableActions(true)
        for gnomelet in gnomelets {
            let bounds = overlays[gnomelet.screenIndex].frame.size
            let platforms = dockSimRects[gnomelet.screenIndex].map { [$0] } ?? []
            gnomelet.update(bounds: bounds, platforms: platforms)
        }
        CATransaction.commit()

        updatePointerCapture()
    }

    /// Overlays stay click-through except while the pointer is over a character
    /// (or a drag is in flight). Polled on the existing tick — cheap, and needs
    /// no event monitor or extra permission.
    private func updatePointerCapture() {
        guard isInteractionEnabled else { return }
        let mouse = NSEvent.mouseLocation
        for (index, overlay) in overlays.enumerated() {
            let local = CGPoint(x: mouse.x - overlay.frame.minX, y: mouse.y - overlay.frame.minY)
            let overCharacter = gnomelets.contains { gnomelet in
                gnomelet.screenIndex == index
                    // A few points of slack, since we only sample 20 times a second.
                    && gnomelet.layer.frame.insetBy(dx: -6, dy: -6).contains(local)
            }
            let capture = overCharacter || isDraggingGnomelet
            overlay.setPointerCapture(capture)

            if options.verbose, loggedCapture[index] != capture {
                loggedCapture[index] = capture
                let state = capture ? "CAPTURE (clicks hit the character)" : "pass-through"
                print("screen \(index): \(state)  cursor=(\(Int(mouse.x)), \(Int(mouse.y)))")
                fflush(stdout)
            }
        }
    }

    func setWalkOnDock(_ enabled: Bool) {
        Settings.walkOnDock = enabled
        guard enabled else {
            dockSimRects = [:]
            return
        }
        if DockTracker.hasPermission() {
            refreshDock()
        } else if Settings.askedDockPermission {
            // Already asked once; macOS won't show its prompt again, so send the
            // user where the switch actually lives.
            DockTracker.openAccessibilitySettings()
        } else {
            Settings.askedDockPermission = true
            DockTracker.requestPermission()
        }
    }

    /// Convert the Dock's AX rect (global, top-left) into each screen's sim
    /// coordinates (top-left within that screen, Y-down).
    private func refreshDock() {
        dockSimRects = [:]
        guard isWalkOnDockEnabled else { return logDock("walk-on-dock is off") }
        guard DockTracker.hasPermission() else {
            return logDock("NOT Accessibility-trusted — cannot read the Dock")
        }
        guard let axRect = DockTracker.dockRectGlobalTopLeft() else {
            return logDock("trusted, but found no Dock rect in the AX tree")
        }
        guard let primary = NSScreen.screens.first(where: { $0.frame.origin == .zero }) else {
            return logDock("no primary screen at origin")
        }

        // AX global (top-left) → Cocoa global (bottom-left).
        let cocoa = CGRect(
            x: axRect.minX,
            y: primary.frame.height - axRect.maxY,
            width: axRect.width,
            height: axRect.height
        )
        let center = CGPoint(x: cocoa.midX, y: cocoa.midY)

        for (index, screen) in NSScreen.screens.enumerated() where screen.frame.contains(center) {
            let top = screen.frame.maxY - cocoa.maxY + options.dockOffset
            dockSimRects[index] = CGRect(
                x: cocoa.minX - screen.frame.minX,
                y: top,
                width: cocoa.width,
                height: cocoa.height
            )
        }
        logDock("dock platform on screens \(dockSimRects.keys.sorted()) → \(dockSimRects)")
    }

    /// Log only when the message changes: refreshDock runs twice a second.
    private var lastDockLog: String {
        get { _lastDockLog }
        set { _lastDockLog = newValue }
    }

    private func logDock(_ message: String) {
        guard message != lastDockLog else { return }
        lastDockLog = message
        DockTracker.log.notice("\(message, privacy: .public)")
    }

    // MARK: - Screens

    private func buildOverlays() {
        overlays.forEach { $0.orderOut(nil) }
        overlays = NSScreen.screens.enumerated().map { index, screen in
            let overlay = OverlayWindow(screen: screen, interaction: self, screenIndex: index)
            overlay.setInteractionEnabled(isInteractionEnabled)
            return overlay
        }
        // Respect the hidden state — never force freshly-built overlays to the
        // front unconditionally, or a rebuild un-hides the gnomelets.
        applyOverlayVisibility()
    }

    func setInteractionEnabled(_ enabled: Bool) {
        Settings.allowInteraction = enabled
        overlays.forEach { $0.setInteractionEnabled(isInteractionEnabled) }
    }

    private func screensChanged() {
        buildOverlays()
        // Overlays (and their host layers) were recreated — re-home every
        // character, clamping any index that pointed at a now-gone screen.
        for gnomelet in gnomelets {
            if gnomelet.screenIndex >= overlays.count {
                gnomelet.screenIndex = 0
            }
            host(gnomelet)
        }
    }
}

// MARK: - Drag interaction

extension Manager: GnomeletInteractionHandler {
    func gnomelet(at point: CGPoint, screenIndex: Int) -> Gnomelet? {
        // Topmost first: later sublayers draw on top, so search in reverse.
        gnomelets.last { $0.screenIndex == screenIndex && $0.hitTest(point) }
    }

    func beginDrag(_ gnomelet: Gnomelet) {
        isDraggingGnomelet = true
        gnomelet.beginDrag()
    }

    func dragGnomelet(_ gnomelet: Gnomelet, to point: CGPoint, screenIndex: Int) {
        guard screenIndex < overlays.count else { return }
        let bounds = overlays[screenIndex].frame.size
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        gnomelet.dragTo(point: point, bounds: bounds)
        CATransaction.commit()
    }

    func endDrag(_ gnomelet: Gnomelet, velocity: CGVector, screenIndex: Int) {
        isDraggingGnomelet = false
        guard screenIndex < overlays.count else { return }
        gnomelet.endDrag(velocity: velocity, bounds: overlays[screenIndex].frame.size)
    }
}
