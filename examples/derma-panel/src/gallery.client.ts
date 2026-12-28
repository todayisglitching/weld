import { normalize } from "./search.client"
import { Addon, Client, Command, Hook } from "@weld/core"
import {
  DButton,
  DTextEntry,
  DCheckBox,
  paintIcon,
  paintSkeleton,
  styleInput,
  styleSwitch,
  DFrame,
  Panel,
  Ui,
  layoutFlex,
  createTheme,
  styleButton,
  typography,
  statusColors,
  dp,
  inspectPanels,
  Profile,
} from "@weld/ui"

const theme = createTheme()
const status = statusColors()
const screens = [
  { title: "Базовые элементы", command: "weld_example_panel" },
  { title: "Профессии", command: "weld_jobs" },
  { title: "Каталог · 1 500 товаров", command: "weld_catalog_stress" },
  { title: "Таблица · 128 игроков", command: "weld_scoreboard_stress" },
]
const layoutTime = new Profile()

@Client()
@Panel("DFrame")
export class Gallery extends DFrame {
  private buttons: DButton[] = []
  private fonts = typography()
  private search!: DTextEntry
  private loading!: DCheckBox
  private matches: DButton[] = []

  private filter() {
    const query = normalize(this.search.GetText())
    this.matches = []
    for (let i = 0; i < screens.length; i++) {
      const shown = normalize(screens[i].title).includes(query)
      this.buttons[i].SetVisible(shown)
      if (shown) this.matches.push(this.buttons[i])
    }
    this.InvalidateLayout()
  }

  init() {
    this.title = ""
    this.deleteOnClose = true
    this.draggable = false
    for (const screen of screens) {
      const button = this.add(DButton, {
        text: screen.title,
        onClick: () => RunConsoleCommand(screen.command),
      })
      styleButton(button, theme, () => this.fonts.body)
      this.buttons.push(button)
    }
    this.search = this.add(DTextEntry, {
      placeholderText: "Поиск примера",
      onChange: () => this.filter(),
      onEnter: () => {
        this.matches[0]?.DoClick()
      },
    })
    styleInput(this.search, theme)
    this.loading = this.add(DCheckBox, { checked: false })
    styleSwitch(this.loading, theme)
    this.filter()
    this.resize()
    this.MakePopup()
    this.buttons[0].RequestFocus()
  }

  resize() {
    this.fonts = typography()
    this.size = [dp(800), dp(440)]
    this.search.SetFont(this.fonts.body)
    this.center()
    this.InvalidateLayout()
  }

  layout(w: number, h: number) {
    const start = SysTime()
    super.layout(w, h)
    if (!this.search || !this.loading) return
    this.search.SetPos(dp(24), dp(92))
    this.search.SetSize(dp(380), dp(40))
    this.loading.SetPos(w - dp(82), dp(98))
    this.loading.SetSize(dp(52), dp(26))
    layoutFlex(
      this.matches.map((panel) => ({ panel, basis: dp(47) })),
      {
        direction: "column",
        width: dp(380),
        height: h - dp(205),
        left: dp(24),
        top: dp(146),
        gap: dp(10),
      },
    )
    layoutTime.record(start)
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(12), 0, 0, w, h, theme.background)
    draw.SimpleText("Weld  /  Компоненты", this.fonts.title, dp(24), dp(22), theme.text)
    draw.SimpleText("Интерактивные примеры Derma", this.fonts.caption, dp(24), dp(54), theme.muted)
    if (this.matches.length === 0)
      draw.SimpleText("Ничего не найдено", this.fonts.body, dp(24), dp(164), theme.muted)
    const left = dp(438)
    draw.SimpleText("Загрузка", this.fonts.body, left, dp(102), theme.text)
    for (let i = 0; i < 3; i++) {
      const y = dp(146 + i * 74)
      draw.RoundedBox(dp(8), left, y, w - left - dp(24), dp(64), theme.card)
      if (this.loading?.GetChecked()) {
        paintSkeleton(left + dp(12), y + dp(12), w - left - dp(48), dp(40), theme)
      } else {
        const ink = i === 0 ? status.success : i === 1 ? status.warning : status.danger
        paintIcon(i === 0 ? "check" : i === 1 ? "minus" : "close", left + dp(18), y + dp(24), dp(16), ink)
        draw.SimpleText(
          i === 0 ? "Готово" : i === 1 ? "Ожидание" : "Ошибка",
          this.fonts.body,
          left + dp(52),
          y + dp(32),
          ink,
          0,
          1,
        )
      }
    }
    draw.SimpleText("Weld 2.0", this.fonts.caption, dp(24), h - dp(38), status.success)
    draw.SimpleText("weld_ui_inspect", this.fonts.caption, w - dp(24), h - dp(38), theme.muted, 2)
  }
}

@Client()
@Addon({ name: "Weld UI gallery" })
export class GalleryCommands {
  @Command("weld_ui") open() {
    Ui.open(Gallery)
  }
  @Hook("OnScreenSizeChanged") resize() {
    Ui.find(Gallery)?.resize()
  }
  @Command("weld_ui_inspect") inspect() {
    for (const root of inspectPanels()) {
      print(root.name + " " + root.width + "x" + root.height + (root.visible ? " visible" : " hidden"))
    }
    const report = layoutTime.sample(true)
    print(
      "Gallery layout: " +
        report.count +
        " samples, mean " +
        report.mean +
        " ms, peak " +
        report.peak +
        " ms",
    )
  }
}
