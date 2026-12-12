import AppKit

/// What the host view needs from the Manager to run a drag.
protocol GnomeletInteractionHandler: AnyObject {
    func gnomelet(at point: CGPoint, screenIndex: Int) -> Gnomelet?
    func beginDrag(_ gnomelet: Gnomelet)
    func dragGnomelet(_ gnomelet: Gnomelet, to point: CGPoint, screenIndex: Int)
    /// velocity is in points-per-second, view coordinates (bottom-left, Y-up).
    func endDrag(_ gnomelet: Gnomelet, velocity: CGVector, screenIndex: Int)
}

/// Hosts the sprite layers and turns clicks-over-a-character into drags.
/// Its coordinate space (origin bottom-left) matches the sprite layer frames.
final class GnomeletHostView: NSView {
    weak var handler: GnomeletInteractionHandler?
    var screenIndex = 0

    private var dragged: Gnomelet?
    private var samples: [(point: CGPoint, time: TimeInterval)] = []

    // The panel fills the window at origin (0,0), so the point handed to
    // hitTest is already in this view's coordinates. Capture only when a
    // character is under it; otherwise return nil so the click falls through.
    override func hitTest(_ point: NSPoint) -> NSView? {
        guard handler?.gnomelet(at: point, screenIndex: screenIndex) != nil else {
            return nil
        }
        return self
    }

    override func mouseDown(with event: NSEvent) {
        let point = convert(event.locationInWindow, from: nil)
        guard let gnomelet = handler?.gnomelet(at: point, screenIndex: screenIndex) else {
            return
        }
        dragged = gnomelet
        samples = [(point, event.timestamp)]
        handler?.beginDrag(gnomelet)
    }

    override func mouseDragged(with event: NSEvent) {
        guard let gnomelet = dragged else { return }
        let point = convert(event.locationInWindow, from: nil)
        record(point, at: event.timestamp)
        handler?.dragGnomelet(gnomelet, to: point, screenIndex: screenIndex)
    }

    override func mouseUp(with event: NSEvent) {
        guard let gnomelet = dragged else { return }
        let point = convert(event.locationInWindow, from: nil)
        record(point, at: event.timestamp)
        handler?.endDrag(gnomelet, velocity: releaseVelocity(), screenIndex: screenIndex)
        dragged = nil
        samples = []
    }

    private func record(_ point: CGPoint, at time: TimeInterval) {
        samples.append((point, time))
        if samples.count > 5 {
            samples.removeFirst(samples.count - 5)
        }
    }

    /// Momentum from the last few samples: displacement over elapsed time.
    private func releaseVelocity() -> CGVector {
        guard let first = samples.first, let last = samples.last else { return .zero }
        let dt = last.time - first.time
        guard dt > 0.0001 else { return .zero }
        return CGVector(
            dx: (last.point.x - first.point.x) / dt,
            dy: (last.point.y - first.point.y) / dt
        )
    }
}
