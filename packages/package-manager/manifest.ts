import { existsSync, lstatSync, readFileSync, realpathSync, renameSync, writeFileSync, rmSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path"
import { parse } from "smol-toml"
import semver from "semver"
import { sdkDescriptor } from "./sdk.ts"

export interface AddonMetadata {
  title?: string
  description?: string
  tags?: string[]
  ignore?: string[]
  preview?: string
}

export interface Project {
  dir: string
  name: string
  version: string
  type: "addon" | "library" | "plugin" | "gamemode"
  entry: string
  outDir: string
  addonsDir?: string
  optimization?: number
  warningsAsErrors?: boolean
  strictSdkDependencies?: boolean
  sdkDependencies?: readonly string[]
  sdkRequirements?: readonly { name: string; version: string; range: string }[]
  addon?: AddonMetadata
  gamemode?: { base: string; title: string; category: string }
  dependencies: Record<string, Project>
}

type Table = Record<string, unknown>
export function table(value: unknown, key: string): Table {
  if (!value || typeof value !== "object" || Array.isArray(value) || value instanceof Date)
    throw Error(`Expected [${key}] table in Weld.toml`)
  return value as Table
}

export function stringField(value: unknown, key: string): string {
  if (typeof value !== "string" || !value.trim() || /[\0\n\r]/.test(value))
    throw Error(`Expected a non-empty string for ${key}`)
  return value
}

function metadataString(value: unknown, key: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || /[\0\r\n]/.test(value) || value.length > max)
    throw Error(`Expected a single-line string up to ${max} characters for ${key}`)
  return value
}

function metadataList(value: unknown, key: string, maxItems: number, maxLength: number): string[] {
  if (!Array.isArray(value) || value.length > maxItems)
    throw Error(`Expected an array of up to ${maxItems} strings for ${key}`)
  const result = value.map((item) => metadataString(item, key, maxLength))
  if (new Set(result).size !== result.length) throw Error(`Duplicate value in ${key}`)
  return result
}

function readGamemode(data: Table, name: string, type: Project["type"]): Project["gamemode"] {
  if (data.gamemode === undefined) return undefined
  if (type !== "gamemode") throw Error('[gamemode] requires package.type = "gamemode"')
  const source = table(data.gamemode, "gamemode")
  for (const key of Object.keys(source))
    if (!["base", "title", "category"].includes(key)) throw Error(`Unknown [gamemode] field: ${key}`)
  const base = metadataString(source.base ?? "sandbox", "gamemode.base", 64)
  if (!/^[a-z0-9_]+$/.test(base) || base === name.replaceAll("-", "_"))
    throw Error("gamemode.base must name another gamemode using lowercase letters, digits or underscores")
  function label(key: string, fallback: string) {
    const value = metadataString(source[key] ?? fallback, "gamemode." + key, 128)
    if (/["\\\x00-\x1f]/.test(value)) throw Error("Invalid KeyValues text for gamemode." + key)
    return value
  }
  return { base, title: label("title", name), category: label("category", "other") }
}

function readAddonMetadata(dir: string, data: Table): AddonMetadata | undefined {
  if (data.addon === undefined) return undefined
  const source = table(data.addon, "addon")
  const known = new Set(["title", "description", "tags", "ignore", "preview"])
  for (const key of Object.keys(source)) if (!known.has(key)) throw Error(`Unknown [addon] field: ${key}`)
  const result: AddonMetadata = {}
  if (source.title !== undefined) result.title = metadataString(source.title, "addon.title", 128)
  if (source.description !== undefined) {
    if (
      typeof source.description !== "string" ||
      /[\0\r]/.test(source.description) ||
      source.description.length > 2048
    )
      throw Error("Expected a string up to 2048 characters without NUL/CR for addon.description")
    result.description = source.description
  }
  if (source.tags !== undefined) result.tags = metadataList(source.tags, "addon.tags", 32, 32)
  if (source.ignore !== undefined) {
    result.ignore = metadataList(source.ignore, "addon.ignore", 256, 256)
    for (const entry of result.ignore) {
      if (isAbsolute(entry) || entry.split(/[\\/]/).includes(".."))
        throw Error(`addon.ignore entries must be relative paths without "..": ${entry}`)
    }
  }
  if (source.preview !== undefined) {
    const preview = resolve(dir, metadataString(source.preview, "addon.preview", 512))
    if (!below(dir, preview) || !existsSync(preview))
      throw Error("addon.preview must be an existing file inside the package")
    contained(dir, preview, "addon.preview")
    if (!lstatSync(preview).isFile())
      throw Error("addon.preview must be a regular file, not a link or directory")
    if (!/^\.(png|jpe?g|webp)$/i.test(extname(preview)))
      throw Error("addon.preview must be a PNG, JPEG or WebP image")
    result.preview = realpathSync(preview)
  }
  return result
}

export function validateName(name: string): void {
  if (!/^[a-z][a-z0-9_-]{0,62}$/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(name))
    throw Error(
      `Invalid package name "${name}". Use 1-63 lowercase letters, digits, _ or -, starting with a letter. Avoid device names.`,
    )
}

export function below(dir: string, file: string): boolean {
  const part = relative(dir, file)
  return part !== "" && !isAbsolute(part) && part !== ".." && !part.startsWith(".." + sep)
}

// A lexically-contained path can still escape through a symlinked ancestor.
// Resolve the deepest existing ancestor and reject any symbolic link on the
// way, so `out-dir` and `.weld` cannot point outside the package.
export function contained(dir: string, target: string, label: string): string {
  if (!below(dir, target)) throw Error(`${label} must be inside the package directory`)
  const parts = relative(dir, target).split(sep).filter(Boolean)
  let current = dir
  for (const part of parts) {
    current = resolve(current, part)
    const stat = lstatSync(current, { throwIfNoEntry: false })
    if (!stat) break
    if (stat.isSymbolicLink()) throw Error(`${label} must not contain symbolic links: ${current}`)
  }
  const existing = (() => {
    for (let probe = target; ; probe = dirname(probe)) {
      if (existsSync(probe)) return realpathSync(probe)
      if (probe === dirname(probe)) return realpathSync(dir)
    }
  })()
  const real = realpathSync(dir)
  const within = existing === real || below(real, existing)
  // The deepest existing ancestor may be above the target when the target does
  // not exist yet; both must stay inside the real package directory.
  if (!within) throw Error(`${label} escapes the package directory through a link: ${target}`)
  if (existsSync(target) && !(realpathSync(target) === real || below(real, realpathSync(target))))
    throw Error(`${label} escapes the package directory through a link: ${target}`)
  return target
}

export function manifest(dir: string): Table {
  const filename = resolve(dir, "Weld.toml")
  if (!existsSync(filename)) throw Error(`No ${filename}. Run weld init to create a project.`)
  try {
    return parse(readFileSync(filename, "utf8"))
  } catch (error) {
    throw Error(`${filename}: ${error}`)
  }
}

export function atomicWrite(file: string, content: string): void {
  const tmp = file + "." + randomUUID() + ".tmp"
  writeFileSync(tmp, content, { flag: "wx" })
  try {
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}

export function readProject(dir: string, data = manifest(dir)): Project {
  dir = realpathSync(dir)
  const pkg = table(data.package, "package")
  const name = stringField(pkg.name, "package.name")
  validateName(name)
  const version = stringField(pkg.version, "package.version")
  if (!semver.valid(version) || !/^\d/.test(version)) throw Error(`${name}: invalid SemVer ${version}`)
  const type = pkg.type
  if (type !== "addon" && type !== "gamemode" && type !== "plugin" && type !== "library")
    throw Error(`${name}: package.type must be addon, library, plugin or gamemode`)
  if (pkg.description !== undefined && typeof pkg.description !== "string")
    throw Error(`${name}: description must be a string`)
  const entry = resolve(dir, stringField(pkg.entry ?? "src/index.ts", "package.entry"))
  if (
    !below(dir, entry) ||
    !entry.endsWith(".ts") ||
    entry.endsWith(".d.ts") ||
    (existsSync(entry) && !below(dir, realpathSync(entry)))
  )
    throw Error(`${name}: entry must be a TypeScript source inside the package`)
  const build = table(data.build ?? {}, "build")
  if (build.target !== undefined && build.target !== "gmod")
    throw Error('Only build.target = "gmod" is supported')
  const optimization = build.optimization
  if (optimization !== undefined && optimization !== 0 && optimization !== 1 && optimization !== 2)
    throw Error("build.optimization must be 0, 1 or 2")
  if (build["warnings-as-errors"] !== undefined && typeof build["warnings-as-errors"] !== "boolean")
    throw Error("build.warnings-as-errors must be a boolean")
  const warningsAsErrors = build["warnings-as-errors"] as boolean | undefined
  if (
    build["sdk-dependencies"] !== undefined &&
    !["explicit", "legacy"].includes(build["sdk-dependencies"] as string)
  )
    throw Error('build.sdk-dependencies must be "explicit" or "legacy"')
  const strictSdkDependencies = build["sdk-dependencies"] === "explicit"
  const sdkDependencies: string[] = []
  const sdkRequirements: { name: string; version: string; range: string }[] = []
  for (const [spec, value] of Object.entries(table(data.dependencies ?? {}, "dependencies")).sort(
    ([a], [b]) => a.localeCompare(b),
  )) {
    const sdk = sdkDescriptor(spec)
    if (!sdk) continue
    sdkDependencies.push(sdk.name)
    sdkRequirements.push({ name: spec, version: sdk.version, range: stringField(value, spec) })
  }
  const addon = readAddonMetadata(dir, data)
  const outDir = resolve(dir, stringField(build["out-dir"] ?? "dist", "build.out-dir"))
  if (!below(dir, outDir) || below(outDir, entry) || outDir === entry)
    throw Error(`${name}: out-dir must be inside the package and separate from the entry`)
  contained(dir, outDir, `${name}: out-dir`)
  contained(dir, resolve(dir, ".weld"), `${name}: .weld`)
  const dev = table(data.dev ?? {}, "dev")
  const addonsDir =
    dev["addons-dir"] === undefined
      ? undefined
      : resolve(dir, stringField(dev["addons-dir"], "dev.addons-dir"))
  return {
    dir,
    name,
    type,
    version,
    entry,
    outDir,
    addonsDir,
    optimization,
    warningsAsErrors,
    strictSdkDependencies,
    sdkDependencies,
    sdkRequirements,
    addon,
    gamemode: readGamemode(data, name, type),
    dependencies: Object.create(null),
  }
}

function members(dir: string, data: Table): string[] {
  const list = table(data.workspace, "workspace").members
  if (!Array.isArray(list) || !list.length) throw Error(`${dir}: workspace.members must be a non-empty array`)
  const dirs = data.package ? [dir] : []
  for (const item of list) {
    const member = realpathSync(resolve(dir, stringField(item, "workspace.members")))
    if (!below(dir, member) || dirs.includes(member))
      throw Error(`Duplicate or external workspace member: ${member}`)
    dirs.push(member)
  }
  return dirs.sort()
}

export function workspace(dir: string): { root: string; dirs: string[] } {
  dir = realpathSync(dir)
  const data = manifest(dir)
  if (data.workspace !== undefined) return { root: dir, dirs: members(dir, data) }
  for (let root = dirname(dir); root !== dirname(root); root = dirname(root)) {
    if (!existsSync(resolve(root, "Weld.toml"))) continue
    const parent = manifest(root)
    if (parent.workspace !== undefined) {
      const dirs = members(root, parent)
      if (dirs.includes(dir)) return { root, dirs }
    }
    break
  }
  return { root: dir, dirs: [dir] }
}

export function projectDirs(dir: string): string[] {
  const { root, dirs } = workspace(dir)
  return root === realpathSync(dir) ? dirs : [realpathSync(dir)]
}
