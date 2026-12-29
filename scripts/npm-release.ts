import { spawnSync } from "node:child_process"
import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import semver from "semver"

interface Published {
  gitHead?: string
  weldCommit?: string
}

interface Registry {
  name: string
  versions: Record<string, Published>
  "dist-tags": { latest: string }
}

const stable = (value: string) => semver.valid(value) === value && !semver.prerelease(value)
const sha = /^[a-f0-9]{40}$/

export function releaseVersion(
  declared: string,
  commit: string,
  registry: Registry,
  isAncestor: (older: string, newer: string) => boolean,
) {
  if (registry.name !== "weld-gmod" || !stable(declared) || !sha.test(commit))
    throw Error("Invalid release metadata")
  const latest = registry["dist-tags"].latest
  const versions = Object.keys(registry.versions).filter(stable).sort(semver.rcompare)
  if (!stable(latest) || !registry.versions[latest] || !versions.length)
    throw Error("Expected an existing stable npm release")
  for (const version of versions) {
    const published = registry.versions[version]
    if ((published.weldCommit ?? published.gitHead) === commit) return
  }
  // An old, previously failed workflow can be rerun after a newer release.
  const previous = registry.versions[latest].weldCommit ?? registry.versions[latest].gitHead
  if (previous && sha.test(previous) && isAncestor(commit, previous)) return
  const highest = versions[0]
  if (semver.gt(declared, highest)) return declared
  if (semver.major(declared) !== semver.major(highest) || semver.minor(declared) !== semver.minor(highest))
    throw Error("The checkout is behind the published release line")
  const next = semver.inc(highest, "patch")
  if (!next) throw Error("Unable to increment the npm patch version")
  return next
}

function isAncestor(older: string, newer: string) {
  // A package published before automation may refer to a different Git history.
  if (spawnSync("git", ["cat-file", "-e", newer + "^{commit}"]).status !== 0) return false
  const { status } = spawnSync("git", ["merge-base", "--is-ancestor", older, newer])
  if (status !== 0 && status !== 1) throw Error("Unable to check release history")
  return status === 0
}

async function main() {
  const { GITHUB_OUTPUT, GITHUB_SHA, GITHUB_REF } = process.env
  if (!GITHUB_OUTPUT || !GITHUB_SHA || GITHUB_REF !== "refs/heads/stable")
    throw Error("Release preparation runs in GitHub Actions on stable")
  const file = new URL("../package.json", import.meta.url)
  const manifest = JSON.parse(readFileSync(file, "utf8"))
  if (manifest.name !== "weld-gmod") throw Error("Unexpected package name")
  const response = await fetch("https://registry.npmjs.org/weld-gmod", {
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  })
  if (!response.ok) throw Error("npm registry returned HTTP " + response.status)
  const version = releaseVersion(
    manifest.version,
    GITHUB_SHA,
    (await response.json()) as Registry,
    isAncestor,
  )
  if (!version) return console.log("Skipping an already released or superseded commit")
  manifest.version = version
  manifest.weldCommit = GITHUB_SHA
  writeFileSync(file, JSON.stringify(manifest, null, 2) + "\n")
  appendFileSync(GITHUB_OUTPUT, "version=" + version + "\n")
  console.log("Preparing weld-gmod@" + version)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main()
