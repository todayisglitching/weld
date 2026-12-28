import { Addon, Client, Command, Hook } from "@weld/core"
import { Font, FontId } from "@weld/drawing"
import { normalize } from "./search.client"
import {
  DButton,
  DFrame,
  DPanel,
  DTextEntry,
  Panel,
  Ui,
  VirtualGrid,
  createTheme,
  dp,
  layoutRow,
  ButtonSkin,
  UiState,
  Toast,
  styleInput,
} from "@weld/ui"

// Local preview only. A real job change must be validated on the server.
const names = [
  "Медик",
  "Полицейский",
  "Механик",
  "Повар",
  "Курьер",
  "Инженер",
  "Врач",
  "Пожарный",
  "Водитель",
  "Фермер",
  "Охранник",
  "Бариста",
  "Фельдшер",
  "Спасатель",
  "Строитель",
  "Продавец",
  "Рыбак",
  "Юрист",
]
interface Job {
  name: string
  key: string
  service: boolean
}

function catalog(count: number) {
  const jobs: Job[] = []
  const keys = names.map((name) => normalize(name))
  for (let i = 0; i < count; i++) {
    const index = i % names.length
    const suffix = count > names.length ? " #" + (i + 1) : ""
    jobs.push({ name: names[index] + suffix, key: keys[index] + suffix, service: index % 6 < 2 })
  }
  return jobs
}
const palette = createTheme()

@Client()
@Panel("DButton")
export class JobCard extends DButton {
  @Font("Roboto", 20, 600) face!: FontId
  skin = new ButtonSkin(palette)
  job = ""
  selected = false

  paint(w: number, h: number) {
    this.skin.paint(this, w, h, this.job, this.face, this.selected)
  }
}

@Client()
@Panel("DPanel")
export class JobViewport extends DPanel {
  grid!: VirtualGrid<Job, JobCard>
  OnMouseWheeled(delta: number) {
    return this.grid.wheel(delta)
  }
  think() {
    this.grid?.update()
  }
  paint() {}
}

@Client()
@Panel("DFrame")
export class JobBrowser extends DFrame {
  @Font("Roboto", 26, 700) heading!: FontId
  @Font("Roboto", 18, 500) body!: FontId
  private viewport!: JobViewport
  private search!: DTextEntry
  private filters: JobCard[] = []
  private jobs: Job[] = []
  private category = "Все"
  private favorites: Record<string, boolean> = {}
  private favorite!: JobCard
  private toast = new Toast(palette)
  private selection = new UiState("")
  private unsubscribe?: (this: void) => void
  private choice = "Выберите профессию для просмотра"
  private result = ""

  init() {
    this.title = ""
    this.deleteOnClose = false
    this.draggable = false
    this.viewport = this.add(JobViewport)
    this.viewport.grid = new VirtualGrid<Job, JobCard>(
      this.viewport,
      () => {
        const card = this.viewport.add(JobCard, { text: "" })
        // Read the current binding when clicked. A pooled card changes jobs.
        card.onClick = () => this.selection.set(card.job)
        return card
      },
      (card, job) => {
        if (card.job !== job.name) card.skin.reset()
        card.job = job.name
        card.selected = job.name === this.selection.get()
      },
    )
    this.search = this.add(DTextEntry, {
      placeholderText: "Поиск профессии",
      onChange: () => this.filterJobs(this.category),
    })
    styleInput(this.search, palette, this.body)
    this.search.SetTabPosition(1)
    for (const label of ["Все", "Службы", "Избранное"]) {
      const filter = this.add(JobCard, { text: "", onClick: () => this.filterJobs(label) })
      filter.job = label
      this.filters.push(filter)
    }
    this.favorite = this.add(JobCard, { text: "", onClick: () => this.toggleFavorite() })
    this.resize()
  }

  load(count: number) {
    if (this.jobs.length === count) return
    this.jobs = catalog(count)
    this.selection.set("")
    this.search.SetValue("")
    this.filterJobs("Все")
    this.toast.dismiss()
  }

  private updateFavorite(name: string) {
    this.favorite.SetEnabled(name !== "")
    this.favorite.selected = this.favorites[name] === true
    this.favorite.job = this.favorite.selected ? "Убрать" : "В избранное"
  }

  private toggleFavorite() {
    const name = this.selection.get()
    if (name === "") return
    const saved = this.favorites[name] !== true
    if (saved) this.favorites[name] = true
    else delete this.favorites[name]
    this.updateFavorite(name)
    this.toast.show(saved ? "Добавлено в избранное" : "Удалено из избранного")
    if (this.category === "Избранное") this.filterJobs(this.category)
  }

  private filterJobs(category: string) {
    this.category = category
    const query = normalize(this.search.GetText())
    const matches: Job[] = []
    for (const filter of this.filters) filter.selected = filter.job === category
    for (const job of this.jobs) {
      if (category === "Службы" && !job.service) continue
      if (category === "Избранное" && !this.favorites[job.name]) continue
      if (job.key.includes(query)) matches.push(job)
    }
    this.result = matches.length > 0 ? "Найдено: " + matches.length : "Ничего не найдено"
    this.viewport.grid.setItems(matches)
  }

  resize() {
    this.size = [dp(800), dp(360)]
    this.center()
    this.InvalidateLayout()
  }

  show() {
    if (!this.unsubscribe) {
      this.unsubscribe = this.selection.watch((name) => {
        this.choice = name !== "" ? "Предпросмотр  /  " + name : "Выберите профессию для просмотра"
        this.updateFavorite(name)
        this.viewport.grid.refresh()
      })
    }
    this.SetVisible(true)
    this.MakePopup()
  }

  private disconnect() {
    this.toast.dismiss()
    this.unsubscribe?.()
    this.unsubscribe = undefined
  }

  OnClose() {
    this.disconnect()
  }

  onRemove() {
    this.disconnect()
    super.onRemove()
  }

  layout(w: number, h: number) {
    super.layout(w, h)
    if (!this.favorite || !this.viewport?.grid) return
    const pad = dp(24)
    this.search.SetPos(dp(188), dp(20))
    this.search.SetSize(dp(174), dp(40))
    this.search.SetFont(this.body)
    layoutRow(this.filters, dp(360), dp(40), dp(6), w - dp(424), dp(20))
    this.favorite.SetPos(w - pad - dp(164), h - dp(56))
    this.favorite.SetSize(dp(164), dp(40))
    const width = w - pad * 2
    const height = h - dp(156)
    this.viewport.SetPos(pad, dp(82))
    this.viewport.SetSize(width, height)
    this.viewport.grid.layout(width, height, dp(210), dp(96), dp(12), dp(16))
  }

  paintOver(w: number, h: number) {
    this.toast.paint(w / 2, h - dp(104), this.body)
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(12), 0, 0, w, h, palette.background)
    draw.SimpleText("Профессии", this.heading, dp(24), dp(26), palette.text)
    draw.SimpleText(this.choice, this.body, dp(24), h - dp(46), palette.muted)
    draw.SimpleText(this.result, this.body, w - dp(204), h - dp(46), palette.muted, 2)
  }
}

@Client()
@Addon({ name: "Job preview" })
export class JobPreview {
  @Command("weld_jobs")
  show() {
    this.open(names.length)
  }

  @Command("weld_jobs_stress")
  stress() {
    this.open(1500)
  }

  private open(count: number) {
    const window = Ui.find(JobBrowser) ?? Ui.open(JobBrowser)
    window.load(count)
    window.show()
  }

  @Hook("OnScreenSizeChanged")
  resize() {
    Ui.find(JobBrowser)?.resize()
  }
}
