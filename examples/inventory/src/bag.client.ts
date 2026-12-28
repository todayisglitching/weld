import { Addon, Client, Command, Hook } from "@weld/core"
import { Font, type FontId } from "@weld/drawing"
import {
  DPanel,
  VirtualGrid,
  layoutFlex,
  actionMenu,
  type MenuAction,
  DButton,
  DFrame,
  DModelPanel,
  DragGroup,
  Panel,
  Toast,
  Ui,
  confirmDialog,
  createTheme,
  dp,
  layoutGrid,
  styleButton,
  paintCard,
} from "@weld/ui"
import {
  Apply,
  jobs,
  OpenMenu,
  payPeriod,
  Payroll,
  Buy,
  capacity,
  Move,
  names,
  Patch,
  prices,
  Snapshot,
  Sync,
  Unavailable,
} from "./protocol"

const theme = createTheme()
const empty = Color(24, 28, 35)
const accents = [
  empty,
  Color(246, 122, 122),
  Color(107, 181, 255),
  Color(102, 225, 190),
  Color(255, 201, 108),
  Color(198, 155, 250),
  Color(171, 201, 146),
]
let serial = 0

@Client()
@Panel("DButton")
export class Slot extends DButton {
  @Font("Roboto", 15, 600) face!: FontId
  @Font("Roboto", 13, 500) small!: FontId
  index = 0
  number = ""
  item = 0
  selected = false

  bind(item: number) {
    this.item = item
    this.SetTooltip(item === 0 ? "Свободный слот " + this.number : names[item] + " · Перетащите или выберите")
  }

  paint(w: number, h: number) {
    const color = this.selected
      ? theme.accent
      : this.IsHovered()
        ? theme.hover
        : this.item !== 0
          ? theme.card
          : empty
    draw.RoundedBox(dp(7), 0, 0, w, h, color)
    draw.SimpleText(this.number, this.small, dp(7), dp(4), this.selected ? theme.text : theme.muted)
    if (this.item === 0) return
    draw.RoundedBox(dp(3), w - dp(18), dp(8), dp(10), dp(10), accents[this.item])
    draw.SimpleText(names[this.item], this.face, w / 2, h - dp(19), theme.text, 1, 1)
  }
}

@Client()
@Panel("DButton")
export class JobCard extends DButton {
  @Font("Roboto", 23, 700) nameFont!: FontId
  @Font("Roboto", 17, 500) infoFont!: FontId
  jobId = 0
  chosen = false
  current = false

  paint(w: number, h: number) {
    const job = jobs[this.jobId]
    paintCard(this, w, h, theme, this.chosen, 10)
    draw.SimpleText(job.name, this.nameFont, dp(20), dp(18), theme.text)
    if (this.current) draw.SimpleText("Вы здесь", this.infoFont, w - dp(20), dp(22), theme.text, 2)
    draw.SimpleText(
      job.salary > 0 ? "+" + job.salary + " ₽ / мин" : "Без зарплаты",
      this.infoFont,
      dp(20),
      dp(56),
      this.chosen ? theme.text : theme.muted,
    )
  }
}

@Client()
@Panel("DPanel")
export class JobList extends DPanel {
  grid!: VirtualGrid<number, JobCard>
  OnMouseWheeled(delta: number) {
    return this.grid?.wheel(delta) ?? false
  }
  think() {
    this.grid?.update()
  }
  paint() {}
}

@Client()
@Panel("DFrame")
export class Inventory extends DFrame {
  @Font("Roboto", 28, 700) titleFace!: FontId
  @Font("Roboto", 18, 500) body!: FontId
  private cells: Slot[] = []
  private list!: JobList
  private model?: DModelPanel
  private modelJob = -1
  private applyButton!: DButton
  private inventoryTab!: DButton
  private jobsTab!: DButton
  showingJobs = false
  private currentJob = 0
  private previewJob = 0
  private applying = false
  private refreshButton!: DButton
  private dialog?: DFrame
  private toast = new Toast(theme)
  private wallet = 0
  private buying = false
  private shopButton!: DButton
  private version = 0
  private pending = 0
  private deadline = 0
  private ready = false
  private selected = -1
  private hint = ""

  init() {
    this.title = ""
    this.deleteOnClose = true
    const group = new DragGroup<Slot>("inventory", (source, target) =>
      this.propose(source.index, target.index),
    )
    for (let i = 0; i < capacity; i++) {
      const index = i
      const cell = this.add(Slot, { text: "", onClick: () => this.click(index) })
      cell.DoRightClick = () => this.context(index)
      cell.index = i
      cell.number = String(i + 1)
      cell.bind(0)
      group.attach(cell)
      this.cells.push(cell)
    }
    this.refreshButton = this.add(DButton, { text: "Обновить", onClick: () => this.sync() })
    styleButton(this.refreshButton, theme, () => this.body)
    this.shopButton = this.add(DButton, { text: "Магазин", onClick: () => this.shop(this.freeSlot()) })
    styleButton(this.shopButton, theme, () => this.body)
    this.inventoryTab = this.add(DButton, { text: "Инвентарь", onClick: () => this.section(false) })
    this.jobsTab = this.add(DButton, { text: "Профессии", onClick: () => this.section(true) })
    this.applyButton = this.add(DButton, { text: "Сменить профессию", onClick: () => this.apply() })
    for (const button of [this.inventoryTab, this.jobsTab, this.applyButton])
      styleButton(button, theme, () => this.body)
    this.list = this.add(JobList)
    this.list.grid = new VirtualGrid<number, JobCard>(
      this.list,
      () => {
        const card = this.list.add(JobCard, { text: "" })
        card.onClick = () => this.preview(card.jobId)
        return card
      },
      (card, id) => {
        card.jobId = id
        card.chosen = id === this.previewJob
        card.current = id === this.currentJob
      },
    )
    this.list.grid.setItems(jobs.map((_, id) => id))
    this.section(false)
    this.resize()
    this.MakePopup()
  }

  resize() {
    if (this.dialog?.IsValid()) this.dialog.Remove()
    this.dialog = undefined
    this.SetSize(dp(900), dp(830))
    this.center()
    this.InvalidateLayout()
  }

  layout(w: number, h: number) {
    super.layout(w, h)
    if (!this.applyButton) return
    layoutFlex(
      [
        { panel: this.inventoryTab, grow: 1 },
        { panel: this.jobsTab, grow: 1 },
      ],
      { left: dp(212), top: dp(23), width: dp(306), height: dp(42), gap: dp(10) },
    )
    if (this.list?.grid && this.showingJobs) {
      const width = dp(360),
        height = dp(508)
      this.list.SetPos(dp(24), dp(142))
      this.list.SetSize(width, height)
      this.list.grid.layout(width, height, width, dp(96), dp(12), dp(16))
    }
    this.applyButton.SetSize(dp(360), dp(52))
    this.applyButton.SetPos(dp(24), dp(674))
    if (this.model) {
      this.model.SetSize(dp(460), dp(510))
      this.model.SetPos(dp(410), dp(116))
    }
    this.shopButton.SetSize(dp(144), dp(40))
    this.shopButton.SetPos(w - dp(324), h - dp(62))
    const width = w - dp(48)
    const gap = dp(6)
    const cellWidth = Math.floor((width + gap) / 10) - gap
    layoutGrid(this.cells, width, cellWidth, dp(60), gap, dp(24), dp(90))
    this.refreshButton.SetSize(dp(144), dp(40))
    this.refreshButton.SetPos(w - dp(168), h - dp(62))
  }

  section(showJobs: boolean) {
    if (this.dialog?.IsValid()) return
    this.choose(-1)
    this.showingJobs = showJobs
    for (const cell of this.cells) cell.SetVisible(!showJobs)
    this.list.SetVisible(showJobs)
    this.applyButton.SetVisible(showJobs)
    this.inventoryTab.SetEnabled(showJobs)
    this.jobsTab.SetEnabled(!showJobs)
    if (showJobs) {
      if (!this.model) {
        this.modelJob = -1
        this.model = this.add(DModelPanel)
        this.model.SetFOV(40)
        this.model.SetCamPos(Vector(114, 0, 40))
        this.model.SetLookAt(Vector(0, 0, 36))
        this.model.SetMouseInputEnabled(false)
      }
      this.preview(this.currentJob)
    } else if (this.model) {
      this.model.Remove()
      this.model = undefined
    }
    this.InvalidateLayout()
  }

  private preview(id: number) {
    if (!this.model) return
    if (this.modelJob !== id) {
      this.model.SetModel(jobs[id].model)
      this.modelJob = id
    }
    this.previewJob = id
    this.list.grid.refresh()
    this.applyButton.SetEnabled(this.ready && this.pending === 0 && id !== this.currentJob)
  }

  private apply() {
    const work = this.previewJob
    if (
      !this.showingJobs ||
      !this.ready ||
      this.pending !== 0 ||
      this.dialog?.IsValid() ||
      work === this.currentJob
    )
      return
    const version = this.version
    this.dialog = confirmDialog(this, {
      title: "Новая профессия · " + jobs[work].name,
      message:
        work === 0
          ? "Зарплата больше не начисляется"
          : "+" + jobs[work].salary + " ₽ каждые " + payPeriod + " сек.",
      accept: "Подтвердить",
      cancel: "Отмена",
      font: this.body,
      theme,
      onAccept: () => {
        if (!this.ready || this.version !== version || this.pending !== 0) return
        this.applying = true
        Apply.sendToServer({ ticket: this.begin(), version, work })
      },
    })
  }

  payday(version: number, wallet: number) {
    if (!this.ready || this.pending !== 0 || version === this.version) return
    if (this.dialog?.IsValid()) this.dialog.Remove()
    this.dialog = undefined
    if (version !== (this.version + 1) % 4294967296 || wallet <= this.wallet) {
      this.sync()
      return
    }
    this.toast.show("Зарплата  +" + (wallet - this.wallet) + " ₽")
    this.version = version
    this.wallet = wallet
  }

  private freeSlot() {
    for (const cell of this.cells) if (cell.item === 0) return cell.index
    return -1
  }

  private context(slot: number) {
    if (!this.ready || this.pending !== 0 || this.dialog?.IsValid()) return
    const item = this.cells[slot].item
    if (item === 0) return this.shop(slot)
    const free = this.freeSlot()
    this.dialog = actionMenu(
      this,
      names[item] + "  ·  №" + (slot + 1),
      [
        { label: "Выбрать для обмена", run: () => this.choose(slot) },
        { label: "В первый свободный слот", disabled: free < 0, run: () => this.move(slot, free) },
      ],
      this.body,
      theme,
    )
  }

  private shop(slot: number) {
    if (!this.ready || this.pending !== 0 || this.dialog?.IsValid()) return
    if (slot < 0) return this.toast.show("Нет свободных слотов")
    const actions: MenuAction[] = []
    const version = this.version
    for (let i = 1; i < prices.length; i++) {
      const item = i
      const label = names[item] + "   ·   " + prices[item] + " ₽"
      actions.push({
        label,
        disabled: prices[item] > this.wallet,
        run: () => {
          this.dialog = confirmDialog(this, {
            title: "Купить в слот №" + (slot + 1) + "?",
            message: label + "    Остаток " + (this.wallet - prices[item]) + " ₽",
            accept: "Купить",
            cancel: "Отмена",
            font: this.body,
            theme,
            onAccept: () => {
              if (!this.ready || this.version !== version || this.pending !== 0) return
              this.buying = true
              Buy.sendToServer({ ticket: this.begin(), version, item, slot })
            },
          })
        },
      })
    }
    this.dialog = actionMenu(this, "Магазин   ·   " + this.wallet + " ₽", actions, this.body, theme)
  }

  private choose(index: number) {
    if (this.selected >= 0) this.cells[this.selected].selected = false
    this.selected = index
    if (index >= 0) this.cells[index].selected = true
  }

  private click(index: number) {
    if (!this.ready || this.pending !== 0) return
    if (this.selected === index) this.choose(-1)
    else if (this.selected >= 0) this.propose(this.selected, index)
    else if (this.cells[index].item !== 0) this.choose(index)
  }

  private propose(from: number, to: number) {
    if (
      !this.ready ||
      this.pending !== 0 ||
      from === to ||
      this.cells[from].item === 0 ||
      this.dialog?.IsValid()
    )
      return
    if (this.cells[to].item === 0) {
      this.move(from, to)
      return
    }
    const version = this.version
    this.dialog = confirmDialog(this, {
      title: "Обменять предметы местами?",
      message: names[this.cells[from].item] + "  ↔  " + names[this.cells[to].item],
      accept: "Обменять",
      cancel: "Отмена",
      font: this.body,
      theme: theme,
      onAccept: () => {
        if (this.ready && version === this.version && this.pending === 0) this.move(from, to)
      },
    })
  }

  private begin() {
    this.choose(-1)
    serial = (serial % 4294967295) + 1
    this.pending = serial
    this.deadline = SysTime() + 3
    this.hint = "Ожидаем ответ сервера…"
    this.applyButton.SetEnabled(false)
    this.refreshButton.SetEnabled(false)
    this.shopButton.SetEnabled(false)
    return serial
  }

  private move(from: number, to: number) {
    Move.sendToServer({ ticket: this.begin(), version: this.version, from, to })
  }

  sync() {
    if (this.pending !== 0 || this.dialog?.IsValid()) return
    this.ready = false
    Sync.sendToServer({ ticket: this.begin() })
  }

  think() {
    super.think()
    if (this.pending !== 0 && SysTime() >= this.deadline) {
      this.unavailable(this.pending, "Нет ответа. Нажмите «Обновить».")
    }
  }

  unavailable(ticket: number, message: string) {
    if (ticket === 0 || ticket !== this.pending) return
    this.pending = 0
    this.buying = false
    this.applying = false
    this.ready = false
    this.hint = message
    this.refreshButton.SetEnabled(true)
    this.shopButton.SetEnabled(false)
  }

  private complete(version: number) {
    this.version = version
    this.pending = 0
    this.ready = true
    this.shopButton.SetEnabled(true)
    if (this.showingJobs) this.preview(this.previewJob)
    this.hint = "Перенос мышью или кликом   ·   ПКМ — действия"
    this.refreshButton.SetEnabled(true)
  }

  snapshot(
    ticket: number,
    version: number,
    slots: number[],
    rejected: boolean,
    wallet: number,
    work: number,
  ) {
    if (ticket === 0 || ticket !== this.pending || slots.length !== capacity || work >= jobs.length) return
    for (const id of slots) if (id >= names.length) return
    for (let i = 0; i < capacity; i++) this.cells[i].bind(slots[i])
    this.wallet = wallet
    const changed = this.currentJob !== work
    this.currentJob = work
    if (this.showingJobs && (changed || this.applying)) this.preview(work)
    this.complete(version)
    if (this.applying && !rejected) this.toast.show("Профессия · " + jobs[work].name)
    this.applying = false
    if (this.buying && !rejected) this.toast.show("Покупка завершена")
    this.buying = false
    if (rejected) this.toast.show("Действие отклонено. Данные обновлены.")
  }

  patch(ticket: number, version: number, from: number, to: number, left: number, right: number) {
    if (ticket === 0 || ticket !== this.pending) return
    if (
      !this.ready ||
      version !== (this.version + 1) % 4294967296 ||
      from >= capacity ||
      to >= capacity ||
      from === to ||
      left >= names.length ||
      right >= names.length ||
      this.cells[from].item !== right ||
      this.cells[to].item !== left
    ) {
      this.pending = 0
      this.sync()
      return
    }
    this.cells[from].bind(left)
    this.cells[to].bind(right)
    this.complete(version)
    this.toast.show(left === 0 ? "Предмет перемещён" : "Предметы обменены")
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(14), 0, 0, w, h, theme.background)
    draw.SimpleText("Weld  /  F4", this.titleFace, dp(24), dp(25), theme.text)
    draw.SimpleText(
      this.ready ? jobs[this.currentJob].name + "    ·    " + this.wallet + " ₽" : "—",
      this.body,
      w - dp(64),
      dp(32),
      theme.muted,
      2,
    )
    if (this.showingJobs) {
      draw.SimpleText("Выберите профессию", this.body, dp(24), dp(98), theme.muted)
      draw.RoundedBox(dp(12), dp(404), dp(90), dp(472), dp(650), theme.card)
      const job = jobs[this.previewJob]
      draw.SimpleText(job.name, this.titleFace, dp(640), dp(650), theme.text, 1)
      draw.SimpleText(
        this.previewJob === this.currentJob ? "Текущая профессия" : "Предпросмотр",
        this.body,
        dp(640),
        dp(694),
        theme.muted,
        1,
      )
    }
    const note =
      this.showingJobs && this.ready && this.pending === 0
        ? "При смене работы отсчёт зарплаты начнётся заново"
        : this.hint
    draw.SimpleText(note, this.body, dp(24), h - dp(52), theme.muted)
  }

  paintOver(w: number, h: number) {
    this.toast.paint(w / 2, dp(78), this.body)
  }
}

@Client()
@Addon({ name: "Inventory UI" })
export class InventoryUI {
  onStart() {
    Snapshot.onClient((data) =>
      Ui.find(Inventory)?.snapshot(
        data.ticket,
        data.version,
        data.slots,
        data.rejected,
        data.wallet,
        data.work,
      ),
    )
    Payroll.onClient((data) => Ui.find(Inventory)?.payday(data.version, data.wallet))
    OpenMenu.onClient(() => this.f4())
    Unavailable.onClient((data) =>
      Ui.find(Inventory)?.unavailable(
        data.ticket,
        data.auth ? "Нужна авторизация Steam. Обновите позже." : "Ошибка хранилища. Нажмите «Обновить».",
      ),
    )
    Patch.onClient((data) =>
      Ui.find(Inventory)?.patch(data.ticket, data.version, data.from, data.to, data.left, data.right),
    )
  }

  @Command("weld_f4")
  f4() {
    const current = Ui.find(Inventory)
    if (current) {
      if (current.showingJobs) current.Close()
      else current.section(true)
      return
    }
    const frame = Ui.open(Inventory)
    frame.section(true)
    frame.sync()
  }

  @Command("weld_inventory")
  open() {
    Ui.open(Inventory).sync()
  }

  @Hook("OnScreenSizeChanged")
  resize() {
    Ui.find(Inventory)?.resize()
  }
}
