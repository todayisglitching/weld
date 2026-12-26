import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))

test("the root package is publishable and ships a runnable compiled CLI", () => {
  assert.equal(packageJson.private, undefined)
  assert.ok(Array.isArray(packageJson.files), "package.json must have an explicit files allowlist")
  for (const dependency of ["typescript", "typescript-to-lua", "semver", "smol-toml"]) {
    assert.equal(typeof packageJson.dependencies?.[dependency], "string", `missing runtime dependency ${dependency}`)
  }
  assert.equal(typeof packageJson.scripts?.prepack, "string", "prepack must build the compiled package layout")

  const npm = process.platform === "win32" ? "npm.cmd" : "npm"
  const cache = mkdtempSync(join(tmpdir(), "weld npm pack cache "))
  const result = (() => {
    try {
      // Do not pass --ignore-scripts: prepack builds npm-dist (compiled JS).
      return spawnSync(npm, ["pack", "--dry-run", "--json", "--cache", cache], {
        cwd: root,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
      })
    } finally {
      rmSync(cache, { recursive: true, force: true })
    }
  })()
  assert.equal(result.status, 0, result.stderr)
  const output = JSON.parse(result.stdout)
  const packed = (Array.isArray(output) ? output : Object.values(output))[0] as
    | { files?: { path: string }[] }
    | undefined
  assert.ok(packed && Array.isArray(packed.files), "npm pack did not return a file list")
  const files = new Set<string>(packed.files.map((file: { path: string }) => file.path))

  for (const required of [
    "package.json",
    "bin/weld.mjs",
    "npm-dist/package.json",
    "npm-dist/packages/cli/index.js",
    "npm-dist/packages/cli/scaffold.js",
    "npm-dist/packages/compiler/index.js",
    "npm-dist/packages/compiler/graph.js",
    "npm-dist/packages/compiler/registration.js",
    "npm-dist/packages/compiler/error-map.js",
    "npm-dist/packages/package-manager/index.js",
    "npm-dist/packages/package-manager/manifest.js",
    "npm-dist/packages/package-manager/git.js",
    "npm-dist/packages/core/index.ts",
    "npm-dist/packages/core/native.d.ts",
    "npm-dist/packages/network/index.ts",
    "npm-dist/packages/drawing/index.ts",
    "npm-dist/packages/runtime/bootstrap.lua",
    "npm-dist/templates/addon/index.ts",
    "npm-dist/templates/gamemode/index.ts",
    "npm-dist/templates/library/index.ts",
    "npm-dist/templates/plugin/index.ts",
    "docs/architecture.md",
    "docs/limitations.md",
    "README.md",
    "README.ru.md",
  ]) {
    assert.ok(files.has(required), `tarball is missing ${required}`)
  }

  for (const file of files) {
    assert.ok(!file.startsWith("tests/"), `tests leaked into the tarball: ${file}`)
    assert.ok(!file.startsWith("examples/"), `examples leaked into the tarball: ${file}`)
    assert.ok(!file.startsWith(".weld/"), `.weld leaked into the tarball: ${file}`)
    assert.ok(!file.startsWith(".github/"), `CI files leaked into the tarball: ${file}`)
    assert.ok(!file.startsWith("node_modules/"), `node_modules leaked into the tarball: ${file}`)
    assert.ok(!file.startsWith("docs/superpowers/"), `internal plans leaked into the tarball: ${file}`)
    assert.ok(file !== "pnpm-lock.yaml", "the pnpm lockfile should not be shipped in the npm tarball")
  }

  // The packed layout must run without TypeScript type-stripping under
  // node_modules. This is the exact failure a dry-run alone cannot catch.
  const cli = spawnSync(process.execPath, [join(root, "npm-dist", "packages", "cli", "index.js"), "--version"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
  assert.equal(cli.status, 0, cli.stderr)
  assert.equal(cli.stdout.trim(), packageJson.version)
})
