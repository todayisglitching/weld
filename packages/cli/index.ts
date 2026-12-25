import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, resolve as resolvePath, sep } from "node:path";
import { parseArgs } from "node:util";
import type { Project } from "../package-manager/index.ts";
import { addonsPath, deploy } from "./deploy.ts";
import { watch } from "./watch.ts";

const version = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")).version;
const help = `Forge ${version} · TypeScript for Garry's Mod

  forge new <name> [--type addon|gamemode|library|plugin]
  forge init [--name <name>] [--type <type>]
  forge add <path|url|name> [--git <url>] [--rev <revision>]
  forge remove <name> | update | tree
  forge install        Resolve dependencies, deploy if an addons path is set
  forge build          Build into the configured output directory
  forge check          Check project without writing an addon
  forge dev            Watch, rebuild and optionally deploy
  forge watch          Watch and rebuild locally
  forge test           Build, parse Lua and run local tests/*.lua
  forge clean          Remove generated outputs
  forge doctor         Check local tools and configuration
  forge inspect <file>:<line>:<column>  Ask the TypeScript checker for the type at a position

  --release   --locked   --offline   --addons-dir <path>   --no-color
  -h, --help   -v, --version`;

const colors = !process.argv.includes("--no-color") && process.env.NO_COLOR === undefined && process.stdout.isTTY;
function log(message: string) {
    console.log(colors ? `\x1b[32m${message}\x1b[0m` : message);
}
function report(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(colors ? `\x1b[31mforge: ${message}\x1b[0m` : `forge: ${message}`);
}
function printWarnings(warnings: readonly { file: string; line: number; column: number; code: string; message: string }[]) {
    for (const warning of warnings) {
        const message = `warning: ${warning.file}(${warning.line},${warning.column}): ${warning.message} [${warning.code}]`;
        console.warn(colors ? `\x1b[33m${message}\x1b[0m` : message);
    }
}
function available(program: string, args: string[]) {
    return spawnSync(program, args, { timeout: 5000, stdio: "ignore" }).status === 0;
}
function interpreter() {
    return ["lua5.1", "luajit", "lua"].find(name =>
        available(name, ["-e", 'assert(_VERSION == "Lua 5.1")']));
}

async function doctor(override?: string) {
    const [major, minor] = process.versions.node.split(".").map(Number);
    const check = (ok: boolean, title: string, fix: string) => {
        if (ok) log(`OK  ${title}`);
        else {
            report(`${title} — ${fix}`);
            process.exitCode = 1;
        }
    };
    check(major > 22 || major === 22 && minor >= 18, process.version, "Install Node.js 22.18+ or 24 LTS.");
    check(available("git", ["--version"]), "Git", "Install git for git dependencies.");
    check(Boolean(interpreter()), "Lua 5.1 / LuaJIT", "Install lua51 or luajit to use forge test.");
    let manifestAvailable = true;
    for (const dep of ["typescript", "typescript-to-lua", "smol-toml", "semver"]) {
        try {
            log(`OK  ${dep} (${import.meta.resolve(dep)})`);
        } catch {
            if (dep === "smol-toml" || dep === "semver") manifestAvailable = false;
            check(false, dep, "Run pnpm install in the Forge checkout.");
        }
    }
    if (!manifestAvailable) return;
    const { projectDirs, readProject } = await import("../package-manager/index.ts");
    const projects = existsSync("Forge.toml") ? projectDirs(process.cwd()).map(dir => readProject(dir)) : [];
    if (!projects.length) console.log("No project here. Use forge new <name> to start.");
    for (const p of projects) check(existsSync(p.entry), p.entry, "Fix [package].entry in Forge.toml.");
    for (const p of projects.length ? projects : [undefined]) {
        try {
            const dir = addonsPath(p, override);
            if (dir) log(`OK  Writable addons path: ${dir}`);
            else console.log("Local builds only. Set FORGE_ADDONS_DIR or [dev] addons-dir for deployment.");
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            report(`Addons directory — ${message}. Create it or update --addons-dir, FORGE_ADDONS_DIR or [dev] addons-dir.`);
            process.exitCode = 1;
        }
    }
}

function luaFiles(root: string) {
    if (!existsSync(root)) return [];
    return readdirSync(root, { recursive: true, withFileTypes: true })
        .filter(f => f.isFile() && f.name.endsWith(".lua"))
        .map(f => join(f.parentPath, f.name)).sort();
}
function test(p: Project, output: string) {
    const lua = interpreter();
    if (!lua) throw Error("Install Lua 5.1 or LuaJIT for forge test.");
    const scripts = luaFiles(output);
    const tests = luaFiles(join(p.dir, "tests"));
    for (const file of scripts) {
        const result = spawnSync(lua, ["-e", 'assert(loadfile(os.getenv("FORGE_FILE")))'], {
            cwd: p.dir, stdio: "inherit", env: { ...process.env, FORGE_FILE: file },
        });
        if (result.status !== 0) throw Error(`Invalid Lua: ${file}`);
    }
    for (const file of tests) {
        const result = spawnSync(lua, [file], {
            cwd: p.dir, stdio: "inherit", env: { ...process.env, FORGE_OUTPUT: output },
        });
        if (result.status !== 0) throw Error(`Test failed: ${file}`);
    }
    log(`${p.name}: parsed ${scripts.length} Lua files, ran ${tests.length} tests with ${lua}`);
}

function tree(p: Project, indent = "") {
    console.log(`${indent}${p.name} ${p.version} (${p.type})`);
    for (const child of Object.values(p.dependencies)) tree(child, indent + "  ");
}

async function main() {
    const { values: flags, positionals: [command, arg, ...extra] } = parseArgs({
        allowPositionals: true, options: {
            version: { type: "boolean", short: "v" }, help: { type: "boolean", short: "h" },
            type: { type: "string" }, git: { type: "string" }, rev: { type: "string" },
            name: { type: "string" }, "addons-dir": { type: "string" },
            release: { type: "boolean" }, locked: { type: "boolean" },
            offline: { type: "boolean" }, "no-color": { type: "boolean" },
        },
    });
    if (flags.version) return console.log(version);
    if (!command || flags.help) return console.log(help);
    if (extra.length || arg && !["new", "add", "remove", "inspect"].includes(command)) throw Error("Unexpected argument. See forge --help.");
    const target = flags["addons-dir"];
    if (command === "doctor") return doctor(target);
    const { editDependency, projectDirs, readProject, resolveProject } = await import("../package-manager/index.ts");
    const { build, clean, configure } = await import("../compiler/index.ts");
    const { inspectType } = await import("../compiler/graph.ts");
    if (command === "new" || command === "init") {
        const { scaffold } = await import("./scaffold.ts");
        const dir = scaffold(command === "new", flags.type ?? "addon", arg ?? flags.name);
        resolveProject(dir, {}).forEach(configure);
        return log(`Created ${dir}`);
    }
    const cwd = process.cwd();
    if (command === "inspect") {
        if (!arg) throw Error("Usage: forge inspect <file>:<line>:<column>");
        const match = /^(.*):(\d+):(\d+)$/.exec(arg);
        if (!match) throw Error("Usage: forge inspect <file>:<line>:<column>");
        const file = resolvePath(cwd, match[1]);
        if (!existsSync(file)) throw Error(`File not found: ${match[1]}`);
        const line = Number(match[2]), column = Number(match[3]);
        const project = projectDirs(cwd).map(dir => readProject(dir))
            .filter(p => file.startsWith(p.dir + sep)).sort((a, b) => b.dir.length - a.dir.length)[0];
        if (!project) throw Error(`File is not inside a Forge package: ${match[1]}`);
        const info = inspectType(project, file, line, column);
        console.log(`${info.file}:${info.line}:${info.column}`);
        console.log(info.sourceLine);
        console.log(" ".repeat(Math.max(0, info.column - 1)) + "^");
        console.log(`node: ${info.nodeKind} ${info.text}`);
        console.log(`type: ${info.type}`);
        if (info.symbol) console.log(`symbol: ${info.symbol}`);
        if (info.aliased) console.log(`alias of: ${info.aliased}`);
        if (info.declaration) console.log(`declaration: ${info.declaration}`);
        if (info.tags.length) console.log(`tags: ${info.tags.join(", ")}`);
        console.log(`realm: ${info.realm} (${info.realmOrigin})`);
        return;
    }
    if (command === "clean") {
        for (const dir of projectDirs(cwd)) clean(readProject(dir));
        return log("Cleaned generated outputs.");
    }
    if (!["add", "remove", "tree", "install", "update", "dev", "watch", "check", "test", "build"].includes(command)) {
        throw Error(`Unknown command '${command}'. See forge --help.`);
    }
    if (flags.locked && ["add", "remove", "update"].includes(command)) throw Error(`${command} changes Forge.lock. Omit --locked.`);
    if (command === "add" || command === "remove") {
        if (!arg) throw Error(`Usage: forge ${command} <dependency>`);
        editDependency(cwd, command, arg, flags);
    }
    const resolve = () => resolveProject(cwd, { locked: flags.locked, offline: flags.offline, update: command === "update" });
    function run(projects: Project[]) {
        for (const p of projects) {
            if (command === "tree") { tree(p); continue; }
            configure(p);
            if (["add", "remove", "update"].includes(command)) { log(`Resolved ${p.name}`); continue; }
            const deployable = p.type !== "library" && (target || process.env.FORGE_ADDONS_DIR || p.addonsDir);
            if (command === "install" && !deployable) { log(`Resolved ${p.name}`); continue; }
            const check = command === "check";
            const { dir, cached, warnings } = build(p, { release: flags.release, check });
            printWarnings(warnings);
            log(check ? `Checked ${p.name}` : `${cached ? "Cached" : "Built"} ${p.name} → ${dir}`);
            if (command === "test") test(p, dir);
            if (deployable && (command === "install" || command === "dev")) deploy(p, dir, addonsPath(p, target)!);
        }
    }
    if (command === "watch" || command === "dev") return watch(resolve, run, report);
    run(resolve());
}

try {
    await main();
} catch (error) {
    report(error);
    process.exitCode = 1;
}
