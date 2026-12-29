import { test, type TestContext } from "node:test"
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { editDependency, readProject, resolveProject } from "../packages/package-manager/index.ts"

const load = (dir: string, file = "Weld.lock") => readFileSync(join(dir, file), "utf8")

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "weld dependency tests "))
  const home = process.env.WELD_HOME
  process.env.WELD_HOME = join(root, "cache")
  t.after(() => {
    if (home === undefined) delete process.env.WELD_HOME
    else process.env.WELD_HOME = home
    rmSync(root, { force: true, recursive: true })
  })
  function project(name: string, deps = "", version = "0.1.0", path = name) {
    const dir = join(root, path)
    mkdirSync(join(dir, "src"), { recursive: true })
    writeFileSync(join(dir, "src/index.ts"), "export const value = 42")
    writeFileSync(
      join(dir, "Weld.toml"),
      `[package]
name = "${name}"
version = "${version}"
type = "library"

[dependencies]
${deps}
`,
    )
    return dir
  }
  return { root, project }
}

test("path edits, transitive graph unification and deterministic locked resolution", (t) => {
  const { project } = fixture(t)
  const app = project("app", 'weld-core="0.1"')
  project("a", 'c={ path = "../c", version = "1.1.0" }')
  project("b", 'c={ path = "../c", version = "^1.2" }')
  project("c", "", "1.2.3")
  assert.throws(() => resolveProject(app, { locked: true }), /Missing/)
  editDependency(app, "add", "../a")
  editDependency(app, "add", "../b")
  const lock = load(app)
  const [
    {
      dependencies: { a, b },
    },
  ] = resolveProject(app, { locked: true, offline: true })
  assert.equal(a.dependencies.c, b.dependencies.c)
  assert.equal(a.dependencies.c.version, "1.2.3")
  assert.equal(load(app), lock)
  project("c", "", "1.3.0")
  assert.throws(() => resolveProject(app, { locked: true }), /needs updating/)
  assert.equal(load(app), lock)
  editDependency(app, "remove", "a")
  assert.deepEqual(Object.keys(resolveProject(app)[0].dependencies), ["b"])
  const original = load(app, "Weld.toml")
  assert.throws(() => editDependency(app, "add", "unknown"), /registry/)
  assert.throws(() => editDependency(app, "add", "../c", { name: "d" }), /Expected dependency/)
  assert.equal(load(app, "Weld.toml"), original)
})

test("cycles, incompatible versions, unsupported registry and malformed manifests", (t) => {
  const { project } = fixture(t)
  const a = project("a", 'b={path="../b"}')
  project("b", 'a={path="../a"}')
  assert.throws(() => resolveProject(a), /cycle: a -> b -> a/)
  project("b", 'weld-core="1.0"')
  assert.throws(() => resolveProject(a), /version conflict/)
  project("b", 'c={ path="../c", version="~0.2.0" }')
  project("c")
  assert.throws(() => resolveProject(a), /version conflict/)
  project("a", 'c={path="../c"}\nb={path="../b"}')
  project("b", 'c={path="../other"}')
  project("c", "", "0.1.1", "other")
  assert.throws(() => resolveProject(a), /source conflict/)
  project("a", 'unknown="2.0.0"')
  assert.throws(() => resolveProject(a), /registry/)
  project("a", "", "invalid")
  assert.throws(() => readProject(a), /SemVer/)
  project("a", '[build]\nout-dir = ".."')
  assert.throws(() => readProject(a), /out-dir/)
  project("a", "[build]\ntarget = 1")
  assert.throws(() => readProject(a), /target/)
  project("a", 'a={path=".",git="https://example.invalid"}')
  assert.throws(() => resolveProject(a), /choose path or git/)
  assert.ok(!existsSync(join(a, "Weld.lock")))
})

test("workspace members share one lock but isolate library versions", (t) => {
  const { root, project } = fixture(t)
  const a = project("a", 'lib={path="../lib1"}')
  project("b", 'lib={path="../lib2"}')
  project("lib", "", "1.0.0", "lib1")
  project("lib", "", "2.0.0", "lib2")
  writeFileSync(join(root, "Weld.toml"), '[workspace]\nmembers=["b","a"]')
  const versions = resolveProject(root).map((member) => member.dependencies.lib.version)
  assert.deepEqual(versions, ["1.0.0", "2.0.0"])
  assert.deepEqual(
    resolveProject(a, { locked: true }).map((p) => p.name),
    ["a"],
  )
  assert.ok(!existsSync(join(a, "Weld.lock")))
  assert.ok(!load(root).includes(root))
})

test("local Git pin, refresh, detached cache, transitive paths and offline cache miss", (t) => {
  const { root, project } = fixture(t)
  const app = project("app")
  const repo = project("lib", 'nested={ path="./nested" }', "0.1.0", "repo space")
  project("nested", "", "0.2.0", "repo space/nested")
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-C",
        repo,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim()
  git("init", "-q", "--template=", "-b", "main")
  git("add", ".")
  git("commit", "-qm", "one")
  const commit = git("rev-parse", "HEAD")
  const options = { git: "../repo space", rev: "main" }
  assert.throws(() => editDependency(app, "add", "lib", { ...options, offline: true }), /Offline/)
  editDependency(app, "add", "lib", options)
  assert.ok(load(app).includes(commit))
  writeFileSync(join(repo, "src/index.ts"), "export const value = 100")
  git("commit", "-qam", "two")
  const old = resolveProject(app, { locked: true })[0].dependencies.lib
  assert.ok(readFileSync(old.entry, "utf8").includes("42"))
  const fresh = resolveProject(app, { update: true })[0].dependencies.lib
  assert.ok(readFileSync(fresh.entry, "utf8").includes("100"))
  assert.equal(fresh.dependencies.nested.version, "0.2.0")
  assert.ok(load(app).includes(git("rev-parse", "HEAD")))
  renameSync(repo, repo + " unplugged")
  const lock = load(app)
  rmSync(fresh.dir, { recursive: true })
  assert.deepEqual(resolveProject(app, { offline: true, locked: true })[0].dependencies.lib, fresh)
  assert.equal(load(app), lock)
  assert.ok(!lock.includes(root))
})

test("Git snapshots reject outbound paths and package scripts never execute", (t) => {
  const { root, project } = fixture(t)
  const app = project("app")
  const repo = project("lib", 'app={path="../app"}')
  const script = join(root, "danger")
  writeFileSync(
    join(repo, "package.json"),
    JSON.stringify({ scripts: { postinstall: 'touch "' + script + '"' } }),
  )
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-C",
        repo,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    )
  git("init", "-q", "--template=", "-b", "main")
  git("add", ".")
  git("commit", "-qm", "one")
  const manifest = load(app, "Weld.toml")
  assert.throws(() => editDependency(app, "add", "lib", { git: "../lib" }), /escapes Git/)
  assert.equal(load(app, "Weld.toml"), manifest)
  project("lib")
  git("commit", "-qam", "two")
  const rev = git("rev-parse", "HEAD").trim()
  editDependency(app, "add", "lib", { git: "../lib", rev })
  assert.ok(load(app).includes(rev))
  assert.equal(existsSync(script), false)
  assert.throws(() => editDependency(app, "add", "lib", { git: "../lib", rev: "--bad" }), /Invalid Git rev/)
  assert.throws(() => editDependency(app, "add", "lib", { git: "ssh://example.invalid" }), /HTTPS/)
  assert.throws(
    () => editDependency(app, "add", "lib", { git: "https://test:bad@example.invalid" }),
    /credentials/,
  )
  // A Git tree with a path Windows would normalize (trailing dot/space) is
  // rejected before anything is written, on every platform.
  writeFileSync(join(repo, "bad."), "x")
  git("add", ".")
  git("commit", "-qm", "windows-unsafe")
  const unsafe = git("rev-parse", "HEAD").trim()
  const cache = mkdtempSync(join(tmpdir(), "weld git unsafe "))
  t.after(() => rmSync(cache, { recursive: true, force: true }))
  const previous = process.env.WELD_HOME
  process.env.WELD_HOME = cache
  try {
    assert.throws(
      () => editDependency(app, "add", "lib", { git: "../lib", rev: unsafe, offline: false }),
      /Unsupported Git file/,
    )
  } finally {
    if (previous === undefined) delete process.env.WELD_HOME
    else process.env.WELD_HOME = previous
  }
})

test("bundled SDK resolves the CLI version and preserves legacy contracts in locked projects", t => {
  const { project } = fixture(t)
  const app = project("city", 'weld-core="0.1"\nweld-ui="=0.1.0"\nweld-network="2.1"')
  const version = JSON.parse(load(".", "package.json")).version
  resolveProject(app)
  const deps = JSON.parse(load(app)).members["."].city.dependencies
  assert.equal(deps["weld-core"].version, "0.1.0")
  assert.equal(deps["weld-ui"].version, "0.1.0")
  assert.equal(deps["weld-network"].version, version)
  const [locked] = resolveProject(app, { offline: true, locked: true })
  assert.ok(locked.sdkRequirements?.every(dep => dep.version === version))
  assert.throws(() => resolveProject(project("future", 'weld-core="99"')), /version conflict/)
})
