import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { spawnSync } from "node:child_process"
import type { analyze } from "./graph.ts"
import { originalPosition, type SourceEditMap } from "./source-edits.ts"
import { exists, hash, read, write, writeAtomic } from "./files.ts"

const require = createRequire(import.meta.url)
type Part = ReturnType<typeof analyze>["server"]

// Keep the newest cache entries; one slot is always reserved for the key just written.
const CACHE_RETENTION = 8

function pruneCache(cache: string, keep: string) {
  let names: string[]
  try {
    names = fs.readdirSync(cache)
  } catch {
    return
  }
  const keys: string[] = []
  for (const name of names) if (/^[a-f0-9]{64}\.lua$/.test(name)) keys.push(name.slice(0, -4))
  const present = new Set(keys)
  for (const name of names) {
    const match = /^([a-f0-9]{64})\.lua\.map$/.exec(name)
    if (match && !present.has(match[1])) fs.rmSync(path.join(cache, name), { force: true })
  }
  const ranked = keys
    .filter((key) => key !== keep)
    .map((key) => ({
      key,
      mtime: fs.statSync(path.join(cache, key + ".lua")).mtimeMs,
    }))
    .sort((a, b) => b.mtime - a.mtime)
  for (const { key } of ranked.slice(Math.max(0, CACHE_RETENTION - 1))) {
    fs.rmSync(path.join(cache, key + ".lua"), { force: true })
    fs.rmSync(path.join(cache, key + ".lua.map"), { force: true })
  }
}

// Map TSTL diagnostics from generated dependency/entry names back to source.
export function remapTstlErrors(
  message: string,
  part: { sources: Record<string, string>; types?: Record<string, string>; sourceEdits?: Record<string, SourceEditMap> },
  entry: string,
) {
  return message.replace(/\b(?:t(\d+)\.d\.ts|m(\d+)\.ts|main\.ts)\b(?:\((\d+),(\d+)\))?/g, (match, typeId, moduleId, line, column) => {
    const name = match.split("(")[0]
    const original = typeId !== undefined ? part.types?.["t" + typeId] : moduleId !== undefined ? part.sources["m" + moduleId] : entry
    const edits = moduleId !== undefined ? part.sourceEdits?.["m" + moduleId] : undefined
    if (!original) return match
    if (!line || !column) return original
    if (edits) {
      const pos = originalPosition(edits, Number(line), Number(column))
      return `${original}(${pos.line},${pos.column})`
    }
    return `${original}(${line},${column})`
  })
}

export function transpile(
  part: Part,
  release: boolean,
  cache: string,
  opt: number,
  entry: string,
  keepMaps = false,
) {
  let manifest: string
  try {
    manifest = require.resolve("typescript-to-lua/package.json")
  } catch {
    throw Error("Missing TypeScriptToLua. Run pnpm install in the Weld checkout.")
  }
  const pkg = JSON.parse(read(manifest))
  const cli = path.resolve(path.dirname(manifest), typeof pkg.bin === "string" ? pkg.bin : pkg.bin.tstl)
  const config = {
    compilerOptions: {
      strict: true,
      experimentalDecorators: true,
      target: "ESNext",
      lib: ["ES2020"],
      module: "CommonJS",
      moduleResolution: "node",
      types: [],
      rootDir: ".",
      outDir: "out",
      removeComments: release,
      sourceMap: !release || keepMaps,
      skipLibCheck: true,
      noEmitOnError: true,
    },
    tstl: {
      luaTarget: "5.1",
      noHeader: true,
      noImplicitSelf: true,
      noImplicitGlobalVariables: true,
      luaLibImport: opt === 0 ? "inline" : "require-minimal",
      luaBundle: "bundle.lua",
      luaBundleEntry: "main.ts",
    },
  }
  const key = hash(JSON.stringify([config, pkg.version, require("typescript").version, [...part.files]]))
  const dest = path.join(cache, key + ".lua")
  // With noEmitOnError a TSTL warning can leave only the loader and exit 0.
  // Ignore such entries from older caches and preserve the original diagnostic.
  const hasEntry = (lua: string) => lua.includes('\n["main"] = function(...)')
  if (exists(dest)) {
    const lua = read(dest)
    if (hasEntry(lua) && (!config.compilerOptions.sourceMap || exists(dest + ".map")?.isFile()))
      return { lua, cached: true, key }
  }
  fs.mkdirSync(cache, { recursive: true })
  const dir = fs.mkdtempSync(path.join(cache, "compile-"))
  try {
    for (const [name, source] of part.files) write(path.join(dir, name), source)
    write(path.join(dir, "tsconfig.json"), JSON.stringify(config))
    const result = spawnSync(process.execPath, [cli, "-p", "tsconfig.json", "--pretty", "false"], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 8 << 20,
    })
    if (result.error) throw result.error
    if (result.status !== 0) {
      const message = remapTstlErrors(result.stdout + result.stderr, part, entry)
      throw Error(message || String(result.error ?? "TSTL failed"))
    }
    const bundle = path.join(dir, "out", "bundle.lua")
    const lua = read(bundle)
    if (!hasEntry(lua)) {
      const message = remapTstlErrors(result.stdout + result.stderr, part, entry).trim()
      throw Error("TSTL emitted no entry module" + (message ? "\n" + message : ""))
    }
    if (lua.includes(dir)) throw Error("Unexpected TSTL bundle or embedded build path")
    if (config.compilerOptions.sourceMap) {
      if (!exists(bundle + ".map")?.isFile()) throw Error("TSTL omitted the requested source map")
      writeAtomic(dest + ".map", read(bundle + ".map"))
    }
    writeAtomic(dest, lua)
    pruneCache(cache, key)
    return { lua, cached: false, key }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}
