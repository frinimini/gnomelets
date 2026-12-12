import AppKit
import ApplicationServices
import os

/// Reads the Dock's on-screen rectangle via the Accessibility API (Tier-2).
///
/// The Dock is the `com.apple.dock` process; its tile container is an AXList
/// whose position/size give the walkable rectangle. Requires the user to grant
/// Accessibility permission.
///
/// NOTE: the returned rect is in AX global coordinates (top-left origin, Y-down,
/// spanning all displays). Manager converts it to per-screen sim coordinates.
/// The multi-display conversion is unverified on-device — check it on a Mac.
enum DockTracker {
    /// Goes to the unified log, so state is inspectable with `log show` even when
    /// the app was launched by Finder and has nowhere to print.
    static let log = Logger(subsystem: "com.gnomext.gnomelets", category: "dock")

    static func hasPermission() -> Bool {
        AXIsProcessTrusted()
    }

    /// Prompt the user to grant Accessibility permission (opens System Settings).
    static func requestPermission() {
        let key = kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String
        _ = AXIsProcessTrustedWithOptions([key: true] as CFDictionary)
    }

    /// Open System Settings straight to Privacy & Security › Accessibility.
    static func openAccessibilitySettings() {
        let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility")
        guard let url else { return }
        NSWorkspace.shared.open(url)
    }

    static func dockRectGlobalTopLeft() -> CGRect? {
        guard let dockApp = NSRunningApplication
            .runningApplications(withBundleIdentifier: "com.apple.dock")
            .first
        else { return nil }

        let axApp = AXUIElementCreateApplication(dockApp.processIdentifier)

        var childrenRef: CFTypeRef?
        guard AXUIElementCopyAttributeValue(axApp, kAXChildrenAttribute as CFString, &childrenRef) == .success,
              let children = childrenRef as? [AXUIElement]
        else { return nil }

        // The dock tiles live in the first AXList child. Prefer the union of the
        // tiles themselves: the list's frame includes several points of padding
        // above the icons, which would leave a character standing on thin air.
        for child in children where role(of: child) == (kAXListRole as String) {
            let tiles = (attribute(child, kAXChildrenAttribute) as? [AXUIElement]) ?? []
            let rects = tiles.compactMap { frame(of: $0) }.filter { !$0.isEmpty }
            if let union = rects.dropFirst().reduce(rects.first, { $0?.union($1) }) {
                return union
            }
            return frame(of: child)
        }
        return nil
    }

    private static func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
        var out: CFTypeRef?
        guard AXUIElementCopyAttributeValue(element, name as CFString, &out) == .success else { return nil }
        return out
    }

    private static func role(of element: AXUIElement) -> String? {
        var roleRef: CFTypeRef?
        guard AXUIElementCopyAttributeValue(element, kAXRoleAttribute as CFString, &roleRef) == .success
        else { return nil }
        return roleRef as? String
    }

    private static func frame(of element: AXUIElement) -> CGRect? {
        var posRef: CFTypeRef?
        var sizeRef: CFTypeRef?
        guard AXUIElementCopyAttributeValue(element, kAXPositionAttribute as CFString, &posRef) == .success,
              AXUIElementCopyAttributeValue(element, kAXSizeAttribute as CFString, &sizeRef) == .success
        else { return nil }

        var point = CGPoint.zero
        var size = CGSize.zero
        AXValueGetValue(posRef as! AXValue, .cgPoint, &point)
        AXValueGetValue(sizeRef as! AXValue, .cgSize, &size)
        return CGRect(origin: point, size: size)
    }
}
