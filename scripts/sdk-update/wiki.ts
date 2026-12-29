import { writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import { setTimeout as delay } from "node:timers/promises"
import { normalizeDocs, type DocEntry } from "./docs.ts"

const wiki = "https://wiki.facepunch.com/gmod/"
const method = /^[A-Za-z_][A-Za-z0-9_]*:[A-Za-z_][A-Za-z0-9_]*$/

// The public edit form contains the original wiki markup. Decode the HTML
// wrapper once, then read only the signature and discard prose and examples.
function markup(html: string) {
  const text = /<textarea\b[^>]*\bid="edit_value"[^>]*>([\s\S]*?)<\/textarea>/i.exec(html)?.[1]
  if (!text) throw Error("Missing Wiki source field")
  const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }
  return text.replace(/&(amp|lt|gt|quot|apos|#x[0-9a-f]+|#\d+);/gi, (_, key: string) =>
    key.startsWith("#")
      ? String.fromCodePoint(key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1)))
      : entities[key.toLowerCase()],
  )
}

function attribute(tag: string, key: string) {
  return new RegExp("\\s" + key + '\\s*=\\s*"([^"]*)"').exec(tag)?.[1]
}

function fields(body: string, kind: "arg" | "ret") {
  const group = new RegExp("<" + kind + "s\\s*>([\\s\\S]*?)</" + kind + "s>").exec(body)?.[1] ?? ""
  const tags = [...group.matchAll(new RegExp("<" + kind + "\\s+[^>]*>", "g"))].map((m) => m[0])
  if (
    tags.length !== (body.match(new RegExp("<" + kind + "\\b", "g")) ?? []).length ||
    (body.includes("<" + kind + "s") &&
      !tags.length &&
      !new RegExp("<" + kind + "s\\s*(?:/>|>\\s*</" + kind + "s>)").test(body))
  )
    throw Error("Unsupported Wiki " + kind + " block")
  return tags
}

export function parseMethod(page: string, html: string): DocEntry {
  if (!method.test(page)) throw Error("Expected Class:Method")
  const [owner, name] = page.split(":")
  const match = /^\s*(<function\s+[^>]+>)([\s\S]*?)<\/function>/.exec(markup(html))
  if (
    !match ||
    attribute(match[1], "parent") !== owner ||
    attribute(match[1], "name") !== name ||
    attribute(match[1], "type") !== "classfunc"
  )
    throw Error("Unexpected Wiki method for " + page)
  const body = match[2].replace(/<description>[\s\S]*?<\/description>/g, "")
  const realm = /<realm>([^<]+)<\/realm>/.exec(body)?.[1].trim().toLowerCase()
  const parameters = fields(body, "arg").map((tag) => ({
    name: attribute(tag, "name"),
    type: attribute(tag, "type"),
    optional: attribute(tag, "default") !== undefined,
  }))
  const returns = fields(body, "ret").map((tag) => attribute(tag, "type"))
  const entry = {
    kind: "class",
    owner,
    name,
    source: wiki + page,
    parameters,
    returns,
    realm: realm && ["shared", "client", "server", "menu"].includes(realm) ? realm : "unknown",
    deprecated: /<deprecated\b/i.test(match[2]),
    internal: /<internal\b/i.test(match[2]),
  }
  return normalizeDocs({ format: 1, revision: "partial", complete: false, entries: [entry] }).entries[0]
}

async function main() {
  const { values, positionals } = parseArgs({
    options: { out: { type: "string" }, help: { type: "boolean" } },
    allowPositionals: true,
  })
  const pages = [...new Set(positionals)].sort()
  const usage = "pnpm sdk:fetch --out <new.json> Class:Method [Class:Method ...]"
  if (values.help) return console.log(usage)
  if (!values.out || !pages.length || !pages.every((page) => method.test(page))) throw Error(usage)
  const entries: DocEntry[] = []
  for (const page of pages) {
    if (entries.length) await delay(1000)
    const response = await fetch(wiki + page + "~edit", {
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok) throw Error(page + ": HTTP " + response.status)
    entries.push(parseMethod(page, await response.text()))
  }
  const cache = { format: 1, revision: new Date().toISOString(), complete: false, entries }
  writeFileSync(values.out, JSON.stringify(cache, null, 2) + "\n", { flag: "wx" })
  console.log("Saved " + entries.length + " method signatures to " + values.out)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main().catch((error) => {
    console.error("sdk:fetch:", error.message)
    process.exitCode = 1
  })
