import fs from "node:fs"
import path from "node:path"
import type { Project } from "../package-manager/index.ts"
import { contained } from "../package-manager/manifest.ts"
import { exists, hash, read } from "./files.ts"

// A release archive is outside dist, owned by this project and independent of
// the evictable transpile cache. Build identity includes artifact + maps so
// two source revisions emitting identical Lua can still be diagnosed.
export function archiveReleaseMaps(
  p: Project,
  artifact: string,
  meta: { realm: string; value: string; mapText?: string }[],
) {
  const records = meta.map((entry) => {
    if (entry.mapText === undefined) throw Error("Missing private release map for " + entry.realm)
    const data = JSON.parse(entry.value)
    data.map = entry.realm + ".lua.map"
    return { realm: entry.realm, value: JSON.stringify(data, null, 2), map: entry.mapText }
  })
  const buildId = hash(JSON.stringify([artifact, records]))
  const base = contained(p.dir, path.join(p.dir, ".weld", "release-maps"), "release maps")
  const dest = contained(p.dir, path.join(base, buildId), "release-map archive")
  fs.mkdirSync(base, { recursive: true, mode: 0o700 })
  const expected = new Map<string, string>([
    ["manifest.json", JSON.stringify({ buildId, artifact }, null, 2)],
  ])
  for (const entry of records) {
    expected.set(entry.realm + ".json", entry.value)
    expected.set(entry.realm + ".lua.map", entry.map)
  }
  const verifyArchive = () => {
    for (const [name, value] of expected) {
      const file = contained(p.dir, path.join(dest, name), "release-map archive")
      if (!exists(file)?.isFile() || read(file) !== value)
        throw Error("Existing release map archive is incomplete or modified: " + buildId)
    }
  }
  if (exists(dest)) {
    verifyArchive()
    return buildId
  }
  const temp = fs.mkdtempSync(path.join(base, ".tmp-"))
  try {
    for (const [name, value] of expected) fs.writeFileSync(path.join(temp, name), value, { mode: 0o600 })
    try {
      fs.renameSync(temp, dest)
    } catch (error) {
      if (!exists(dest)) throw error
      verifyArchive()
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true })
  }
  return buildId
}
