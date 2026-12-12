import AppKit

/// A transparent, mostly click-through panel that floats above normal windows
/// and spans one screen. Gnomelets are drawn into its contentView.
///
/// A non-activating panel so that clicking a character (Phase 5 drag) never
/// pulls the app to the foreground or steals focus from other windows.
final class OverlayWindow: NSPanel {
    let host: GnomeletHostView

    init(screen: NSScreen, interaction: GnomeletInteractionHandler?, screenIndex: Int) {
        host = GnomeletHostView(frame: NSRect(origin: .zero, size: screen.frame.size))

        super.init(
            contentRect: screen.frame,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )

        isOpaque = false
        backgroundColor = .clear
        hasShadow = false
        isFloatingPanel = true
        becomesKeyOnlyIfNeeded = true

        // Above the Dock (level 20) so characters standing on it aren't
        // occluded, but below the menu bar / status items (25).
        level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.dockWindow)) + 1)

        // Show on every Space and stay put during fullscreen transitions.
        collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]

        setFrame(screen.frame, display: true)

        host.wantsLayer = true
        host.handler = interaction
        host.screenIndex = screenIndex
        contentView = host

        setInteractionEnabled(false)
    }

    /// Whether this overlay may ever capture clicks. Even when true it stays
    /// click-through until the pointer is actually over a character.
    private var interactionAllowed = false

    func setInteractionEnabled(_ enabled: Bool) {
        interactionAllowed = enabled
        // Default to letting everything through; Manager turns capture on for
        // the moment the pointer is over a character.
        ignoresMouseEvents = true
    }

    /// A window either takes mouse events or it doesn't — returning nil from
    /// hitTest does NOT forward the click to windows underneath, it swallows it.
    /// So the only safe way to be click-through except over a character is to
    /// flip ignoresMouseEvents as the pointer moves.
    func setPointerCapture(_ capture: Bool) {
        let shouldCapture = interactionAllowed && capture
        guard ignoresMouseEvents == shouldCapture else { return }
        ignoresMouseEvents = !shouldCapture
    }

    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}
