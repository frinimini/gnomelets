import AppKit

/// The animation frames for one character type, loaded from the bundle.
///
/// Frame convention (from the original extension):
///   0–3 walk, 4 idle, 5 jump/fall, 6–7 optional drag.
struct SpriteSet {
    let typeName: String
    let frames: [NSImage]      // indexed 0...N, matching the PNG file names
    let pixelWidth: CGFloat
    let pixelHeight: CGFloat

    /// Character folders bundled under Resources/images (excludes loose files
    /// like icon.png).
    static func availableTypes() -> [String] {
        guard let base = Resources.imagesURL else {
            return []
        }
        let contents = (try? FileManager.default.contentsOfDirectory(
            at: base,
            includingPropertiesForKeys: [.isDirectoryKey]
        )) ?? []
        return contents
            .filter { (try? $0.resourceValues(forKeys: [.isDirectoryKey]))?.isDirectory == true }
            .map { $0.lastPathComponent }
            .sorted()
    }

    static func load(_ typeName: String) -> SpriteSet? {
        guard let base = Resources.imagesURL else { return nil }
        let folder = base.appendingPathComponent(typeName, isDirectory: true)

        var frames: [NSImage] = []
        var index = 0
        // Frames are consecutive from 0; stop at the first gap.
        while case let url = folder.appendingPathComponent("\(index).png"),
              FileManager.default.fileExists(atPath: url.path),
              let image = NSImage(contentsOf: url) {
            frames.append(image)
            index += 1
        }

        guard let first = frames.first else { return nil }
        let size = first.pixelSize ?? first.size
        return SpriteSet(
            typeName: typeName,
            frames: frames,
            pixelWidth: size.width,
            pixelHeight: size.height
        )
    }
}

private extension NSImage {
    /// The true pixel dimensions of the first bitmap representation, so scaling
    /// math is based on real pixels rather than point size.
    var pixelSize: CGSize? {
        guard let rep = representations.first as? NSBitmapImageRep else { return nil }
        return CGSize(width: rep.pixelsWide, height: rep.pixelsHigh)
    }
}
