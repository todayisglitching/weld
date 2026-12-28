import type { Panel } from "../core/index"

export interface FlexItem {
  panel: Panel
  basis?: number
  grow?: number
  cross?: number
}

export interface FlexOptions {
  width: number
  height: number
  left?: number
  top?: number
  gap?: number
  direction?: "row" | "column"
  align?: "start" | "center" | "end"
}

/** Integer physical pixels. Grow consumes spare space, oversized bases shrink
 * proportionally. Round cumulative edges to avoid losing pixels between cells.
 * @client */
export function layoutFlex(items: readonly FlexItem[], box: FlexOptions) {
  if (items.length === 0) return
  const vertical = box.direction === "column"
  const size = Math.max(0, Math.floor(vertical ? box.height : box.width))
  const across = Math.max(0, Math.floor(vertical ? box.width : box.height))
  const gaps = items.length - 1
  const gap = gaps > 0 ? Math.min(Math.floor(size / gaps), Math.max(0, Math.floor(box.gap ?? 0))) : 0
  const available = size - gaps * gap
  let basis = 0,
    weight = 0
  for (const cell of items) {
    basis += Math.max(0, cell.basis ?? 0)
    weight += Math.max(0, cell.grow ?? 0)
  }
  const ratio = basis > available ? available / basis : 1
  const unit = weight > 0 ? Math.max(0, available - basis) / weight : 0
  let edge = 0
  for (const cell of items) {
    const start = Math.round(edge)
    edge += Math.max(0, cell.basis ?? 0) * ratio + Math.max(0, cell.grow ?? 0) * unit
    const length = Math.round(edge) - start
    const cross = Math.min(across, Math.max(0, Math.floor(cell.cross ?? across)))
    const rest = across - cross
    const offset = box.align === "end" ? rest : box.align === "center" ? Math.floor(rest / 2) : 0
    cell.panel.SetPos(
      (box.left ?? 0) + (vertical ? offset : start),
      (box.top ?? 0) + (vertical ? start : offset),
    )
    cell.panel.SetSize(vertical ? cross : length, vertical ? length : cross)
    edge += gap
  }
}
