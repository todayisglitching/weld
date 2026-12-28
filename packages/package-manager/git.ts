import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  closeSync,
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  openSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { homedir } from "node:os"
import { dirname, isAbsolute, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { below } from "./manifest.ts"

export interface Checkout {
  dir: string
  commit: string
  source: string
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex")
const commitPattern = /^[a-f0-9]{40}$/
// Windows normalizes reserved device names, trailing dots/spaces and
// case-insensitively colliding paths. Reject them before writing anything.
const windowsReserved = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³])(\..*)?$/i
function unsafeSegment(segment: string): boolean {
  if (/[. ]$/.test(segment)) return true
  return process.platform === "win32" && windowsReserved.test(segment)
}

// Extract only regular files from Git objects. This bypasses checkout hooks,
// smudge filters, submodules and symlinks, including links outside the cache.
function gitFiles(repo: string, commit: string) {
  const paths = execFileSync("git", ["--git-dir", repo, "ls-tree", "-r", "-z", commit], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 8 << 20,
  })
    .split("\0")
    .filter(Boolean)
  const files = paths.map((row) => {
    const match = /^100(?:644|755) blob ([a-f0-9]{40})\t([^\0-\x1f:\\]+)$/.exec(row)
    const segments = match ? match[2].split("/") : []
    if (
      !match ||
      segments.some((s) => !s || s === "." || s === ".." || s.toLowerCase() === ".git" || unsafeSegment(s))
    )
      throw Error(`Unsupported Git file, submodule or symlink: ${row}`)
    return { hash: match[1], path: match[2] }
  })
  if (process.platform === "win32") {
    const seen = new Set<string>()
    for (const file of files) {
      // Case-insensitive filesystems would silently overwrite one of two
      // distinct Git paths.
      const key = file.path.toLowerCase()
      if (seen.has(key)) throw Error(`Case-insensitive Git path collision: ${file.path}`)
      seen.add(key)
    }
  }
  return files
}

/** An extracted checkout lives in a mutable filesystem. Validate bytes against
 * the pinned Git object IDs, not against a receipt writable beside the files.
 * Do not follow links or read unbounded files from a damaged cache. */
function verifyCheckout(repo: string, commit: string, dir: string): void {
  const invalid = (name: string): never => {
    throw Error(`Git cache checkout ${commit} is modified or incomplete (${name}). Move aside the cached checkout at ${dir} and retry.`)
  }
  if (!lstatSync(dir, {throwIfNoEntry:false})?.isDirectory()) invalid("checkout root")
  const expected = new Map(gitFiles(repo, commit).map((file) => [file.path, file.hash]))
  const directories = new Set<string>()
  for (const file of expected.keys()) {
    const parts = file.split("/")
    for (let i=1;i<parts.length;i++) directories.add(parts.slice(0,i).join("/"))
  }
  let total = 0
  function visit(base: string, relativeName = "") {
    for (const child of readdirSync(base, {withFileTypes:true})) {
      const name = relativeName ? relativeName + "/" + child.name : child.name
      const file = join(base, child.name)
      const stat = lstatSync(file)
      if (stat.isDirectory()) {
        if (!directories.has(name)) invalid(name)
        visit(file,name)
        continue
      }
      if (!stat.isFile() || !expected.has(name)) invalid(name)
      total += stat.size
      if (total > 64 << 20) invalid("size limit")
      const data = readFileSync(file)
      const hash = createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex")
      if (hash !== expected.get(name)) invalid(name)
      expected.delete(name)
    }
  }
  visit(dir)
  if (expected.size) invalid(expected.keys().next().value!)
}

function extract(repo: string, commit: string, dest: string): void {
  const files = gitFiles(repo, commit)
  const tmp = mkdtempSync(dest + ".")
  let pos = 0
  try {
    const input = join(tmp, "object-list")
    writeFileSync(input, files.map((f) => f.hash + "\n").join(""))
    const fd = openSync(input, "r")
    let objects: Buffer
    try {
      objects = execFileSync("git", ["--git-dir", repo, "cat-file", "--batch"], {
        stdio: [fd, "pipe", "pipe"],
        maxBuffer: 64 << 20,
      })
    } finally {
      closeSync(fd)
      rmSync(input)
    }
    for (const file of files) {
      const end = objects.indexOf(10, pos)
      const [id, type, len] = objects.toString("ascii", pos, end).split(" ")
      if (id !== file.hash || type !== "blob" || !/^\d+$/.test(len)) throw Error("Invalid Git object")
      const filename = resolve(tmp, file.path)
      if (!below(tmp, filename)) throw Error(`Unsafe Git path: ${file.path}`)
      mkdirSync(dirname(filename), { recursive: true })
      writeFileSync(filename, objects.subarray(end + 1, end + 1 + Number(len)), { flag: "wx" })
      pos = end + 2 + Number(len)
    }
    renameSync(tmp, dest)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

export function gitSource(root: string, dir: string, url: string, remoteParent: boolean) {
  if (url.startsWith("https://")) {
    const parsed = new URL(url)
    if (parsed.username || parsed.password || parsed.search || parsed.hash)
      throw Error("Use an HTTPS Git URL without embedded credentials, query or fragment")
    return { source: url, origin: url }
  }
  if (remoteParent || (!url.startsWith("file://") && !isAbsolute(url) && /^[^/]+:/.test(url)))
    throw Error("Git dependencies require HTTPS or a local repository. Nested Git manifests require HTTPS.")
  const origin = url.startsWith("file://") ? fileURLToPath(url) : resolve(dir, url)
  return { source: "local:" + relative(root, origin).replaceAll("\\", "/"), origin }
}

export function checkout(
  source: string,
  origin: string,
  rev: string,
  pin?: string,
  offline = false,
): Checkout {
  if (!/^[a-zA-Z0-9_][a-zA-Z0-9_./-]*$/.test(rev) || rev.includes(".."))
    throw Error(`Invalid Git rev: ${rev}`)
  if (pin && !commitPattern.test(pin)) throw Error("Invalid Git pin in Weld.lock")
  const base = resolve(process.env.WELD_HOME || join(homedir(), ".weld"), "git", sha(origin))
  const repo = join(base, "objects.git")
  const ref = "refs/weld/" + sha(rev)
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      ["--git-dir", repo, "-c", "core.hooksPath=" + join(base, "disabled-hooks"), ...args],
      {
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        maxBuffer: 64 << 20,
        // A remote can stall the build indefinitely. Extraction limits do not
        // bound fetch time, so a stalled remote must fail instead of hanging.
        timeout: Number(process.env.WELD_GIT_TIMEOUT ?? 120000),
        killSignal: "SIGKILL",
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: "0",
          GIT_ALLOW_PROTOCOL: origin.startsWith("https://") ? "https" : "file",
        },
      },
    ).trim()
  let commit = pin ?? (commitPattern.test(rev) ? rev : undefined)
  if (commit && existsSync(join(base, commit))) {
    const dir = join(base, commit)
    verifyCheckout(repo, commit, dir)
    return { source, dir, commit }
  }
  if (offline) {
    try {
      commit = git("rev-parse", "--verify", (commit ?? ref) + "^{commit}")
    } catch {
      throw Error(`Offline: Git cache miss for ${source} at ${pin ?? rev}`)
    }
  } else {
    mkdirSync(base, { recursive: true })
    if (!existsSync(repo))
      execFileSync("git", ["init", "--quiet", "--bare", "--template=", repo], {
        stdio: ["ignore", "pipe", "pipe"],
      })
    git("fetch", "--quiet", "--no-tags", "--no-recurse-submodules", "--", origin, commit ?? rev)
    commit = git("rev-parse", "--verify", "FETCH_HEAD^{commit}")
    if (pin && commit !== pin) throw Error(`Git commit mismatch for ${source}`)
    if (!pin) git("update-ref", ref, commit)
  }
  if (!commitPattern.test(commit)) throw Error("Expected Git SHA-1 repository")
  const dir = join(base, commit)
  if (!existsSync(dir)) extract(repo, commit, dir)
  verifyCheckout(repo, commit, dir)
  return { source, dir, commit }
}
