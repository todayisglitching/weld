import fs from "node:fs"
import path from "node:path"
import { createHash, randomUUID } from "node:crypto"
export const read = (f: string) => fs.readFileSync(f, "utf8")
export const hash = (v: string | Buffer) => createHash("sha256").update(v).digest("hex")
export const exists = (f: string) => fs.lstatSync(f, { throwIfNoEntry: false })
export function write(f: string, v: string | Buffer) {
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(f, v)
}
// Atomic replacement prevents readers from observing a truncated cache file.
export function writeAtomic(f: string, v: string | Buffer) {
  fs.mkdirSync(path.dirname(f), { recursive: true })
  const tmp = f + ".tmp-" + randomUUID()
  try {
    fs.writeFileSync(tmp, v)
    fs.renameSync(tmp, f)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}
