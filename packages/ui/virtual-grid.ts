import type { Panel } from "../core/index"

interface ScrollBar extends Panel {
  SetUp(viewport: number, content: number): void
  GetScroll(): number
  SetScroll(offset: number): void
  OnMouseWheeled(delta: number): boolean
}

/** Fixed-height rows clipped by the host. The host owns the scrollbar and
 * pooled children. Call layout after resizing and update from Think.
 * @client
 */
export class VirtualGrid<T, P extends Panel> {
  private bar: ScrollBar
  private items: readonly T[] = []
  private pool: P[] = []
  private width = 0
  private height = 0
  private minimum = 1
  private cellHeight = 1
  private gap = 0
  private barWidth = 0
  private contentWidth = 0
  private columns = 1
  private limit = 0
  private offset = -1
  private first = -1
  private last = -1

  constructor(
    host: Panel,
    private create: (this: void) => P,
    private bind: (this: void, panel: P, item: T, index: number) => void,
  ) {
    const bar = vgui.Create<ScrollBar>("DVScrollBar", host)
    if (!bar) throw Error("Weld: cannot create DVScrollBar")
    this.bar = bar
  }

  /** Replace the collection. Live lists can retain their current scroll offset. */
  setItems(items: readonly T[], resetScroll = true) {
    this.items = items
    this.measure(resetScroll)
  }

  layout(width: number, height: number, minWidth: number, cellHeight: number, gap = 0, barWidth = 16) {
    width = Math.max(0, Math.floor(width))
    height = Math.max(0, Math.floor(height))
    minWidth = Math.max(1, Math.floor(minWidth))
    cellHeight = Math.max(1, Math.floor(cellHeight))
    gap = Math.max(0, Math.floor(gap))
    barWidth = Math.min(width, Math.max(1, Math.floor(barWidth)))
    if (
      this.width === width &&
      this.height === height &&
      this.minimum === minWidth &&
      this.cellHeight === cellHeight &&
      this.gap === gap &&
      this.barWidth === barWidth
    )
      return
    this.width = width
    this.height = height
    this.minimum = minWidth
    this.cellHeight = cellHeight
    this.gap = gap
    this.barWidth = barWidth
    this.measure(false)
  }

  private measure(reset: boolean) {
    const stride = this.cellHeight + this.gap
    const full = Math.max(1, Math.floor((this.width + this.gap) / (this.minimum + this.gap)))
    const scroll = Math.ceil(this.items.length / full) * stride - this.gap > this.height
    this.contentWidth = scroll ? Math.max(1, this.width - this.barWidth - this.gap) : this.width
    this.columns = Math.max(1, Math.floor((this.contentWidth + this.gap) / (this.minimum + this.gap)))
    const extent = Math.max(0, Math.ceil(this.items.length / this.columns) * stride - this.gap)
    this.limit = Math.max(0, extent - this.height)
    this.bar.SetPos(this.width - this.barWidth, 0)
    this.bar.SetSize(this.barWidth, this.height)
    this.bar.SetUp(Math.max(1, this.height), extent)
    this.bar.SetScroll(reset ? 0 : Math.min(this.limit, this.bar.GetScroll()))
    this.refresh()
  }

  wheel(delta: number) {
    if (this.limit === 0) return false
    const handled = this.bar.OnMouseWheeled(delta)
    this.update()
    return handled
  }

  /** Rebind after changing selection or item data in place. */
  refresh() {
    this.first = -1
    this.offset = -1
    this.update()
  }

  update() {
    const offset = Math.max(0, Math.min(this.limit, Math.floor(this.bar.GetScroll())))
    if (offset === this.offset) return
    const stride = this.cellHeight + this.gap
    const first = Math.floor(offset / stride) * this.columns
    const last =
      this.width > 0 && this.height > 0
        ? Math.min(this.items.length, Math.ceil((offset + this.height) / stride) * this.columns)
        : first
    const rebind = first !== this.first || last !== this.last
    const step = (this.contentWidth + this.gap) / this.columns
    for (let i = first; i < last; i++) {
      const slot = i - first
      if (slot === this.pool.length) this.pool.push(this.create())
      const panel = this.pool[slot]
      const column = i % this.columns
      const x = Math.floor(column * step)
      if (rebind) {
        this.bind(panel, this.items[i], i)
        const right =
          column === this.columns - 1 ? this.contentWidth : Math.floor((column + 1) * step) - this.gap
        panel.SetSize(right - x, this.cellHeight)
        panel.SetVisible(true)
      }
      panel.SetPos(x, Math.floor(i / this.columns) * stride - offset)
    }
    if (rebind) {
      for (let i = last - first; i < this.pool.length; i++) this.pool[i].SetVisible(false)
    }
    this.first = first
    this.last = last
    this.offset = offset
  }
}
