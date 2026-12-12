import CoreGraphics
import Foundation

/// Command-line overrides for a single run. None of these are persisted — they
/// exist so a test launch can be made harmless and finite, leaving the user's
/// saved settings untouched.
///
///   --safe            never capture clicks this run (fully click-through)
///   --timeout <sec>   quit automatically after <sec> seconds
///   --count <n>       spawn exactly <n> characters
///   --dock            walk on the real Dock this run (needs Accessibility)
///   --dock-offset <p> lower the Dock standing line by <p> points (may be negative)
///   --verbose         log pointer-capture transitions to stdout
struct LaunchOptions {
    /// When true, force interaction off regardless of the saved setting.
    var safe = false
    /// Seconds until an automatic quit, or nil to run until told otherwise.
    var timeout: TimeInterval?
    /// Population override, or nil to use the saved count.
    var count: Int?
    /// When true, track the real Dock this run regardless of the saved setting.
    var dock = false
    /// Points to push the Dock standing line down by, for fine-tuning by eye.
    var dockOffset: CGFloat = 0
    /// Log pointer-capture changes, for verifying click pass-through.
    var verbose = false

    static func parse(_ arguments: [String] = CommandLine.arguments) -> LaunchOptions {
        var options = LaunchOptions()
        var index = 1  // skip the executable path

        while index < arguments.count {
            let argument = arguments[index]
            switch argument {
            case "--safe":
                options.safe = true
            case "--dock":
                options.dock = true
            case "--verbose":
                options.verbose = true
            case "--dock-offset":
                if index + 1 < arguments.count, let points = Double(arguments[index + 1]) {
                    options.dockOffset = CGFloat(points)
                    index += 1
                }
            case "--timeout":
                // Ignore a missing or unparsable value rather than dying — a bad
                // flag should not stop the app from launching.
                if index + 1 < arguments.count, let seconds = Double(arguments[index + 1]), seconds > 0 {
                    options.timeout = seconds
                    index += 1
                }
            case "--count":
                if index + 1 < arguments.count, let n = Int(arguments[index + 1]), n >= 0 {
                    options.count = n
                    index += 1
                }
            default:
                break
            }
            index += 1
        }
        return options
    }
}
