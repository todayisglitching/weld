import { createHash } from "node:crypto"
import { lstatSync, readFileSync, readdirSync } from "node:fs"
import { join, relative, resolve } from "node:path"

export type Kind = "library" | "class" | "global"
export type Realm = "client" | "server" | "shared" | "menu" | "unknown"
export interface LuaEvidence {
  kind: Kind
  owner: string
  name: string
  file: string
  line: number
  args: string[]
  realmHint: Realm
}
interface Token {
  text: string
  line: number
  string?: boolean
}

// This is a lexical discovery pass, NOT a Lua parser or a runtime loader.
// Preserve strings as opaque tokens (only literal metatable/module names are
// consumed); skip comments, including Lua long-bracket comments and GLua C-style comments.
function tokens(text: string): Token[] {
  const result: Token[] = []
  let i = 0,
    line = 1
  const advance = (end: number) => {
    for (; i < end; i++) if (text[i] === "\n") line++
  }
  const longEnd = (at: number) => {
    const start = /^\[(=*)\[/.exec(text.slice(at))
    if (!start) return undefined
    const stop = "]" + start[1] + "]"
    const end = text.indexOf(stop, at + start[0].length)
    return end < 0 ? text.length : end + stop.length
  }
  while (i < text.length) {
    if (/\s/.test(text[i])) {
      advance(i + 1)
      continue
    }
    if (text.startsWith("--", i) || text.startsWith("//", i)) {
      const end = text.startsWith("--", i) ? longEnd(i + 2) : undefined
      const newline = text.indexOf("\n", i)
      advance(end ?? (newline < 0 ? text.length : newline))
      continue
    }
    if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2)
      advance(end < 0 ? text.length : end + 2)
      continue
    }
    const long = longEnd(i)
    if (long !== undefined) {
      result.push({ text: "", line, string: true })
      advance(long)
      continue
    }
    const ch = text[i]
    if (ch === "'" || ch === '"') {
      let end = i + 1
      while (end < text.length && text[end] !== ch) {
        end += text[end] === "\\" ? 2 : 1
      }
      const value = text.slice(i + 1, end)
      result.push({ text: value, line, string: true })
      advance(Math.min(end + 1, text.length))
      continue
    }
    const match = /^[A-Za-z_][A-Za-z0-9_]*|^\.\.\./.exec(text.slice(i))
    const value = match?.[0] ?? ch
    result.push({ text: value, line })
    advance(i + value.length)
  }
  return result
}
const ident = /^[A-Za-z_][A-Za-z0-9_]*$/
export function key(kind: Kind, owner: string, name: string) {
  return [kind, owner, name].join(":")
}
function realmHint(file: string): Realm {
  if (/(^|\/)menu(\/|$)/.test(file)) return "menu"
  if (/(^|\/)client(\/|$)|(^|\/)cl_/.test(file)) return "client"
  if (/(^|\/)server(\/|$)|(^|\/)sv_/.test(file)) return "server"
  if (/(^|\/)sh_/.test(file)) return "shared"
  return "unknown"
}

export function discoverLua(
  text: string,
  file: string,
  namespaces: ReadonlySet<string>,
  classes: ReadonlySet<string>,
): LuaEvidence[] {
  const t = tokens(text),
    aliases = new Map<string, Set<string>>()
  const at = (i: number, value: string) => t[i]?.text === value && !t[i].string
  const word = (i: number) => (t[i] && !t[i].string && ident.test(t[i].text) ? t[i].text : undefined)
  let moduleName: string | undefined
  for (let i = 0; i < t.length; i++) {
    if (
      at(i, "module") &&
      at(i + 1, "(") &&
      t[i + 2]?.string &&
      /^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)*$/.test(t[i + 2].text)
    )
      moduleName = t[i + 2].text
    const name = word(i)
    if (
      !name ||
      !at(i + 1, "=") ||
      !at(i + 2, "FindMetaTable") ||
      !at(i + 3, "(") ||
      !t[i + 4]?.string ||
      !at(i + 5, ")")
    )
      continue
    const owner = t[i + 4].text
    if (!classes.has(owner)) continue
    const values = aliases.get(name) ?? new Set<string>()
    values.add(owner)
    aliases.set(name, values)
  }
  const found: LuaEvidence[] = []
  for (let i = 0; i < t.length; i++) {
    let start = i,
      open: number,
      head: string | undefined,
      name: string | undefined,
      sep = ""
    if (at(i, "function") && !at(i - 1, "local")) {
      head = word(i + 1)
      if (!head) continue
      open = i + 2
      if (at(open, ".") || at(open, ":")) {
        sep = t[open].text
        name = word(open + 1)
        open += 2
      } else {
        name = head
        head = undefined
      }
    } else if (word(i) && at(i + 1, ".") && word(i + 2) && at(i + 3, "=") && at(i + 4, "function")) {
      head = word(i)
      name = word(i + 2)
      sep = "."
      open = i + 5
      start = i + 4
    } else continue
    if (!name || !at(open, "(")) continue
    const args: string[] = []
    let j = open + 1
    while (j < t.length && !at(j, ")")) {
      if (!word(j) && !at(j, "...")) break
      args.push(t[j++].text)
      if (!at(j, ",")) break
      j++
    }
    if (!at(j, ")")) continue
    let kind: Kind, owner: string
    if (!head) {
      kind = moduleName ? "library" : "global"
      owner = moduleName ?? ""
    } else if (aliases.get(head)?.size === 1) {
      kind = "class"
      owner = [...aliases.get(head)!][0]
      // Dot definitions on a metatable often take an explicit self argument.
      // Keep observed arguments unchanged; this evidence is not a signature.
    } else if (sep === "." && namespaces.has(head)) {
      kind = "library"
      owner = head
    } else continue
    found.push({ kind, owner, name, file, line: t[start].line, args, realmHint: realmHint(file) })
  }
  return found
}

export function scanLua(root: string, namespaces: ReadonlySet<string>, classes: ReadonlySet<string>) {
  root = resolve(root)
  if (!lstatSync(root).isDirectory()) throw Error("Lua root must be a real directory")
  const evidence: LuaEvidence[] = [],
    skippedLinks: string[] = []
  const digest = createHash("sha256")
  let files = 0,
    bytes = 0
  function visit(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
    )) {
      const path = join(dir, entry.name),
        label = relative(root, path).replaceAll("\\", "/")
      if (entry.isSymbolicLink()) {
        skippedLinks.push(label)
        continue
      }
      if (entry.isDirectory()) {
        visit(path)
        continue
      }
      if (!entry.isFile() || !entry.name.endsWith(".lua")) continue
      const stat = lstatSync(path)
      if (
        !stat.isFile() ||
        stat.size > 4 * 1024 * 1024 ||
        bytes + stat.size > 256 * 1024 * 1024 ||
        files >= 20_000
      )
        throw Error("Lua scan size limit or non-regular file: " + label)
      const content = readFileSync(path)
      files++
      bytes += content.length
      digest
        .update(label)
        .update("\0")
        .update(createHash("sha256").update(content).digest("hex"))
        .update("\n")
      evidence.push(...discoverLua(content.toString("utf8"), label, namespaces, classes))
    }
  }
  visit(root)
  return { files, bytes, sha256: digest.digest("hex"), skippedLinks, evidence }
}
