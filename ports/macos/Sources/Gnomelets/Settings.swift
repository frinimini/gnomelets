import AppKit

/// Thin wrapper over UserDefaults — the macOS counterpart to the GSettings
/// schema. Keys mirror the original where sensible.
struct Settings {
    private static let defaults = UserDefaults.standard

    private enum Key {
        static let count = "count"
        static let scale = "scale"
        static let jumpPower = "jump-power"
        static let spawnOffset = "spawn-offset"
        static let selectedTypes = "selected-types"
        static let hidden = "hidden"
        static let allowInteraction = "allow-interaction"
        static let walkOnDock = "walk-on-dock"
        static let askedDockPermission = "asked-dock-permission"
    }

    static func registerDefaults() {
        defaults.register(defaults: [
            Key.count: Defaults.count,
            Key.selectedTypes: Defaults.selectedTypes,
            Key.scale: Double(Defaults.scale),
            Key.jumpPower: Defaults.jumpPower,
            Key.spawnOffset: Double(Defaults.spawnOffset),
            Key.hidden: false,
            Key.allowInteraction: true,
            Key.walkOnDock: true,
        ])
    }

    static var allowInteraction: Bool {
        get { defaults.bool(forKey: Key.allowInteraction) }
        set { defaults.set(newValue, forKey: Key.allowInteraction) }
    }

    static var walkOnDock: Bool {
        get { defaults.bool(forKey: Key.walkOnDock) }
        set { defaults.set(newValue, forKey: Key.walkOnDock) }
    }

    /// Whether the first-launch Accessibility explanation has been shown.
    static var askedDockPermission: Bool {
        get { defaults.bool(forKey: Key.askedDockPermission) }
        set { defaults.set(newValue, forKey: Key.askedDockPermission) }
    }

    static var count: Int {
        get { defaults.integer(forKey: Key.count) }
        set { defaults.set(newValue, forKey: Key.count) }
    }

    static var scale: CGFloat {
        get { CGFloat(defaults.double(forKey: Key.scale)) }
        set { defaults.set(Double(newValue), forKey: Key.scale) }
    }

    static var jumpPower: Int {
        get { defaults.integer(forKey: Key.jumpPower) }
        set { defaults.set(newValue, forKey: Key.jumpPower) }
    }

    static var spawnOffset: CGFloat {
        get { CGFloat(defaults.double(forKey: Key.spawnOffset)) }
        set { defaults.set(Double(newValue), forKey: Key.spawnOffset) }
    }

    /// Empty means "all available types".
    static var selectedTypes: [String] {
        get { defaults.stringArray(forKey: Key.selectedTypes) ?? [] }
        set { defaults.set(newValue, forKey: Key.selectedTypes) }
    }

    static var hidden: Bool {
        get { defaults.bool(forKey: Key.hidden) }
        set { defaults.set(newValue, forKey: Key.hidden) }
    }
}
