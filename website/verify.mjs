import { readFileSync, readdirSync } from "node:fs"
import assert from "node:assert/strict"

const pages = (dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort()
const english = pages(".")
assert.deepEqual(pages("ru"), english, "Each page needs both English and Russian")
assert.ok(english.includes("index.md") && english.includes("hooks.md"))
for (const name of english) {
  const en = readFileSync(name, "utf8")
  const ru = readFileSync("ru/" + name, "utf8")
  assert.match(ru, /[А-Яа-я]/, name)
  assert.notEqual(en, ru, name)
  const sources = (text) => text.match(/^<<< .+$/gm) ?? []
  assert.deepEqual(sources(en), sources(ru), name)
  for (const line of sources(en)) {
    const file = line.slice(4).replace(/^@\//, "")
    assert.ok(readFileSync(file, "utf8").trim(), file)
  }
}
console.log("Verified paired guides:", english.length)
