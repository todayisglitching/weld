import type { DCheckBox, GameColor, PanelDefinition } from "../core/index"
import { dp } from "./layout"
import type { Theme } from "./theme"

export type Icon = "check" | "plus" | "minus" | "close" | "next"

/** Vector glyphs for status and action buttons. Supply a separate label.
 * @client */
export function paintIcon(icon: Icon, x: number, y: number, size: number, color: GameColor) {
  const end = Math.floor(size)
  const half = Math.floor(end / 2)
  surface.SetDrawColor(color.r, color.g, color.b, color.a)
  if (icon === "check") {
    const bend = Math.floor(end / 3)
    surface.DrawLine(x, y + half, x + bend, y + end)
    surface.DrawLine(x + bend, y + end, x + end, y)
  } else if (icon === "close") {
    surface.DrawLine(x, y, x + end, y + end)
    surface.DrawLine(x, y + end, x + end, y)
  } else if (icon === "next") {
    surface.DrawLine(x, y, x + half, y + half)
    surface.DrawLine(x + half, y + half, x, y + end)
  } else {
    surface.DrawLine(x, y + half, x + end, y + half)
    if (icon === "plus") surface.DrawLine(x + half, y, x + half, y + end)
  }
}

/** Draw a static loading preview inside the supplied bounds. @client */
export function paintSkeleton(x: number, y: number, width: number, height: number, theme: Theme) {
  const radius = dp(theme.radius)
  const gap = Math.min(dp(12), Math.floor(width / 4))
  const square = Math.min(height, Math.floor(width / 3))
  const left = x + square + gap
  const rest = width - square - gap
  const line = Math.floor(height / 5)
  draw.RoundedBox(radius, x, y, square, square, theme.hover)
  draw.RoundedBox(radius, left, y + line, rest, line, theme.hover)
  draw.RoundedBox(radius, left, y + 3 * line, Math.floor(rest * 0.65), line, theme.hover)
}

/** Retain native checkbox focus, activation and OnChange. @client */
export function styleSwitch(control: DCheckBox, theme: Theme) {
  const panel = control as DCheckBox & PanelDefinition<DCheckBox>
  panel.Paint = function (this: DCheckBox, w: number, h: number) {
    const checked = this.__weld_GetChecked()
    const enabled = this.__weld_IsEnabled()
    const radius = Math.floor(h / 2)
    const inset = Math.max(1, Math.floor(h / 8))
    const color = enabled && checked ? theme.accent : theme.hover
    draw.RoundedBox(radius, 0, 0, w, h, color)
    const knob = Math.max(0, Math.min(w, h) - 2 * inset)
    draw.RoundedBox(
      radius,
      checked ? w - knob - inset : inset,
      inset,
      knob,
      knob,
      enabled ? theme.text : theme.muted,
    )
    if (enabled && this.__weld_HasFocus()) draw.RoundedBox(0, 0, h - 2, w, 2, theme.text)
  }
  return control
}
