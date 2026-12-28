import { defineConfig } from "vitepress"
import { readFileSync } from "node:fs"

const hooks = readFileSync(new URL("../../docs/hooks.md", import.meta.url), "utf8")
  .split("\n")
  .filter((line) => line.startsWith("| ["))
  .join("\n")
const base = process.env.WELD_BASE || "/weld/"
const repo = "https://github.com/todayisglitching/weld"

function locale(ru) {
  const prefix = ru ? "/ru/" : "/"
  const entry = (slug, en, label) => ({ link: prefix + slug, text: ru ? label : en })
  const start = entry("start", "Quick start", "Быстрый старт")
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
      nav: [start, ui, storage, hooks],
      sidebar: [
        {
          text: ru ? "Разработка" : "Development",
          items: [
            start,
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
  head: [["link", { rel: "icon", href: base + "mark.svg" }]],
  markdown: {
    config(md) {
      md.core.ruler.before("normalize", "weld-hooks", (state) => {
        state.src = state.src.replace("<!-- weld-hooks -->", () => hooks)
      })
    },
  },
  themeConfig: {
    logo: "/mark.svg",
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
