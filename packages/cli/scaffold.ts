import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { validateName } from "../package-manager/index.ts";

export function scaffold(create: boolean, type: string, name?: string) {
    if (!["addon", "gamemode", "library", "plugin"].includes(type)) {
        throw Error(`Unknown project type: ${type}. Choose addon, gamemode, library or plugin.`);
    }
    if (create && !name) throw Error("Usage: forge new <name> [--type addon|gamemode|library|plugin]");
    const dir = create ? resolve(name!) : process.cwd();
    const id = (create ? basename(dir) : name ?? basename(dir)).toLowerCase().replace(/ +/g, "-");
    validateName(id);
    if (create) mkdirSync(dir);
    if (existsSync(join(dir, "Forge.toml"))) throw Error("Forge.toml already exists");
    const write = (file: string, text: string) => {
        const target = join(dir, file);
        if (!existsSync(target)) writeFileSync(target, text, { flag: "wx" });
    };
    const json = (file: string, data: unknown) => write(file, JSON.stringify(data, null, 2) + "\n");
    mkdirSync(join(dir, "src"), { recursive: true });
    mkdirSync(join(dir, ".zed"), { recursive: true });
    const template = new URL(`../../templates/${type}/index.ts`, import.meta.url);
    write("src/index.ts", readFileSync(template, "utf8").replaceAll("__NAME__", id));
    write(".gitignore", ".forge/\ndist/\ntsconfig.json\n");
    json(".zed/settings.json", {
        languages: { TypeScript: { language_servers: ["vtsls", "..."], format_on_save: "on" } },
    });
    json(".zed/tasks.json", ["build", "dev", "check", "test"].map(command => ({
        label: `Forge: ${command}`, command: "forge", args: [command],
        cwd: "$ZED_WORKTREE_ROOT", allow_concurrent_runs: false,
    })));
    write("Forge.toml", `[package]
name = "${id}"
version = "0.1.0"
type = "${type}"
entry = "src/index.ts"

[dependencies]
forge-core = "0.1"

[build]
out-dir = "dist"
target = "gmod"

[dev]
# addons-dir = "/path/to/garrysmod/addons"
`);
    return dir;
}
