import type { Panel } from "../core/index"

/** @client */
export interface WrapItem {
  panel: Panel
  width: number
  height: number
}

/** Wrap fixed-size controls without allocating panels. Widths are clamped to
 * the available space. Returns the occupied height. @client */
export function layoutWrap(items: readonly WrapItem[], width: number, gap = 0, left = 0, top = 0): number {
  width = Math.max(0, Math.floor(width))
  gap = Math.max(0, Math.floor(gap))
  let x = 0,
    y = 0,
    row = 0
  for (const item of items) {
    const w = Math.max(0, Math.min(width, Math.floor(item.width)))
    const h = Math.max(0, Math.floor(item.height))
    if (x > 0 && x + w > width) {
      y += row + gap
      x = 0
      row = 0
    }
    item.panel.SetPos(left + x, top + y)
    item.panel.SetSize(w, h)
    x += w + gap
    row = Math.max(row, h)
  }
  return y + row
}
