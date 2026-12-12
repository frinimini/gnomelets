import CoreGraphics

/// Keeps sprites on the device pixel grid when they are drawn.
///
/// Sizing is left to the configured value: quantising it to "crisp" heights
/// forced awkward jumps (Kitten could only be 25.7, 38.5, 77 or 154pt), which is
/// better solved by sizing the art itself correctly.
enum PixelScale {
    /// Round a point value to a whole device pixel, so sprites never straddle
    /// one. Walk speed is sub-pixel, so without this a sprite is resampled on
    /// almost every frame and the pixel art shimmers as it moves.
    static func snap(_ value: CGFloat, backingScale: CGFloat) -> CGFloat {
        guard backingScale > 0 else { return value }
        return (value * backingScale).rounded() / backingScale
    }
}
