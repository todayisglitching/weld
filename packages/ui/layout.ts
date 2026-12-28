import type { Panel } from "../core/index"

/** Reference pixels at 1920x1080 to physical Derma pixels, without font limits.
 * @client
 */
export function dp(value: number, userScale = 1): number {
  return Math.round(value * Math.min(ScrW() / 1920, ScrH() / 1080) * userScale)
}

/** Arrange existing children in physical pixels, returning the content height.
 * Call from PerformLayout. The caller owns scrolling and panel creation.
 * @client
 */
export function layoutGrid(
  children: readonly Panel[],
  width: number,
  minWidth: number,
  height: number,
  gap = 0,
  left = 0,
  top = 0,
): number {
  if (children.length === 0) return 0
  width = Math.max(0, Math.floor(width))
  minWidth = Math.max(1, Math.floor(minWidth))
  height = Math.max(0, Math.floor(height))
  gap = Math.max(0, Math.floor(gap))
  const columns = Math.min(children.length, Math.max(1, Math.floor((width + gap) / (minWidth + gap))))
  const stride = (width + gap) / columns
  for (let i = 0; i < children.length; i++) {
    const col = i % columns
    const x = Math.floor(col * stride)
    const right = col === columns - 1 ? width : Math.floor((col + 1) * stride) - gap
    children[i].SetPos(left + x, top + Math.floor(i / columns) * (height + gap))
    children[i].SetSize(right - x, height)
  }
  return Math.ceil(children.length / columns) * (height + gap) - gap
}

function layoutLine(
  children: readonly Panel[],
  width: number,
  height: number,
  gap: number,
  left: number,
  top: number,
  vertical: boolean,
) {
  const count = children.length
  if (!count) return
  const length = Math.max(0, Math.floor(vertical ? height : width))
  const cross = Math.max(0, Math.floor(vertical ? width : height))
  gap = Math.min(Math.max(0, Math.floor(gap)), Math.floor(length / Math.max(1, count - 1)))
  const stride = (length + gap) / count
  for (let i = 0; i < count; i++) {
    const start = Math.floor(i * stride)
    const end = i === count - 1 ? length : Math.floor((i + 1) * stride) - gap
    children[i].SetPos(left + (vertical ? 0 : start), top + (vertical ? start : 0))
    children[i].SetSize(vertical ? cross : end - start, vertical ? end - start : cross)
  }
}

/** Equal-width row in physical pixels. @client */
export function layoutRow(
  children: readonly Panel[],
  width: number,
  height: number,
  gap = 0,
  left = 0,
  top = 0,
) {
  layoutLine(children, width, height, gap, left, top, false)
}

/** Equal-height column in physical pixels. @client */
export function layoutColumn(
  children: readonly Panel[],
  width: number,
  height: number,
  gap = 0,
  left = 0,
  top = 0,
) {
  layoutLine(children, width, height, gap, left, top, true)
}
