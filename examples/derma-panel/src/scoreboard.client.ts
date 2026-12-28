import { Addon, Client, Command, Hook } from "@weld/core"
import { Font, FontId } from "@weld/drawing"
import { DButton, DFrame, DLabel, DPanel, Panel, Ui, VirtualGrid, createTheme, dp } from "@weld/ui"

interface Row {
  id: number
  name: string
  role: string
  ping: number
}
const theme = createTheme()

function liveRows(): Row[] {
  const rows: Row[] = []
  for (const ply of player.GetAll()) {
    if (!ply.IsValid()) continue
    rows.push({ id: ply.UserID(), name: ply.Nick(), role: team.GetName(ply.Team()), ping: ply.Ping() })
  }
  return rows
}

function stressRows(): Row[] {
  const rows: Row[] = []
  for (let i = 1; i <= 128; i++)
    rows.push({ id: i, name: "Игрок #" + i, role: "Гражданин", ping: 20 + (i % 100) })
  return rows
}

function equalRows(a: readonly Row[], b: readonly Row[]) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].name !== b[i].name || a[i].role !== b[i].role || a[i].ping !== b[i].ping)
      return false
  }
  return true
}

@Client()
@Panel("DPanel")
export class ScoreRow extends DPanel {
  private nameLabel!: DLabel
  private roleLabel!: DLabel
  private pingLabel!: DLabel
  @Font("Roboto", 18, 500) body!: FontId

  init() {
    this.SetMouseInputEnabled(false)
    this.nameLabel = this.add(DLabel, { textColor: theme.text })
    this.roleLabel = this.add(DLabel, { textColor: theme.muted })
    this.pingLabel = this.add(DLabel, { textColor: theme.text })
    this.pingLabel.SetContentAlignment(6)
  }

  bind(row: Row) {
    this.nameLabel.SetText(row.name)
    this.roleLabel.SetText(row.role)
    this.pingLabel.SetText(row.ping + " ms")
  }

  layout(w: number, h: number) {
    const pad = dp(12)
    const mid = Math.floor(w * 0.53)
    const ping = Math.floor(w * 0.22)
    for (const label of [this.nameLabel, this.roleLabel, this.pingLabel]) label.SetFont(this.body)
    this.nameLabel.SetPos(pad, 0)
    this.nameLabel.SetSize(Math.max(0, mid - 2 * pad), h)
    this.roleLabel.SetPos(mid, 0)
    this.roleLabel.SetSize(Math.max(0, w - ping - mid - pad), h)
    this.pingLabel.SetPos(w - ping, 0)
    this.pingLabel.SetSize(Math.max(0, ping - pad), h)
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(theme.radius), 0, 0, w, h, theme.card)
  }
}

@Client()
@Panel("DPanel")
export class ScoreViewport extends DPanel {
  grid!: VirtualGrid<Row, ScoreRow>
  OnMouseWheeled(delta: number) {
    return this.grid?.wheel(delta) ?? false
  }
  think() {
    this.grid?.update()
  }
  paint() {}
}

@Client()
@Panel("DButton")
export class SortHeader extends DButton {
  @Font("Roboto", 18, 500) body!: FontId
  titleText = ""
  right = false
  direction = 0

  paint(w: number, h: number) {
    const arrow = this.direction === 0 ? "" : this.direction < 0 ? " ↓" : " ↑"
    const color = this.direction !== 0 || this.IsHovered() ? theme.text : theme.muted
    draw.SimpleText(
      this.titleText + arrow,
      this.body,
      this.right ? w - dp(12) : dp(12),
      h / 2,
      color,
      this.right ? 2 : 0,
      1,
    )
  }
}

/** Read-only example; never sends data or replaces the gamemode's scoreboard hook. */
@Client()
@Panel("DFrame")
export class Scoreboard extends DFrame {
  @Font("Roboto", 24, 700) heading!: FontId
  @Font("Roboto", 18, 500) body!: FontId
  private viewport!: ScoreViewport
  private rows: Row[] = []
  private next = 0
  private synthetic = false
  private sortBy: keyof Row = "id"
  private reverse = false
  private headers: SortHeader[] = []

  private sort(rows: Row[]) {
    const key = this.sortBy
    rows.sort((a, b) => {
      if (a[key] === b[key]) return a.id - b.id
      return a[key] < b[key] !== this.reverse ? -1 : 1
    })
    return rows
  }

  private order(key: keyof Row, header: SortHeader) {
    this.reverse = this.sortBy === key && !this.reverse
    this.sortBy = key
    for (const cell of this.headers) cell.direction = cell === header ? (this.reverse ? -1 : 1) : 0
    this.viewport.grid.setItems(this.sort(this.rows))
  }

  init() {
    this.title = ""
    this.draggable = false
    this.deleteOnClose = true
    const keys: (keyof Row)[] = ["name", "role", "ping"]
    const titles = ["Имя", "Команда", "Пинг"]
    for (const key of keys) {
      const title = titles[this.headers.length]
      const button = this.add(SortHeader, { text: "" })
      button.titleText = title
      button.right = key === "ping"
      button.onClick = () => this.order(key, button)
      this.headers.push(button)
    }
    this.viewport = this.add(ScoreViewport)
    this.viewport.grid = new VirtualGrid<Row, ScoreRow>(
      this.viewport,
      () => this.viewport.add(ScoreRow),
      (panel, row) => panel.bind(row),
    )
    this.resize()
  }

  load(synthetic: boolean) {
    this.synthetic = synthetic
    this.rows = this.sort(synthetic ? stressRows() : liveRows())
    this.viewport.grid.setItems(this.rows)
    this.next = SysTime() + 0.5
    this.MakePopup()
  }

  resize() {
    this.size = [dp(800), dp(520)]
    this.center()
    this.InvalidateLayout()
  }

  think() {
    super.think()
    const now = SysTime()
    if (this.synthetic || !this.IsVisible() || now < this.next) return
    this.next = now + 0.5
    const rows = this.sort(liveRows())
    if (equalRows(rows, this.rows)) return
    this.rows = rows
    this.InvalidateLayout()
    this.viewport.grid.setItems(rows, false)
  }

  layout(w: number, h: number) {
    super.layout(w, h)
    if (!this.viewport?.grid) return
    const pad = dp(20)
    const width = w - 2 * pad
    const height = h - dp(104)
    const content = width - (this.rows.length * dp(40) > height ? dp(16) + dp(4) : 0)
    const edges = [0, Math.floor(content * 0.53), content - Math.floor(content * 0.22), content]
    for (let i = 0; i < this.headers.length; i++) {
      this.headers[i].SetPos(pad + edges[i], dp(46))
      this.headers[i].SetSize(edges[i + 1] - edges[i], dp(32))
    }
    this.viewport.SetPos(pad, dp(80))
    this.viewport.SetSize(width, height)
    this.viewport.grid.layout(width, height, width, dp(36), dp(4), dp(16))
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(12), 0, 0, w, h, theme.background)
    draw.SimpleText(this.synthetic ? "Игроки — тест 128" : "Игроки", this.heading, dp(20), dp(20), theme.text)
    draw.SimpleText("Всего: " + this.rows.length, this.body, w - dp(65), dp(24), theme.muted, 2)
  }
}

@Client()
@Addon({ name: "Scoreboard preview" })
export class ScoreboardPreview {
  @Command("weld_scoreboard")
  live() {
    Ui.open(Scoreboard).load(false)
  }

  @Command("weld_scoreboard_stress")
  stress() {
    Ui.open(Scoreboard).load(true)
  }

  @Hook("OnScreenSizeChanged")
  resize() {
    Ui.find(Scoreboard)?.resize()
  }
}
