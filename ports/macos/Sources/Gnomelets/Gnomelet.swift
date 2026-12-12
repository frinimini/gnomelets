import AppKit

/// A single character. Physics is a near-verbatim port of the original
/// gnomelet.js update loop, run in the original's coordinate system:
/// origin top-left, Y increasing **downward**, within one screen.
///
/// The only conversion to macOS' bottom-left screen space happens in `render`.
/// Tier-1 scope: no window collision — characters walk on the screen floor.
final class Gnomelet {
    let layer: SpriteLayer

    /// Which screen's overlay currently hosts this character. Managed by Manager.
    var screenIndex = 0

    /// Which character folder this was built from.
    var typeName: String { spriteSet.typeName }

    private let spriteSet: SpriteSet
    private let displayHeight: CGFloat
    private var displayWidth: CGFloat {
        displayHeight * (spriteSet.pixelWidth / spriteSet.pixelHeight)
    }

    // Sim state (top-left, Y-down). (x, y) is the sprite's top-left corner.
    private var x: CGFloat = 0
    private var y: CGFloat = 0
    private var vx: CGFloat = 0
    private var vy: CGFloat = 0
    private var state: State = .falling
    private var facingRight = Bool.random()

    private var animationTimer = 0
    private var idleTimer: CGFloat = 0
    private var lastDragX: CGFloat = 0

    // Jump parameters derived from jump power (jumpVelocity is negative = up).
    private let jumpVelocity: CGFloat
    private let maxJumpHeight: CGFloat
    private let jumpReachX: CGFloat
    private let spawnOffset: CGFloat

    init(
        spriteSet: SpriteSet,
        bounds: CGSize,
        scale: CGFloat,
        jumpPower: Int,
        spawnOffset: CGFloat,
        backingScale: CGFloat
    ) {
        self.spriteSet = spriteSet
        self.displayHeight = scale
        let velocity = -abs(CGFloat(jumpPower))
        self.jumpVelocity = velocity
        self.maxJumpHeight = (velocity * velocity) / (2 * Physics.gravity)
        self.jumpReachX = (Physics.walkSpeed * 2) * abs(velocity / Physics.gravity)
        self.spawnOffset = spawnOffset
        self.layer = SpriteLayer(
            spriteSet: spriteSet,
            displayHeight: displayHeight,
            backingScale: backingScale
        )
        randomizeStartPos(bounds: bounds)
    }

    /// Restore from a saved snapshot instead of a random spawn.
    init(
        restoring snapshot: Snapshot,
        spriteSet: SpriteSet,
        scale: CGFloat,
        jumpPower: Int,
        spawnOffset: CGFloat,
        backingScale: CGFloat
    ) {
        self.spriteSet = spriteSet
        self.displayHeight = scale
        let velocity = -abs(CGFloat(jumpPower))
        self.jumpVelocity = velocity
        self.maxJumpHeight = (velocity * velocity) / (2 * Physics.gravity)
        self.jumpReachX = (Physics.walkSpeed * 2) * abs(velocity / Physics.gravity)
        self.spawnOffset = spawnOffset
        self.layer = SpriteLayer(
            spriteSet: spriteSet,
            displayHeight: displayHeight,
            backingScale: backingScale
        )

        x = snapshot.x
        y = snapshot.y
        vx = snapshot.vx
        vy = snapshot.vy
        state = snapshot.state
        facingRight = snapshot.facingRight
        screenIndex = snapshot.screenIndex
    }

    // MARK: - Persistence

    struct Snapshot: Codable {
        var type: String
        var x: CGFloat
        var y: CGFloat
        var vx: CGFloat
        var vy: CGFloat
        var state: State
        var facingRight: Bool
        var screenIndex: Int
    }

    func snapshot() -> Snapshot {
        Snapshot(
            type: spriteSet.typeName,
            x: x, y: y, vx: vx, vy: vy,
            state: state,
            facingRight: facingRight,
            screenIndex: screenIndex
        )
    }

    // MARK: - Main loop

    /// `platforms` are landable rects in sim coords (top-left, Y-down) — e.g.
    /// the Dock in Tier-2. Empty for Tier-1 (floor only).
    func update(bounds: CGSize, platforms: [CGRect] = []) {
        if state == .dragging {
            updateAnimation()
            return
        }

        if state == .falling || state == .jumping {
            vy += Physics.gravity
        }
        if state == .idle {
            vx = 0
        }

        let prevY = y
        x += vx
        y += vy
        if vx > 0 { facingRight = true } else if vx < 0 { facingRight = false }

        let floorY = bounds.height

        // Ceiling: don't let a jump fly off the top and vanish.
        if y < 0 {
            y = 0
            vy = 0
        }

        let feetY = y + displayHeight
        let feetX = x + displayWidth / 2
        let onFloorLevel = feetY >= floorY - 10

        if onFloorLevel {
            // Walk off one edge and reappear at the other — the screen wraps
            // around, so a character keeps its identity instead of respawning.
            if x > bounds.width {
                x = -displayWidth
            } else if x < -displayWidth {
                x = bounds.width
            }
        } else {
            // In the air (or on a raised platform): bounce off the side walls.
            let maxX = bounds.width - displayWidth
            if x < 0 {
                x = 0
                vx *= -1
            } else if x > maxX {
                x = maxX
                vx *= -1
            }
        }

        // Collision: land on a platform (Dock) first, then the screen floor.
        var onGround = false
        var landedPlatform: CGRect?
        if vy >= 0 {
            let prevFeetY = prevY + displayHeight
            for rect in platforms {
                let inHorizontal = feetX >= rect.minX && feetX <= rect.maxX
                let inVertical = feetY >= rect.minY && prevFeetY <= rect.minY + 25
                if inHorizontal && inVertical {
                    y = rect.minY - displayHeight
                    vy = 0
                    onGround = true
                    landedPlatform = rect
                    break
                }
            }
            if landedPlatform == nil && feetY >= floorY {
                y = floorY - displayHeight
                vy = 0
                onGround = true
            }
        }

        // State transitions.
        if onGround {
            if state == .falling || state == .jumping {
                vy = 0
                pickNewAction()
            }
        } else if state != .jumping {
            var jumped = false
            if state == .walking && Double.random(in: 0..<1) < 0.5 {
                performJump()
                jumped = true
            }
            if !jumped {
                state = .falling
            }
        }

        // Walking / idling behavior.
        if state == .walking {
            idleTimer = 0
            if Double.random(in: 0..<1) < 0.02 {
                state = .idle
                vx = 0
                idleTimer = CGFloat.random(in: 0..<1) * 60 + 20
            }
            if shouldJumpToPlatform(platforms, standingOn: landedPlatform, feetX: feetX, feetY: y + displayHeight),
               Double.random(in: 0..<1) < 0.25 {
                performJump()
            }
        } else if state == .idle {
            vx = 0
            idleTimer -= 1
            if idleTimer <= 0 {
                pickNewAction()
            }
        }

        updateAnimation()
        render(bounds: bounds)
    }

    /// "Jump only when useful" — is there a reachable platform overhead in the
    /// direction we're facing? Ported from gnomelet.js.
    private func shouldJumpToPlatform(_ platforms: [CGRect], standingOn: CGRect?, feetX: CGFloat, feetY: CGFloat) -> Bool {
        for rect in platforms where rect != standingOn {
            var minX = rect.minX
            var maxX = rect.maxX
            if feetX < rect.minX && facingRight {
                minX -= jumpReachX
            } else if feetX > rect.maxX && !facingRight {
                maxX += jumpReachX
            }
            guard feetX >= minX && feetX <= maxX else { continue }

            let dist = feetY - rect.minY
            if dist > 0 && dist <= maxJumpHeight && rect.minY - displayHeight >= 0 {
                return true
            }
        }
        return false
    }

    // MARK: - Dragging

    /// True if the given point (view/layer coords) is over this character.
    func hitTest(_ point: CGPoint) -> Bool {
        layer.frame.contains(point)
    }

    func beginDrag() {
        state = .dragging
        vx = 0
        vy = 0
    }

    /// Center the sprite on the cursor. `point` is in view coords (bottom-left).
    func dragTo(point: CGPoint, bounds: CGSize) {
        x = point.x - displayWidth / 2
        y = bounds.height - point.y - displayHeight / 2
        if point.x != lastDragX { facingRight = point.x > lastDragX }
        lastDragX = point.x
        render(bounds: bounds)
    }

    /// Release with throw momentum. `velocity` is points/second in view coords.
    func endDrag(velocity: CGVector, bounds: CGSize) {
        // View Y is up; sim Y is down — so invert dy. Convert per-second to
        // per-tick and clamp so a fast flick can't fling it absurdly far.
        let maxPerTick: CGFloat = 60
        let tick = CGFloat(Physics.tickInterval)
        vx = clamp(velocity.dx * tick, maxPerTick)
        vy = clamp(-velocity.dy * tick, maxPerTick)
        state = .falling
    }

    private func clamp(_ value: CGFloat, _ limit: CGFloat) -> CGFloat {
        min(max(value, -limit), limit)
    }

    // MARK: - Actions

    private func pickNewAction() {
        if Double.random(in: 0..<1) < 0.6 {
            state = .walking
            let dir: CGFloat = Bool.random() ? 1 : -1
            vx = dir * Physics.walkSpeed
        } else {
            state = .idle
            idleTimer = CGFloat.random(in: 0..<1) * 60 + 20
        }
    }

    private func performJump() {
        state = .jumping
        vy = jumpVelocity
        let dir: CGFloat = facingRight ? 1 : -1
        vx = dir * Physics.walkSpeed * 2
    }

    private func randomizeStartPos(bounds: CGSize) {
        x = (bounds.width - displayWidth) * CGFloat.random(in: 0..<1)
        y = spawnOffset
        vx = 0
        vy = 0
        state = .falling
    }

    // MARK: - Rendering

    private func updateAnimation() {
        animationTimer += 1
        var frameIndex = 0
        switch state {
        case .walking:
            let walkFrames = [0, 1, 2, 3]
            frameIndex = walkFrames[(animationTimer / 4) % walkFrames.count]
        case .idle:
            frameIndex = 4
        case .jumping, .falling:
            frameIndex = 5
        case .dragging:
            var dragFrames = [1, 3]
            if spriteSet.frames.count > 7 {
                dragFrames = [6, 7]
            }
            frameIndex = dragFrames[(animationTimer / 8) % dragFrames.count]
        }
        layer.setFrame(frameIndex, facingRight: facingRight)
    }

    /// Convert sim coords (top-left, Y-down) to the overlay layer's macOS
    /// coords (bottom-left, Y-up) and position the sprite by its feet.
    private func render(bounds: CGSize) {
        let footX = x + displayWidth / 2
        let footY = bounds.height - (y + displayHeight)
        layer.place(footX: footX, footY: footY)
    }
}
