import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path'
import { parse } from 'smol-toml'
import semver from 'semver'

export interface Project {
  dir: string
  name: string
  version: string
  type: 'addon' | 'library' | 'plugin' | 'gamemode'
  entry: string
  outDir: string
  addonsDir?: string
  optimization?: number
  dependencies: Record<string, Project>
}

type Table = Record<string, unknown>
export function table(value: unknown, key: string): Table {
  if (!value || typeof value !== 'object' || Array.isArray(value) || value instanceof Date)
    throw Error(`Expected [${key}] table in Forge.toml`)
  return value as Table
}

export function stringField(value: unknown, key: string): string {
  if (typeof value !== 'string' || !value.trim() || /[\0\n\r]/.test(value))
    throw Error(`Expected a non-empty string for ${key}`)
  return value
}

export function validateName(name: string): void {
  if (!/^[a-z][a-z0-9_-]{0,62}$/.test(name) || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(name))
    throw Error(
      `Invalid package name "${name}". Use 1-63 lowercase letters, digits, _ or -, starting with a letter. Avoid device names.`,
    )
}

export function below(dir: string, file: string): boolean {
  const part = relative(dir, file)
  return part !== '' && !isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep)
}

export function manifest(dir: string): Table {
  const filename = resolve(dir, 'Forge.toml')
  if (!existsSync(filename)) throw Error(`No ${filename}. Run forge init to create a project.`)
  try {
    return parse(readFileSync(filename, 'utf8'))
  } catch (error) {
    throw Error(`${filename}: ${error}`)
  }
}

export function atomicWrite(file: string, content: string): void {
  const tmp = file + '.' + randomUUID() + '.tmp'
  writeFileSync(tmp, content, { flag: 'wx' })
  try {
    renameSync(tmp, file)
  } finally {
    rmSync(tmp, { force: true })
  }
}

export function readProject(dir: string, data = manifest(dir)): Project {
  dir = realpathSync(dir)
  const pkg = table(data.package, 'package')
  const name = stringField(pkg.name, 'package.name')
  validateName(name)
  const version = stringField(pkg.version, 'package.version')
  if (!semver.valid(version) || !/^\d/.test(version)) throw Error(`${name}: invalid SemVer ${version}`)
  const type = pkg.type
  if (type !== 'addon' && type !== 'gamemode' && type !== 'plugin' && type !== 'library')
    throw Error(`${name}: package.type must be addon, library, plugin or gamemode`)
  if (pkg.description !== undefined && typeof pkg.description !== 'string')
    throw Error(`${name}: description must be a string`)
  const entry = resolve(dir, stringField(pkg.entry ?? 'src/index.ts', 'package.entry'))
  if (
    !below(dir, entry) ||
    !entry.endsWith('.ts') ||
    entry.endsWith('.d.ts') ||
    (existsSync(entry) && !below(dir, realpathSync(entry)))
  )
    throw Error(`${name}: entry must be a TypeScript source inside the package`)
  const build = table(data.build ?? {}, 'build')
  if (build.target !== undefined && build.target !== 'gmod')
    throw Error('Only build.target = "gmod" is supported')
  const optimization = build.optimization
  if (optimization !== undefined && optimization !== 0 && optimization !== 1 && optimization !== 2)
    throw Error('build.optimization must be 0, 1 or 2')
  const outDir = resolve(dir, stringField(build['out-dir'] ?? 'dist', 'build.out-dir'))
  if (!below(dir, outDir) || below(outDir, entry) || outDir === entry)
    throw Error(`${name}: out-dir must be inside the package and separate from the entry`)
  const dev = table(data.dev ?? {}, 'dev')
  const addonsDir =
    dev['addons-dir'] === undefined
      ? undefined
      : resolve(dir, stringField(dev['addons-dir'], 'dev.addons-dir'))
  return {
    dir,
    name,
    type,
    version,
    entry,
    outDir,
    addonsDir,
    optimization,
    dependencies: Object.create(null),
  }
}

function members(dir: string, data: Table): string[] {
  const list = table(data.workspace, 'workspace').members
  if (!Array.isArray(list) || !list.length) throw Error(`${dir}: workspace.members must be a non-empty array`)
  const dirs = data.package ? [dir] : []
  for (const item of list) {
    const member = realpathSync(resolve(dir, stringField(item, 'workspace.members')))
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
    if (!existsSync(resolve(root, 'Forge.toml'))) continue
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
