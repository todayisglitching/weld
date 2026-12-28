import type { DTextEntry, PanelDefinition } from "../core/index"
import { dp } from "./layout"
import type { Theme } from "./theme"

/** Style a native text entry once. Its original paint still handles text,
 * selection, caret and placeholder. Input, focus and callbacks are untouched.
 * @client */
export function styleInput(entry: DTextEntry, theme: Theme, font = "DermaDefault") {
  const panel = entry as DTextEntry & PanelDefinition<DTextEntry>
  const native = panel.Paint as ((this: void, panel: DTextEntry, w: number, h: number) => void) | undefined
  entry.SetFont(font)
  entry.SetTextColor(theme.text)
  entry.SetPlaceholderColor(theme.muted)
  entry.SetHighlightColor(theme.accent)
  entry.SetCursorColor(theme.text)
  entry.SetPaintBackground(false)
  panel.Paint = function (this: DTextEntry, w: number, h: number) {
    const focus = this.__weld_HasFocus() && this.__weld_IsEnabled()
    draw.RoundedBox(dp(theme.radius), 0, 0, w, h, focus ? theme.accent : theme.card)
    if (focus) draw.RoundedBox(dp(theme.radius), 2, 2, Math.max(0, w - 4), Math.max(0, h - 4), theme.card)
    native?.(this, w, h)
  }
  return entry
}
