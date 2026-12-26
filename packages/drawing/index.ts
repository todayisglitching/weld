import type { GameColor, MaterialHandle } from "../core/index"

const fonts: Record<string, string> = {}
const materials: Record<string, MaterialHandle> = {}

/** @client */
export namespace Draw {
  export function font(key: string, family: string, size: number, weight = 500) {
    const id = __weldId + "." + key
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

declare const WeldFontId: unique symbol

/**
 * A shared, read-only engine color. Literal `rgb(...)`/`rgba(...)` calls are
 * hoisted to module constants, so the value must not be mutated. Use `Color`
 * explicitly for a private mutable color.
 * @client
 */
export type ReadonlyColor = Readonly<GameColor>

/**
 * Opaque font identifier returned by `Fonts.get`. It is the name passed to
 * `surface.SetFont` and to `draw.SimpleText`.
 * @client
 */
export type FontId = string & { readonly [WeldFontId]: true }

/** @client */
export enum Anchor {
  TopLeft,
  Top,
  TopRight,
  Left,
  Center,
  Right,
  BottomLeft,
  Bottom,
  BottomRight,
}

/** @client */
export enum Align {
  Left = 0,
  Center = 1,
  Right = 2,
}

/**
 * Default HUD elements that `@HideHud` can hide. The compiler maps each name
 * to its engine element at compile time:
 *
 * `health` → `CHudHealth`, `armor` → `CHudBattery`, `ammo` → `CHudAmmo`,
 * `secondary_ammo` → `CHudSecondaryAmmo`, `crosshair` → `CHudCrosshair`,
 * `chat` → `CHudChat`, `weapon` → `CHudWeapon`,
 * `weapon_selection` → `CHudWeaponSelection`, `suit` → `CHudSuitPower`,
 * `damage` → `CHudDamageIndicator`, `history` → `CHudHistoryResource`,
 * `death_notice` → `CHudDeathNotice`, `menu` → `CHudMenu`,
 * `zoom` → `CHudZoom`, `vehicle` → `CHudVehicle`, `squad` → `CHudSquadStatus`,
 * `geiger` → `CHudGeiger`, `quickinfo` → `CHUDQuickInfo`,
 * `netgraph` → `NetGraph`, `fps` → `CFPSPanel`,
 * `voice` → `CHudVoiceStatus`, `voice_self` → `CHudVoiceSelfStatus`.
 * @client
 */
export type HudElement =
  | "health"
  | "armor"
  | "ammo"
  | "crosshair"
  | "chat"
  | "weapon"
  | "weapon_selection"
  | "suit"
  | "damage"
  | "history"
  | "death_notice"
  | "menu"
  | "zoom"
  | "vehicle"
  | "squad"
  | "geiger"
  | "secondary_ammo"
  | "quickinfo"
  | "netgraph"
  | "fps"
  | "voice"
  | "voice_self"

function noop(this: any): void {}

/**
 * Declare a HUD font field. The compiler assigns `self.field = Fonts.get(...)`
 * at startup and on `OnScreenSizeChanged`; the runtime decorator is a no-op
 * because Weld strips decorators.
 * @client
 */
export function Font(_family: string, _size: number, _weight?: number): PropertyDecorator {
  return noop
}

/**
 * Register a method as a `HUDPaint` (or `HUDPaintBackground`) handler. The
 * generated wrapper passes the local player and the singleton `Ui`.
 * @client
 */
export function HudPaint(_options?: { alive?: boolean; layer?: "paint" | "paintBackground" }): MethodDecorator {
  return noop
}

/**
 * Hide default HUD elements while the local player is alive. The compiler
 * generates one `HUDShouldDraw` handler for the mapped element names.
 * @client
 */
export function HideHud(..._elements: HudElement[]): ClassDecorator {
  return noop
}

interface WeldFontCache {
  cache: Record<string, FontId>
  count: number
}

declare const _G: {
  __weldFontCache?: WeldFontCache
  string: { byte(this: void, value: string, index: number): number }
}

const fontCache: WeldFontCache = _G.__weldFontCache ?? (_G.__weldFontCache = { cache: {}, count: 0 })
const REFERENCE_WIDTH = 1920
const REFERENCE_HEIGHT = 1080
let uiScale = 0
let uiOriginX = 0
let uiOriginY = 0
let uiSurface = false
let uiSurfaceWidth = 0
let uiSurfaceHeight = 0

function refreshUiViewport() {
  if (uiSurface) return
  uiScale = Math.min(ScrW() / REFERENCE_WIDTH, ScrH() / REFERENCE_HEIGHT)
  ui.width = ScrW() / uiScale
  ui.height = ScrH() / uiScale
}

function ensureUiScale() {
  if (uiScale === 0) refreshUiViewport()
}

function currentUiScale() {
  if (uiSurface) return 1
  ensureUiScale()
  return uiScale
}

/**
 * Internal compiler helper: enter/leave the surface-pixel space used by
 * `@Surface3D` paint methods. The drawing context keeps scale 1 and reports
 * the surface's pixel dimensions while inside.
 * @client
 */
export function beginSurfaceUi(width: number, height: number) {
  uiSurface = true
  uiSurfaceWidth = width
  uiSurfaceHeight = height
  ui.width = width
  ui.height = height
  uiOriginX = 0
  uiOriginY = 0
}

/** @client */
export function endSurfaceUi() {
  uiSurface = false
  uiOriginX = 0
  uiOriginY = 0
  refreshUiViewport()
}

/**
 * Internal compiler helper: refresh the reference-pixel scale and reset the
 * drawing origin. Wired by the compiler into `@HudPaint` wrappers and the
 * addon's `OnScreenSizeChanged` handler; user code normally does not call it.
 * @client
 */
export function resetUi() {
  if (!uiSurface) refreshUiViewport()
  uiOriginX = 0
  uiOriginY = 0
}

/**
 * Convert reference pixels to an even engine font size clamped to [8, 128].
 * The reference viewport is 1920x1080 and the scale is
 * `min(ScrW()/1920, ScrH()/1080)`. Rounding to even sizes keeps the number of
 * fonts created across resolution changes small.
 * @client
 */
export function px(n: number) {
  ensureUiScale()
  const rounded = Math.round(n * uiScale / 2) * 2
  return Math.max(8, Math.min(128, rounded))
}

function hexDigit(code: number) {
  if (code >= 48 && code <= 57) return code - 48
  if (code >= 65 && code <= 70) return code - 55
  if (code >= 97 && code <= 102) return code - 87
  return -1
}

function hexByte(hex: string, offset: number) {
  const high = hexDigit(_G.string.byte(hex, offset + 1))
  const low = hexDigit(_G.string.byte(hex, offset + 2))
  if (high < 0 || low < 0) return -1
  return high * 16 + low
}

function parseHexColor(hex: string): ReadonlyColor {
  if (_G.string.byte(hex, 1) !== 35) return Color(0, 0, 0, 0)
  if (hex.length === 4) {
    const r = hexDigit(_G.string.byte(hex, 2))
    const g = hexDigit(_G.string.byte(hex, 3))
    const b = hexDigit(_G.string.byte(hex, 4))
    if (r < 0 || g < 0 || b < 0) return Color(0, 0, 0, 0)
    return Color(r * 17, g * 17, b * 17, 255)
  }
  if (hex.length === 7 || hex.length === 9) {
    const r = hexByte(hex, 1)
    const g = hexByte(hex, 3)
    const b = hexByte(hex, 5)
    const a = hex.length === 9 ? hexByte(hex, 7) : 255
    if (r < 0 || g < 0 || b < 0 || a < 0) return Color(0, 0, 0, 0)
    return Color(r, g, b, a)
  }
  return Color(0, 0, 0, 0)
}

/**
 * Build a read-only color from red, green and blue channels. Literal calls
 * are hoisted by the compiler to module-level constants.
 * @client
 */
export function rgb(r: number, g: number, b: number): ReadonlyColor {
  return Color(r, g, b, 255)
}

/**
 * Build a read-only color from channels or a `#rgb`, `#rrggbb` or
 * `#rrggbbaa` string. Literal calls are hoisted by the compiler to
 * module-level constants; other calls allocate a `Color` at runtime.
 * @client
 */
export function rgba(r: number, g: number, b: number, a?: number): ReadonlyColor
/** @client */
export function rgba(hex: string): ReadonlyColor
/** @client */
export function rgba(r: number | string, g?: number, b?: number, a?: number): ReadonlyColor {
  if (typeof r === "string") return parseHexColor(r)
  return Color(r, g ?? 0, b ?? 0, a ?? 255)
}

/**
 * Shared font cache. Keys are `family|px|weight`; the cache and created-font
 * counter live in a private `_G` table so every Weld addon in the Lua state
 * reuses the same engine fonts. Fonts are never freed by the engine.
 * @client
 */
export namespace Fonts {
  export function get(family: string, sizePx: number, weight = 500): FontId {
    const size = Math.floor(sizePx)
    const key = family + "|" + size + "|" + weight
    if (!fontCache.cache[key]) {
      const id = (__weldId + ".font." + family + "." + size + "." + weight) as FontId
      surface.CreateFont(id, { font: family, size, weight, antialias: true })
      fontCache.cache[key] = id
      fontCache.count = fontCache.count + 1
    }
    return fontCache.cache[key]
  }
  export function count(): number {
    return fontCache.count
  }
}

/**
 * Drawing context passed to `@HudPaint` methods. Coordinates and sizes are
 * reference pixels for a 1920x1080 viewport; the runtime applies one scale
 * factor. `at` sets the origin for subsequent calls; `raw` is the existing
 * `Draw` namespace in real pixels.
 * @client
 */
export interface Ui {
  readonly width: number
  readonly height: number
  at(anchor: Anchor, dx?: number, dy?: number): void
  box(x: number, y: number, width: number, height: number, color: ReadonlyColor, radius?: number): void
  line(x1: number, y1: number, x2: number, y2: number, color: ReadonlyColor): void
  image(material: MaterialHandle, x: number, y: number, width: number, height: number, color?: ReadonlyColor): void
  text(value: string, x: number, y: number, color: ReadonlyColor, font: FontId, align?: Align): void
  bar(x: number, y: number, width: number, height: number, fraction: number, foreground: ReadonlyColor, background: ReadonlyColor): void
  textWidth(value: string, font: FontId): number
  textHeight(font: FontId): number
  smooth(from: number, to: number, speed?: number): number
  readonly raw: typeof Draw
}

const ui = {
  width: 0,
  height: 0,
  at(anchor: Anchor, dx = 0, dy = 0) {
    ensureUiScale()
    const width = ui.width
    const height = ui.height
    let x = 0
    let y = 0
    switch (anchor) {
      case Anchor.Top: x = width / 2; break
      case Anchor.TopRight: x = width; break
      case Anchor.Left: y = height / 2; break
      case Anchor.Center: x = width / 2; y = height / 2; break
      case Anchor.Right: x = width; y = height / 2; break
      case Anchor.BottomLeft: y = height; break
      case Anchor.Bottom: x = width / 2; y = height; break
      case Anchor.BottomRight: x = width; y = height; break
      default: break
    }
    uiOriginX = x + dx
    uiOriginY = y + dy
  },
  box(x: number, y: number, width: number, height: number, color: ReadonlyColor, radius?: number) {
    const s = currentUiScale()
    const sx = (uiOriginX + x) * s
    const sy = (uiOriginY + y) * s
    const sw = width * s
    const sh = height * s
    if (radius === undefined) {
      surface.SetDrawColor(color.r, color.g, color.b, color.a)
      surface.DrawRect(sx, sy, sw, sh)
    } else {
      draw.RoundedBox(radius * s, sx, sy, sw, sh, color)
    }
  },
  line(x1: number, y1: number, x2: number, y2: number, color: ReadonlyColor) {
    const s = currentUiScale()
    surface.SetDrawColor(color.r, color.g, color.b, color.a)
    surface.DrawLine((uiOriginX + x1) * s, (uiOriginY + y1) * s, (uiOriginX + x2) * s, (uiOriginY + y2) * s)
  },
  image(material: MaterialHandle, x: number, y: number, width: number, height: number, color?: ReadonlyColor) {
    const s = currentUiScale()
    if (color) surface.SetDrawColor(color.r, color.g, color.b, color.a)
    else surface.SetDrawColor(255, 255, 255, 255)
    surface.SetMaterial(material)
    surface.DrawTexturedRect((uiOriginX + x) * s, (uiOriginY + y) * s, width * s, height * s)
  },
  text(value: string, x: number, y: number, color: ReadonlyColor, font: FontId, align: Align = Align.Left) {
    const s = currentUiScale()
    draw.SimpleText(value, font, (uiOriginX + x) * s, (uiOriginY + y) * s, color, align, 0)
  },
  bar(x: number, y: number, width: number, height: number, fraction: number, foreground: ReadonlyColor, background: ReadonlyColor) {
    const s = currentUiScale()
    const sx = (uiOriginX + x) * s
    const sy = (uiOriginY + y) * s
    const sw = width * s
    const sh = height * s
    surface.SetDrawColor(background.r, background.g, background.b, background.a)
    surface.DrawRect(sx, sy, sw, sh)
    const clamped = fraction < 0 ? 0 : fraction > 1 ? 1 : fraction
    if (clamped > 0) {
      surface.SetDrawColor(foreground.r, foreground.g, foreground.b, foreground.a)
      surface.DrawRect(sx, sy, sw * clamped, sh)
    }
  },
  textWidth(value: string, font: FontId) {
    const s = currentUiScale()
    surface.SetFont(font)
    const [width] = surface.GetTextSize(value)
    return width / s
  },
  textHeight(font: FontId) {
    const s = currentUiScale()
    surface.SetFont(font)
    const [, height] = surface.GetTextSize(" ")
    return height / s
  },
  smooth(from: number, to: number, speed = 10) {
    return from + (to - from) * (1 - Math.exp(-speed * FrameTime()))
  },
  raw: Draw,
}

refreshUiViewport()

/** Singleton `Ui` value passed to generated `@HudPaint` handlers. @client */
export const Ui: Ui = ui
