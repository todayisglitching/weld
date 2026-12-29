import test from "node:test"
import assert from "node:assert/strict"
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { spawnSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const root = fileURLToPath(new URL("../", import.meta.url))
const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))

test("the root package is publishable and ships a runnable compiled CLI", () => {
  assert.equal(packageJson.private, undefined)
  assert.equal(packageJson.license, "MIT")
  assert.ok(Array.isArray(packageJson.files), "package.json must have an explicit files allowlist")
  for (const dependency of ["typescript", "typescript-to-lua", "semver", "smol-toml"]) {
    assert.equal(
      typeof packageJson.dependencies?.[dependency],
      "string",
      `missing runtime dependency ${dependency}`,
    )
  }
  assert.equal(
    typeof packageJson.scripts?.prepack,
    "string",
    "prepack must build the compiled package layout",
  )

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
    "npm-dist/packages/compiler/syntax.js",
    "npm-dist/packages/compiler/inspect.js",
    "npm-dist/packages/compiler/hook-analysis.js",
    "npm-dist/packages/compiler/sdk-usage.js",
    "npm-dist/packages/compiler/ui-lowering.js",
    "npm-dist/packages/compiler/service-registration.js",
    "npm-dist/packages/compiler/entity-registration.js",
    "npm-dist/packages/compiler/method-registration.js",
    "npm-dist/packages/compiler/ui-registration.js",
    "npm-dist/packages/compiler/registration.js",
    "npm-dist/packages/compiler/error-map.js",
    "npm-dist/packages/package-manager/index.js",
    "npm-dist/packages/package-manager/manifest.js",
    "npm-dist/packages/package-manager/sdk.js",
    "npm-dist/packages/package-manager/git.js",
    "npm-dist/packages/core/index.ts",
    "npm-dist/packages/core/native.d.ts",
    "npm-dist/packages/network/index.ts",
    "npm-dist/packages/store/index.ts",
    "npm-dist/packages/config/index.ts",
    "npm-dist/packages/i18n/index.ts",
    "npm-dist/packages/compiler/registration-split.js",
    "npm-dist/packages/drawing/index.ts",
    "npm-dist/packages/runtime/bootstrap.lua",
    "npm-dist/templates/addon/index.ts",
    "npm-dist/templates/bare/index.ts",
    "npm-dist/templates/gamemode/index.ts",
    "npm-dist/templates/library/index.ts",
    "npm-dist/templates/plugin/index.ts",
    "npm-dist/packages/compiler/lifecycle.js",
    "npm-dist/packages/compiler/project.js",
    "npm-dist/packages/compiler/transpile.js",
    "npm-dist/packages/compiler/files.js",
    "npm-dist/packages/compiler/release-maps.js",
    "npm-dist/packages/ui/flex.ts",
    "npm-dist/packages/ui/surface-hit.ts",
    "website/public/weld-icon.png",
    "website/ru/packages.md",
    "website/ru/ui.md",
    "website/network.md",
    "docs/architecture.md",
    "docs/limitations.md",
    "README.md",
    "README.ru.md",
    "LICENSE",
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
    assert.ok(file !== "docs/work-queue-2.0.md", "local internal checkpoint leaked into the tarball")
    assert.ok(file !== "pnpm-lock.yaml", "the pnpm lockfile should not be shipped in the npm tarball")
  }

  // The packed layout must run without TypeScript type-stripping under
  // node_modules. This is the exact failure a dry-run alone cannot catch.
  const cli = spawnSync(
    process.execPath,
    [join(root, "npm-dist", "packages", "cli", "index.js"), "--version"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  )
  assert.equal(cli.status, 0, cli.stderr)
  assert.equal(cli.stdout.trim(), packageJson.version)
})

// Node/TypeScript treat SDK imports under node_modules differently from the
// source checkout. Emulate the packed filesystem and link only the already
// installed toolchain deps; no network or global package install in CI.
test("installed CLI emits SDK declarations and builds native and optional addons under node_modules", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "weld installed layout "))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const modules = join(temp, "node_modules")
  const installed = join(modules, "weld-gmod")
  mkdirSync(installed, { recursive: true })
  cpSync(join(root, "npm-dist"), join(installed, "npm-dist"), { recursive: true })
  cpSync(join(root, "bin"), join(installed, "bin"), { recursive: true })
  cpSync(join(root, "package.json"), join(installed, "package.json"))
  for (const dep of ["typescript", "typescript-to-lua", "semver", "smol-toml"])
    symlinkSync(realpathSync(join(root, "node_modules", dep)), join(modules, dep), "junction")
  const cli = join(installed, "bin", "weld.mjs")
  function run(cwd: string, ...args: string[]) {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" })
    assert.ifError(result.error)
    assert.equal(result.status, 0, result.stderr + result.stdout)
    return result.stdout
  }
  assert.equal(run(temp, "--version").trim(), packageJson.version)
  run(temp, "new", "packed_native")
  const native = join(temp, "packed_native")
  run(native, "build", "--release", "--locked", "--offline", "--warnings-as-errors")
  assert.doesNotMatch(
    readFileSync(join(native, "dist/packed_native/lua/weld_packed_native/server.lua"), "utf8"),
    /WELD_ABI_2/,
  )
  run(temp, "new", "packed_managed", "--sdk")
  const managed = join(temp, "packed_managed")
  run(managed, "build", "--release", "--locked", "--offline")
  assert.match(
    readFileSync(join(managed, "dist/packed_managed/lua/weld_packed_managed/server.lua"), "utf8"),
    /WELD_ABI_2/,
  )
  run(temp, "new", "packed_optional")
  const optional = join(temp, "packed_optional")
  run(optional, "add", "weld-ui", "--offline")
  run(optional, "add", "weld-i18n", "--offline")
  writeFileSync(
    join(optional, "src/index.ts"),
    'import "./ui.client"\nimport {Locale} from "@weld/i18n"; const l=new Locale("en",{msg:"OK"});print(l.text("en","msg"));',
  )
  writeFileSync(join(optional, "src/ui.client.ts"), 'import {Ui,DFrame} from "@weld/ui"; Ui.create(DFrame);')
  run(optional, "build", "--release", "--locked", "--offline")
  assert.match(
    readFileSync(join(optional, "dist/packed_optional/lua/weld_packed_optional/client.lua"), "utf8"),
    /vgui.Create/,
  )
  assert.doesNotMatch(
    readFileSync(join(optional, "dist/packed_optional/lua/weld_packed_optional/server.lua"), "utf8"),
    /WELD_ABI_2/,
  )
})
