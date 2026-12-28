import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { analyze } from "../packages/compiler/graph.ts"

function diagnose(source: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld warnings "))
  try {
    mkdirSync(join(dir, "src"), { recursive: true })
    writeFileSync(
      join(dir, "Weld.toml"),
      `[package]
name = "warn"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
weld-core = "0.1"
`,
    )
    writeFileSync(join(dir, "src/index.ts"), source)
    const p = resolveProject(dir, { offline: true })[0]
    return analyze(p).warnings
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test("Warnings call out uncertain SDK lowering, casts and hook usage", () => {
  const warnings = diagnose(`
    import { Client, Hook, Hooks, Server, type Player } from "@weld/core";
    class A {
      @Server() @Hook("PlayerInitialSpawn")
      join(p: Player) {
        print(p.IsPlayer);
        (p as any).SetHealth(1);
      }
      @Client() @Hook("HUDPaint")
      paint() {}
    }
    class B {
      @Server() @Hook("PlayerInitialSpawn")
      join(p: any) {}
    }
    class C {
      @Client() run() {
        const event: "Think" = "Think";
        Hooks.add(event, "id", () => {});
      }
    }
    class D {
      @Hook("HUDPaint") paint() {}
    }
    class E {
      run(p: Player) { print(p.IsPlayer); }
    }
    class F {
      run() { if (CLIENT) print("client-only runtime branch"); }
    }
  `)
  const codes = new Set(warnings.map((w) => w.code))
  for (const code of [
    "W-METHOD-VALUE",
    "W-ANY-CAST",
    "W-HOOK-PARAM",
    "W-HOOK-DYNAMIC",
    "W-HOOK-SHARED",
    "W-REALM-GUARD",
  ])
    assert.ok(codes.has(code), `missing ${code}: ${JSON.stringify(warnings)}`)
  const methodWarnings = warnings.filter((w) => w.code === "W-METHOD-VALUE")
  assert.equal(methodWarnings.length, 2) // A (server) + E (shared, deduplicated across both realms)
  for (const warning of warnings) {
    assert.ok(
      warning.file.endsWith("src/index.ts") &&
        warning.line > 0 &&
        warning.column > 0 &&
        warning.message.length > 0,
    )
  }
})

test("Assigning a panel callback such as DoClick does not warn as a method value", () => {
  const warnings = diagnose(`
    import { Addon, Client } from "@weld/core";
    @Client() @Addon({ name: "derma" })
    export class Derma {
      onStart() {
        const button = vgui.Create("DButton")
        button.DoClick = () => { button.Remove() }
      }
    }
  `)
  assert.deepEqual(
    warnings.filter((w) => w.code === "W-METHOD-VALUE"),
    [],
  )
})
