// Draws Cloudify's icon: the mark (one swell of a sound wave, as in
// src/ui/Mark.tsx) over the light from a cover, in two variants — «Ночь»
// (the dark room, the default) and «День» (paper). Writes the layers for the
// macOS 26 layered icon and finished pictures for everything else.
//
//   swift scripts/icon/render.swift <output folder>

import AppKit
import CoreGraphics

let size = 1024
let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "."
let space = CGColorSpace(name: CGColorSpace.displayP3)!

func canvas() -> CGContext {
  let ctx = CGContext(
    data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: space,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
  // Draw in the SVG's way: y grows downwards.
  ctx.translateBy(x: 0, y: CGFloat(size))
  ctx.scaleBy(x: 1, y: -1)
  return ctx
}

func save(_ image: CGImage, _ name: String) {
  let rep = NSBitmapImageRep(cgImage: image)
  let data = rep.representation(using: .png, properties: [:])!
  try! data.write(to: URL(fileURLWithPath: "\(out)/\(name)"))
}

func color(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
  CGColor(
    srgbRed: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255,
    blue: CGFloat(hex & 0xff) / 255, alpha: alpha)
}

// The cover light's default colours (src/styles/index.css).
let apricot: UInt32 = 0xff9d6b
let rose: UInt32 = 0xff4fa3
let periwinkle: UInt32 = 0x6b7bff

/// The mark's wave, centred, `scale` canvas pixels per unit of its 48-unit box.
func wave(scale s: CGFloat, centre: CGPoint = CGPoint(x: 512, y: 512)) -> CGPath {
  func at(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
    CGPoint(x: centre.x + (x - 23) * s, y: centre.y + (y - 22.5) * s)
  }
  let path = CGMutablePath()
  path.move(to: at(5, 27))
  path.addCurve(to: at(14, 18), control1: at(9.5, 27), control2: at(9.5, 18))
  path.addCurve(to: at(23, 33), control1: at(18.5, 18), control2: at(18.5, 33))
  path.addCurve(to: at(32, 12), control1: at(27.5, 33), control2: at(27.5, 12))
  path.addCurve(to: at(41, 27), control1: at(36.5, 12), control2: at(36.5, 27))
  return path
}

let waveScale: CGFloat = 15.5
let waveWidth: CGFloat = 5 * waveScale

func blob(_ ctx: CGContext, _ hex: UInt32, _ alpha: CGFloat, at centre: CGPoint, radius: CGFloat) {
  let gradient = CGGradient(
    colorsSpace: space, colors: [color(hex, alpha), color(hex, alpha * 0.45), color(hex, 0)] as CFArray,
    locations: [0, 0.5, 1])!
  ctx.drawRadialGradient(
    gradient, startCenter: centre, startRadius: 0, endCenter: centre, endRadius: radius, options: [])
}

/// The ground and its light, full bleed: the system cuts the icon's shape.
func background(night: Bool) -> CGImage {
  let ctx = canvas()
  let ground = CGGradient(
    colorsSpace: space,
    colors: (night ? [color(0x141418), color(0x060607)] : [color(0xfbfaf7), color(0xece8e0)]) as CFArray,
    locations: [0, 1])!
  ctx.drawLinearGradient(ground, start: CGPoint(x: 512, y: 0), end: CGPoint(x: 512, y: 1024), options: [])
  // The light: three soft hues in a band across the middle, like the ribbon.
  ctx.setBlendMode(night ? .screen : .multiply)
  let strength: CGFloat = night ? 0.9 : 0.42
  blob(ctx, apricot, strength, at: CGPoint(x: 250, y: 600), radius: 470)
  blob(ctx, rose, strength, at: CGPoint(x: 540, y: 520), radius: 430)
  blob(ctx, periwinkle, strength, at: CGPoint(x: 800, y: 440), radius: 470)
  if night {
    // The light fades towards the top and bottom edges, as the ribbon does.
    ctx.setBlendMode(.normal)
    let fade = CGGradient(
      colorsSpace: space,
      colors: [color(0x060607, 0.85), color(0x060607, 0), color(0x060607, 0), color(0x060607, 0.9)] as CFArray,
      locations: [0, 0.3, 0.7, 1])!
    ctx.drawLinearGradient(fade, start: CGPoint(x: 512, y: 0), end: CGPoint(x: 512, y: 1024), options: [])
  }
  return ctx.makeImage()!
}

/// The wave alone on a clear canvas: white for the night, the light's colours for the day.
func mark(night: Bool) -> CGImage {
  let ctx = canvas()
  ctx.addPath(wave(scale: waveScale))
  ctx.setLineWidth(waveWidth)
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)
  if night {
    ctx.setStrokeColor(color(0xffffff))
    ctx.strokePath()
  } else {
    ctx.replacePathWithStrokedPath()
    ctx.clip()
    let paint = CGGradient(
      colorsSpace: space, colors: [color(apricot), color(rose), color(periwinkle)] as CFArray,
      locations: [0, 0.5, 1])!
    ctx.drawLinearGradient(paint, start: CGPoint(x: 150, y: 512), end: CGPoint(x: 874, y: 512), options: [])
  }
  return ctx.makeImage()!
}

/// macOS's icon shape: a squircle (superellipse) inside the 1024 grid.
func squircle(in rect: CGRect, exponent n: CGFloat = 5) -> CGPath {
  let path = CGMutablePath()
  let a = rect.width / 2
  let b = rect.height / 2
  let centre = CGPoint(x: rect.midX, y: rect.midY)
  let steps = 720
  for i in 0...steps {
    let t = CGFloat(i) / CGFloat(steps) * 2 * .pi
    let c = cos(t)
    let s = sin(t)
    let x = centre.x + a * (c < 0 ? -1 : 1) * pow(abs(c), 2 / n)
    let y = centre.y + b * (s < 0 ? -1 : 1) * pow(abs(s), 2 / n)
    if i == 0 { path.move(to: CGPoint(x: x, y: y)) } else { path.addLine(to: CGPoint(x: x, y: y)) }
  }
  path.closeSubpath()
  return path
}

/// A finished picture: ground, light, mark, cut to `shape`, with the mac's drop shadow when asked.
func finished(night: Bool, body: CGRect, shadow: Bool) -> CGImage {
  let ctx = canvas()
  let shape = squircle(in: body)
  if shadow {
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: 12), blur: 28, color: color(0x000000, 0.32))
    ctx.addPath(shape)
    ctx.setFillColor(color(night ? 0x060607 : 0xece8e0))
    ctx.fillPath()
    ctx.restoreGState()
  }
  ctx.saveGState()
  ctx.addPath(shape)
  ctx.clip()
  let scale = body.width / 1024
  let rect = CGRect(x: body.minX, y: body.minY, width: 1024 * scale, height: 1024 * scale)
  // Images are drawn upright in a flipped context by flipping them back.
  for image in [background(night: night), mark(night: night)] {
    ctx.saveGState()
    ctx.translateBy(x: 0, y: rect.minY * 2 + rect.height)
    ctx.scaleBy(x: 1, y: -1)
    ctx.draw(image, in: rect)
    ctx.restoreGState()
  }
  // A thin light edge along the top, like glass catching the light.
  let edge = CGGradient(
    colorsSpace: space,
    colors: [color(0xffffff, night ? 0.22 : 0.7), color(0xffffff, 0)] as CFArray, locations: [0, 0.18])!
  ctx.addPath(shape)
  ctx.setLineWidth(5 * scale)
  ctx.replacePathWithStrokedPath()
  ctx.clip()
  ctx.drawLinearGradient(edge, start: CGPoint(x: 512, y: body.minY), end: CGPoint(x: 512, y: body.maxY), options: [])
  ctx.restoreGState()
  return ctx.makeImage()!
}

save(background(night: true), "night-background.png")
save(background(night: false), "day-background.png")
save(mark(night: true), "night-mark.png")
save(mark(night: false), "day-mark.png")
// The Dock's picture and older macOS: the 824-point body in the 1024 grid, with its shadow.
let macBody = CGRect(x: 100, y: 100, width: 824, height: 824)
save(finished(night: true, body: macBody, shadow: true), "night-mac.png")
save(finished(night: false, body: macBody, shadow: true), "day-mac.png")
// Windows and Linux: nearly the whole square.
save(finished(night: true, body: CGRect(x: 24, y: 24, width: 976, height: 976), shadow: false), "night-square.png")
print("rendered into \(out)")
