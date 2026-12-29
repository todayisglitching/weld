import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { basename, join, resolve } from "node:path"
import { sdkRange } from "../package-manager/sdk.ts"
import { validateName } from "../package-manager/index.ts"

export function scaffold(create: boolean, type: string, name?: string, useSdk = false) {
  if (!["addon", "gamemode", "library", "plugin"].includes(type)) {
    throw Error(`Unknown project type: ${type}. Choose addon, gamemode, library or plugin.`)
  }
  if (create && !name) throw Error("Usage: weld new <name> [--type addon|gamemode|library|plugin]")
  const dir = create ? resolve(name!) : process.cwd()
  const id = (create ? basename(dir) : (name ?? basename(dir))).toLowerCase().replace(/ +/g, "-")
  validateName(id)
  if (create) mkdirSync(dir)
  if (existsSync(join(dir, "Weld.toml"))) throw Error("Weld.toml already exists")
  const write = (file: string, text: string) => {
    const target = join(dir, file)
    if (!existsSync(target)) writeFileSync(target, text, { flag: "wx" })
  }
  const json = (file: string, data: unknown) => write(file, JSON.stringify(data, null, 2) + "\n")
  mkdirSync(join(dir, "src"), { recursive: true })
  mkdirSync(join(dir, ".zed"), { recursive: true })
  const template = new URL(
    `../../templates/${type === "addon" && !useSdk ? "bare" : type}/index.ts`,
    import.meta.url,
  )
  write("src/index.ts", readFileSync(template, "utf8").replaceAll("__NAME__", id))
  write(".gitignore", ".weld/\ndist/\ntsconfig.json\n")
  json(".zed/settings.json", {
    languages: { TypeScript: { language_servers: ["vtsls", "..."], format_on_save: "on" } },
  })
  const commands = ["build", "dev", "check", "test"]
  mkdirSync(join(dir, ".vscode"), { recursive: true })
  json(".vscode/tasks.json", {
    version: "2.0.0",
    tasks: commands.map((command) => ({
      label: "Weld: " + command,
      type: "process",
      command: "weld",
      args: [command],
      group: command === "test" ? "test" : "build",
      problemMatcher: [],
    })),
  })
  json(
    ".zed/tasks.json",
    commands.map((command) => ({
      label: `Weld: ${command}`,
      command: "weld",
      args: [command],
      cwd: "$ZED_WORKTREE_ROOT",
      allow_concurrent_runs: false,
    })),
  )
  write(
    "Weld.toml",
    `[package]
name = "${id}"
version = "0.1.0"
type = "${type}"
entry = "src/index.ts"

[dependencies]
${useSdk || type === "plugin" || type === "gamemode" ? `weld-core = "${sdkRange}"\n` : ""}
[build]
out-dir = "dist"
target = "gmod"
sdk-dependencies = "explicit"

[dev]
# addons-dir = "/path/to/garrysmod/addons"
`,
  )
  return dir
}
