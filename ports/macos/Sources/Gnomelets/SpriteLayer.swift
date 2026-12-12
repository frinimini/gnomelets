import AppKit

/// A CALayer that draws one animation frame with crisp pixel-art scaling and
/// horizontal mirroring for facing direction.
final class SpriteLayer: CALayer {
    private let spriteSet: SpriteSet
    private var currentFrame = -1
    private var facingRight = true

    /// On-screen size in points; width is derived from the sprite's aspect ratio.
    var displayHeight: CGFloat {
        didSet { resize() }
    }

    var displayWidth: CGFloat {
        displayHeight * (spriteSet.pixelWidth / spriteSet.pixelHeight)
    }

    /// Device pixels per point for the screen this sprite is drawn on.
    private let backingScale: CGFloat

    init(spriteSet: SpriteSet, displayHeight: CGFloat, backingScale: CGFloat) {
        self.spriteSet = spriteSet
        self.displayHeight = displayHeight
        self.backingScale = backingScale
        super.init()

        // Without this a CALayer renders at 1x and gets stretched on a Retina
        // display — the sprite looks soft however well the art is scaled.
        contentsScale = backingScale

        // Pixel art: never smooth when scaling up.
        magnificationFilter = .nearest
        minificationFilter = .nearest
        contentsGravity = .resize
        isOpaque = false

        resize()
        setFrame(4, facingRight: true) // idle
    }

    required init?(coder: NSCoder) { fatalError("not used") }

    /// Position by the bottom-center of the sprite (the character's "feet").
    /// Snapped to whole device pixels: at fractional offsets the compositor
    /// resamples the sprite and the pixel art turns fuzzy mid-stride.
    func place(footX: CGFloat, footY: CGFloat) {
        frame = CGRect(
            x: PixelScale.snap(footX - displayWidth / 2, backingScale: backingScale),
            y: PixelScale.snap(footY, backingScale: backingScale),
            width: displayWidth,
            height: displayHeight
        )
    }

    func setFrame(_ index: Int, facingRight: Bool) {
        if index == currentFrame && facingRight == self.facingRight { return }
        currentFrame = index
        self.facingRight = facingRight

        if spriteSet.frames.indices.contains(index) {
            contents = spriteSet.frames[index].cgImageForRendering()
        }

        // Mirror horizontally by flipping the layer on its X axis.
        transform = facingRight
            ? CATransform3DIdentity
            : CATransform3DMakeScale(-1, 1, 1)
    }

    private func resize() {
        bounds = CGRect(x: 0, y: 0, width: displayWidth, height: displayHeight)
    }
}

extension NSImage {
    func cgImageForRendering() -> CGImage? {
        var rect = CGRect(origin: .zero, size: size)
        return cgImage(forProposedRect: &rect, context: nil, hints: nil)
    }
}
