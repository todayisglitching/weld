import { Addon, Client, Command, Hook } from "@weld/core"
import {
  DButton,
  DFrame,
  DPanel,
  DTextEntry,
  Panel,
  Ui,
  VirtualGrid,
  typography,
  breakpoint,
  createTheme,
  dp,
  uiScale,
  layoutWrap,
  paintCard,
  styleButton,
  styleInput,
} from "@weld/ui"
import { normalize } from "./search.client"

interface Product {
  id: number
  title: string
  search: string
  priceText: string
  category: number
}
const groups = ["Все", "Еда", "Инструменты", "Одежда", "Бытовые товары"]
const products = ["Вода", "Ключ", "Куртка", "Лампа", "Хлеб", "Фонарь", "Перчатки", "Батарейки"]
const theme = createTheme()
const magnification = CreateClientConVar("weld_catalog_scale", "1", true, false)

function catalog(count: number): Product[] {
  const result: Product[] = []
  const keys = products.map((name) => normalize(name))
  for (let i = 0; i < count; i++) {
    const index = i % products.length
    const suffix = " #" + (i + 1)
    result.push({
      id: i + 1,
      title: products[index] + suffix,
      search: keys[index] + suffix,
      priceText: String(20 + ((i * 13) % 400)) + " ₽",
      category: (i % 4) + 1,
    })
  }
  return result
}

@Client()
@Panel("DButton")
export class ProductCard extends DButton {
  item?: Product
  chosen = false
  titleFont = "DermaDefaultBold"
  priceFont = "DermaDefault"
  scale = 1
  paint(w: number, h: number) {
    const item = this.item
    if (!item) return
    paintCard(this, w, h, theme, this.chosen)
    draw.SimpleText(item.title, this.titleFont, dp(12, this.scale), dp(12, this.scale), theme.text)
    draw.SimpleText(
      item.priceText,
      this.priceFont,
      dp(12, this.scale),
      h - dp(22, this.scale),
      this.chosen ? theme.text : theme.muted,
    )
  }
}

@Client()
@Panel("DPanel")
export class ProductViewport extends DPanel {
  grid!: VirtualGrid<Product, ProductCard>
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
export class ProductCatalog extends DFrame {
  private viewport!: ProductViewport
  private search!: DTextEntry
  private filters: DButton[] = []
  private items: Product[] = []
  private matches: Product[] = []
  private selection = 0
  private selectedTitle = "Ничего не выбрано"
  private category = 0
  private scale = 1
  private heading: string = "DermaDefaultBold"
  private body: string = "DermaDefault"

  init() {
    this.title = ""
    this.draggable = false
    this.deleteOnClose = true
    this.viewport = this.add(ProductViewport)
    this.viewport.grid = new VirtualGrid<Product, ProductCard>(
      this.viewport,
      () => {
        const card = this.viewport.add(ProductCard, { text: "" })
        card.onClick = () => {
          if (card.item) this.choose(card.item)
        }
        return card
      },
      (card, item) => {
        card.item = item
        card.chosen = item.id === this.selection
        card.titleFont = this.heading
        card.priceFont = this.body
        card.scale = this.scale
        card.SetTooltip(item.title + " · " + item.priceText)
      },
    )
    this.search = this.add(DTextEntry, {
      placeholderText: "Поиск товара",
      onChange: () => this.filter(this.category),
      onEnter: () => {
        if (this.matches.length > 0) this.choose(this.matches[0])
      },
    })
    styleInput(this.search, theme)
    this.search.SetTabPosition(1)
    for (let i = 0; i < groups.length; i++) {
      const id = i
      const button = this.add(DButton, { text: groups[i], onClick: () => this.filter(id) })
      styleButton(button, theme, () => this.body)
      button.SetTabPosition(i + 2)
      this.filters.push(button)
    }
    this.resize()
  }

  load(count: number) {
    this.items = catalog(count)
    this.filter(0)
    this.MakePopup()
    this.search.RequestFocus()
  }

  private choose(item: Product) {
    if (item.id === this.selection) return
    this.selection = item.id
    this.selectedTitle = item.title + " · " + item.priceText
    this.viewport.grid.refresh()
  }

  private filter(category: number) {
    this.category = category
    const query = normalize(this.search.GetText())
    this.matches = []
    for (const item of this.items) {
      if ((category === 0 || item.category === category) && item.search.includes(query))
        this.matches.push(item)
    }
    for (let i = 0; i < this.filters.length; i++) this.filters[i].SetEnabled(i !== category)
    this.viewport.grid.setItems(this.matches)
  }

  resize() {
    this.scale = uiScale(magnification.GetFloat())
    const fonts = typography(this.scale)
    this.heading = fonts.title
    this.body = fonts.body
    this.search?.SetFont(this.body)
    this.SetSize(dp(930, this.scale), dp(570, this.scale))
    this.center()
    this.viewport?.grid.refresh()
    this.InvalidateLayout()
  }

  layout(w: number, h: number) {
    super.layout(w, h)
    if (!this.search || !this.viewport?.grid) return
    const scale = this.scale
    const pad = dp(breakpoint(w, scale) === "compact" ? 14 : 18, scale)
    this.search.SetPos(pad, dp(58, scale))
    this.search.SetSize(w - pad * 2, dp(38, scale))
    const top = dp(104, scale)
    const height = layoutWrap(
      this.filters.map((panel, i) => ({
        panel,
        width: dp(i === 4 ? 170 : 126, scale),
        height: dp(35, scale),
      })),
      w - pad * 2,
      dp(6, scale),
      pad,
      top,
    )
    const y = top + height + dp(10, scale)
    const width = w - pad * 2
    const available = Math.max(0, h - y - dp(48, scale))
    this.viewport.SetPos(pad, y)
    this.viewport.SetSize(width, available)
    this.viewport.grid.layout(width, available, dp(190, scale), dp(82, scale), dp(8, scale))
  }

  paint(w: number, h: number) {
    draw.RoundedBox(dp(12, this.scale), 0, 0, w, h, theme.background)
    draw.SimpleText(
      "Каталог · локальный тест",
      this.heading,
      dp(18, this.scale),
      dp(20, this.scale),
      theme.text,
    )
    draw.SimpleText(
      "Найдено: " + this.matches.length,
      this.body,
      w - dp(18, this.scale),
      h - dp(28, this.scale),
      theme.muted,
      2,
    )
    draw.SimpleText(this.selectedTitle, this.body, dp(18, this.scale), h - dp(28, this.scale), theme.muted)
  }
}

@Client()
@Addon({ name: "Product catalog preview" })
export class ProductPreview {
  @Command("weld_catalog") show() {
    Ui.open(ProductCatalog).load(24)
  }
  @Command("weld_catalog_stress") stress() {
    Ui.open(ProductCatalog).load(1500)
  }
  @Hook("OnScreenSizeChanged") resize() {
    Ui.find(ProductCatalog)?.resize()
  }
}
