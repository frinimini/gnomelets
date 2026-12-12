import Foundation
import os

/// Locates the bundled sprite folders.
///
/// Deliberately avoids SwiftPM's `Bundle.module`, which looks for its resource
/// bundle at the *app bundle root* and otherwise falls back to a build path
/// hardcoded at compile time — then calls `fatalError` if neither exists. In a
/// packaged .app that meant resources were never found where they belong, and
/// the app silently read them out of the developer's .build directory instead:
/// fine on the build machine, an immediate crash on anyone else's.
enum Resources {
    static let log = Logger(subsystem: "com.gnomext.gnomelets", category: "resources")

    private static let bundleName = "Gnomelets_Gnomelets.bundle"

    /// The directory holding one subfolder per character, or nil if missing.
    static let imagesURL: URL? = {
        let fm = FileManager.default
        for candidate in candidates() {
            var isDirectory: ObjCBool = false
            if fm.fileExists(atPath: candidate.path, isDirectory: &isDirectory), isDirectory.boolValue {
                return candidate
            }
        }
        return nil
    }()

    private static func candidates() -> [URL] {
        var roots: [URL] = []

        // Packaged .app: Contents/Resources/images — the standard location.
        if let resources = Bundle.main.resourceURL {
            roots.append(resources)
            roots.append(resources.appendingPathComponent(bundleName, isDirectory: true))
        }
        // Where SwiftPM's own accessor expects its bundle to sit.
        roots.append(Bundle.main.bundleURL.appendingPathComponent(bundleName, isDirectory: true))
        // `swift run` / raw binary: the bundle sits beside the executable.
        if let executableDir = Bundle.main.executableURL?.deletingLastPathComponent() {
            roots.append(executableDir.appendingPathComponent(bundleName, isDirectory: true))
        }

        return roots.map { $0.appendingPathComponent("images", isDirectory: true) }
    }
}
