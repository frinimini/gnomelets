import AppKit

final class AppDelegate: NSObject, NSApplicationDelegate {
    private let options: LaunchOptions
    private let manager: Manager
    private var statusMenu: StatusMenu?
    private var watchdog: Timer?
    private var signalSources: [DispatchSourceSignal] = []

    init(options: LaunchOptions) {
        self.options = options
        self.manager = Manager(options: options)
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        manager.start()
        statusMenu = StatusMenu(manager: manager)
        startWatchdog()
        installSignalHandlers()
        DispatchQueue.main.async { [weak self] in
            self?.explainDockPermissionIfNeeded()
        }
    }

    /// Walking on the Dock needs Accessibility permission, which macOS only asks
    /// about in a bare dialog that never says why. Explain first, once — after
    /// that the menu item carries the hint and re-prompts when toggled.
    private func explainDockPermissionIfNeeded() {
        guard manager.isMissingDockPermission, !Settings.askedDockPermission else { return }
        Settings.askedDockPermission = true

        let alert = NSAlert()
        alert.messageText = "Let Gnomelets walk on your Dock?"
        // The alert is modal; put it up only once the app is fully launched so
        // it can take focus properly.
        alert.informativeText =
            "To stand on the Dock and jump onto it, Gnomelets needs to read where the "
            + "Dock is \u{2014} that requires Accessibility permission.\n\n"
            + "Turn on Gnomelets under Privacy & Security \u{203A} Accessibility. Without it "
            + "your companion still roams, but along the bottom of the screen rather than "
            + "on the Dock."
        alert.addButton(withTitle: "Open Settings")
        alert.addButton(withTitle: "Not Now")
        alert.alertStyle = .informational

        // An agent app has no windows to bring forward, so activate explicitly or
        // the alert can open behind whatever the user is doing.
        NSApp.activate(ignoringOtherApps: true)
        if alert.runModal() == .alertFirstButtonReturn {
            // Just the system prompt: it registers the app in the Accessibility
            // list and carries its own "Open System Settings" button. Opening the
            // pane as well put two windows up at once.
            DockTracker.requestPermission()
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        watchdog?.invalidate()
        watchdog = nil
        manager.stop()
    }

    /// `--timeout` safety net: a test run can't outlive its welcome, even if
    /// the menu-bar item is somehow unreachable.
    private func startWatchdog() {
        guard let timeout = options.timeout else { return }
        watchdog = Timer.scheduledTimer(withTimeInterval: timeout, repeats: false) { _ in
            NSApp.terminate(nil)
        }
    }

    /// Quit cleanly (saving state, tearing down overlays) on Ctrl-C or `kill`,
    /// which a bare NSApplication would otherwise drop on the floor.
    private func installSignalHandlers() {
        for sig in [SIGINT, SIGTERM] {
            // Ignore the default disposition so the dispatch source sees it.
            signal(sig, SIG_IGN)
            let source = DispatchSource.makeSignalSource(signal: sig, queue: .main)
            source.setEventHandler { NSApp.terminate(nil) }
            source.resume()
            signalSources.append(source)
        }
    }
}
