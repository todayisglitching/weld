import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { openSync, closeSync, mkdirSync, mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync, readdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import ts from "typescript";
import { watch } from "../packages/cli/watch.ts";
import { deploy } from "../packages/cli/deploy.ts";
import type { Project } from "../packages/package-manager/index.ts";

const cli = fileURLToPath(new URL("../bin/weld.mjs", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const env = { ...process.env, NO_COLOR: "1", WELD_ADDONS_DIR: "" };

function run(cwd: string, ...args: string[]) {
    const file = join(cwd, ".test-output.log");
    const fd = openSync(file, "w");
    try {
        const proc = spawnSync(process.execPath, [cli, ...args], { cwd, env, stdio: ["ignore", fd, fd], timeout: 30000 });
        const output = readFileSync(file, "utf8");
        assert.ifError(proc.error);
        assert.equal(proc.status, 0, output);
        return output;
    } finally { closeSync(fd); }
}

function temporary(t: TestContext) {
    const dir = mkdtempSync(join(tmpdir(), "weld integration "));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    return dir;
}

test("CLI flags work outside projects and unknown flags fail", t => {
    const dir = temporary(t);
    assert.match(run(dir, "--help"), /weld dev/);
    assert.equal(run(dir, "--version").trim(), "1.0.0");
    assert.equal(spawnSync(process.execPath, [cli, "--unknown"], { cwd: dir, env, stdio: "ignore" }).status, 1);
});

test("Templates and sample modules pass strict TypeScript with SDK bindings", () => {
    const files = [
        ...["hello-world", "welcome", "shared-library", "minimal-gamemode", "hook-showcase"].map(name => `examples/${name}/src/index.ts`),
        ...["addon", "gamemode", "library", "plugin"].map(name => `templates/${name}/index.ts`),
    ];
    const program = ts.createProgram(files.map(file => join(root, file)), {
        strict: true, target: ts.ScriptTarget.ES2020, experimentalDecorators: true, types: [], lib: ["lib.es2020.d.ts"],
        paths: { "@weld/core": [join(root, "packages/core/index.ts")], "shared-library": [join(root, "examples/shared-library/src/index.ts")] },
    });
    const diagnostics = ts.getPreEmitDiagnostics(program);
    assert.deepEqual(diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, "\n")), []);
});

test("Deploy will only replace its own unchanged output", t => {
    const dir = temporary(t);
    const addons = join(temporary(t), "Local Server", "addons");
    mkdirSync(addons, { recursive: true });
    const outDir = join(dir, "dist");
    const p: Project = { name: "sample", dir, version: "0.1.0", type: "addon", outDir,
        entry: join(dir, "src", "index.ts"), dependencies: {} };
    const source = join(outDir, p.name);
    const target = join(addons, p.name);
    mkdirSync(target, { recursive: true });
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "index.lua"), "return 1");
    assert.throws(() => deploy(p, source, addons), /unmanaged/);
    rmSync(target, { recursive: true });
    deploy(p, source, addons);
    writeFileSync(join(source, "index.lua"), "return 2");
    deploy(p, source, addons);
    assert.equal(readFileSync(join(target, "index.lua"), "utf8"), "return 2");
    writeFileSync(join(target, "index.lua"), "edited");
    assert.throws(() => deploy(p, source, addons), /edited/);
    assert.equal(readFileSync(join(target, "index.lua"), "utf8"), "edited");
});

test("Deploy refuses destinations inside the project and symlinked records", t => {
    const dir = temporary(t);
    const outDir = join(dir, "dist");
    const p: Project = { name: "sample", dir, version: "0.1.0", type: "addon", outDir,
        entry: join(dir, "src", "index.ts"), dependencies: {} };
    const source = join(outDir, p.name);
    mkdirSync(source, { recursive: true });
    writeFileSync(join(source, "index.lua"), "return 1");

    // A destination nested inside the project (for example addons-dir = ".")
    // would let deployment rewrite the source tree.
    assert.throws(() => deploy(p, source, dir), /Overlapping/);
    assert.ok(!existsSync(join(dir, "sample")), "the project tree must be untouched");

    // A symlinked .weld/deployed directory must not be followed for the record.
    const addons = join(temporary(t), "addons");
    mkdirSync(addons, { recursive: true });
    const outside = join(temporary(t), "outside");
    mkdirSync(join(dir, ".weld"), { recursive: true });
    symlinkSync(outside, join(dir, ".weld", "deployed"));
    assert.throws(() => deploy(p, source, addons), /symlinked/i);
    assert.ok(!existsSync(join(outside, "sample")), "no record may be written outside the project");
});

test("Scaffold, resolve local library, run tests, install and clean", t => {
    const root = temporary(t);
    run(root, "new", "utilities", "--type", "library");
    run(root, "new", "example");
    const dir = join(root, "example");
    const addons = join(root, "addons");
    mkdirSync(addons);
    assert.equal(JSON.parse(readFileSync(join(dir, ".zed/tasks.json"), "utf8")).length, 4);
    assert.ok(existsSync(join(dir, "tsconfig.json")));
    run(dir, "add", "../utilities");
    assert.match(run(dir, "tree"), /utilities/);
    const src = join(dir, "src/index.ts");
    const initial = readFileSync(src, "utf8");
    writeFileSync(src, 'import { double } from "utilities";\n' + initial.replace('Logger.info("example ready")', 'Logger.info("answer=" + double(21))'));
    run(dir, "check", "--locked", "--offline");
    run(dir, "build", "--release");
    assert.ok(existsSync(join(dir, "dist/example/addon.json")));
    mkdirSync(join(dir, "tests"));
    writeFileSync(join(dir, "tests/status.lua"), 'assert(io.open(os.getenv("WELD_OUTPUT") .. "/addon.json"))');
    assert.match(run(dir, "test"), /ran 1 tests/);
    run(dir, "install", "--addons-dir", addons);
    assert.ok(existsSync(join(addons, "example/addon.json")));
    writeFileSync(src, initial);
    run(dir, "remove", "utilities");
    run(dir, "update");
    run(dir, "clean");
    assert.ok(!existsSync(join(dir, "dist/example/addon.json")));
    assert.equal(readFileSync(src, "utf8"), initial);
    assert.ok(existsSync(join(addons, "example/addon.json")));
});

test("dev preserves last successful deployment on failure and notices dependency changes", async t => {
    const root = temporary(t);
    run(root, "new", "tools", "--type", "library");
    const dir = join(root, "client");
    const addons = join(root, "addons");
    mkdirSync(addons);
    mkdirSync(dir);
    run(dir, "init");
    run(dir, "add", "../tools");
    const src = join(dir, "src/index.ts");
    const valid = 'import { double } from "tools";\n' + readFileSync(src, "utf8").replace('Logger.info("client ready")', 'Logger.info("value=" + double(5))');
    writeFileSync(src, valid);
    const file = join(dir, ".watch-output.log");
    const fd = openSync(file, "w");
    const watcher = spawn(process.execPath, [cli, "dev", "--addons-dir", addons], { cwd: dir, env, stdio: ["ignore", fd, fd] });
    closeSync(fd);
    const logs = () => readFileSync(file, "utf8");
    async function until(fn: () => boolean) {
        for (let i = 0; i < 250 && watcher.exitCode === null; i++) {
            if (fn()) return;
            await sleep(100);
        }
        assert.fail(logs());
    }
    const lua = () => readdirSync(addons, { recursive: true, encoding: "utf8" }).filter(f => f.endsWith(".lua"))
        .sort().map(f => readFileSync(join(addons, f), "utf8")).join("\n");
    try {
        await until(() => logs().includes("Deployed"));
        const previous = lua();
        assert.ok(previous.length);
        writeFileSync(src, 'const x: number = "broken"');
        await until(() => logs().includes("weld:"));
        assert.equal(lua(), previous);
        writeFileSync(src, valid);
        writeFileSync(join(root, "tools/src/index.ts"), "export function double(n: number) { return n * 33221; }");
        await until(() => logs().split("Deployed").length >= 3);
        assert.match(lua(), /33221/);
    } finally {
        if (watcher.exitCode === null) {
            const stopped = new Promise(resolve => watcher.once("close", resolve));
            watcher.kill();
            await stopped;
        }
    }
});

test("Watch detects transitive library edits and recovers after compiler errors", async t => {
    const temp = temporary(t);
    function project(name: string): Project {
        const dir = join(temp, name);
        mkdirSync(dir);
        const entry = join(dir, "index.ts");
        writeFileSync(entry, "export const x = 1;");
        return { name, dir, entry, type: "library", version: "0.1.0", outDir: join(dir, "dist"), dependencies: {} };
    }
    const root = project("game");
    const dep = root.dependencies.graphics = project("graphics");
    const nested = dep.dependencies.colors = project("colors");
    const results: string[] = [];
    const stop = watch(() => [root], () => {
        const value = readFileSync(nested.entry, "utf8");
        if (value === "error") throw Error("error");
        results.push(value);
    }, () => results.push("caught"));
    try {
        assert.equal(results.length, 1);
        writeFileSync(nested.entry, "error");
        await sleep(600);
        writeFileSync(nested.entry, "ok");
        await sleep(600);
        assert.deepEqual(results, ["export const x = 1;", "caught", "ok"]);
    } finally { stop(); }
});

test("Every template type builds and init preserves existing source", t => {
    const root = temporary(t);
    for (const type of ["addon", "gamemode", "library", "plugin"]) {
        const name = `template-${type}`;
        run(root, "new", name, "--type", type);
        const dir = join(root, name);
        run(dir, "build", "--release");
        const addon = join(dir, "dist", name);
        const json = join(addon, "addon.json");
        if (type === "gamemode") {
            const folder = name.replaceAll("-", "_");
            assert.ok(existsSync(join(addon, "gamemodes", folder, "gamemode", "init.lua")));
            assert.equal(JSON.parse(readFileSync(json, "utf8")).type, "gamemode");
        } else if (type === "library") {
            assert.ok(!existsSync(json));
            assert.ok(existsSync(join(addon, "lua", `weld_${name}`, "server.lua")));
        } else {
            assert.equal(JSON.parse(readFileSync(json, "utf8")).type, "ServerContent");
            assert.ok(existsSync(join(addon, "lua", "autorun", `weld_${name}.lua`)));
        }
    }
    const existing = join(root, "existing");
    mkdirSync(join(existing, "src"), { recursive: true });
    writeFileSync(join(existing, "src/index.ts"), "export const keep = 1;\n");
    run(existing, "init", "--type", "library");
    assert.equal(readFileSync(join(existing, "src/index.ts"), "utf8"), "export const keep = 1;\n");
    assert.match(readFileSync(join(existing, "Weld.toml"), "utf8"), /type = "library"/);
})

test("doctor explains an unusable addons directory", t => {
    const dir = temporary(t);
    const missing = join(dir, "missing addons");
    const result = spawnSync(process.execPath, [cli, "doctor"], {
        cwd: dir, encoding: "utf8", env: { ...env, WELD_ADDONS_DIR: missing },
    });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /Addons directory/);
    assert.match(result.stderr, /Create it or update/);
    assert.match(result.stderr, /missing addons/);
})

test("a generated tsconfig from an older Weld release is migrated", t => {
    const root = temporary(t);
    run(root, "new", "legacy");
    const dir = join(root, "legacy");
    const tsconfig = join(dir, "tsconfig.json");
    writeFileSync(tsconfig, readFileSync(tsconfig, "utf8").replace("// Generated by Weld 0.4", "// Generated by Weld 0.3"));
    run(dir, "install", "--locked", "--offline");
    assert.match(readFileSync(tsconfig, "utf8"), /^\/\/ Generated by Weld 0\.4/);
    writeFileSync(tsconfig, "// hand-written\n{}\n");
    assert.equal(spawnSync(process.execPath, [cli, "build"], { cwd: dir, env, encoding: "utf8" }).status, 1);
    assert.equal(readFileSync(tsconfig, "utf8"), "// hand-written\n{}\n");
})

test("warnings are non-fatal and weld inspect reports the checker type", t => {
    const root = temporary(t);
    run(root, "new", "warn");
    const dir = join(root, "warn");
    const src = join(dir, "src/index.ts");
    writeFileSync(src, readFileSync(src, "utf8") + '\nclass Extra {\n    @Hook("HUDPaint") paint() {}\n}\n');
    const output = run(dir, "check");
    assert.match(output, /warning: .*W-HOOK-SHARED/);
    const lines = readFileSync(src, "utf8").split("\n");
    const line = lines.findIndex(l => l.includes("player.chat")) + 1;
    const column = lines[line - 1].indexOf("player") + 1;
    const inspected = run(dir, "inspect", `src/index.ts:${line}:${column}`);
    assert.match(inspected, /type: Player/);
})
