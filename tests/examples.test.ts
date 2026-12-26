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
]

test("real compiler check passes for every example", () => {
    for (const name of examples) {
        const projects = resolveProject(join(root, "examples", name), { offline: true })
        assert.equal(projects.length, 1, `${name}: expected exactly one resolved project`)
        assert.doesNotThrow(
            () => build(projects[0], { check: true }),
            `${name}: real compiler check failed`,
        )
    }
})

function temporary(t: TestContext) {
    const dir = mkdtempSync(join(tmpdir(), "weld examples "))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    return dir
}

const templates = ["addon", "gamemode", "library", "plugin"] as const

test("real compiler check passes for every template", t => {
    const dir = temporary(t)
    for (const type of templates) {
        const name = `sample-${type}`
        const project = join(dir, name)
        mkdirSync(join(project, "src"), { recursive: true })
        const template = readFileSync(join(root, "templates", type, "index.ts"), "utf8")
        writeFileSync(join(project, "src", "index.ts"), template.replaceAll("__NAME__", name))
        writeFileSync(
            join(project, "Weld.toml"),
            `[package]\nname = "${name}"\nversion = "0.1.0"\ntype = "${type}"\nentry = "src/index.ts"\n\n[dependencies]\nweld-core = "0.1"\n`,
        )
        const projects = resolveProject(project, { offline: true })
        assert.equal(projects.length, 1, `${type}: expected exactly one resolved project`)
        assert.doesNotThrow(
            () => build(projects[0], { check: true }),
            `${type}: real compiler check failed`,
        )
    }
})
