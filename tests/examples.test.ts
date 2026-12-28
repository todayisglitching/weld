import test, { type TestContext } from "node:test"
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { resolveProject } from "../packages/package-manager/index.ts"
import { build } from "../packages/compiler/index.ts"

const root = fileURLToPath(new URL("../", import.meta.url))

// The root tsconfig only covers the CLI, compiler, package manager and tests.
// These cases run the real Weld pipeline instead, exercising the generated
// project graph, SDK paths, module augmentation, realms and dependencies.
const examples = [
  "hello-world",
  "welcome",
  "shared-library",
  "minimal-gamemode",
  "hook-showcase",
  "economy",
  "shop",
  "modern-hud",
  "sent",
  "swep",
  "config",
  "net-v2",
  "derma-panel",
  "arena",
  "toolbox",
  "inventory",
]

test("real compiler check passes for every example", () => {
  for (const name of examples) {
    const projects = resolveProject(join(root, "examples", name), { offline: true })
    assert.equal(projects.length, 1, `${name}: expected exactly one resolved project`)
    assert.doesNotThrow(() => build(projects[0], { check: true }), `${name}: real compiler check failed`)
  }
})

function temporary(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "weld examples "))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

const templates = ["addon", "bare", "gamemode", "library", "plugin"] as const

test("real compiler check passes for every template", (t) => {
  const dir = temporary(t)
  for (const type of templates) {
    const name = `sample-${type}`
    const project = join(dir, name)
    mkdirSync(join(project, "src"), { recursive: true })
    const template = readFileSync(join(root, "templates", type, "index.ts"), "utf8")
    writeFileSync(join(project, "src", "index.ts"), template.replaceAll("__NAME__", name))
    writeFileSync(
      join(project, "Weld.toml"),
      `[package]\nname = "${name}"\nversion = "0.1.0"\ntype = "${type === "bare" ? "addon" : type}"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
    )
    const projects = resolveProject(project, { offline: true })
    assert.equal(projects.length, 1, `${type}: expected exactly one resolved project`)
    assert.doesNotThrow(() => build(projects[0], { check: true }), `${type}: real compiler check failed`)
  }
})

test("standalone TypeScript snippets in the documentation pass weld check", (t) => {
  const dir = temporary(t)
  const files = [
    "README.md",
    "README.ru.md",
    "docs/getting-started.md",
    "docs/realms.md",
    "docs/networking.md",
    "docs/storage.md",
    "docs/bindings.md",
    "docs/design-sent-swep.md",
    "docs/drawing.md",
    "docs/dependency-injection.md",
  ]
  for (const file of files) {
    const markdown = readFileSync(join(root, file), "utf8").replaceAll("\r\n", "\n")
    const snippets = [...markdown.matchAll(/<!-- weld-check -->\n```ts\n([\s\S]*?)\n```/g)]
    assert.ok(snippets.length > 0, `No standalone examples in ${file}`)
    assert.equal(snippets.length, markdown.split("<!-- weld-check -->").length - 1, file)
    for (const match of snippets) {
      const line = markdown.slice(0, match.index).split("\n").length + 2
      const project = join(dir, file, String(line))
      mkdirSync(join(project, "src"), { recursive: true })
      writeFileSync(join(project, "src/index.ts"), match[1])
      writeFileSync(join(project, "Weld.toml"), readFileSync(join(root, "examples/hello-world/Weld.toml")))
      const [addon] = resolveProject(project, { offline: true })
      assert.doesNotThrow(() => build(addon, { check: true }), `${file}:${line}`)
    }
  }
})
