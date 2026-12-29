import { existsSync, readFileSync, realpathSync, statSync } from "node:fs"
import { relative, resolve } from "node:path"
import { stringify } from "smol-toml"
import semver from "semver"
import { sdkDescriptor, sdkRange } from "./sdk.ts"
import { checkout, gitSource, type Checkout } from "./git.ts"
import {
  atomicWrite,
  below,
  manifest,
  readProject,
  stringField,
  table,
  validateName,
  workspace,
  type Project,
} from "./manifest.ts"

export { readProject, validateName, projectDirs, type Project } from "./manifest.ts"
interface Options {
  locked?: boolean
  offline?: boolean
  update?: boolean
}
const rel = (dir: string, file: string) => relative(dir, file).replaceAll("\\", "/") || "."

function rangeCheck(name: string, range: string, version: string, bundled = false) {
  // Cargo treats bare version requirements as caret ranges.
  const req = /^\d+(\.\d+){0,2}([-+][a-zA-Z0-9.+-]+)?$/.test(range) ? "^" + range : range
  if (!semver.validRange(req)) throw Error(`${name}: invalid version requirement ${range}`)
  // Preserve pre-2.1 SDK lock entries, including exact pins and caret ranges.
  if (bundled && !semver.satisfies(version, req) && semver.satisfies("0.1.0", req)) return "0.1.0"
  if (!semver.satisfies(version, req))
    throw Error(`${name}: version conflict. Required ${range}, found ${version}`)
  return version
}

function registryError(name: string): never {
  throw Error(`${name}: no Weld registry is available. Provide a path or git dependency.`)
}

function getPins(lock: string): Record<string, unknown> {
  const data = table(JSON.parse(lock), "Weld.lock")
  if (data.format !== 1) throw Error("Unsupported Weld.lock format")
  return table(data.git, "Weld.lock git")
}

export function resolveProject(dir: string, opts: Options = {}): Project[] {
  if (opts.locked && opts.update) throw Error("Cannot update with --locked")
  const { root, dirs } = workspace(dir)
  const lockFile = resolve(root, "Weld.lock")
  const old = existsSync(lockFile) ? readFileSync(lockFile, "utf8") : ""
  if (opts.locked && !old) throw Error(`Missing ${lockFile} with --locked`)
  const pins = old && !opts.update ? getPins(old) : {}
  const git: Record<string, string> = Object.create(null)
  const members: Record<string, unknown> = Object.create(null)
  const resolved = dirs.map((member) => {
    // Each member is a separate compilation unit. Resolve once per identity
    // inside it, but let another member select its own version of a library.
    const packages = new Map<string, Project>()
    const byName = new Map<string, Project>()
    const stack: Project[] = []
    const records: Record<string, unknown> = Object.create(null)
    function visit(path: string, parent?: Checkout): Project {
      if (parent && path !== parent.dir && !below(parent.dir, path))
        throw Error(`Path dependency escapes Git checkout: ${path}`)
      const dir = realpathSync(path)
      if (parent && dir !== parent.dir && !below(parent.dir, dir))
        throw Error(`Path dependency escapes Git checkout: ${path}`)
      const cycle = stack.find((item) => item.dir === dir)
      if (cycle) throw Error("Dependency cycle: " + [...stack, cycle].map((p) => p.name).join(" -> "))
      const known = packages.get(dir)
      if (known) return known
      const data = manifest(dir)
      const project = readProject(dir, data)
      const { name, version, type } = project
      const other = byName.get(name)
      if (other)
        throw Error(
          `${name}: version or source conflict between ${other.dir}@${other.version} and ${dir}@${version}`,
        )
      if (!existsSync(project.entry) || !statSync(project.entry).isFile())
        throw Error(`${name}: missing entry ${project.entry}`)
      stack.push(project)
      packages.set(dir, project)
      byName.set(name, project)
      const deps = table(data.dependencies ?? {}, "dependencies")
      const edges: Record<string, unknown> = Object.create(null)
      for (const id of Object.keys(deps).sort()) {
        const spec = deps[id]
        const builtin = sdkDescriptor(id)
        if (builtin) {
          const range = stringField(spec, id)
          edges[id] = { range, version: rangeCheck(id, range, builtin.version, true) }
          continue
        }
        validateName(id)
        if (typeof spec === "string") registryError(id)
        const dep = table(spec, "dependencies." + id)
        if (
          (dep.git === undefined) === (dep.path === undefined) ||
          (dep.rev !== undefined && dep.git === undefined)
        )
          throw Error(`${id}: choose path or git. rev requires git.`)
        const range = dep.version === undefined ? undefined : stringField(dep.version, id + ".version")
        let child: Project
        if (dep.path !== undefined) {
          child = visit(resolve(dir, stringField(dep.path, id + ".path")), parent)
          edges[id] = { range, path: rel(dir, child.dir) }
        } else {
          const { source, origin } = gitSource(root, dir, stringField(dep.git, id + ".git"), !!parent)
          const rev = stringField(dep.rev ?? "HEAD", id + ".rev")
          const key = JSON.stringify([source, rev])
          const pin = git[key] ?? pins[key]
          if (opts.locked && !pin) throw Error(`${id}: Weld.lock needs updating with --locked`)
          if (pin !== undefined && (typeof pin !== "string" || (/^[a-f0-9]{40}$/.test(rev) && rev !== pin)))
            throw Error(`${id}: invalid Git pin in Weld.lock`)
          const tree = checkout(source, origin, rev, pin, opts.offline)
          git[key] = tree.commit
          child = visit(tree.dir, tree)
          edges[id] = { range, source, rev }
        }
        if (child.name !== id) throw Error(`Expected dependency ${id}, found package ${child.name}`)
        if (child.type !== "library" && child.type !== "plugin")
          throw Error(`${id}: dependencies must be libraries or plugins`)
        if (range) rangeCheck(id, range, child.version)
        project.dependencies[id] = child
      }
      stack.pop()
      records[name] = { version, type, entry: rel(dir, project.entry), dependencies: edges }
      return project
    }
    const project = visit(member)
    members[rel(root, member)] = records
    return project
  })
  if (new Set(resolved.map((pkg) => pkg.name)).size !== resolved.length)
    throw Error("Duplicate workspace package name")
  const next = JSON.stringify({ format: 1, git, members }, null, 2) + "\n"
  if (old.replaceAll("\r\n", "\n") !== next) {
    if (opts.locked) throw Error(`${lockFile} needs updating with --locked. Run weld install.`)
    atomicWrite(lockFile, next)
  }
  return realpathSync(dir) === root ? resolved : resolved.filter((p) => p.dir === realpathSync(dir))
}

interface EditOptions extends Options {
  rev?: string
  git?: string
  name?: string
}
export function editDependency(
  dir: string,
  action: "add" | "remove",
  spec: string,
  opts: EditOptions = {},
): void {
  if (opts.locked) throw Error("Cannot edit dependencies with --locked")
  const file = resolve(dir, "Weld.toml")
  const original = readFileSync(file, "utf8")
  const data = manifest(dir)
  readProject(dir, data)
  const deps = table(data.dependencies ?? {}, "dependencies")
  if (action === "remove") {
    if (!Object.hasOwn(deps, spec)) throw Error(`No dependency named ${spec}`)
    delete deps[spec]
  } else {
    if (opts.rev && !opts.git && !/^(https|file):\/\//.test(spec))
      throw Error("--rev requires a Git URL or --git")
    let name = opts.name ?? spec
    let value: unknown
    const builtin = sdkDescriptor(spec)
    if (opts.git || /^(https|file):\/\//.test(spec)) {
      const url = opts.git ?? spec
      const { source, origin } = gitSource(dir, dir, url, false)
      if (!opts.git && !opts.name) {
        const tree = checkout(source, origin, opts.rev ?? "HEAD", undefined, opts.offline)
        name = readProject(tree.dir).name
      }
      validateName(name)
      value = opts.rev ? { git: url, rev: opts.rev } : { git: url }
    } else if (builtin) {
      value = sdkRange
    } else {
      const path = resolve(dir, spec)
      if (!existsSync(path) && !spec.includes("/") && !spec.includes("\\")) registryError(spec)
      name = opts.name ?? readProject(path).name
      validateName(name)
      value = { path: rel(dir, path) }
    }
    deps[name] = value
  }
  data.dependencies = deps
  atomicWrite(file, stringify(data))
  try {
    resolveProject(dir, opts)
  } catch (error) {
    atomicWrite(file, original)
    throw error
  }
}
