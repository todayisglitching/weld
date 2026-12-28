#!/usr/bin/env node
// Build the publishable package layout. Node refuses TypeScript type-stripping
// for files under node_modules, so an installed Weld must run compiled JS.
// The source checkout keeps using .ts directly; bin/weld.mjs prefers this
// compiled layout when it exists.
import { cpSync, copyFileSync, existsSync, mkdirSync, rmSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const out = join(root, "npm-dist")
const tsc = join(root, "node_modules", "typescript", "bin", "tsc")

if (!existsSync(tsc)) {
  console.error("weld: TypeScript is not installed. Run pnpm install before packaging.")
  process.exit(1)
}
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

// SDK sources and the Lua runtime are compiled into user projects at build
// time, so they stay as source in the package. The CLI, compiler and resolver
// are executed by Node and must be JS in the installed package.
for (const pkg of ["core", "drawing", "network", "ui", "store", "config", "i18n", "runtime"]) {
  cpSync(join(root, "packages", pkg), join(out, "packages", pkg), { recursive: true })
}
cpSync(join(root, "templates"), join(out, "templates"), { recursive: true })

const result = spawnSync(
  process.execPath,
  [tsc, "-p", join(root, "tsconfig.package.json"), "--pretty", "false"],
  { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 << 20 },
)
if (result.status !== 0) {
  process.stderr.write(result.stdout ?? "")
  process.stderr.write(result.stderr ?? "")
  process.exit(result.status ?? 1)
}
// The compiled CLI resolves ../../package.json for the product version.
copyFileSync(join(root, "package.json"), join(out, "package.json"))
process.stderr.write("Built npm-dist package layout.\n")
