import { defineConfig } from "vitepress"
import { readFileSync } from "node:fs"

const hooks = readFileSync(new URL("../../docs/hooks.md", import.meta.url), "utf8")
  .split("\n")
  .filter((line) => line.startsWith("| ["))
  .join("\n")
const base = process.env.WELD_BASE || "/"
const repo = "https://github.com/todayisglitching/weld"

// Social previews use the canonical custom domain, not the temporary build base.
// A square image plus Twitter's summary layout requests a compact link card.
const socialSite = new URL("https://weld.glitching.today/")
const socialImage = new URL("weld-icon.png", socialSite).href
const overview = [
  "TypeScript compiler for Garry’s Mod. Cargo-inspired CLI, native GLua, and optional libraries.",
  "Компилятор TypeScript для Garry’s Mod. Cargo-подобный CLI, нативный GLua и подключаемые библиотеки.",
]
const pageSummaries = {
  start: ["Build and install your first native Garry’s Mod addon with Weld.", "Соберите и установите первый нативный аддон Garry’s Mod с Weld."],
  packages: ["Use Cargo-style source packages, Git dependencies, workspaces, and lockfiles.", "Используйте исходные пакеты в духе Cargo, Git-зависимости, рабочие пространства и lock-файлы."],
  realms: ["Separate client, server, and shared TypeScript at compile time.", "Разделяйте клиентский, серверный и общий TypeScript при сборке."],
  services: ["Use optional SDK services and plugins to share code and manage lifetimes.", "Используйте сервисы и плагины дополнительного SDK для общего кода и управления временем жизни."],
  cami: ["Authorize actions with CAMI through optional server-side permission checks.", "Проверяйте права на действия через CAMI на стороне сервера."],
  network: ["Define typed network messages, snapshots and RPC while keeping the server authoritative.", "Объявляйте типизированные сетевые сообщения, снимки и RPC с проверками на сервере."],
  storage: ["Persist addon data with the optional SQLite library, migrations and transactions.", "Храните данные аддонов через дополнительную библиотеку SQLite, миграции и транзакции."],
  mysqloo: ["Connect an addon to external MySQL through the optional MySQLOO library.", "Подключайте аддоны к внешней MySQL через дополнительную библиотеку MySQLOO."],
  ui: ["Draw HUD elements and compose reusable Derma interfaces with optional libraries.", "Рисуйте HUD и создавайте переиспользуемые интерфейсы Derma с дополнительными библиотеками."],
  motion: ["Manage UI state, animations and subscription cleanup.", "Управляйте состоянием интерфейса, анимациями и снятием подписок."],
  inventory: ["Follow a standalone F4 inventory example from UI interaction to server transaction.", "Разберите отдельный пример F4 и инвентаря: от действия пользователя до транзакции сервера."],
  gamemode: ["Compile standalone gamemodes to native GLua and choose a base intentionally.", "Компилируйте самостоятельные игровые режимы в нативный GLua и выбирайте базовый режим."],
  cli: ["Find Weld build, dependency, watch, deployment and troubleshooting commands.", "Найдите команды Weld для сборки, зависимостей, отслеживания, установки и диагностики."],
  hooks: ["Look up Garry’s Mod hook signatures, realms and return types.", "Найдите сигнатуры хуков Garry’s Mod, стороны выполнения и типы возврата."],
}

function socialHead({ page, title, pageData }) {
  if (page === "404.md") return []
  const ru = page.startsWith("ru/")
  const language = ru ? 1 : 0
  const slug = page.replace(/^ru\//, "").replace(/\.md$/, "")
  const home = slug === "index"
  const path = home ? (ru ? "ru/" : "") : page.replace(/\.md$/, ".html")
  const url = new URL(path, socialSite).href
  const cardTitle = home ? "Weld — TypeScript → GLua" : title
  const description =
    (home ? overview[language] : pageData.frontmatter.description || pageSummaries[slug]?.[language])
    || overview[language]
  const imageAlt = ru
    ? "Лавандовый куб Weld с золотым сварным швом"
    : "Weld’s lavender cube joined by a golden seam"
  const og = (property, content) => ["meta", { property: "og:" + property, content }]
  const twitter = (name, content) => ["meta", { name: "twitter:" + name, content }]
  return [
    og("type", "website"),
    og("site_name", "weld.glitching.today"),
    og("url", url),
    og("title", cardTitle),
    og("description", description),
    og("image", socialImage),
    og("image:type", "image/png"),
    og("image:width", "1024"),
    og("image:height", "1024"),
    og("image:alt", imageAlt),
    og("locale", ru ? "ru_RU" : "en_US"),
    og("locale:alternate", ru ? "en_US" : "ru_RU"),
    ["meta", { name: "theme-color", content: "#BAA9F2" }],
    twitter("card", "summary"),
    twitter("url", url),
    twitter("title", cardTitle),
    twitter("description", description),
    twitter("image", socialImage),
    twitter("image:alt", imageAlt),
  ]
}

function locale(ru) {
  const prefix = ru ? "/ru/" : "/"
  const entry = (slug, en, label) => ({ link: prefix + slug, text: ru ? label : en })
  const start = entry("start", "Quick start", "Быстрый старт")
  const packages = entry("packages", "Packages", "Пакеты")
  const ui = entry("ui", "HUD & Derma", "HUD и Derma")
  const storage = entry("storage", "SQLite storage", "SQLite-хранилище")
  const hooks = entry("hooks", "Hook reference", "Справочник хуков")
  return {
    label: ru ? "Русский" : "English",
    lang: ru ? "ru" : "en",
    description: ru
      ? "Аддоны и игровые режимы Garry’s Mod на TypeScript"
      : "TypeScript addons and gamemodes for Garry’s Mod",
    themeConfig: {
      nav: [start, packages, ui, hooks],
      sidebar: [
        {
          text: ru ? "Разработка" : "Development",
          items: [
            start,
            packages,
            entry("realms", "Client and server", "Клиент и сервер"),
            entry("services", "Services & plugins", "Сервисы и плагины"),
            entry("cami", "Permissions and CAMI", "Права и CAMI"),
            entry("network", "Networking", "Сетевые сообщения"),
            storage,
            entry("mysqloo", "MySQL via MySQLOO", "MySQL через MySQLOO"),
            ui,
            entry("motion", "State and motion", "Состояние и анимация"),
            entry("inventory", "F4, jobs & inventory", "F4, профессии и инвентарь"),
            entry("gamemode", "Gamemodes", "Игровые режимы"),
          ],
        },
        {
          text: ru ? "Справочник" : "Reference",
          items: [entry("cli", "CLI & troubleshooting", "CLI и диагностика"), hooks],
        },
      ],
      ...(ru && {
        outline: { label: "На странице" },
        docFooter: { prev: "Назад", next: "Дальше" },
        sidebarMenuLabel: "Меню",
        returnToTopLabel: "Наверх",
        langMenuLabel: "Язык",
        darkModeSwitchLabel: "Тема",
        lightModeSwitchTitle: "Светлая тема",
        darkModeSwitchTitle: "Тёмная тема",
      }),
    },
  }
}

export default defineConfig({
  title: "Weld",
  base,
  locales: { root: locale(false), ru: locale(true) },
  head: [["link", { rel: "icon", href: base + "weld-icon.png" }]],
  transformHead: socialHead,
  markdown: {
    config(md) {
      md.core.ruler.before("normalize", "weld-hooks", (state) => {
        state.src = state.src.replace("<!-- weld-hooks -->", () => hooks)
      })
    },
  },
  themeConfig: {
    logo: "/weld-icon.png",
    socialLinks: [{ icon: "github", link: repo }],
    search: {
      provider: "local",
      options: {
        locales: {
          ru: {
            translations: {
              button: { buttonText: "Поиск", buttonAriaLabel: "Поиск" },
              modal: {
                noResultsText: "Ничего не найдено для",
                resetButtonTitle: "Очистить",
                displayDetails: "Показать подробности",
                backButtonTitle: "Назад",
                footer: { selectText: "открыть", navigateText: "выбрать", closeText: "закрыть" },
              },
            },
          },
        },
      },
    },
  },
})
