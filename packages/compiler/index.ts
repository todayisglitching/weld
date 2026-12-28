import { runtimeNeeds, stopPrevious } from "./lifecycle.ts"
import fs from "node:fs"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { exists, hash, read, write, writeAtomic } from "./files.ts"
import { transpile } from "./transpile.ts"
import { archiveReleaseMaps } from "./release-maps.ts"
export { remapTstlErrors } from "./transpile.ts"
import { spawnSync } from "node:child_process"
import { tmpdir } from "node:os"
import { analyze, packages } from "./graph.ts"
import { splitBundle, FILE_LIMIT, moduleSizes } from "./split.ts"
import { splitRegistration } from "./registration-split.ts"
import type { Project } from "../package-manager/index.ts"
import { contained } from "../package-manager/manifest.ts"
import type { CompilerWarning } from "./graph.ts"
export { configure } from "./graph.ts"

const runtimeSource = read(path.join(packages, "runtime/bootstrap.lua"))
// The runtime is embedded whole by default. Addons that never construct a
// registered class or use an external injection can drop the DI registry, the
// ABI scheduler and the construct helper, which is most of the runtime bytes.
// Sections are delimited by `-- @weld:section <name> begin/end` comments.
export function selectRuntime(part: { sections?: readonly string[] }, source = runtimeSource) {
  const keep = new Set(part.sections ?? ["di", "scheduler", "construct"])
  const lines = source.split("\n")
  const out: string[] = []
  let skipping: string | undefined
  let section: string | undefined
  for (const [index, line] of lines.entries()) {
    const begin = /^-- @weld:section (\w+) begin$/.exec(line)
    const end = /^-- @weld:section (\w+) end$/.exec(line)
    // Section markers are build metadata; they never reach the emitted Lua.
    if (begin) {
      if (section)
        throw Error(`Weld runtime: nested section ${begin[1]} at line ${index + 1} (inside ${section})`)
      section = begin[1]
      skipping = keep.has(section) ? undefined : section
      continue
    }
    if (end) {
      if (!section || section !== end[1])
        throw Error(`Weld runtime: mismatched section end ${end[1]} at line ${index + 1}`)
      section = undefined
      skipping = undefined
      continue
    }
    if (!skipping) out.push(line)
  }
  if (section) throw Error(`Weld runtime: unterminated section ${section}`)
  return out.join("\n")
}
function tree(dir: string, assets = false) {
  const files = new Map<string, Buffer>()
  if (!exists(dir)) return files
  if (!exists(dir)?.isDirectory()) throw Error("Expected directory without symlinks: " + dir)
  // Walk explicitly and reject links/specials before descending. Recursive
  // readdir can traverse a linked directory before the link entry is checked.
  const walk = (root: string) => {
    for (const item of fs
      .readdirSync(root, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))) {
      const abs = path.join(root, item.name)
      if (item.isSymbolicLink() || (!item.isDirectory() && !item.isFile()))
        throw Error("Unsupported special file or link: " + abs)
      if (item.isDirectory()) {
        walk(abs)
        continue
      }
      const name = path.relative(dir, abs).replaceAll("\\", "/")
      if (
        assets &&
        (!/^(materials|models|sound|resource|particles|maps)\//.test(name) ||
          /(^|\/)(\.|node_modules\/)|\.(ts|js|lua|dll|exe)$/i.test(name))
      )
        throw Error("Unsupported asset: " + name)
      files.set(name, fs.readFileSync(abs))
    }
  }
  walk(dir)
  return files
}
const digest = (files: Map<string, Buffer>) =>
  hash(JSON.stringify([...files].map(([n, b]) => [n, hash(b)]).sort()))
function output(p: Project) {
  const dir = path.join(p.outDir, p.name)
  const record = path.join(p.dir, ".weld", "build-" + hash(dir))
  const next = record + ".next"
  const current = exists(dir) ? digest(tree(dir)) : undefined
  if (current) {
    const saved = exists(record)?.isFile() ? read(record) : undefined
    // A crash between renaming output and updating the record leaves a valid
    // .next record; accept it so the next build can finish the bookkeeping.
    const pending = exists(next)?.isFile() ? read(next) : undefined
    if (saved !== current && pending !== current)
      throw Error("Refusing to overwrite unmanaged or edited output " + dir)
  }
  return { dir, record, current }
}
function clearMeta(p: Project) {
  for (const realm of ["client", "server"])
    fs.rmSync(path.join(p.dir, ".weld", realm + ".json"), { force: true })
}
export function clean(p: Project) {
  const { dir, record, current } = output(p)
  if (current) {
    fs.rmSync(dir, { recursive: true })
    fs.rmSync(record, { force: true })
  }
  fs.rmSync(record + ".next", { force: true })
  clearMeta(p)
  const cache = path.join(p.dir, ".weld", "lua-cache")
  if (exists(cache)?.isDirectory()) {
    for (const f of fs.readdirSync(cache)) {
      const target = path.join(cache, f)
      if (/^compile-/.test(f) || /\.tmp-[^/]+$/.test(f)) {
        fs.rmSync(target, { recursive: true, force: true })
        continue
      }
      if (/^[a-f0-9]{64}\.lua(\.map)?$/.test(f)) fs.rmSync(target, { force: true })
    }
  }
}
function verify(file: string, strict: boolean) {
  for (const [command, args] of [
    ["luac5.1", ["-p", file]],
    ["luajit", ["-bl", file]],
  ] as const) {
    const result = spawnSync(command, [...args], { encoding: "utf8", stdio: ["ignore", "ignore", "pipe"] })
    if (result.error || result.status === null) continue
    if (result.status !== 0) throw Error(result.stderr || "Invalid Lua " + file)
    return true
  }
  if (strict)
    throw Error(
      "Cannot verify generated Lua: neither luac5.1 nor luajit could be run. Install Lua 5.1 or LuaJIT for check and release builds.",
    )
  return false
}
const verifyWarning = (p: Project): CompilerWarning => ({
  file: p.entry,
  line: 1,
  column: 1,
  code: "W-LUA-VERIFY",
  message:
    "Generated Lua was not verified because neither luac5.1 nor luajit could be run. Install Lua 5.1 or LuaJIT.",
})

export interface BundleReport {
  realm: "client" | "server"
  runtime: number
  registration: number
  files: { name: string; size: number }[]
  modules: { name: string; size: number }[]
}

function assemble(
  p: Project,
  graph: ReturnType<typeof analyze>,
  release: boolean,
  report?: (stats: BundleReport) => void,
  keepMaps = false,
) {
  const cache = path.join(p.dir, ".weld", "lua-cache")
  const files = tree(path.join(p.dir, "assets"), true)
  const put = (name: string, text: string) => files.set(name, Buffer.from(text))
  const id = "weld_" + p.name
  const gm = p.name.replaceAll("-", "_")
  const game = p.type === "gamemode"
  const root = game ? "gamemodes/" + gm + "/gamemode/" : "lua/"
  const meta: { realm: "server" | "client"; value: string; mapText?: string }[] = []
  const clientParts: string[] = []
  const unload = { server: "", client: "" }
  for (const realm of ["server", "client"] as const) {
    const part = graph[realm]
    const { lua, key } = transpile(part, release, cache, p.optimization ?? 2, p.entry, keepMaps)
    const { managed, needsId } = runtimeNeeds(lua, part.registrationBlocks.length > 0)
    if (!managed) unload[realm] = stopPrevious(p.name)
    const runtime = managed ? selectRuntime(part) : ""
    const preamble = needsId ? 'local __weldId = "' + p.name + '"\n' : ""
    const prefix = managed
      ? preamble +
        (part.gameMethods ? "local __weldGame = GM or GAMEMODE\n" : "") +
        runtime +
        "\nlaunch(function()\nlocal exports = (function(...)\n"
      : preamble
    const registration = splitRegistration(
      part.registrationBlocks,
      (n) => id + "/" + realm + "_reg_" + n + ".lua",
    )
    const suffix = managed
      ? "\nend)()\n" +
        registration.init +
        "\nend, " +
        part.deferred +
        ", " +
        part.requirements +
        ", " +
        part.provides +
        ", " +
        part.optionals +
        ")\n"
      : ""

    let text = prefix + lua + suffix
    let lineMap: Record<string, { line: number; bundle: number; count: number }[]> | undefined
    if (realm === "client" && Buffer.byteLength(text) > FILE_LIMIT) {
      // The engine refuses oversized client files: move whole modules into
      // extra files that the main client file includes (see split.ts).
      const split = splitBundle(lua, {
        budget: FILE_LIMIT - Buffer.byteLength(prefix) - Buffer.byteLength(suffix),
        firstLine: prefix.split("\n").length,
        fileName: (n) => id + "/client_" + (n + 1) + ".lua",
        label: (name) => (name === "main" ? p.entry : (part.sources[name] ?? name)),
      })
      text = prefix + split.bundle + suffix
      if (Buffer.byteLength(text) > FILE_LIMIT)
        throw Error(
          "Client bundle exceeds the 64 KB limit even after splitting: the runtime and registration code alone are too large.",
        )
      for (const extra of split.parts) {
        put(root + extra.file, extra.text)
        clientParts.push(extra.file)
      }
      lineMap = {}
      for (const [name, segments] of Object.entries(split.segments))
        lineMap[name === "main" ? "client.lua" : path.posix.basename(name)] = segments
    }
    put(root + id + "/" + realm + ".lua", text)
    for (const extra of registration.parts) {
      put(root + extra.file, extra.text)
      if (realm === "client") clientParts.push(extra.file)
    }
    if (report) {
      const names = [
        id + "/" + realm + ".lua",
        ...(realm === "client" ? clientParts : registration.parts.map((part) => part.file)),
      ]
      report({
        realm,
        runtime: Buffer.byteLength(prefix),
        registration:
          Buffer.byteLength(suffix) +
          registration.parts.reduce((n, part) => n + Buffer.byteLength(part.text), 0),
        files: names.map((name) => ({ name, size: files.get(root + name)!.length })),
        modules: moduleSizes(lua)
          .map(({ name, size }) => ({
            name: name === "main" ? "[entry]" : (part.sources[name] ?? name),
            size,
          }))
          .sort((a, b) => b.size - a.size),
      })
    }
    if (!release || keepMaps)
      meta.push({
        realm,
        value: JSON.stringify(
          {
            sources: { ...part.sources, main: p.entry },
            sourceEdits: part.sourceEdits,
            offset: prefix.split("\n").length - 1,
            map: "lua-cache/" + key + ".lua.map",
            ...(lineMap ? { files: lineMap } : {}),
          },
          null,
          2,
        ),
        ...(keepMaps ? { mapText: read(path.join(cache, key + ".lua.map")) } : {}),
      })
  }
  const client = id + "/client.lua",
    server = id + "/server.lua"
  const sends = clientParts.map((f) => 'AddCSLuaFile("' + f + '")\n').join("")
  if (game) {
    const { base, title, category } = p.gamemode ?? { base: "sandbox", title: p.name, category: "other" }
    const derive = 'DeriveGamemode("' + base + '")\n'
    put(
      "gamemodes/" + gm + "/" + gm + ".txt",
      '"' +
        gm +
        '"\n{\n "base" "' +
        base +
        '"\n "title" "' +
        title +
        '"\n "category" "' +
        category +
        '"\n}\n',
    )
    put(
      root + "init.lua",
      'AddCSLuaFile("cl_init.lua")\nAddCSLuaFile("' +
        client +
        '")\n' +
        sends +
        unload.server +
        derive +
        'include("' +
        server +
        '")\n',
    )
    put(root + "cl_init.lua", unload.client + derive + 'include("' + client + '")\n')
  } else if (p.type !== "library") {
    put(
      "lua/autorun/" + id + ".lua",
      'if SERVER then\n    AddCSLuaFile("' +
        client +
        '")\n' +
        clientParts.map((f) => '    AddCSLuaFile("' + f + '")\n').join("") +
        unload.server +
        '    include("' +
        server +
        '")\nelse\n' +
        unload.client +
        '    include("' +
        client +
        '")\nend\n',
    )
  }
  if (p.type !== "library") {
    const addon: Record<string, unknown> = {
      title: p.addon?.title ?? p.name,
      type: game ? "gamemode" : "ServerContent",
      tags: p.addon?.tags ?? [],
      ignore: p.addon?.ignore ?? [],
    }
    if (p.addon?.description !== undefined) addon.description = p.addon.description
    put("addon.json", JSON.stringify(addon, null, 2) + "\n")
    if (p.addon?.preview) files.set(path.basename(p.addon.preview), fs.readFileSync(p.addon.preview))
  }
  return { files, meta }
}
// check validates the same emitted artifact as build without touching dist.
function verifyTree(files: Map<string, Buffer>, strict: boolean) {
  const dir = fs.mkdtempSync(path.join(tmpdir(), "weld-check-"))
  let unverified = false
  try {
    for (const [name, data] of files) {
      if (!name.endsWith(".lua")) continue
      const target = path.join(dir, name)
      write(target, data)
      if (!verify(target, strict)) unverified = true
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
  return unverified
}
function warningsFor(p: Project, graph: ReturnType<typeof analyze>, unverified: boolean) {
  return unverified ? [...graph.warnings, verifyWarning(p)] : graph.warnings
}
function writeMeta(p: Project, meta: { realm: "server" | "client"; value: string }[]) {
  for (const m of meta) writeAtomic(path.join(p.dir, ".weld", m.realm + ".json"), m.value)
}

export function build(
  p: Project,
  opts: {
    release?: boolean
    check?: boolean
    keepMaps?: boolean
    warningsAsErrors?: boolean
    report?: (stats: BundleReport) => void
  } = {},
) {
  if (opts.keepMaps && (!opts.release || opts.check))
    throw Error("--keep-maps requires a release build, not check")
  const graph = analyze(p, { release: !!opts.release })
  if ((opts.warningsAsErrors ?? p.warningsAsErrors) && graph.warnings.length) {
    throw Error(
      "Warnings treated as errors (" +
        graph.warnings.length +
        "):\n" +
        graph.warnings.map((w) => `${w.file}(${w.line},${w.column}): ${w.message} [${w.code}]`).join("\n"),
    )
  }
  const release = !!opts.release
  if (opts.check) {
    const { files } = assemble(p, graph, release, opts.report)
    verifyTree(files, true)
    return { dir: path.join(p.outDir, p.name), cached: false, warnings: graph.warnings, buildId: undefined }
  }
  const { dir, current, record } = output(p)
  const { files, meta } = assemble(p, graph, release, opts.report, opts.keepMaps)
  const next = digest(files)
  const recordNext = record + ".next"
  let buildId: string | undefined
  if (current === next) {
    const unverified = verifyTree(files, release)
    if (opts.keepMaps) buildId = archiveReleaseMaps(p, next, meta)
    writeAtomic(record, next)
    fs.rmSync(recordNext, { force: true })
    if (release) clearMeta(p)
    else writeMeta(p, meta)
    return { dir, cached: true, warnings: warningsFor(p, graph, unverified), buildId }
  }
  fs.mkdirSync(p.outDir, { recursive: true })
  const temp = fs.mkdtempSync(path.join(p.outDir, ".weld-"))
  const backup = dir + ".previous-" + randomUUID()
  let unverified = false,
    renamed = false
  try {
    for (const [name, data] of files) {
      const target = path.join(temp, name)
      write(target, data)
      if (name.endsWith(".lua") && !verify(target, release)) unverified = true
    }
    if (opts.keepMaps) buildId = archiveReleaseMaps(p, next, meta)
    // Publish the digest before dist changes: a crash after the rename can then
    // be recognized as managed instead of blocking every subsequent build.
    writeAtomic(recordNext, next)
    if (current) fs.renameSync(dir, backup)
    try {
      fs.renameSync(temp, dir)
      renamed = true
    } catch (e) {
      if (current) fs.renameSync(backup, dir)
      throw e
    }
    writeAtomic(record, next)
    fs.rmSync(recordNext, { force: true })
    if (release) clearMeta(p)
    else writeMeta(p, meta)
    if (current) fs.rmSync(backup, { recursive: true })
  } catch (e) {
    if (!renamed) fs.rmSync(recordNext, { force: true })
    throw e
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
  return { dir, cached: false, warnings: warningsFor(p, graph, unverified), buildId }
}
