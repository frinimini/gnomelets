import CoreGraphics
import Foundation

/// Ported from the original extension's utils.js.
enum State: String, Codable {
    case falling
    case walking
    case idle
    case jumping
    case dragging
}

enum Physics {
    static let tickInterval: TimeInterval = 0.05  // 50ms ≈ 20 FPS
    static let gravity: CGFloat = 2
    static let walkSpeed: CGFloat = 3
}

/// Defaults mirroring the GSettings schema.
enum Defaults {
    /// One cat out of the box — a single companion, not a crowd.
    static let selectedTypes = ["Kitten"]
    static let scale: CGFloat = 64        // target sprite height in points
    static let count = 1
    static let jumpPower = 20
    static let spawnOffset: CGFloat = 0
}
