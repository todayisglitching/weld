import { readFileSync, readdirSync, existsSync } from "node:fs"
import assert from "node:assert/strict"

const root = ".vitepress/dist/"
const base = process.env.WELD_BASE || "/weld/"
const names = readdirSync(".").filter((path) => path.endsWith(".md"))
const count = readFileSync("../docs/hooks.md", "utf8").match(/^\| \[/gm).length
for (const name of names) {
  const page = name.replace(/\.md$/, ".html")
  for (const locale of ["", "ru/"]) {
    const file = locale + page
    const html = readFileSync(root + file, "utf8")
    assert.ok(html.includes(`<html lang="${locale ? "ru" : "en"}"`), file)
    // Link previews are crawled from static HTML; verify one value for every
    // metadata key so duplicate or JavaScript-only tags cannot slip through.
    const head = html.split("</head>")[0].match(/<meta\b[^>]*>/g) ?? []
    const meta = (attribute, key) => {
      const tags = head.filter((tag) => tag.includes(`${attribute}="${key}"`))
      assert.equal(tags.length, 1, `${file}: expected one ${key}`)
      const value = tags[0].match(/\bcontent="([^"]*)"/)?.[1]
      assert.ok(value, `${file}: empty ${key}`)
      return value
    }
    const og = (key) => meta("property", "og:" + key)
    const twitter = (key) => meta("name", "twitter:" + key)
    const expectedUrl = "https://weld.glitching.today/" + locale + (page === "index.html" ? "" : page)
    assert.equal(og("type"), "website", file)
    assert.equal(og("site_name"), "weld.glitching.today", file)
    assert.equal(og("url"), expectedUrl, file)
    assert.equal(og("locale"), locale ? "ru_RU" : "en_US", file)
    assert.equal(og("locale:alternate"), locale ? "en_US" : "ru_RU", file)
    assert.equal(og("image"), "https://weld.glitching.today/weld-icon.png", file)
    assert.equal(og("image:type"), "image/png", file)
    assert.equal(og("image:width"), "1024", file)
    assert.equal(og("image:height"), "1024", file)
    assert.equal(meta("name", "theme-color"), "#BAA9F2", file)
    assert.equal(twitter("card"), "summary", file)
    for (const key of ["url", "title", "description", "image", "image:alt"]) {
      assert.equal(twitter(key), og(key), `${file}: mismatched ${key}`)
    }
    const cardTitle = og("title")
    const cardDescription = og("description")
    if (page === "index.html") {
      assert.equal(cardTitle, "Weld — TypeScript → GLua", file)
      assert.match(cardDescription, locale ? /Компилятор TypeScript/ : /TypeScript compiler/, file)
    } else {
      assert.match(cardTitle, /Weld/, file)
      assert.doesNotMatch(cardDescription, /^(Компилятор TypeScript|TypeScript compiler)/, file)
    }
    if (locale) assert.match(cardDescription, /[А-Яа-я]/, file)
    else assert.doesNotMatch(cardDescription, /[А-Яа-я]/, file)
    const alternate = base + (locale ? "" : "ru/") + (page === "index.html" ? "" : page)
    assert.ok(html.includes(`href="${alternate}"`), "Missing language link in " + file)
    if (page === "index.html") {
      assert.ok(html.includes(`${base}weld-icon.png`), "Missing Weld brand mark in " + file)
      assert.ok(!html.includes('aria-label="weld_jobs"'), "Home must not be a roleplay demo: " + file)
    }
    if (page === "start.html" || page === "packages.html") {
      assert.ok(html.includes("--release"), "Missing build commands in " + file)
    }
    if (page === "packages.html") {
      assert.ok(html.includes("shared-utils") && html.includes("Weld.lock"), "Missing dependency walkthrough in " + file)
    }
    if (page === "ui.html") {
      assert.ok(html.includes('aria-label="weld_jobs"'), "Missing job-list browser demo in " + file)
      for (const token of ["weld_ui_inspect", "layoutFlex", "weld_sign_use"])
        assert.ok(html.includes(token), file)
    }
    if (page === "network.html") {
      for (const token of ["handleAsync", "Network.replica", "Network.traffic"])
        assert.ok(html.includes(token), file)
    }
    if (page === "cami.html") {
      for (const token of ["weld_cami_probe", "cami-probe.inspect", "IsSuperAdmin", "weld-cami"])
        assert.ok(html.includes(token), "Missing " + token + " in " + file)
    }
    if (page === "mysqloo.html") {
      for (const token of ["weld_mysql_probe", "weld_mysqloo_receipts", "gmsv_mysqloo_linux64.dll"])
        assert.ok(html.includes(token), "Missing " + token + " in " + file)
    }
    if (page === "storage.html") {
      assert.ok(
        html.includes("weld_notes") && html.includes("sql.QueryTyped"),
        "Storage guide missing in " + file,
      )
    }
    if (page === "inventory.html") {
      assert.ok(
        html.includes("weld_f4") && html.includes("weld_inventory_f4") && html.includes("snapshot_v4"),
        "Missing F4 commands in " + file,
      )
      assert.equal(html.match(/aria-pressed="false"/g)?.length, 100, "Missing inventory slots in " + file)
    }
    if (page === "motion.html") {
      assert.ok(
        html.includes("Add one") && html.includes("Count updated"),
        "Counter example missing in " + file,
      )
    }
    if (page === "hooks.html")
      assert.equal(html.match(/href="https:\/\/wiki\.facepunch\.com\/gmod\/GM:/g)?.length, count, file)
    for (const [, path] of html.matchAll(/(?:href|src)="(\/[^"?#]*)/g)) {
      assert.ok(path.startsWith(base), file + " points outside " + base + " to " + path)
      assert.ok(existsSync(root + path.slice(base.length) + (path.endsWith("/") ? "index.html" : "")), path)
    }
  }
}
console.log("Verified locale links, hook counts, local URLs and link-preview metadata under " + base)
