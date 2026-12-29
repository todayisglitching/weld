import { createHash } from "node:crypto"
import { lstatSync, readFileSync } from "node:fs"
import type { Kind, Realm } from "./lua.ts"

export interface Parameter {
  name: string
  type: string
  optional?: boolean
  rest?: boolean
}
export interface DocEntry {
  kind: Kind
  owner: string
  name: string
  realm: Realm
  parameters: Parameter[]
  returns: string[]
  source: string
  deprecated?: boolean
  internal?: boolean
}
export interface DocCache {
  format: 1
  revision: string
  complete: boolean
  entries: DocEntry[]
}
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/
const names = (v: unknown) => typeof v === "string" && identifier.test(v)
const namespace = (v: unknown) => typeof v === "string" && v.split(".").every((part) => identifier.test(part))
function record(v: unknown, label: string): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw Error(label + " must be an object")
  return v as Record<string, unknown>
}
function string(v: unknown, label: string, max = 256): string {
  if (typeof v !== "string" || !v.trim() || v.length > max || /[\x00-\x1f]/.test(v))
    throw Error("Invalid " + label)
  return v
}
function bool(v: unknown, label: string): boolean {
  if (v !== undefined && typeof v !== "boolean") throw Error("Invalid " + label)
  return v === true
}
function source(v: unknown) {
  const s = string(v, "source", 1024),
    url = new URL(s)
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw Error("Documentation source must be a plain HTTPS page URL")
  return s
}
export function normalizeDocs(raw: unknown): DocCache {
  const root = record(raw, "docs")
  if (root.format !== 1 || !Array.isArray(root.entries) || root.entries.length > 10_000)
    throw Error("Expected documentation cache format 1 with entries")
  const entries = root.entries.map((item, index): DocEntry => {
    const d = record(item, "entry " + index)
    if (
      !["library", "class", "global"].includes(d.kind as string) ||
      !names(d.name) ||
      (d.kind === "global" ? d.owner !== "" : d.kind === "library" ? !namespace(d.owner) : !names(d.owner)) ||
      !["client", "server", "shared", "menu", "unknown"].includes(d.realm as string)
    )
      throw Error("Invalid API identity or realm at entry " + index)
    if (
      !Array.isArray(d.parameters) ||
      d.parameters.length > 64 ||
      !Array.isArray(d.returns) ||
      d.returns.length > 16
    )
      throw Error("Invalid signature at entry " + index)
    const parameters = d.parameters.map((p): Parameter => {
      const a = record(p, "parameter")
      if (!names(a.name) || a.name === "this") throw Error("Invalid parameter name")
      return {
        name: a.name as string,
        type: string(a.type, "parameter type"),
        optional: bool(a.optional, "optional"),
        rest: bool(a.rest, "rest"),
      }
    })
    return {
      kind: d.kind as Kind,
      owner: d.owner as string,
      name: d.name as string,
      realm: d.realm as Realm,
      parameters,
      returns: d.returns.map((t) => string(t, "return type")),
      source: source(d.source),
      deprecated: bool(d.deprecated, "deprecated"),
      internal: bool(d.internal, "internal"),
    }
  })
  return {
    format: 1,
    revision: string(root.revision, "revision"),
    complete: bool(root.complete, "complete"),
    entries,
  }
}
export function readDocs(file: string) {
  const stat = lstatSync(file)
  if (!stat.isFile() || stat.size > 16 * 1024 * 1024)
    throw Error("Documentation cache must be a regular JSON file below 16 MiB")
  const bytes = readFileSync(file)
  return {
    cache: normalizeDocs(JSON.parse(bytes.toString("utf8"))),
    sha256: createHash("sha256").update(bytes).digest("hex"),
  }
}
