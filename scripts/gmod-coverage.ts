#!/usr/bin/env node
// Diff the pinned Facepunch wiki API listing against the declared Weld SDK
// surface. This is a reporting tool: it never edits SDK files or the snapshot.
import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import ts from "typescript"

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const SCRIPT_DIR = dirname(SCRIPT_PATH)
const REPO_ROOT = resolve(SCRIPT_DIR, "..")

export const DEFAULT_SNAPSHOT_PATH = resolve(SCRIPT_DIR, "gmod-api-snapshot.json")
export const DEFAULT_CORE_DIR = resolve(REPO_ROOT, "packages/core")

export interface SnapshotEntry {
  members: string[]
  deprecated?: string[]
  internal?: string[]
  declaredAs?: string
}

export interface Snapshot {
  source?: string
  fetched?: string
  libraries?: Record<string, SnapshotEntry>
  classes?: Record<string, SnapshotEntry>
  excluded?: Record<string, string>
}

export interface DeclaredSurface {
  /** Declared `declare namespace <name>` functions, including merged and nested namespaces. */
  namespaces: Map<string, Set<string>>
  /** Exported interfaces from `index.ts`, including declaration-merging blocks. */
  interfaces: Map<string, Set<string>>
  /** Base interfaces per exported interface (`extends` clauses). */
  interfaceBases: Map<string, Set<string>>
}

export interface CoverageEntry {
  kind: "library" | "class"
  name: string
  declaredAs?: string
  members: number
  checked: number
  deprecated: number
  excluded: number
  internal: number
  declared: number
  missing: string[]
  missingCount: number
}

export interface CoverageTotals {
  libraries: number
  classes: number
  members: number
  checked: number
  deprecated: number
  excluded: number
  internal: number
  missing: number
}

export interface CoverageReport {
  snapshot: { path: string; source?: string; fetched?: string }
  core: string
  libraries: CoverageEntry[]
  classes: CoverageEntry[]
  excluded: Record<string, string>
  totals: CoverageTotals
  allowMissing: boolean
  passed: boolean
}

export interface CoverageOptions {
  snapshotPath?: string
  coreDir?: string
  allowMissing?: boolean
}

const USAGE = `Usage: node scripts/gmod-coverage.ts [options]

Diffs scripts/gmod-api-snapshot.json against packages/core declarations.

Options:
  --snapshot <path>  API snapshot to read (default: scripts/gmod-api-snapshot.json)
  --core <dir>       Core SDK directory containing native.d.ts and index.ts
                     (default: packages/core)
  --allow-missing    Exit 0 even when non-deprecated, non-excluded names are missing
  --json             Print the report as JSON instead of human-readable text
  -h, --help         Show this help

Exit codes: 0 = covered (or allowed), 1 = missing names, 2 = usage/read error.`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function asStringArray(value: unknown, label: string): string[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${label} must be an array of strings`)
  }
  return value
}

function parseEntry(value: unknown, label: string): SnapshotEntry {
  if (!isRecord(value)) throw new Error(`${label} must be an object`)
  const members = asStringArray(value.members, `${label}.members`)
  if (!members) throw new Error(`${label}.members must be an array of strings`)
  const deprecated = asStringArray(value.deprecated, `${label}.deprecated`)
  const internal = asStringArray(value.internal, `${label}.internal`)
  const declaredAs = value.declaredAs
  if (declaredAs !== undefined && typeof declaredAs !== "string") {
    throw new Error(`${label}.declaredAs must be a string`)
  }
  return { members, deprecated, internal, declaredAs }
}

export function normalizeSnapshot(value: unknown): Snapshot {
  if (!isRecord(value)) throw new Error("snapshot root must be an object")
  const snapshot: Snapshot = {}
  if (value.source !== undefined) {
    if (typeof value.source !== "string") throw new Error("snapshot.source must be a string")
    snapshot.source = value.source
  }
  if (value.fetched !== undefined) {
    if (typeof value.fetched !== "string") throw new Error("snapshot.fetched must be a string")
    snapshot.fetched = value.fetched
  }
  if (value.libraries !== undefined) {
    if (!isRecord(value.libraries)) throw new Error("snapshot.libraries must be an object")
    snapshot.libraries = {}
    for (const [name, entry] of Object.entries(value.libraries)) {
      snapshot.libraries[name] = parseEntry(entry, `snapshot.libraries.${name}`)
    }
  }
  if (value.classes !== undefined) {
    if (!isRecord(value.classes)) throw new Error("snapshot.classes must be an object")
    snapshot.classes = {}
    for (const [name, entry] of Object.entries(value.classes)) {
      snapshot.classes[name] = parseEntry(entry, `snapshot.classes.${name}`)
    }
  }
  if (value.excluded !== undefined) {
    if (!isRecord(value.excluded)) throw new Error("snapshot.excluded must be an object")
    snapshot.excluded = {}
    for (const [key, reason] of Object.entries(value.excluded)) {
      if (typeof reason !== "string") throw new Error(`snapshot.excluded.${key} must be a string`)
      snapshot.excluded[key] = reason
    }
  }
  return snapshot
}

export function loadSnapshot(path: string): Snapshot {
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch (error) {
    throw new Error(`cannot read snapshot ${path}: ${errorMessage(error)}`)
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    throw new Error(`cannot parse snapshot ${path}: ${errorMessage(error)}`)
  }
  return normalizeSnapshot(raw)
}

function exportKeyword(node: ts.InterfaceDeclaration): boolean {
  return node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false
}

function strippedName(name: string): string {
  return name.startsWith("__weld_") ? name.slice("__weld_".length) : name
}

function interfaceMemberName(member: ts.TypeElement): string | undefined {
  if (
    !ts.isPropertySignature(member) &&
    !ts.isMethodSignature(member) &&
    !ts.isGetAccessorDeclaration(member) &&
    !ts.isSetAccessorDeclaration(member)
  ) {
    return undefined
  }
  const name = member.name
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) {
    return strippedName(name.text)
  }
  return undefined
}

function collectNamespaceMembers(block: ts.ModuleBlock, prefix: string, target: Set<string>): void {
  for (const inner of block.statements) {
    if (ts.isFunctionDeclaration(inner) && inner.name) {
      target.add(prefix + strippedName(inner.name.text))
    } else if (
      ts.isModuleDeclaration(inner) &&
      ts.isIdentifier(inner.name) &&
      inner.body &&
      ts.isModuleBlock(inner.body)
    ) {
      collectNamespaceMembers(inner.body, prefix + inner.name.text + ".", target)
    }
  }
}

function collectNamespaces(source: ts.SourceFile, target: Map<string, Set<string>>): void {
  for (const statement of source.statements) {
    if (!ts.isModuleDeclaration(statement) || !ts.isIdentifier(statement.name) || !statement.body) continue
    if (!ts.isModuleBlock(statement.body)) continue
    const namespace = statement.name.text
    let functions = target.get(namespace)
    if (!functions) {
      functions = new Set()
      target.set(namespace, functions)
    }
    collectNamespaceMembers(statement.body, "", functions)
  }
}

function heritageName(type: ts.ExpressionWithTypeArguments): string | undefined {
  if (ts.isIdentifier(type.expression)) return type.expression.text
  if (ts.isPropertyAccessExpression(type.expression)) return type.expression.name.text
  return undefined
}

function collectExportedInterfaces(
  source: ts.SourceFile,
  target: Map<string, Set<string>>,
  bases: Map<string, Set<string>>,
): void {
  const groups = new Map<string, { exported: boolean; members: Set<string>; bases: Set<string> }>()
  for (const statement of source.statements) {
    if (!ts.isInterfaceDeclaration(statement)) continue
    const name = statement.name.text
    let group = groups.get(name)
    if (!group) {
      group = { exported: false, members: new Set(), bases: new Set() }
      groups.set(name, group)
    }
    if (exportKeyword(statement)) group.exported = true
    for (const heritage of statement.heritageClauses ?? []) {
      if (heritage.token !== ts.SyntaxKind.ExtendsKeyword) continue
      for (const type of heritage.types) {
        const base = heritageName(type)
        if (base !== undefined) group.bases.add(base)
      }
    }
    for (const member of statement.members) {
      const memberName = interfaceMemberName(member)
      if (memberName !== undefined) group.members.add(memberName)
    }
  }
  for (const [name, group] of groups) {
    if (!group.exported) continue
    let members = target.get(name)
    if (!members) {
      members = new Set()
      target.set(name, members)
    }
    for (const member of group.members) members.add(member)
    let parents = bases.get(name)
    if (!parents) {
      parents = new Set()
      bases.set(name, parents)
    }
    for (const base of group.bases) parents.add(base)
  }
}

function parseSourceFile(path: string): ts.SourceFile {
  let text: string
  try {
    text = readFileSync(path, "utf8")
  } catch (error) {
    throw new Error(`cannot read ${path}: ${errorMessage(error)}`)
  }
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
}

export function collectDeclaredSurface(coreDir: string): DeclaredSurface {
  const namespaces = new Map<string, Set<string>>()
  const interfaces = new Map<string, Set<string>>()
  const interfaceBases = new Map<string, Set<string>>()
  const nativePath = resolve(coreDir, "native.d.ts")
  const indexPath = resolve(coreDir, "index.ts")
  collectNamespaces(parseSourceFile(nativePath), namespaces)
  collectNamespaces(parseSourceFile(indexPath), namespaces)
  collectExportedInterfaces(parseSourceFile(indexPath), interfaces, interfaceBases)
  return { namespaces, interfaces, interfaceBases }
}

function diffEntry(
  kind: "library" | "class",
  name: string,
  entry: SnapshotEntry,
  declared: Set<string>,
  excluded: Record<string, string>,
): CoverageEntry {
  const deprecated = new Set(entry.deprecated ?? [])
  const internal = new Set(entry.internal ?? [])
  const missing: string[] = []
  let checked = 0
  let deprecatedCount = 0
  let excludedCount = 0
  let internalCount = 0
  for (const member of entry.members) {
    if (internal.has(member)) internalCount++
    if (Object.hasOwn(excluded, `${kind}:${member}`)) {
      excludedCount++
      continue
    }
    if (deprecated.has(member)) {
      deprecatedCount++
      continue
    }
    checked++
    if (!declared.has(member)) missing.push(member)
  }
  missing.sort()
  const result: CoverageEntry = {
    kind,
    name,
    members: entry.members.length,
    checked,
    deprecated: deprecatedCount,
    excluded: excludedCount,
    internal: internalCount,
    declared: declared.size,
    missing,
    missingCount: missing.length,
  }
  if (entry.declaredAs !== undefined) result.declaredAs = entry.declaredAs
  return result
}

function surfaceForLibrary(entry: SnapshotEntry, name: string, surface: DeclaredSurface): Set<string> {
  return surface.namespaces.get(entry.declaredAs ?? name) ?? new Set<string>()
}

function surfaceForClass(entry: SnapshotEntry, name: string, surface: DeclaredSurface): Set<string> {
  const root = entry.declaredAs ?? name
  const members = new Set<string>()
  const seen = new Set<string>()
  const visit = (current: string) => {
    if (seen.has(current)) return
    seen.add(current)
    for (const member of surface.interfaces.get(current) ?? []) members.add(member)
    for (const base of surface.interfaceBases.get(current) ?? []) visit(base)
  }
  visit(root)
  return members
}

function sortedEntries(record: Record<string, SnapshotEntry> | undefined): Array<[string, SnapshotEntry]> {
  return Object.entries(record ?? {}).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
}

export function computeCoverage(
  snapshot: Snapshot,
  surface: DeclaredSurface,
  options: CoverageOptions = {},
): CoverageReport {
  const excluded = snapshot.excluded ?? {}
  const libraries = sortedEntries(snapshot.libraries).map(([name, entry]) =>
    diffEntry("library", name, entry, surfaceForLibrary(entry, name, surface), excluded),
  )
  const classes = sortedEntries(snapshot.classes).map(([name, entry]) =>
    diffEntry("class", name, entry, surfaceForClass(entry, name, surface), excluded),
  )
  const totals: CoverageTotals = {
    libraries: libraries.length,
    classes: classes.length,
    members: 0,
    checked: 0,
    deprecated: 0,
    excluded: 0,
    internal: 0,
    missing: 0,
  }
  for (const entry of [...libraries, ...classes]) {
    totals.members += entry.members
    totals.checked += entry.checked
    totals.deprecated += entry.deprecated
    totals.excluded += entry.excluded
    totals.internal += entry.internal
    totals.missing += entry.missingCount
  }
  const allowMissing = options.allowMissing ?? false
  return {
    snapshot: {
      path: options.snapshotPath ?? DEFAULT_SNAPSHOT_PATH,
      source: snapshot.source,
      fetched: snapshot.fetched,
    },
    core: options.coreDir ?? DEFAULT_CORE_DIR,
    libraries,
    classes,
    excluded,
    totals,
    allowMissing,
    passed: totals.missing === 0 || allowMissing,
  }
}

function formatEntry(entry: CoverageEntry): string {
  const details = [
    `${entry.members} members`,
    `${entry.missingCount} missing`,
    `${entry.deprecated} deprecated`,
    `${entry.excluded} excluded`,
  ]
  if (entry.internal > 0) details.push(`${entry.internal} internal`)
  const label =
    entry.declaredAs && entry.declaredAs !== entry.name ? `${entry.name} -> ${entry.declaredAs}` : entry.name
  let line = `  ${label.padEnd(28)} ${details.join(", ")}`
  if (entry.missing.length > 0) line += `\n      missing: ${entry.missing.join(", ")}`
  return line
}

export function formatReport(report: CoverageReport): string {
  const lines: string[] = []
  lines.push("GMod API coverage")
  const source = report.snapshot.source ? `, source ${report.snapshot.source}` : ""
  const fetched = report.snapshot.fetched ? ` (fetched ${report.snapshot.fetched})` : ""
  lines.push(`snapshot: ${report.snapshot.path}${fetched}${source}`)
  lines.push(`core: ${report.core}`)
  lines.push("")
  lines.push(`Libraries (${report.libraries.length}):`)
  if (report.libraries.length === 0) lines.push("  (none)")
  for (const entry of report.libraries) lines.push(formatEntry(entry))
  lines.push("")
  lines.push(`Classes (${report.classes.length}):`)
  if (report.classes.length === 0) lines.push("  (none)")
  for (const entry of report.classes) lines.push(formatEntry(entry))
  lines.push("")
  const excludedKeys = Object.keys(report.excluded).sort()
  lines.push(`Excluded reasons (${excludedKeys.length}):`)
  if (excludedKeys.length === 0) lines.push("  (none)")
  for (const key of excludedKeys) lines.push(`  ${key} - ${report.excluded[key]}`)
  lines.push("")
  lines.push(
    `Totals: ${report.totals.members} members, ${report.totals.missing} missing, ${report.totals.deprecated} deprecated, ` +
      `${report.totals.excluded} excluded, ${report.totals.internal} internal ` +
      `(checked ${report.totals.checked} non-skipped names across ${report.totals.libraries} libraries and ${report.totals.classes} classes).`,
  )
  if (report.totals.missing === 0) {
    lines.push("Coverage gate: PASSED")
  } else if (report.allowMissing) {
    lines.push(`Coverage gate: ${report.totals.missing} missing (allowed by --allow-missing)`)
  } else {
    lines.push(`Coverage gate: FAILED - ${report.totals.missing} missing (use --allow-missing to exit 0)`)
  }
  return lines.join("\n")
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function main(argv: string[] = process.argv.slice(2)): number {
  if (argv[0] === "--") argv = argv.slice(1)
  let values: {
    snapshot?: string
    core?: string
    json?: boolean
    "allow-missing"?: boolean
    help?: boolean
  }
  try {
    const parsed = parseArgs({
      args: argv,
      options: {
        snapshot: { type: "string" },
        core: { type: "string" },
        json: { type: "boolean", default: false },
        "allow-missing": { type: "boolean", default: false },
        help: { type: "boolean", short: "h", default: false },
      },
      allowPositionals: false,
    })
    values = parsed.values
  } catch (error) {
    process.stderr.write(`gmod-coverage: ${errorMessage(error)}\n\n${USAGE}\n`)
    return 2
  }
  if (values.help) {
    process.stdout.write(`${USAGE}\n`)
    return 0
  }
  const cwd = process.cwd()
  const snapshotPath = values.snapshot ? resolve(cwd, values.snapshot) : DEFAULT_SNAPSHOT_PATH
  const coreDir = values.core ? resolve(cwd, values.core) : DEFAULT_CORE_DIR
  try {
    const snapshot = loadSnapshot(snapshotPath)
    const surface = collectDeclaredSurface(coreDir)
    const report = computeCoverage(snapshot, surface, {
      snapshotPath,
      coreDir,
      allowMissing: values["allow-missing"] ?? false,
    })
    if (values.json) {
      process.stdout.write(`${JSON.stringify(report, null, 2)}\n`)
    } else {
      process.stdout.write(`${formatReport(report)}\n`)
    }
    return report.passed ? 0 : 1
  } catch (error) {
    process.stderr.write(`gmod-coverage: ${errorMessage(error)}\n`)
    return 2
  }
}

function isDirectRun(): boolean {
  const entry = process.argv[1]
  if (!entry) return false
  try {
    return pathToFileURL(resolve(entry)).href === import.meta.url
  } catch {
    return false
  }
}

if (isDirectRun()) {
  process.exitCode = main()
}
