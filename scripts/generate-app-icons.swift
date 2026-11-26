#!/usr/bin/env swift
// Draws the Calorie Corner app mark (Brand guidelines v3 · 02 Logo: a Lime
// bitten-cookie smiley on a Violet tile) into every PNG the iOS and Android
// projects need. Run from the repo root:
//
//   swift scripts/generate-app-icons.swift
//
// Android 8+ uses the vector adaptive icon in res/drawable and
// res/mipmap-anydpi-v26 instead; keep its shapes in sync with this file.
// Geometry is in the mark's 40×40 units, the same as src/components/Logo.tsx.

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let violet = CGColor(srgbRed: 0x6D / 255, green: 0x4A / 255, blue: 0xFF / 255, alpha: 1)
let lime = CGColor(srgbRed: 0xC8 / 255, green: 0xF2 / 255, blue: 0x5A / 255, alpha: 1)
let ink = CGColor(srgbRed: 0x1C / 255, green: 0x15 / 255, blue: 0x34 / 255, alpha: 1)

enum Clip {
  case square      // full-bleed: the platform applies its own mask
  case roundedTile // the brand tile, r12 of 40
  case circle
}

/// Renders the mark with its 40-unit tile spanning `tile` px, centred on a
/// `canvas` px square. Opaque images have no alpha channel (iOS requires it).
func render(canvas: Int, tile: Double, clip: Clip, opaque: Bool) -> CGImage {
  let space = CGColorSpace(name: CGColorSpace.sRGB)!
  let alpha = opaque ? CGImageAlphaInfo.noneSkipLast : CGImageAlphaInfo.premultipliedLast
  let ctx = CGContext(
    data: nil, width: canvas, height: canvas, bitsPerComponent: 8, bytesPerRow: 0,
    space: space, bitmapInfo: alpha.rawValue)!
  ctx.interpolationQuality = .high
  ctx.setShouldAntialias(true)

  // Work in the mark's units with y pointing down, like the SVG.
  let offset = (Double(canvas) - tile) / 2
  ctx.translateBy(x: offset, y: Double(canvas) - offset)
  ctx.scaleBy(x: tile / 40, y: -tile / 40)

  let box = CGRect(x: 0, y: 0, width: 40, height: 40)
  ctx.saveGState()
  switch clip {
  case .square: ctx.clip(to: box)
  case .roundedTile:
    ctx.addPath(CGPath(roundedRect: box, cornerWidth: 12, cornerHeight: 12, transform: nil))
    ctx.clip()
  case .circle:
    ctx.addEllipse(in: box)
    ctx.clip()
  }
  ctx.setFillColor(violet)
  ctx.fill(box)
  ctx.restoreGState()

  // Cookie: SVG "M25.909 9.689A13 13 0 1 0 32.499 20.874A4.2 4.2 0 0 1
  // 31.257 15.595A5.6 5.6 0 0 1 25.909 9.689Z" — a r13 disc centred on
  // (19.5, 21) with a two-scallop bite (r4.2 at (35, 17.5), r5.6 at (31.5, 10)).
  // SVG sweep 0 = clockwise: true here (y points down, like the SVG).
  let cookie = CGMutablePath()
  cookie.move(to: CGPoint(x: 25.909, y: 9.689))
  cookie.addArc(
    center: CGPoint(x: 19.5, y: 21), radius: 13,
    startAngle: atan2(9.689 - 21, 25.909 - 19.5), endAngle: atan2(20.874 - 21, 32.499 - 19.5),
    clockwise: true)
  cookie.addArc(
    center: CGPoint(x: 35, y: 17.5), radius: 4.2,
    startAngle: atan2(20.874 - 17.5, 32.499 - 35), endAngle: atan2(15.595 - 17.5, 31.257 - 35),
    clockwise: false)
  cookie.addArc(
    center: CGPoint(x: 31.5, y: 10), radius: 5.6,
    startAngle: atan2(15.595 - 10, 31.257 - 31.5), endAngle: atan2(9.689 - 10, 25.909 - 31.5),
    clockwise: false)
  cookie.closeSubpath()
  ctx.addPath(cookie)
  ctx.setFillColor(lime)
  ctx.fillPath()

  // Face: eyes r1.9 at (14.6, 19.6) and (21.8, 19.6); smile
  // "M13.6 24.6 Q18.2 29 22.8 24.6", stroke 2.1, round caps.
  ctx.setFillColor(ink)
  ctx.fillEllipse(in: CGRect(x: 14.6 - 1.9, y: 19.6 - 1.9, width: 3.8, height: 3.8))
  ctx.fillEllipse(in: CGRect(x: 21.8 - 1.9, y: 19.6 - 1.9, width: 3.8, height: 3.8))
  let smile = CGMutablePath()
  smile.move(to: CGPoint(x: 13.6, y: 24.6))
  smile.addQuadCurve(to: CGPoint(x: 22.8, y: 24.6), control: CGPoint(x: 18.2, y: 29))
  ctx.addPath(smile)
  ctx.setStrokeColor(ink)
  ctx.setLineWidth(2.1)
  ctx.setLineCap(.round)
  ctx.strokePath()

  return ctx.makeImage()!
}

func write(_ image: CGImage, to path: String) {
  let url = URL(fileURLWithPath: path)
  try! FileManager.default.createDirectory(
    at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil)!
  CGImageDestinationAddImage(dest, image, nil)
  guard CGImageDestinationFinalize(dest) else { fatalError("Could not write \(path)") }
  print("wrote \(path) (\(image.width)px)")
}

let ios = "ios/CalorieCorner/Images.xcassets"
let res = "android/app/src/main/res"

// iOS app icon: one 1024 px full-bleed square; Xcode makes the other sizes.
write(render(canvas: 1024, tile: 1024, clip: .square, opaque: true),
      to: "\(ios)/AppIcon.appiconset/AppIcon-1024.png")

// iOS launch screen: the rounded tile at 96 pt.
for (scale, suffix) in [(1, ""), (2, "@2x"), (3, "@3x")] {
  let px = 96 * scale
  write(render(canvas: px, tile: Double(px), clip: .roundedTile, opaque: false),
        to: "\(ios)/LaunchLogo.imageset/LaunchLogo\(suffix).png")
}

// Android 7 and older (no adaptive icons): 48 dp icons with a 2 dp margin.
for (density, px) in [("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)] {
  let tile = Double(px) * 44 / 48
  write(render(canvas: px, tile: tile, clip: .roundedTile, opaque: false),
        to: "\(res)/mipmap-\(density)/ic_launcher.png")
  write(render(canvas: px, tile: tile, clip: .circle, opaque: false),
        to: "\(res)/mipmap-\(density)/ic_launcher_round.png")
}

// Google Play listing icon: 512 px full-bleed square (Play rounds the corners).
write(render(canvas: 512, tile: 512, clip: .square, opaque: true),
      to: "android/app/src/main/ic_launcher-playstore.png")
