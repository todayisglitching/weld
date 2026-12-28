// Generates three independent native addons; no engine or network access.
// Only writes to a new directory explicitly supplied by the caller.
import { mkdirSync, writeFileSync, existsSync } from "node:fs"
import { join, resolve } from "node:path"
const path = process.argv[2]
if (!path) throw Error("Usage: node generate-client-stress.ts <new-directory>")
const root = resolve(path)
if (existsSync(root)) throw Error("Destination must not exist")
mkdirSync(root)
const payload = 47000
for (const [suffix, target] of [
  ["500k", 500_000],
  ["2m", 2_000_000],
  ["5m", 5_000_000],
] as const) {
  const id = "weld_stress_" + suffix,
    dir = join(root, id),
    count = Math.ceil(target / payload)
  mkdirSync(join(dir, "src/client"), { recursive: true })
  mkdirSync(join(dir, "src/server"))
  writeFileSync(
    join(dir, "Weld.toml"),
    `[package]\nname="${id}"\nversion="0.1.0"\ntype="addon"\nentry="src/index.ts"\n\n[build]\nsdk-dependencies="explicit"\n`,
  )
  // Fixed seed and printable ASCII; unlike repeated text, transfer cannot
  // rely on an unusually high compression ratio. No actual player data.
  let seed = 12345678,
    alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
  const imports: string[] = [],
    terms: string[] = []
  for (let i = 0; i < count; i++) {
    let text = ""
    for (let n = 0; n < payload; n++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      text += alphabet[seed % alphabet.length]
    }
    writeFileSync(
      join(dir, `src/client/data${i}.ts`),
      `export const body${i}=${JSON.stringify(text)}\nexport function len${i}(){return body${i}.length}\n`,
    )
    imports.push(`import {len${i}} from "./data${i}"`)
    terms.push(`len${i}()`)
  }
  const groupImports: string[] = [],
    groups: string[] = []
  for (let start = 0; start < count; start += 16) {
    const group = start / 16
    writeFileSync(
      join(dir, `src/client/group${group}.ts`),
      imports.slice(start, start + 16).join("\n") +
        `\nexport function sum${group}(){return ${terms.slice(start, start + 16).join("+")}}\n`,
    )
    groupImports.push(`import {sum${group}} from "./group${group}"`)
    groups.push(`sum${group}()`)
  }
  writeFileSync(
    join(dir, "src/client/main.ts"),
    groupImports.join("\n") +
      `\nconst total=${groups.join("+")};\nif(total!==${count * payload})throw Error("stress payload mismatch");\nprint("WELD_STRESS_${suffix.toUpperCase()}_CLIENT_OK "+total);\n`,
  )
  writeFileSync(join(dir, "src/server/main.ts"), `print("WELD_STRESS_${suffix.toUpperCase()}_SERVER_ONLY")\n`)
  writeFileSync(join(dir, "src/index.ts"), 'import "./client/main"\nimport "./server/main"\n')
}
