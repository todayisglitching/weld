import type { GameColor, MaterialHandle } from "../core/index"
import { raw } from "./raw"

const fonts: Record<string, string> = {}
const materials: Record<string, MaterialHandle> = {}

function font(key: string, family: string, size: number, weight = 500) {
  const id = __weldId + "." + key
  const cacheKey = key + "|" + family + "|" + Math.floor(size) + "|" + weight
  if (!fonts[cacheKey]) {
    surface.CreateFont(id, { font: family, size: Math.floor(size), weight, antialias: true })
    fonts[cacheKey] = id
  }
  return fonts[cacheKey]
}
function material(path: string) {
  if (!materials[path]) materials[path] = Material(path, "smooth")
  return materials[path]
}
function measure(text: string, font = "DermaDefault") {
  surface.SetFont(font)
  const [width, height] = surface.GetTextSize(text)
  return { width, height }
}
function tint(c: GameColor) {
  surface.SetDrawColor(c.r, c.g, c.b, c.a)
}
function rect(x: number, y: number, width: number, height: number, color: GameColor) {
  tint(color)
  surface.DrawRect(x, y, width, height)
}
function roundedBox(radius: number, x: number, y: number, width: number, height: number, color: GameColor) {
  draw.RoundedBox(radius, x, y, width, height, color)
}
function text(
  value: string,
  x: number,
  y: number,
  color: GameColor,
  font = "DermaDefault",
  align: 0 | 1 | 2 = 0,
) {
  draw.SimpleText(value, font, x, y, color, align, 0)
}
function line(x1: number, y1: number, x2: number, y2: number, color: GameColor) {
  tint(color)
  surface.DrawLine(x1, y1, x2, y2)
}
function texture(mat: MaterialHandle, x: number, y: number, width: number, height: number, color: GameColor) {
  tint(color)
  surface.SetMaterial(mat)
  surface.DrawTexturedRect(x, y, width, height)
}

type DrawStatics = {
  font: typeof font
  material: typeof material
  measure: typeof measure
  rect: typeof rect
  roundedBox: typeof roundedBox
  text: typeof text
  line: typeof line
  texture: typeof texture
}

const rawDraw = raw as unknown as DrawStatics
rawDraw.font = font
rawDraw.material = material
rawDraw.measure = measure
rawDraw.rect = rect
rawDraw.roundedBox = roundedBox
rawDraw.text = text
rawDraw.line = line
rawDraw.texture = texture

/**
 * Legacy immediate-mode helpers. The table is shared with `Ui.raw`, so
 * `ui.raw === Draw` and both names see the same functions.
 * @client
 */
export const Draw: DrawStatics = rawDraw
