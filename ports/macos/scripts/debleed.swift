// Fix white-halo fringing in the sprite PNGs.
//
// The sprites carry fully transparent pixels that still hold pure white — a
// leftover from the original background removal. Alpha 0 means invisible, but
// the app scales sprites down, and resampling mixes those hidden white pixels
// into the visible edge: a pale halo that only shows against a dark backdrop
// like the Dock.
//
// The fix ("alpha bleed"): keep every alpha value exactly as it is, but replace
// the colour of transparent pixels with the nearest opaque colour, spreading
// outwards. Bleeding then pulls in the sprite's own colour and disappears.
//
//   swiftc -O scripts/debleed.swift -o /tmp/debleed
//   /tmp/debleed Sources/Gnomelets/Resources/images/*/*.png
import AppKit

struct Pixel { var r: UInt8; var g: UInt8; var b: UInt8; var a: UInt8 }

func load(_ path: String) -> (pixels: [Pixel], width: Int, height: Int)? {
    guard let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let cg = CGImageSourceCreateImageAtIndex(src, 0, nil),
          let data = cg.dataProvider?.data as Data?
    else { return nil }
    let w = cg.width, h = cg.height, bpr = cg.bytesPerRow, bpp = cg.bitsPerPixel / 8
    guard bpp == 4 else { return nil }

    var out = [Pixel](repeating: Pixel(r: 0, g: 0, b: 0, a: 0), count: w * h)
    data.withUnsafeBytes { buf in
        for y in 0..<h {
            for x in 0..<w {
                let o = y * bpr + x * bpp
                guard o + 3 < buf.count else { continue }
                out[y * w + x] = Pixel(r: buf[o], g: buf[o + 1], b: buf[o + 2], a: buf[o + 3])
            }
        }
    }
    return (out, w, h)
}

/// Spread colour outwards from opaque pixels into transparent ones, one ring per
/// pass, until nothing transparent is left uncoloured. Alpha is never touched.
func bleed(_ pixels: inout [Pixel], _ w: Int, _ h: Int) -> Int {
    var known = pixels.map { $0.a > 0 }
    var changed = 0

    while true {
        var frontier: [(index: Int, r: Int, g: Int, b: Int)] = []
        for y in 0..<h {
            for x in 0..<w {
                let i = y * w + x
                if known[i] { continue }
                var r = 0, g = 0, b = 0, n = 0
                for dy in -1...1 {
                    for dx in -1...1 where !(dx == 0 && dy == 0) {
                        let nx = x + dx, ny = y + dy
                        guard nx >= 0, ny >= 0, nx < w, ny < h else { continue }
                        let j = ny * w + nx
                        guard known[j] else { continue }
                        r += Int(pixels[j].r); g += Int(pixels[j].g); b += Int(pixels[j].b); n += 1
                    }
                }
                if n > 0 { frontier.append((i, r / n, g / n, b / n)) }
            }
        }
        if frontier.isEmpty { break }
        for f in frontier {
            pixels[f.index].r = UInt8(f.r)
            pixels[f.index].g = UInt8(f.g)
            pixels[f.index].b = UInt8(f.b)
            known[f.index] = true
            changed += 1
        }
    }
    return changed
}

func save(_ pixels: [Pixel], _ w: Int, _ h: Int, to path: String) -> Bool {
    var bytes = [UInt8]()
    bytes.reserveCapacity(w * h * 4)
    for p in pixels { bytes.append(p.r); bytes.append(p.g); bytes.append(p.b); bytes.append(p.a) }

    // Unpremultiplied (.last) so the colour we just wrote into transparent
    // pixels survives the round trip — premultiplying would zero it again.
    guard let provider = CGDataProvider(data: Data(bytes) as CFData),
          let image = CGImage(width: w, height: h, bitsPerComponent: 8, bitsPerPixel: 32,
                              bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(),
                              bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue),
                              provider: provider, decode: nil, shouldInterpolate: false,
                              intent: .defaultIntent),
          let dest = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL,
                                                     "public.png" as CFString, 1, nil)
    else { return false }
    CGImageDestinationAddImage(dest, image, nil)
    return CGImageDestinationFinalize(dest)
}

var processed = 0, skipped = 0
for path in CommandLine.arguments.dropFirst() {
    guard var img = load(path) else {
        print("skip (unreadable or not 32-bit): \(path)"); skipped += 1; continue
    }
    let touched = bleed(&img.pixels, img.width, img.height)
    if touched == 0 { print("clean: \((path as NSString).lastPathComponent)"); continue }
    if save(img.pixels, img.width, img.height, to: path) {
        print("bled \(touched) transparent pixels: \((path as NSString).lastPathComponent)")
        processed += 1
    } else {
        print("FAILED to write \(path)"); skipped += 1
    }
}
print("\(processed) files rewritten, \(skipped) skipped")
