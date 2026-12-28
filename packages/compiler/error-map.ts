import fs from "node:fs"
import path from "node:path"
import type { Project } from "../package-manager/index.ts"
import { contained } from "../package-manager/manifest.ts"
import { originalPosition, type SourceEditMap } from "./source-edits.ts"

/**
 * A generated-Lua position mapped back to the TypeScript source that produced it.
 * `kind: 'runtime'` means the line is in the embedded bootstrap/wrapper prefix
 * and has no TypeScript source; `file` then names the generated Lua file.
 */
export interface MappedLocation {
  realm: "client" | "server"
  file: string
  line: number
  column: number
  generatedLine: number
  kind?: "source" | "runtime"
}

type Realm = "client" | "server"

interface DevMetadata {
  sources: Record<string, string>
  offset: number
  map: string
  sourceEdits?: Record<string, SourceEditMap>
  /** Present when the client bundle was split: per emitted file, line ranges of the TSTL bundle. */
  files?: Record<string, { line: number; bundle: number; count: number }[]>
}

interface RawSourceMap {
  sources: string[]
  mappings: string
}

interface Segment {
  generatedColumn: number
  sourceIndex: number
  originalLine: number
  originalColumn: number
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
const BASE64_VALUES = new Map([...BASE64].map((char, value) => [char, value] as const))

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const parseJson = (text: string, file: string, what: string): unknown => {
  try {
    return JSON.parse(text)
  } catch (error) {
    throw Error(`Invalid ${what} at ${file}: ${message(error)}`)
  }
}
const positiveInteger = (value: number, label: string): number => {
  if (!Number.isSafeInteger(value) || value < 1)
    throw Error(`${label} must be a positive 1-based integer, got ${value}.`)
  return value
}

/** Parse `<file>:<line>[:<column>]` as printed in a Lua stack trace. Column defaults to 1. */
export function parseGeneratedLocation(input: string): { file: string; line: number; column: number } {
  const text = input.trim()
  if (!text) throw Error("Expected <file>:<line>[:<column>], got an empty value.")
  const withColumn = /^(.+):(\d+):(\d+)$/.exec(text)
  const withoutColumn = withColumn ? null : /^(.+):(\d+)$/.exec(text)
  const match = withColumn ?? withoutColumn
  // Reject an extra ":<number>" left inside the file (for example file:1:2:3).
  if (!match || /:\d+$/.test(match[1])) throw Error(`Expected <file>:<line>[:<column>], got "${input}".`)
  const file = match[1]
  const line = Number(match[2])
  const column = withColumn ? Number(withColumn[3]) : 1
  if (!Number.isSafeInteger(line) || line < 1)
    throw Error(`Line must be a positive 1-based integer in "${input}".`)
  if (!Number.isSafeInteger(column) || column < 1)
    throw Error(`Column must be a positive 1-based integer in "${input}".`)
  return { file, line, column }
}

function realmOf(generatedFile: string): Realm {
  const name = path.basename(generatedFile.replaceAll("\\", "/"))
  if (/^client(_(?:reg_)?\d+)?\.lua$/.test(name)) return "client"
  if (/^server(_reg_\d+)?\.lua$/.test(name)) return "server"
  throw Error(
    `Cannot determine the realm of generated file "${generatedFile}". Pass a path ending in client.lua, client_<n>.lua, server.lua or registration part.`,
  )
}

function readMetadata(
  project: Project,
  realm: Realm,
  buildId?: string,
): { meta: DevMetadata; metaPath: string } {
  if (buildId !== undefined && !/^[a-f0-9]{64}$/.test(buildId))
    throw Error("Expected a 64-character hexadecimal release build ID.")
  const metaPath = contained(
    project.dir,
    path.join(project.dir, ".weld", ...(buildId ? ["release-maps", buildId] : []), realm + ".json"),
    "source-map metadata",
  )
  let text: string
  try {
    text = fs.readFileSync(metaPath, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw Error(
        buildId
          ? `No private release map for build ${buildId} (${realm}).`
          : `No development metadata at ${metaPath} for the ${realm} bundle. Build without --release (for example "weld build") or use --build-id for an archived release.`,
      )
    throw Error(`Cannot read development metadata ${metaPath}: ${message(error)}`)
  }
  const raw = parseJson(text, metaPath, "development metadata")
  if (!isRecord(raw))
    throw Error(`Invalid development metadata ${metaPath}: expected {sources, offset, map}.`)
  const { sources, offset, map } = raw
  if (typeof offset !== "number" || !Number.isInteger(offset) || offset < 0)
    throw Error(`Invalid development metadata ${metaPath}: offset must be a non-negative integer.`)
  if (typeof map !== "string" || !map)
    throw Error(`Invalid development metadata ${metaPath}: map must be a non-empty path.`)
  if (!isRecord(sources) || Object.values(sources).some((value) => typeof value !== "string" || !value))
    throw Error(`Invalid development metadata ${metaPath}: sources must map keys to TypeScript file paths.`)
  const files = raw.files
  if (
    files !== undefined &&
    (!isRecord(files) ||
      Object.values(files).some(
        (list) =>
          !Array.isArray(list) ||
          list.some(
            (seg) =>
              !isRecord(seg) ||
              !["line", "bundle", "count"].every((k) => Number.isInteger(seg[k]) && (seg[k] as number) >= 1),
          ),
      ))
  )
    throw Error(
      `Invalid development metadata ${metaPath}: files must map file names to {line, bundle, count} segments.`,
    )
  const sourceEdits = raw.sourceEdits
  const nonnegative = (n: unknown) => Number.isSafeInteger(n) && (n as number) >= 0
  const starts = (v: unknown) => Array.isArray(v) && v.length > 0 && v[0] === 0 && v.every(nonnegative)
  if (sourceEdits !== undefined && (!isRecord(sourceEdits) || Object.values(sourceEdits).some((entry) =>
    !isRecord(entry) || !starts(entry.originalLines) || !starts(entry.stagedLines) ||
    !nonnegative(entry.originalLength) || !nonnegative(entry.stagedLength) || !Array.isArray(entry.edits) ||
    entry.edits.some((edit) => !isRecord(edit) || ![edit.start, edit.removed, edit.inserted].every(nonnegative))
  ))) throw Error(`Invalid source edit map at ${metaPath}`)
  return {
    meta: { sources: sources as Record<string, string>, offset, map, files: files as DevMetadata["files"], sourceEdits: sourceEdits as DevMetadata["sourceEdits"] },
    metaPath,
  }
}

function readSourceMap(
  project: Project,
  meta: DevMetadata,
  metaPath: string,
): { map: RawSourceMap; mapPath: string } {
  const mapPath = contained(project.dir, path.resolve(path.dirname(metaPath), meta.map), "source map")
  let text: string
  try {
    text = fs.readFileSync(mapPath, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT")
      throw Error(
        `Source map not found at ${mapPath} (referenced by ${metaPath}). Rebuild in development mode to regenerate it.`,
      )
    throw Error(`Cannot read source map ${mapPath}: ${message(error)}`)
  }
  const raw = parseJson(text, mapPath, "source map")
  if (!isRecord(raw)) throw Error(`Invalid source map ${mapPath}: expected a JSON object.`)
  if (raw.version !== undefined && raw.version !== 3)
    throw Error(`Unsupported source map version ${String(raw.version)} at ${mapPath}: expected version 3.`)
  if (!Array.isArray(raw.sources) || raw.sources.some((source) => typeof source !== "string"))
    throw Error(`Invalid source map ${mapPath}: sources must be an array of strings.`)
  if (typeof raw.mappings !== "string")
    throw Error(`Invalid source map ${mapPath}: mappings must be a string.`)
  return { map: { sources: raw.sources as string[], mappings: raw.mappings }, mapPath }
}

// Source map segments are VLQ-encoded variable-length integers. State for the
// source index and original position carries across lines and segments.
function decodeVlq(segment: string, mapPath: string, line: number): number[] {
  const values: number[] = []
  let value = 0
  let shift = 0
  let continuation = false
  let positions = 0
  for (const char of segment) {
    const digit = BASE64_VALUES.get(char)
    if (digit === undefined)
      throw Error(`Invalid VLQ character "${char}" in source map ${mapPath} near generated line ${line}.`)
    continuation = (digit & 32) !== 0
    value += (digit & 31) * 2 ** shift
    if (continuation) {
      shift += 5
      continue
    }
    const negative = value % 2 === 1
    const magnitude = Math.floor(value / 2)
    values.push(negative ? -magnitude : magnitude)
    value = 0
    shift = 0
    positions++
  }
  if (continuation || shift !== 0 || positions === 0)
    throw Error(`Truncated VLQ segment "${segment}" in source map ${mapPath} near generated line ${line}.`)
  return values
}

function decodeMappings(map: RawSourceMap, mapPath: string): Segment[][] {
  const lines = map.mappings.split(";")
  const decoded: Segment[][] = []
  let sourceIndex = 0
  let originalLine = 0
  let originalColumn = 0
  for (let generatedLine = 0; generatedLine < lines.length; generatedLine++) {
    let generatedColumn = 0
    const segments: Segment[] = []
    for (const text of lines[generatedLine].split(",")) {
      if (!text) continue
      const values = decodeVlq(text, mapPath, generatedLine + 1)
      if (values.length !== 1 && values.length !== 4 && values.length !== 5)
        throw Error(
          `Invalid source map segment "${text}" at generated line ${generatedLine + 1} in ${mapPath}: expected 1, 4 or 5 fields.`,
        )
      generatedColumn += values[0]
      if (generatedColumn < 0)
        throw Error(
          `Invalid generated column in source map ${mapPath} at generated line ${generatedLine + 1}.`,
        )
      if (values.length === 1) continue
      sourceIndex += values[1]
      originalLine += values[2]
      originalColumn += values[3]
      if (sourceIndex < 0 || sourceIndex >= map.sources.length)
        throw Error(
          `Source map ${mapPath} references missing source #${sourceIndex} at generated line ${generatedLine + 1}.`,
        )
      if (originalLine < 0 || originalColumn < 0)
        throw Error(
          `Invalid original position in source map ${mapPath} at generated line ${generatedLine + 1}.`,
        )
      segments.push({ generatedColumn, sourceIndex, originalLine, originalColumn })
    }
    decoded.push(segments)
  }
  return decoded
}

function sourceKey(raw: string): string {
  const name = raw.replaceAll("\\", "/").split("/").pop() ?? raw
  return name.replace(/\.d\.ts$/, "").replace(/\.ts$/, "")
}

function resolveSource(
  project: Project,
  meta: DevMetadata,
  metaPath: string,
  rawSource: string,
  generatedLine: number,
): string {
  const key = sourceKey(rawSource)
  // `main` is generated by the compiler; metadata maps it to the project entry.
  // Older metadata may not contain it, so the entry remains a safe fallback.
  const value = meta.sources[key] ?? (key === "main" ? project.entry : undefined)
  if (typeof value !== "string" || !value) {
    const keys = Object.keys(meta.sources)
    throw Error(
      `Source map entry "${rawSource}" (generated line ${generatedLine}) does not resolve through ${metaPath}. ` +
        `Available source keys: ${keys.length ? keys.join(", ") : "(none)"}.`,
    )
  }
  return path.isAbsolute(value) ? path.normalize(value) : path.resolve(project.dir, value)
}

function runtime(realm: Realm, generatedFile: string, generatedLine: number, column: number): MappedLocation {
  return { realm, file: generatedFile, line: generatedLine, column, generatedLine, kind: "runtime" }
}

/**
 * Map a line in a generated `client.lua` / `server.lua` development build back
 * to its absolute TypeScript source path. Lines in the bootstrap/wrapper prefix
 * return `kind: 'runtime'`; unmapped lines throw an error explaining why.
 */
export function mapGeneratedLocation(
  project: Project,
  generatedFile: string,
  line: number,
  column?: number,
  buildId?: string,
): MappedLocation {
  const generatedLine = positiveInteger(line, "Generated line")
  const generatedColumn = column === undefined ? undefined : positiveInteger(column, "Generated column")
  const realm = realmOf(generatedFile)
  const { meta, metaPath } = readMetadata(project, realm, buildId)
  if (/_reg_\d+\.lua$/.test(generatedFile))
    return runtime(realm, generatedFile, generatedLine, generatedColumn ?? 1)
  let bundleLine: number // 1-based line inside the TSTL bundle
  if (meta.files) {
    // Split client: translate the (file, line) pair back to a bundle line.
    const base = path.basename(generatedFile.replaceAll("\\", "/"))
    const segment = (meta.files[base] ?? []).find(
      (seg) => generatedLine >= seg.line && generatedLine < seg.line + seg.count,
    )
    if (!segment) return runtime(realm, generatedFile, generatedLine, generatedColumn ?? 1)
    bundleLine = segment.bundle + generatedLine - segment.line
  } else {
    // The prefix ends at `offset`; its lines are bootstrap/runtime code.
    if (generatedLine <= meta.offset)
      return runtime(realm, generatedFile, generatedLine, generatedColumn ?? 1)
    bundleLine = generatedLine - meta.offset
  }
  const { map, mapPath } = readSourceMap(project, meta, metaPath)
  const decoded = decodeMappings(map, mapPath)
  if (bundleLine > decoded.length)
    throw Error(
      `Generated line ${generatedLine} is outside the source-mapped ${realm} Lua bundle ` +
        `(bundle lines ${meta.offset + 1}-${meta.offset + decoded.length}; lines 1-${meta.offset} are runtime/bootstrap). ` +
        `Lines after the bundle are generated wrapper/registration code and have no TypeScript source.`,
    )
  const segments = decoded[bundleLine - 1]
  if (!segments.length)
    throw Error(
      `No TypeScript source maps to generated ${realm} line ${generatedLine} in ${mapPath}. ` +
        `The line is inside the bundle but has no source-map segment (for example a blank line or generated glue).`,
    )
  let chosen = segments[0]
  if (generatedColumn !== undefined) {
    const targetColumn = generatedColumn - 1
    for (const segment of segments) {
      if (segment.generatedColumn <= targetColumn) chosen = segment
      else break
    }
  }
  const rawSource = map.sources[chosen.sourceIndex]
  const editMap = meta.sourceEdits?.[sourceKey(rawSource)]
  const position = editMap
    ? originalPosition(editMap, chosen.originalLine + 1, chosen.originalColumn + 1)
    : {line: chosen.originalLine + 1, column: chosen.originalColumn + 1}
  return {
    realm,
    file: resolveSource(project, meta, metaPath, rawSource, generatedLine),
    ...position,
    generatedLine,
    kind: "source",
  }
}
