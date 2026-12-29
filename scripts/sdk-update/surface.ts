import { readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { collectDeclaredSurface, type Snapshot } from "../gmod-coverage.ts"
import type { DocEntry } from "./docs.ts"
import { key, type Kind, type Realm } from "./lua.ts"

interface Binding {
  kind: Kind
  owner: string
  name: string
  signature?: string
  realm: Realm
  file: string
  line: number
}
const compact = (s: string) => s.replace(/import\(["']\.\/index["']\)\./g, "").replace(/\s+/g, "")
function tags(node: ts.Node) {
  return ts.getJSDocTags(node)
}
function realm(node: ts.Node, inherit: Realm = "shared"): Realm {
  const values = tags(node).map((t) => t.tagName.text)
  return values.includes("client") && values.includes("server")
    ? "unknown"
    : values.includes("client")
      ? "client"
      : values.includes("server")
        ? "server"
        : values.includes("menu")
          ? "menu"
          : inherit
}
function canonicalType(node: ts.TypeNode): string {
  if (ts.isParenthesizedTypeNode(node)) return canonicalType(node.type)
  if (ts.isUnionTypeNode(node)) return [...new Set(node.types.map(canonicalType))].sort().join("|")
  if (ts.isArrayTypeNode(node)) {
    const element = canonicalType(node.elementType)
    return (element.includes("|") ? "(" + element + ")" : element) + "[]"
  }
  return compact(node.getText())
}
function signature(node: ts.SignatureDeclaration): string | undefined {
  if (node.typeParameters?.length || !node.type) return undefined
  return JSON.stringify([
    node.parameters
      .filter((p) => p.name.getText() !== "this")
      .map((p) => [p.type ? canonicalType(p.type) : "?", !!p.questionToken, !!p.dotDotDotToken]),
    canonicalType(node.type),
  ])
}
const memberName = (node: ts.NamedDeclaration) =>
  node.name && (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) ? node.name.text : undefined

export function inspectSurface(core: string, snapshot: Snapshot) {
  const names = collectDeclaredSurface(core)
  const aliases = new Map<string, string>()
  for (const [owner, entry] of Object.entries(snapshot.classes ?? {}))
    aliases.set(owner, entry.declaredAs ?? owner)
  const libraryAliases = new Map<string, string>()
  for (const [owner, entry] of Object.entries(snapshot.libraries ?? {}))
    libraryAliases.set(owner, entry.declaredAs ?? owner)
  const bindings = new Map<string, Binding[]>()
  const namespaces = new Map<string, Set<Realm>>()
  function add(
    kind: Kind,
    owner: string,
    name: string,
    node: ts.Node,
    src: ts.SourceFile,
    inherited: Realm = "shared",
    sig?: string,
  ) {
    const line = src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1
    const alias = tags(node).find((t) => ["customName", "weldCall"].includes(t.tagName.text))
    const custom =
      typeof alias?.comment === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(alias.comment.trim())
        ? alias.comment.trim()
        : undefined
    for (const id of new Set([name, name.replace(/^__weld_/, ""), ...(custom ? [custom] : [])])) {
      const k = key(kind, owner, id)
      const list = bindings.get(k) ?? []
      list.push({
        kind,
        owner,
        name: id,
        signature: sig,
        realm: realm(node, inherited),
        file: src.fileName,
        line,
      })
      bindings.set(k, list)
    }
  }
  function visitModule(
    node: ts.ModuleDeclaration,
    src: ts.SourceFile,
    owner = "",
    inherited: Realm = "shared",
  ) {
    if (!ts.isIdentifier(node.name)) return
    const full = owner ? owner + "." + node.name.text : node.name.text
    const scope = realm(node, inherited)
    const scopes = namespaces.get(full) ?? new Set<Realm>()
    scopes.add(scope)
    namespaces.set(full, scopes)
    add(owner ? "library" : "global", owner, node.name.text, node, src, inherited)
    if (!node.body) return
    if (ts.isModuleDeclaration(node.body)) {
      visitModule(node.body, src, full, scope)
      return
    }
    if (!ts.isModuleBlock(node.body)) return
    for (const stmt of node.body.statements) {
      if (ts.isFunctionDeclaration(stmt) && stmt.name)
        add("library", full, stmt.name.text, stmt, src, scope, signature(stmt))
      else if (ts.isModuleDeclaration(stmt)) {
        visitModule(stmt, src, full, scope)
      } else if (ts.isVariableStatement(stmt)) {
        for (const decl of stmt.declarationList.declarations)
          if (ts.isIdentifier(decl.name)) add("library", full, decl.name.text, stmt, src, scope)
      }
    }
  }
  for (const file of ["native.d.ts", "index.ts"]) {
    const source = ts.createSourceFile(
      file,
      readFileSync(join(core, file), "utf8"),
      ts.ScriptTarget.Latest,
      true,
    )
    for (const node of source.statements) {
      if (ts.isInterfaceDeclaration(node) && names.interfaces.has(node.name.text)) {
        for (const m of node.members) {
          const id = memberName(m)
          if (id)
            add(
              "class",
              node.name.text,
              id,
              m,
              source,
              realm(node),
              ts.isMethodSignature(m) ? signature(m) : undefined,
            )
        }
      } else if (file === "native.d.ts" && ts.isModuleDeclaration(node)) visitModule(node, source)
      else if (file === "native.d.ts" && ts.isFunctionDeclaration(node) && node.name)
        add("global", "", node.name.text, node, source, "shared", signature(node))
      else if (file === "native.d.ts" && ts.isVariableStatement(node))
        for (const decl of node.declarationList.declarations)
          if (ts.isIdentifier(decl.name)) add("global", "", decl.name.text, node, source)
    }
  }
  const ownerName = (kind: Kind, owner: string) =>
    kind === "class"
      ? (aliases.get(owner) ?? owner)
      : kind === "library"
        ? (libraryAliases.get(owner) ?? owner)
        : ""
  function existing(kind: Kind, owner: string, name: string): Binding[] {
    const actual = ownerName(kind, owner)
    const result: Binding[] = [],
      seen = new Set<string>()
    function find(p: string) {
      if (seen.has(p)) return
      seen.add(p)
      result.push(...(bindings.get(key(kind, p, name)) ?? []))
      if (kind === "class") for (const base of names.interfaceBases.get(p) ?? []) find(base)
    }
    find(actual)
    return result
  }
  return { names, namespaces, aliases, libraryAliases, existing, ownerName }
}
type Surface = ReturnType<typeof inspectSurface>

// Restrict generation to a small, auditable type grammar. More complex Lua
// signatures (callbacks, generic tables, varargs with mixed types, multi-return)
// stay in the report for deliberate manual mapping instead of guessing.
const reserved = new Set(
  "arguments eval break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with yield let static await interface implements package private protected public".split(
    " ",
  ),
)
const primitives = new Set([
  "string",
  "number",
  "boolean",
  "undefined",
  "void",
  "true",
  "false",
  "unknown",
  "never",
])
function typeText(raw: string, surface: Surface, native: boolean): string | undefined {
  const parts: string[] = []
  for (const part of raw.split("|")) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)(\[\])*$/.exec(part.trim())
    if (!match) return
    const source = match[1] === "nil" ? "undefined" : match[1]
    const name = surface.aliases.get(source) ?? source
    const arrays = part.trim().slice(match[1].length)
    if (primitives.has(name)) parts.push(name + arrays)
    else if (surface.names.interfaces.has(name))
      parts.push((native ? 'import("./index").' : "") + name + arrays)
    else return
  }
  return [...new Set(parts)]
    .sort((a, b) => (compact(a) < compact(b) ? -1 : compact(a) > compact(b) ? 1 : 0))
    .join(" | ")
}
export function generateSignature(doc: DocEntry, surface: Surface) {
  if (doc.realm === "unknown" || doc.realm === "menu") return { reason: "uncertain-or-menu-realm" } as const
  if (reserved.has(doc.name)) return { reason: "reserved-identifier" } as const
  const owner = surface.ownerName(doc.kind, doc.owner)
  const segments = owner ? owner.split(".") : []
  if (
    segments.some((part) => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(part) || reserved.has(part)) ||
    (doc.kind === "class" && segments.length !== 1)
  )
    return { reason: "invalid-or-reserved-owner-alias" } as const
  if (doc.kind === "class" && !surface.names.interfaces.has(owner))
    return { reason: "unknown-class" } as const
  if (doc.kind === "library") {
    // Check each parent too: math.foo can be an existing value rather than a
    // namespace, and a client-only parent cannot gain a server declaration.
    let parent = ""
    for (const segment of segments) {
      const current = parent ? parent + "." + segment : segment
      const scopes = surface.namespaces.get(current)
      if (scopes) {
        if ([...scopes].some((scope) => scope !== "shared" && scope !== doc.realm))
          return { reason: "namespace-realm-conflict" } as const
      } else if (surface.existing(parent ? "library" : "global", parent, segment).length) {
        return { reason: "namespace-collision" } as const
      }
      parent = current
    }
  }
  if (doc.returns.length > 1) return { reason: "multi-return-needs-manual-lua-abi" } as const
  const native = doc.kind !== "class"
  const ret = typeText(doc.returns[0] ?? "void", surface, native)
  if (!ret) return { reason: "unknown-or-complex-return-type" } as const
  const args: string[] = [],
    normalized: unknown[] = [],
    used = new Set<string>()
  let optional = false
  for (const [i, p] of doc.parameters.entries()) {
    const t = typeText(p.type, surface, native)
    if (
      !t ||
      t.includes("void") ||
      used.has(p.name) ||
      (p.rest && (p.optional || i !== doc.parameters.length - 1)) ||
      (optional && !p.optional && !p.rest)
    )
      return { reason: "unknown-or-invalid-parameter" } as const
    used.add(p.name)
    optional ||= !!p.optional
    const name = reserved.has(p.name) ? "_" + p.name : p.name
    if (args.some((arg) => arg.replace(/^\.\.\./, "").split(/[:?]/)[0] === name))
      return { reason: "parameter-name-collision" } as const
    const actual = p.rest ? (t.includes(" | ") ? "(" + t + ")" : t) + "[]" : t
    args.push((p.rest ? "..." : "") + name + (p.optional ? "?" : "") + ": " + actual)
    normalized.push([compact(actual), !!p.optional, !!p.rest])
  }
  const param = (native ? ["this: void", ...args] : args).join(", ")
  const tag = doc.realm === "shared" ? "" : "  /** @" + doc.realm + " */\n"
  const statement =
    doc.kind === "global"
      ? (doc.realm === "shared" ? "" : "/** @" + doc.realm + " */\n") +
        "declare function " +
        doc.name +
        "(" +
        param +
        "): " +
        ret
      : doc.kind === "library"
        ? tag + "  function " + doc.name + "(" + param + "): " + ret
        : tag + "  " + doc.name + "(" + param + "): " + ret
  return { owner, statement, normalized: JSON.stringify([normalized, compact(ret)]) } as const
}
