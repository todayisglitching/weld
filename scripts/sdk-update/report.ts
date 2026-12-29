import { pathToFileURL } from "node:url"
import { DEFAULT_CORE_DIR, DEFAULT_SNAPSHOT_PATH, loadSnapshot, type Snapshot } from "../gmod-coverage.ts"
import { inspectSurface } from "./surface.ts"

// Count each snapshot name once, even when it has overloads, a hidden
// accessor method, or multiple inherited declarations.
export function classReport(core: string, snapshot: Snapshot) {
  const surface = inspectSurface(core, snapshot)
  const lines = [
    "# SDK class coverage",
    "",
    "Inventory date: " + (snapshot.fetched ?? "unknown"),
    "",
    "Realm columns reflect SDK annotations. Mixed includes conflicting or unknown realms.",
    "Skipped names are deprecated or explicitly excluded from the coverage check.",
    "",
    "| Class | Client | Server | Shared | Mixed | Missing | Skipped |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: |",
  ]
  const notes: string[] = []
  for (const [owner, entry] of Object.entries(snapshot.classes ?? {})) {
    const counts = { client: 0, server: 0, shared: 0, mixed: 0, missing: 0, skipped: 0 }
    for (const name of entry.members) {
      const reason =
        snapshot.excluded?.["class:" + name] ?? (entry.deprecated?.includes(name) ? "deprecated" : undefined)
      if (reason !== undefined) {
        counts.skipped++
        notes.push(`- \`${owner}:${name}\` — ${reason}`)
        continue
      }
      const realms = new Set(surface.existing("class", owner, name).map((b) => b.realm))
      const [realm] = realms
      if (!realms.size) {
        counts.missing++
        notes.push(`- \`${owner}:${name}\` — missing`)
      } else if (realms.size !== 1 || realm === "unknown" || realm === "menu") {
        counts.mixed++
        notes.push(`- \`${owner}:${name}\` — ${[...realms].join(", ")}`)
      } else counts[realm]++
    }
    const label = entry.declaredAs ? owner + " (" + entry.declaredAs + ")" : owner
    lines.push("| " + label + " | " + Object.values(counts).join(" | ") + " |")
  }
  if (notes.length) lines.push("", "## Exceptions", "", ...notes)
  return lines.join("\n") + "\n"
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  process.stdout.write(classReport(DEFAULT_CORE_DIR, loadSnapshot(DEFAULT_SNAPSHOT_PATH)))
