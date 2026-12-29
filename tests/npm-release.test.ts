import assert from "node:assert/strict"
import test from "node:test"
import { releaseVersion } from "../scripts/npm-release.ts"

const old = "a".repeat(40)
const current = "b".repeat(40)
const registry = {
  name: "weld-gmod",
  versions: { "2.0.0": { gitHead: old }, "2.0.1": { weldCommit: current }, "2.1.0-beta.1": {} },
  "dist-tags": { latest: "2.0.1" },
}
const next = "c".repeat(40)
const unrelated = () => false

test("stable release increments patch and respects an explicit newer version", () => {
  assert.equal(releaseVersion("2.0.0", next, registry, unrelated), "2.0.2")
  assert.equal(releaseVersion("2.1.0", next, registry, unrelated), "2.1.0")
  const lagging = { ...registry, "dist-tags": { latest: "2.0.0" } }
  assert.equal(releaseVersion("2.0.0", next, lagging, unrelated), "2.0.2")
})
test("release retries skip existing and superseded commits", () => {
  for (const id of [old, current]) assert.equal(releaseVersion("2.0.0", id, registry, unrelated), undefined)
  assert.equal(
    releaseVersion("2.0.0", next, registry, (a, b) => a === next && b === current),
    undefined,
  )
})
test("invalid npm state and obsolete release lines cannot be published", () => {
  for (const version of ["bad", "v2.1.0", "2.1.0-rc.1", "1.9.9"])
    assert.throws(() => releaseVersion(version, next, registry, unrelated))
  assert.throws(() => releaseVersion("2.0.0", next, { ...registry, versions: {} }, unrelated))
  assert.throws(() => releaseVersion("2.0.0", next, { ...registry, name: "other" }, unrelated))
})
