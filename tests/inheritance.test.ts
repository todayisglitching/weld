import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

test("registered subclasses receive arguments for an inherited constructor", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "weld inheritance ")),
    fixture = join(dir, "inherit")
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(fixture, "src"), { recursive: true })
  writeFileSync(
    join(fixture, "Weld.toml"),
    `[package]\nname = "inherit"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
  )
  writeFileSync(
    join(fixture, "src/index.ts"),
    `
    import { Addon, Logger, Service } from "@weld/core";
    @Service() export class A { value = 41 }
    class PlainBase { constructor(public readonly a: A) {} }
    @Service() export class B { constructor(public readonly a: A) {} }
    @Service() export class C extends B {}
    @Service() export class D extends C {}
    @Service() export class E extends PlainBase {}
    @Addon({ name: "inherit" }) export class Main {
      constructor(private readonly d: D, private readonly e: E) {}
      onStart() { Logger.info("INHERIT=" + (this.d.a.value + this.e.a.value + 1)) }
    }
  `,
  )
  const p = resolveProject(fixture, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  let ran = 0
  for (const lua of ["lua5.1", "luajit"]) {
    const r = spawnSync(lua, ["tests/inheritance.lua", out], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    })
    if (r.error) {
      if ((r.error as NodeJS.ErrnoException).code === "ENOENT") continue
      throw r.error
    }
    assert.equal(r.status, 0, `${lua}: ${r.stderr}`)
    ran++
  }
  assert.ok(ran, "Install lua5.1 or luajit to run the inheritance test")
})
