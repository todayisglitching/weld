// Reproducible, offline client Lua working-set benchmark. It exercises the
// real TS compiler and loader, not a prewritten piece of Lua or network load.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../../packages/package-manager/index.ts"
import { build, type BundleReport } from "../../packages/compiler/index.ts"
import { mapGeneratedLocation } from "../../packages/compiler/error-map.ts"

const targets = [500_000, 2_000_000, 5_000_000]
const payload = 47_000
const vmList = process.env.WELD_LUA ? [process.env.WELD_LUA] : ["lua5.1", "luajit"]
const root = mkdtempSync(join(tmpdir(), "weld-large-"))

function digest(folder: string) {
  const hash = createHash("sha256")
  const files = readdirSync(folder).sort()
  for (const file of files) hash.update(file + "\0").update(readFileSync(join(folder, file)))
  return hash.digest("hex")
}

try {
  console.log("target_bytes\tactual_client_bytes\tparts\tlargest\trelease_ms\tcached_ms\tdev_ms\tVMs")
  for (const target of targets) {
    const dir = join(root, String(target))
    mkdirSync(join(dir, "src/client"), { recursive: true })
    writeFileSync(
      join(dir, "Weld.toml"),
      `[package]\nname = "large"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
    )
    const imports: string[] = [],
      terms: string[] = []
    const count = Math.ceil(target / payload)
    for (let i = 0; i < count; i++) {
      // Fixed-seed, ASCII payload of known byte length; deterministic
      // without relying on compression ratio or a random seed.
      const text = ("module-" + i + "-0123456789ABCDEF").repeat(payload).slice(0, payload)
      writeFileSync(
        join(dir, `src/client/data${i}.ts`),
        `export const body${i} = ${JSON.stringify(text)}\nexport function len${i}() { return body${i}.length }\n`,
      )
      imports.push(`import {len${i}} from "./data${i}"`)
      terms.push(`len${i}()`)
    }
    // Lua 5.1 has 200 locals per function; TSTL uses two locals per
    // import. Bound the fan-in of each aggregation module deliberately.
    const aggregateImports: string[] = [],
      aggregateTerms: string[] = []
    for (let start = 0; start < count; start += 16) {
      const group = start / 16
      writeFileSync(
        join(dir, `src/client/group${group}.ts`),
        `${imports.slice(start, start + 16).join("\n")}\nexport function sum${group}() { return ${terms.slice(start, start + 16).join(" + ")} }\n`,
      )
      aggregateImports.push(`import {sum${group}} from "./group${group}"`)
      aggregateTerms.push(`sum${group}()`)
    }
    writeFileSync(
      join(dir, "src/client/main.ts"),
      `import { Addon, Client, Command } from "@weld/core"\n${aggregateImports.join("\n")}\n@Client() @Addon({name:"large"}) export class Large { @Command("large_probe") run() { print("SUM " + (${aggregateTerms.join(" + ")})) } }\n`,
    )
    writeFileSync(join(dir, "src/index.ts"), `import "./client/main"\n`)
    const p = resolveProject(dir, { offline: true })[0]
    const reports: BundleReport[] = []
    let t = performance.now()
    const out = build(p, { release: true, report: (r) => reports.push(r) }).dir
    const full = performance.now() - t
    const folder = join(out, "lua/weld_large")
    const report = reports.find((r) => r.realm === "client")!
    const actual = report.files.reduce((sum, f) => sum + f.size, 0)
    const max = Math.max(...report.files.map((f) => f.size))
    assert.ok(actual >= target && max <= 64000)
    const first = digest(folder)
    t = performance.now()
    const cached = build(p, { release: true })
    const cacheMs = performance.now() - t
    assert.ok(cached.cached && digest(folder) === first, "release changed on repeat")
    const loader = readFileSync(join(out, "lua/autorun/weld_large.lua"), "utf8")
    for (const file of report.files) assert.ok(loader.includes(`AddCSLuaFile("${file.name}")`), file.name)
    const script = `
local root=${JSON.stringify(join(out, "lua") + "/")}
SERVER, CLIENT = false,true
local commands, result = {}, nil
function print(s) result=s end
function ErrorNoHalt(m) error(m) end
hook={Add=function() end,Remove=function() end}
concommand={Add=function(id,fn) commands[id]=fn end,Remove=function(id) commands[id]=nil end,GetTable=function() return commands end}
timer={Simple=function(_,fn) fn() end,Create=function() end,Remove=function() end}
function AddCSLuaFile() end
function include(p) return assert(loadfile(root .. p))() end
include("autorun/weld_large.lua"); commands.large_probe(); assert(result=="SUM ${count * payload}",tostring(result)); io.write("ok")`
    for (const vm of vmList) {
      const r = spawnSync(vm, ["-e", script], { encoding: "utf8" })
      assert.ifError(r.error)
      assert.equal(r.status, 0, vm + ": " + r.stderr + r.stdout)
      assert.equal(r.stdout, "ok")
    }
    t = performance.now()
    build(p)
    const dev = performance.now() - t
    let mapped = 0
    for (const file of readdirSync(folder).filter((name) => /^client(?:_\d+)?\.lua$/.test(name))) {
      const lines = readFileSync(join(folder, file), "utf8").split("\n")
      for (const [i, line] of lines.entries()) {
        const match = /function ____exports\.len(\d+)\(/.exec(line)
        if (!match) continue
        const location = mapGeneratedLocation(p, join(folder, file), i + 1)
        assert.ok(location.file.endsWith(`data${match[1]}.ts`), file + ":" + (i + 1))
        mapped++
      }
    }
    assert.equal(mapped, count)
    console.log(
      [
        target,
        actual,
        report.files.length,
        max,
        Math.round(full),
        Math.round(cacheMs),
        Math.round(dev),
        vmList.join(","),
      ].join("\t"),
    )
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
