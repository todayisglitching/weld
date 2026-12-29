#!/usr/bin/env node
import { createHash } from "node:crypto"
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
  rmdirSync,
  realpathSync,
} from "node:fs"
import { dirname, join, relative, resolve, isAbsolute, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import { DEFAULT_CORE_DIR, DEFAULT_SNAPSHOT_PATH, loadSnapshot } from "./gmod-coverage.ts"
import { key, scanLua, type LuaEvidence } from "./sdk-update/lua.ts"
import { readDocs, type DocEntry } from "./sdk-update/docs.ts"
import { generateSignature, inspectSurface } from "./sdk-update/surface.ts"

const usage = `Usage: pnpm sdk:update [--lua <garrysmod/lua>] [--docs <cache.json>]
  --lua <dir>       Discover named Lua definitions without executing Lua
  --docs <file>     Local signature cache (format 1; schema below)
  --previous-docs <file>  Compare previous docs cache for removal candidates
  --snapshot <file> Names/aliases baseline (default: scripts/gmod-api-snapshot.json)
  --core <dir>      Existing SDK (default: packages/core)
  --out <new-dir>   Write report.json and declaration review snippets
  --json            Print complete report; default prints summary
  --check           Exit 1 for documented changes needing review
                    (Lua-only evidence is not a failing check)
  --help
Without --out the script only reads and reports. Never edits the SDK.
Output: report.json, native.additions.d.ts and class.additions.ts.
Generated snippets are review-only. Merge selected signatures into the
native.d.ts or scripts/core/*.ts.in, then run pnpm sdk:generate and pnpm check.

Docs cache schema (illustrative, not a real GMod API):
{"format":1,"revision":"2026-12-29","complete":false,"entries":[
  {"kind":"library","owner":"example","name":"GetValue","realm":"shared",
   "parameters":[{"name":"id","type":"number"}],"returns":["boolean"],
   "source":"https://wiki.facepunch.com/gmod/example.GetValue"}
]}
kind: library (dotted owner allowed), class or global (global owner is empty).
realm: shared, client, server, menu or unknown (last two require review).
Types: primitives, known interfaces, array/union, nil -> undefined.
Use optional:true or rest:true on parameters; rest type is element type.
Unsupported/colliding/changed signatures require manual review.
Mark explicitly internal/deprecated docs with internal:true/deprecated:true.
Set complete:true only for a complete comparable documentation revision.
Only then absent documented names become removal candidates, never deletions.
The cache must be locally normalized; no automatic wiki scraping or Lua execution.
Lua-only observations include possible internal/local/conditional definitions;
argument names and path-based realm hints do not prove types or availability.
`
export interface Options {
  lua?: string
  docs?: string
  previousDocs?: string
  snapshot?: string
  core?: string
}
type Status =
  | "addition"
  | "changed"
  | "conflict"
  | "manual-review"
  | "removal-candidate"
  | "lua-only"
  | "excluded"
interface Candidate {
  key: string
  status: Status
  docs?: DocEntry[]
  existing?: ReturnType<ReturnType<typeof inspectSurface>["existing"]>
  lua?: LuaEvidence[]
  reason?: string
  declaration?: string
}
const sort = <T>(a: T[], id: (v: T) => string) =>
  a.sort((x, y) => (id(x) < id(y) ? -1 : id(x) > id(y) ? 1 : 0))
export function updateSdk(options: Options) {
  const snapshotFile = options.snapshot ?? DEFAULT_SNAPSHOT_PATH,
    core = options.core ?? DEFAULT_CORE_DIR
  const snapshot = loadSnapshot(snapshotFile)
  const surface = inspectSurface(core, snapshot)
  const docs = options.docs ? readDocs(options.docs) : undefined
  const previous = options.previousDocs ? readDocs(options.previousDocs) : undefined
  if (!options.lua && !docs) throw Error("Provide --lua or --docs")
  if (previous && !docs) throw Error("--previous-docs requires --docs")
  const namespaces = new Set([
    ...surface.namespaces.keys(),
    ...Object.keys(snapshot.libraries ?? {}),
    ...(docs?.cache.entries.filter((d) => d.kind === "library").map((d) => d.owner) ?? []),
  ])
  const classes = new Set([
    ...surface.names.interfaces.keys(),
    ...Object.keys(snapshot.classes ?? {}),
    ...(docs?.cache.entries.filter((d) => d.kind === "class").map((d) => d.owner) ?? []),
  ])
  const lua = options.lua ? scanLua(options.lua, namespaces, classes) : undefined
  const byLua = new Map<string, LuaEvidence[]>(),
    byDocs = new Map<string, DocEntry[]>()
  for (const e of lua?.evidence ?? []) {
    const id = key(e.kind, e.owner, e.name)
    const values = byLua.get(id) ?? []
    values.push(e)
    byLua.set(id, values)
  }
  for (const d of docs?.cache.entries ?? []) {
    const id = key(d.kind, d.owner, d.name)
    const values = byDocs.get(id) ?? []
    values.push(d)
    byDocs.set(id, values)
  }
  const candidates: Candidate[] = [],
    native: string[] = [],
    classBlocks = new Map<string, string[]>(),
    libBlocks = new Map<string, string[]>()
  const rendered = new Map<string, string[]>()
  // Aliased API identities must not generate the same Weld declaration twice.
  for (const [id, entries] of byDocs) {
    const d = entries[0],
      k = key(d.kind, surface.ownerName(d.kind, d.owner), d.name)
    const ids = rendered.get(k) ?? []
    ids.push(id)
    rendered.set(k, ids)
  }
  const inheritedConflicts = new Set<string>()
  for (const [id, entries] of byDocs) {
    const d = entries[0]
    if (d.kind !== "class" || surface.existing(d.kind, d.owner, d.name).length) continue
    const owner = surface.ownerName("class", d.owner),
      seen = new Set<string>()
    function findParents(child: string) {
      if (seen.has(child)) return
      seen.add(child)
      for (const parent of surface.names.interfaceBases.get(child) ?? []) {
        const other = rendered.get(key("class", parent, d.name))
        if (other && !surface.existing("class", parent, d.name).length) {
          inheritedConflicts.add(id)
          for (const o of other) inheritedConflicts.add(o)
        }
        findParents(parent)
      }
    }
    findParents(owner)
  }
  for (const id of [...new Set([...byLua.keys(), ...byDocs.keys()])].sort()) {
    const entries = byDocs.get(id),
      evidence = byLua.get(id),
      d = entries?.[0] ?? evidence![0]
    const existing = surface.existing(d.kind, d.owner, d.name)
    if (!entries && existing.length) continue
    const c: Candidate = {
      key: id,
      status: "lua-only",
      ...(entries ? { docs: entries } : {}),
      ...(evidence ? { lua: evidence } : {}),
      ...(existing.length ? { existing } : {}),
    }
    const old =
      d.kind === "library"
        ? snapshot.libraries?.[d.owner]
        : d.kind === "class"
          ? snapshot.classes?.[d.owner]
          : undefined
    const excluded =
      snapshot.excluded?.[d.kind + ":" + d.name] ??
      (old?.deprecated?.includes(d.name)
        ? "deprecated in snapshot"
        : old?.internal?.includes(d.name)
          ? "internal in snapshot"
          : d.kind === "class" && d.name === "__index"
            ? "metatable implementation"
            : undefined)
    if (excluded || (!entries && evidence?.every((item) => item.realmHint === "menu"))) {
      c.status = "excluded"
      c.reason = excluded ?? "menu-only path evidence"
    } else if (!entries) {
      c.reason = "name/argument evidence, not a typed declaration"
    } else {
      const doc = entries[0]
      const mapped = key(doc.kind, surface.ownerName(doc.kind, doc.owner), doc.name)
      if (
        new Set(
          entries.map((e) => JSON.stringify([e.realm, e.parameters, e.returns, e.deprecated, e.internal])),
        ).size !== 1 ||
        rendered.get(mapped)!.length > 1 ||
        inheritedConflicts.has(id)
      ) {
        c.status = "conflict"
        c.reason = "conflicting docs, inherited or aliased API identities; no generated declaration"
      } else if (doc.deprecated || doc.internal) {
        c.status = "excluded"
        c.reason = doc.deprecated ? "documented deprecated API" : "documented internal API"
      } else {
        const generated = generateSignature(doc, surface)
        if (existing.length) {
          if ("reason" in generated) {
            c.status = "manual-review"
            c.reason = generated.reason
          } else if (existing.some((e) => e.signature === generated.normalized && e.realm === doc.realm))
            continue
          else {
            c.status = "changed"
            c.reason = "documented shape/realm differs from curated declaration; compare manually"
            c.declaration = generated.statement
          }
        } else if ("reason" in generated) {
          c.status = "manual-review"
          c.reason = generated.reason
        } else {
          c.status = "addition"
          c.declaration = generated.statement
          if (doc.kind === "global") native.push(generated.statement)
          else {
            const map = doc.kind === "class" ? classBlocks : libBlocks
            const current = map.get(generated.owner) ?? []
            current.push(generated.statement)
            map.set(generated.owner, current)
          }
        }
      }
    }
    candidates.push(c)
  }
  // An absent Lua definition never proves removal (many APIs are engine C++).
  // Only an explicitly complete docs revision supports removal candidates.
  if (docs?.cache.complete) {
    const baseline =
      previous?.cache.entries.map((d) => ({ kind: d.kind, owner: d.owner, name: d.name })) ??
      (["library", "class"] as const).flatMap((kind) =>
        Object.entries(kind === "library" ? (snapshot.libraries ?? {}) : (snapshot.classes ?? {})).flatMap(
          ([owner, e]) => e.members.map((name) => ({ kind, owner, name })),
        ),
      )
    for (const d of baseline) {
      const id = key(d.kind, d.owner, d.name)
      if (!byDocs.has(id) && !candidates.some((c) => c.key === id && c.status === "removal-candidate"))
        candidates.push({
          key: id,
          status: "removal-candidate",
          reason: "missing in explicitly complete docs revision; never auto-delete",
        })
    }
  }
  sort(candidates, (c) => c.key + ":" + c.status)
  const prefix = "// Generated review candidates. Not loaded by Weld; merge manually after review.\n"
  for (const owner of [...libBlocks.keys()].sort())
    native.push("declare namespace " + owner + " {\n" + libBlocks.get(owner)!.join("\n") + "\n}")
  const classText = [...classBlocks.keys()]
    .sort()
    .map((owner) => "export interface " + owner + " {\n" + classBlocks.get(owner)!.join("\n") + "\n}")
  const counts: Record<string, number> = Object.create(null)
  for (const c of candidates) counts[c.status] = (counts[c.status] ?? 0) + 1
  const report = {
    format: 1,
    inputs: {
      snapshot: {
        source: snapshot.source,
        revision: snapshot.fetched,
        sha256: createHash("sha256").update(readFileSync(snapshotFile)).digest("hex"),
      },
      sdk: Object.fromEntries(
        ["native.d.ts", "index.ts"].map((f) => [
          f,
          createHash("sha256")
            .update(readFileSync(join(core, f)))
            .digest("hex"),
        ]),
      ),
      ...(docs
        ? {
            docs: {
              revision: docs.cache.revision,
              complete: docs.cache.complete,
              entries: docs.cache.entries.length,
              sha256: docs.sha256,
            },
          }
        : {}),
      ...(previous ? { previousDocs: { revision: previous.cache.revision, sha256: previous.sha256 } } : {}),
      ...(lua
        ? {
            lua: {
              files: lua.files,
              bytes: lua.bytes,
              sha256: lua.sha256,
              skippedLinks: lua.skippedLinks,
              observations: lua.evidence.length,
            },
          }
        : {}),
    },
    counts,
    candidates,
  }
  return {
    report,
    native: prefix + native.join("\n\n") + "\n",
    classes:
      prefix +
      "// Merge reviewed members into their interfaces in scripts/core/*.ts.in.\n" +
      classText.join("\n\n") +
      "\n",
  }
}

export function main(argv = process.argv.slice(2)) {
  try {
    if (argv[0] === "--") argv = argv.slice(1)
    const { values: v } = parseArgs({
      args: argv,
      options: {
        lua: { type: "string" },
        docs: { type: "string" },
        "previous-docs": { type: "string" },
        snapshot: { type: "string" },
        core: { type: "string" },
        out: { type: "string" },
        json: { type: "boolean" },
        check: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
      allowPositionals: false,
    })
    if (v.help) {
      console.log(usage)
      return 0
    }
    const result = updateSdk({
      lua: v.lua,
      docs: v.docs,
      previousDocs: v["previous-docs"],
      snapshot: v.snapshot,
      core: v.core,
    })
    const json = JSON.stringify(result.report, null, 2) + "\n"
    if (v.out) {
      const out = join(realpathSync(dirname(resolve(v.out))), resolve(v.out).split(sep).at(-1)!)
      for (const input of [v.lua, v.core ?? DEFAULT_CORE_DIR]) {
        if (!input) continue
        const rel = relative(realpathSync(input), out)
        if (!rel || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep)))
          throw Error("--out must be outside the input Lua and SDK directories")
      }
      // Use a new directory, never overwrite a prior review or follow its links.
      if (existsSync(out)) throw Error("--out must be a new directory")
      mkdirSync(out)
      const created: string[] = []
      try {
        for (const [name, text] of [
          ["report.json", json],
          ["native.additions.d.ts", result.native],
          ["class.additions.ts", result.classes],
        ]) {
          const path = join(out, name)
          writeFileSync(path, text, { flag: "wx" })
          created.push(path)
        }
      } catch (e) {
        // Do not recursively remove a directory another process may have used.
        for (const path of created)
          try {
            unlinkSync(path)
          } catch {
            /* leave output for inspection */
          }
        try {
          rmdirSync(out)
        } catch {
          /* leave output for inspection */
        }
        throw e
      }
    }
    if (v.json) process.stdout.write(json)
    else {
      console.log("GLua SDK update candidates (no SDK changes)")
      for (const status of Object.keys(result.report.counts).sort())
        console.log("  " + status + ": " + result.report.counts[status])
      console.log("  report: " + (v.out ? join(v.out, "report.json") : "use --json or --out"))
    }
    return v.check &&
      result.report.candidates.some((c) =>
        ["addition", "changed", "conflict", "manual-review", "removal-candidate"].includes(c.status),
      )
      ? 1
      : 0
  } catch (e) {
    console.error("gmod-sdk-update: " + (e instanceof Error ? e.message : String(e)))
    return 2
  }
}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  process.exitCode = main()
