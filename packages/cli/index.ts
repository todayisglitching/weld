import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join, resolve as resolvePath, sep } from "node:path"
import { parseArgs } from "node:util"
import type { Project } from "../package-manager/index.ts"
import { addonsPath, deploy } from "./deploy.ts"
import { watch } from "./watch.ts"

const version = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version
const help = `Weld ${version} · TypeScript for Garry's Mod

  weld new <name> [--type addon|gamemode|library|plugin] [--sdk]
  weld init [--name <name>] [--type <type>] [--sdk]
  weld add <path|url|name> [--git <url>] [--rev <revision>]
  weld remove <name> | update | tree
  weld install        Resolve dependencies, deploy if an addons path is set
  weld build          Build into the configured output directory
  weld check          Check project without writing an addon
  weld dev            Watch, rebuild and optionally deploy
  weld watch          Watch and rebuild locally
  weld test           Build, parse Lua and run local tests/*.lua
  weld clean          Remove generated outputs
  weld doctor         Check local tools and configuration
  weld inspect <file>:<line>:<column>  Ask the TypeScript checker for the type at a position
  weld inspect <bundle.lua>:<line>[:<column>]  Map a development Lua line, then inspect its TypeScript
  weld map-error <file>:<line>[:<column>]  Map a development Lua stack line back to TypeScript

  --release   --locked   --offline   --addons-dir <path>   --no-color
  --warnings-as-errors   --analyze   --keep-maps (release build)
  --build-id <hex> (map-error / inspect generated Lua)
  -h, --help   -v, --version`

const colors =
  !process.argv.includes("--no-color") && process.env.NO_COLOR === undefined && process.stdout.isTTY
function log(message: string) {
  console.log(colors ? `\x1b[32m${message}\x1b[0m` : message)
}
function report(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  console.error(colors ? `\x1b[31mweld: ${message}\x1b[0m` : `weld: ${message}`)
}
function printWarnings(
  warnings: readonly { file: string; line: number; column: number; code: string; message: string }[],
) {
  for (const warning of warnings) {
    const message = `warning: ${warning.file}(${warning.line},${warning.column}): ${warning.message} [${warning.code}]`
    console.warn(colors ? `\x1b[33m${message}\x1b[0m` : message)
  }
}
function available(program: string, args: string[]) {
  return spawnSync(program, args, { timeout: 5000, stdio: "ignore" }).status === 0
}
function interpreter() {
  return ["lua5.1", "luajit", "lua"].find((name) => available(name, ["-e", 'assert(_VERSION == "Lua 5.1")']))
}

async function doctor(override?: string) {
  const [major, minor] = process.versions.node.split(".").map(Number)
  const check = (ok: boolean, title: string, fix: string) => {
    if (ok) log(`OK  ${title}`)
    else {
      report(`${title} — ${fix}`)
      process.exitCode = 1
    }
  }
  check(major > 22 || (major === 22 && minor >= 18), process.version, "Install Node.js 22.18+ or 24 LTS.")
  check(available("git", ["--version"]), "Git", "Install git for git dependencies.")
  check(Boolean(interpreter()), "Lua 5.1 / LuaJIT", "Install lua51 or luajit to use weld test.")
  let manifestAvailable = true
  for (const dep of ["typescript", "typescript-to-lua", "smol-toml", "semver"]) {
    try {
      log(`OK  ${dep} (${import.meta.resolve(dep)})`)
    } catch {
      if (dep === "smol-toml" || dep === "semver") manifestAvailable = false
      check(false, dep, "Run pnpm install in the Weld checkout.")
    }
  }
  if (!manifestAvailable) return
  const { projectDirs, readProject } = await import("../package-manager/index.ts")
  const projects = existsSync("Weld.toml") ? projectDirs(process.cwd()).map((dir) => readProject(dir)) : []
  if (!projects.length) console.log("No project here. Use weld new <name> to start.")
  for (const p of projects) check(existsSync(p.entry), p.entry, "Fix [package].entry in Weld.toml.")
  for (const p of projects.length ? projects : [undefined]) {
    try {
      const dir = addonsPath(p, override)
      if (dir) log(`OK  Writable addons path: ${dir}`)
      else console.log("Local builds only. Set WELD_ADDONS_DIR or [dev] addons-dir for deployment.")
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      report(
        `Addons directory — ${message}. Create it or update --addons-dir, WELD_ADDONS_DIR or [dev] addons-dir.`,
      )
      process.exitCode = 1
    }
  }
}

function luaFiles(root: string) {
  if (!existsSync(root)) return []
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".lua"))
    .map((f) => join(f.parentPath, f.name))
    .sort()
}
function test(p: Project, output: string) {
  const lua = interpreter()
  if (!lua) throw Error("Install Lua 5.1 or LuaJIT for weld test.")
  const scripts = luaFiles(output)
  const tests = luaFiles(join(p.dir, "tests"))
  for (const file of scripts) {
    const result = spawnSync(lua, ["-e", 'assert(loadfile(os.getenv("WELD_FILE")))'], {
      cwd: p.dir,
      stdio: "inherit",
      env: { ...process.env, WELD_FILE: file },
    })
    if (result.status !== 0) throw Error(`Invalid Lua: ${file}`)
  }
  for (const file of tests) {
    const result = spawnSync(lua, [file], {
      cwd: p.dir,
      stdio: "inherit",
      env: { ...process.env, WELD_OUTPUT: output },
    })
    if (result.status !== 0) throw Error(`Test failed: ${file}`)
  }
  log(`${p.name}: parsed ${scripts.length} Lua files, ran ${tests.length} tests with ${lua}`)
}

function tree(p: Project, indent = "") {
  console.log(`${indent}${p.name} ${p.version} (${p.type})`)
  for (const sdk of p.sdkRequirements ?? [])
    console.log(`${indent}  ${sdk.name} ${sdk.version} (SDK, requires ${sdk.range})`)
  for (const child of Object.values(p.dependencies)) tree(child, indent + "  ")
}

/** Choose the package for a generated Lua path, matching `weld map-error` and `weld inspect`. */
function generatedProject(projects: Project[], file: string) {
  const match = /(?:^|[\\/])weld_([a-z][a-z0-9_-]*)(?:[\\/]|$)/.exec(file)
  return (
    (match && projects.find((p) => p.name === match[1])) || (projects.length === 1 ? projects[0] : undefined)
  )
}

async function main() {
  const {
    values: flags,
    positionals: [command, arg, ...extra],
  } = parseArgs({
    allowPositionals: true,
    options: {
      version: { type: "boolean", short: "v" },
      help: { type: "boolean", short: "h" },
      type: { type: "string" },
      sdk: { type: "boolean" },
      git: { type: "string" },
      rev: { type: "string" },
      name: { type: "string" },
      "addons-dir": { type: "string" },
      analyze: { type: "boolean" },
      "keep-maps": { type: "boolean" },
      "build-id": { type: "string" },
      release: { type: "boolean" },
      locked: { type: "boolean" },
      offline: { type: "boolean" },
      "no-color": { type: "boolean" },
      "warnings-as-errors": { type: "boolean" },
    },
  })
  if (flags.version) return console.log(version)
  if (!command || flags.help) return console.log(help)
  if (extra.length || (arg && !["new", "add", "remove", "inspect", "map-error"].includes(command)))
    throw Error("Unexpected argument. See weld --help.")
  if (flags.sdk && !["new", "init"].includes(command)) throw Error("--sdk is for weld new or init")
  if (flags["keep-maps"] && (command !== "build" || !flags.release))
    throw Error("--keep-maps requires weld build --release")
  if (flags["build-id"] !== undefined && !["map-error", "inspect"].includes(command))
    throw Error("--build-id is for map-error or inspect")
  const target = flags["addons-dir"]
  if (command === "doctor") return doctor(target)
  const { editDependency, projectDirs, readProject, resolveProject } = await import(
    "../package-manager/index.ts"
  )
  const { build, clean, configure } = await import("../compiler/index.ts")
  const { inspectType } = await import("../compiler/graph.ts")
  const printInspection = (info: Awaited<ReturnType<typeof inspectType>>) => {
    console.log(`${info.file}:${info.line}:${info.column}`)
    console.log(info.sourceLine)
    console.log(" ".repeat(Math.max(0, info.column - 1)) + "^")
    console.log(`node: ${info.nodeKind} ${info.text}`)
    console.log(`type: ${info.type}`)
    if (info.symbol) console.log(`symbol: ${info.symbol}`)
    if (info.aliased) console.log(`alias of: ${info.aliased}`)
    if (info.declaration) console.log(`declaration: ${info.declaration}`)
    if (info.tags.length) console.log(`tags: ${info.tags.join(", ")}`)
    console.log(`realm: ${info.realm} (${info.realmOrigin})`)
  }
  if (command === "new" || command === "init") {
    const { scaffold } = await import("./scaffold.ts")
    const dir = scaffold(command === "new", flags.type ?? "addon", arg ?? flags.name, flags.sdk)
    resolveProject(dir, {}).forEach(configure)
    return log(`Created ${dir}`)
  }
  const cwd = process.cwd()
  if (command === "map-error") {
    if (!arg) throw Error("Usage: weld map-error <file>:<line>[:<column>]")
    const { mapGeneratedLocation, parseGeneratedLocation } = await import("../compiler/error-map.ts")
    const input = parseGeneratedLocation(arg)
    const projects = projectDirs(cwd).map((dir) => readProject(dir))
    const project = generatedProject(projects, input.file)
    if (!project) {
      throw Error(
        "Cannot choose a Weld package for this generated file. Run inside the package or use a path containing weld_<name>/.",
      )
    }
    const mapped = mapGeneratedLocation(project, input.file, input.line, input.column, flags["build-id"])
    if (mapped.kind === "runtime") {
      console.log(
        `${mapped.realm}: ${input.file}:${mapped.generatedLine} is Weld runtime/bootstrap or generated wrapper code, not TypeScript.`,
      )
    } else {
      console.log(`${mapped.realm}: ${mapped.file}:${mapped.line}:${mapped.column}`)
      console.log(`  generated: ${input.file}:${mapped.generatedLine}`)
    }
    return
  }
  if (command === "inspect") {
    if (!arg) throw Error("Usage: weld inspect <file>:<line>:<column>")
    // A generated Lua bundle position (including split client_N.lua files) is
    // mapped through the development metadata before inspecting the TypeScript.
    if (/^(.*\.lua)(?::|$)/i.test(arg.trim())) {
      const { mapGeneratedLocation, parseGeneratedLocation } = await import("../compiler/error-map.ts")
      const input = parseGeneratedLocation(arg)
      const projects = projectDirs(cwd).map((dir) => readProject(dir))
      const project = generatedProject(projects, input.file)
      if (!project) {
        throw Error(
          "Cannot choose a Weld package for this generated file. Run inside the package or use a path containing weld_<name>/.",
        )
      }
      const mapped = mapGeneratedLocation(project, input.file, input.line, input.column, flags["build-id"])
      if (mapped.kind === "runtime") {
        console.log(
          `${mapped.realm}: ${input.file}:${mapped.generatedLine}:${input.column} is Weld runtime/bootstrap or generated wrapper code, not TypeScript.`,
        )
        return
      }
      console.log(`generated: ${input.file}:${mapped.generatedLine}:${input.column}`)
      console.log(`mapped: ${mapped.file}:${mapped.line}:${mapped.column}`)
      printInspection(inspectType(project, mapped.file, mapped.line, mapped.column))
      return
    }
    const match = /^(.*):(\d+):(\d+)$/.exec(arg)
    if (!match) throw Error("Usage: weld inspect <file>:<line>:<column>")
    const file = resolvePath(cwd, match[1])
    if (!existsSync(file)) throw Error(`File not found: ${match[1]}`)
    const line = Number(match[2]),
      column = Number(match[3])
    const project = projectDirs(cwd)
      .map((dir) => readProject(dir))
      .filter((p) => file.startsWith(p.dir + sep))
      .sort((a, b) => b.dir.length - a.dir.length)[0]
    if (!project) throw Error(`File is not inside a Weld package: ${match[1]}`)
    printInspection(inspectType(project, file, line, column))
    return
  }
  if (command === "clean") {
    for (const dir of projectDirs(cwd)) clean(readProject(dir))
    return log("Cleaned generated outputs.")
  }
  if (
    !["add", "remove", "tree", "install", "update", "dev", "watch", "check", "test", "build"].includes(
      command,
    )
  ) {
    throw Error(`Unknown command '${command}'. See weld --help.`)
  }
  if (flags.locked && ["add", "remove", "update"].includes(command))
    throw Error(`${command} changes Weld.lock. Omit --locked.`)
  if (command === "add" || command === "remove") {
    if (!arg) throw Error(`Usage: weld ${command} <dependency>`)
    editDependency(cwd, command, arg, flags)
  }
  const resolve = () =>
    resolveProject(cwd, { locked: flags.locked, offline: flags.offline, update: command === "update" })
  function run(projects: Project[]) {
    for (const p of projects) {
      if (command === "tree") {
        tree(p)
        continue
      }
      configure(p)
      if (["add", "remove", "update"].includes(command)) {
        log(`Resolved ${p.name}`)
        continue
      }
      const deployable = p.type !== "library" && (target || process.env.WELD_ADDONS_DIR || p.addonsDir)
      if (command === "install" && !deployable) {
        log(`Resolved ${p.name}`)
        continue
      }
      const check = command === "check"
      const { dir, cached, warnings, buildId } = build(p, {
        report: flags.analyze
          ? (stats) => {
              const total = stats.files.reduce((sum, file) => sum + file.size, 0)
              const largest = Math.max(...stats.files.map((file) => file.size))
              log(
                `${p.name} ${stats.realm} | ${total} B | ${stats.files.length} file(s) | largest ${largest} B`,
              )
              log(`  runtime ${stats.runtime} B | registration ${stats.registration} B`)
              for (const mod of stats.modules) log(`  ${String(mod.size).padStart(8)} B  ${mod.name}`)
            }
          : undefined,
        release: flags.release,
        keepMaps: flags["keep-maps"],
        check,
        warningsAsErrors: flags["warnings-as-errors"],
      })
      printWarnings(warnings)
      log(check ? `Checked ${p.name}` : `${cached ? "Cached" : "Built"} ${p.name} → ${dir}`)
      if (buildId) log(`Private release maps: ${buildId}`)
      if (command === "test") test(p, dir)
      if (deployable && (command === "install" || command === "dev")) deploy(p, dir, addonsPath(p, target)!)
    }
  }
  if (command === "watch" || command === "dev") return watch(resolve, run, report)
  run(resolve())
}

try {
  await main()
} catch (error) {
  report(error)
  process.exitCode = 1
}
