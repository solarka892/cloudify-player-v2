// The iPhone/iPad icon: the night ground and the wave as one square with no
// transparency and no rounding (iOS rounds it itself).
// Usage: swift ios.swift <background.png> <mark.png> <out.png>
import CoreGraphics
import ImageIO
import Foundation
import UniformTypeIdentifiers
func load(_ p: String) -> CGImage {
  let s = CGImageSourceCreateWithURL(URL(fileURLWithPath: p) as CFURL, nil)!
  return CGImageSourceCreateImageAtIndex(s, 0, nil)!
}
let a = CommandLine.arguments
let size = 1024
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0,
  space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
let r = CGRect(x: 0, y: 0, width: size, height: size)
ctx.draw(load(a[1]), in: r)
ctx.draw(load(a[2]), in: r)
let out = CGImageDestinationCreateWithURL(URL(fileURLWithPath: a[3]) as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(out, ctx.makeImage()!, nil)
CGImageDestinationFinalize(out)
