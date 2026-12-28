import test from "node:test"
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"
import { readProject } from "../packages/package-manager/manifest.ts"

const warningSource = `
import { Client, Hook, Server, type Player } from "@weld/core";
class A {
  @Server() @Hook("PlayerInitialSpawn")
  join(p: Player) { print(p.IsPlayer); }
}
`

const cleanSource = `
import { Addon, Logger } from "@weld/core";
@Addon({ name: "meta" })
export class Meta { onStart() { Logger.info("ready") } }
`

function fixture(source: string, extra = "") {
  const dir = mkdtempSync(join(tmpdir(), "weld meta "))
  mkdirSync(join(dir, "src"))
  const name = "meta"
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname = "${name}"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n${extra}`,
  )
  writeFileSync(join(dir, "src/index.ts"), source)
  return dir
}

test("warnings-as-errors fails the build without replacing output", (t) => {
  const dir = fixture(warningSource, "\n[build]\nwarnings-as-errors = true\n")
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  assert.equal(p.warningsAsErrors, true)
  assert.throws(() => build(p, { release: true }), /[Ww]arnings treated as errors[\s\S]*W-METHOD-VALUE/)
  assert.ok(!existsSync(join(dir, "dist", "meta")), "dist must not be written when warnings are errors")
})

test("warnings-as-errors can be enabled by the build option and defaults off", (t) => {
  const dir = fixture(warningSource)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  assert.equal(p.warningsAsErrors, undefined)
  // Default: warning is returned, not fatal.
  const ok = build(p, { release: true })
  assert.ok(ok.warnings.some((w) => w.code === "W-METHOD-VALUE"))
  // Explicit option turns the same warnings into a failure.
  assert.throws(() => build(p, { release: true, warningsAsErrors: true }), /[Ww]arnings treated as errors/)
})

test("addon metadata is validated and projected into addon.json", (t) => {
  const dir = fixture(
    cleanSource,
    `
[addon]
title = "Meta Probe"
description = "A metadata fixture"
tags = ["fun", "test"]
ignore = ["*.psd"]
`,
  )
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  assert.equal(p.addon?.title, "Meta Probe")
  assert.deepEqual(p.addon?.tags, ["fun", "test"])
  const { dir: out } = build(p, { release: true })
  const addonJson = JSON.parse(readFileSync(join(out, "addon.json"), "utf8"))
  assert.equal(addonJson.title, "Meta Probe")
  assert.equal(addonJson.description, "A metadata fixture")
  assert.deepEqual(addonJson.tags, ["fun", "test"])
  assert.deepEqual(addonJson.ignore, ["*.psd"])
  assert.equal(addonJson.type, "ServerContent")
})

test("defaults keep the previous addon.json shape", (t) => {
  const dir = fixture(cleanSource)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const p = resolveProject(dir, { offline: true })[0]
  const { dir: out } = build(p, { release: true })
  const addonJson = JSON.parse(readFileSync(join(out, "addon.json"), "utf8"))
  assert.equal(addonJson.title, "meta")
  assert.deepEqual(addonJson.tags, [])
  assert.deepEqual(addonJson.ignore, [])
  assert.equal(addonJson.description, undefined)
})

test("invalid addon metadata is rejected with a source-identifying message", (t) => {
  for (const [extra, pattern] of [
    ["\n[addon]\ntitle = 5\n", /single-line string .*addon\.title/i],
    ['\n[addon]\ntags = "x"\n', /array .*addon\.tags/i],
    ['\n[addon]\ntags = ["a", "a"]\n', /Duplicate value in addon\.tags/],
    ['\n[addon]\nunknown = "x"\n', /Unknown \[addon\] field: unknown/],
    ['\n[addon]\nignore = ["../secret"]\n', /addon\.ignore entries must be relative/],
    ['\n[addon]\nignore = ["/etc/passwd"]\n', /addon\.ignore entries must be relative/],
    ['\n[addon]\npreview = "../secret.png"\n', /preview must be an existing file inside the package/i],
    ['\n[build]\nwarnings-as-errors = "yes"\n', /warnings-as-errors must be a boolean/],
  ] as const) {
    const dir = fixture(cleanSource, extra)
    try {
      assert.throws(() => readProject(dir), pattern, extra)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  }
})

test("preview must be an image inside the package and is copied into the addon", (t) => {
  const dir = fixture(cleanSource, '\n[addon]\npreview = "preview.png"\n')
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, "preview.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]))
  const p = resolveProject(dir, { offline: true })[0]
  assert.equal(p.addon?.preview, join(dir, "preview.png"))
  const { dir: out } = build(p, { release: true })
  assert.ok(existsSync(join(out, "preview.png")), "preview must be copied into the addon root")

  // A non-image extension is rejected before any output is written.
  const bad = fixture(cleanSource, '\n[addon]\npreview = "notes.txt"\n')
  t.after(() => rmSync(bad, { recursive: true, force: true }))
  writeFileSync(join(bad, "notes.txt"), "not an image")
  assert.throws(() => resolveProject(bad, { offline: true }), /PNG, JPEG or WebP/)
})

test("gamemode metadata drives both loaders and the menu descriptor", (t) => {
  const dir = fixture(cleanSource)
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, "Weld.toml")
  const manifest = readFileSync(file, "utf8")
  const game = manifest.replace('type = "addon"', 'type = "gamemode"')
  writeFileSync(file, manifest + '\n[gamemode]\nbase = "base"')
  assert.throws(() => readProject(dir), /requires package.type/)
  for (const bad of [
    'base = "../bad"',
    'base = "meta"',
    'base = "x);print(1)"',
    "title = 'a\"b'",
    "category = 3",
    "unknown = 1",
  ]) {
    writeFileSync(file, game + "\n[gamemode]\n" + bad)
    assert.throws(() => readProject(dir), /gamemode/)
  }
  writeFileSync(file, game + '\n[gamemode]\nbase = "base"\ntitle = "Город"\ncategory = "Roleplay"')
  const project = resolveProject(dir, { offline: true })[0]
  const root = join(build(project, { release: true }).dir, "gamemodes/meta")
  const descriptor = readFileSync(join(root, "meta.txt"), "utf8")
  assert.match(descriptor, /"base" "base"/)
  assert.match(descriptor, /"title" "Город"/)
  assert.match(descriptor, /"category" "Roleplay"/)
  for (const file of ["init.lua", "cl_init.lua"])
    assert.match(readFileSync(join(root, "gamemode", file), "utf8"), /DeriveGamemode\("base"\)/)
})
