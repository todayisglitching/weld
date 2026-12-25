import type { GameColor, MaterialHandle } from "../core/index"

const fonts: Record<string, string> = {}
const materials: Record<string, MaterialHandle> = {}

/** @client */
export namespace Draw {
  export function font(key: string, family: string, size: number, weight = 500) {
    const id = __forgeId + "." + key
    const cacheKey = key + "|" + family + "|" + Math.floor(size) + "|" + weight
    if (!fonts[cacheKey]) {
      surface.CreateFont(id, { font: family, size: Math.floor(size), weight, antialias: true })
      fonts[cacheKey] = id
    }
    return fonts[cacheKey]
  }
  export function material(path: string) {
    if (!materials[path]) materials[path] = Material(path, "smooth")
    return materials[path]
  }
  export function measure(text: string, font = "DermaDefault") {
    surface.SetFont(font)
    const [width, height] = surface.GetTextSize(text)
    return { width, height }
  }
  function tint(c: GameColor) { surface.SetDrawColor(c.r, c.g, c.b, c.a) }
  export function rect(x: number, y: number, width: number, height: number, color: GameColor) {
    tint(color)
    surface.DrawRect(x, y, width, height)
  }
  export function roundedBox(radius: number, x: number, y: number, width: number, height: number, color: GameColor) {
    draw.RoundedBox(radius, x, y, width, height, color)
  }
  export function text(value: string, x: number, y: number, color: GameColor, font = "DermaDefault", align: 0 | 1 | 2 = 0) {
    draw.SimpleText(value, font, x, y, color, align, 0)
  }
  export function line(x1: number, y1: number, x2: number, y2: number, color: GameColor) {
    tint(color)
    surface.DrawLine(x1, y1, x2, y2)
  }
  export function texture(mat: MaterialHandle, x: number, y: number, width: number, height: number, color: GameColor) {
    tint(color)
    surface.SetMaterial(mat)
    surface.DrawTexturedRect(x, y, width, height)
  }
}

/** @client */
export class Screen {
  static get width() { return ScrW() }
  static get height() { return ScrH() }
  static scale(pixels: number, width = 1920, height = 1080) {
    return pixels * Math.min(ScrW() / width, ScrH() / height)
  }
  static anchor(horizontal: 0 | 0.5 | 1, vertical: 0 | 0.5 | 1, dx = 0, dy = 0) {
    return { x: ScrW() * horizontal + dx, y: ScrH() * vertical + dy }
  }
  static smooth(from: number, to: number, speed = 10, dt = FrameTime()) {
    return from + (to - from) * (1 - Math.exp(-speed * dt))
  }
}
