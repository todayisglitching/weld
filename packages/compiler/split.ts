// Client bundle splitting.
//
// The engine refuses to send a Lua file that is too large, and one TSTL bundle
// is one file. TSTL emits every TypeScript module as an entry of a single
// `____modules` table, and each entry is a closed function: it only reaches
// `require` and the two Weld globals `__weldId`/`__weldCleanup`. That makes a
// module the safe unit to move into another file.
//
// A part file returns a function that receives those three upvalues and
// returns a `{ name = function(...) end }` table. The main file includes each
// part right after the module table is built and merges it in, so TSTL's own
// `require` resolves modules from every file.

export const FILE_LIMIT = 64000

const HEADER = /^\["(.+)"\] = function\(\.\.\.\) ?$/
const bytes = (text: string) => Buffer.byteLength(text)

export interface Segment {
  /** 1-based first line inside the emitted file. */
  line: number
  /** 1-based first line inside the original TSTL bundle. */
  bundle: number
  count: number
}

export interface SplitPart {
  file: string
  text: string
}

export interface Split {
  /** Replacement for the TSTL bundle inside the main file. */
  bundle: string
  parts: SplitPart[]
  /** Line mapping for every emitted file, keyed by file name; main is `main`. */
  segments: Record<string, Segment[]>
}

interface Module {
  name: string
  start: number
  end: number
  text: string
  size: number
}

function parse(lua: string) {
  const lines = lua.split("\n")
  const open = lines.indexOf("____modules = {")
  const entry = lines.findIndex((line) => line.startsWith("local ____entry = require("))
  if (open < 0 || entry < 0) throw Error("Cannot split the client bundle: unexpected TSTL bundle layout.")
  let close = entry - 1
  while (close > open && lines[close] !== "}") close--
  if (close <= open) throw Error("Cannot split the client bundle: module table is not closed.")
  const starts: number[] = []
  for (let i = open + 1; i < close; i++) if (HEADER.test(lines[i])) starts.push(i)
  if (!starts.length) throw Error("Cannot split the client bundle: no modules found.")
  const modules: Module[] = starts.map((start, index) => {
    const end = index + 1 < starts.length ? starts[index + 1] : close
    const text = lines.slice(start, end).join("\n")
    return { name: HEADER.exec(lines[start])![1], start, end, text, size: bytes(text) + 1 }
  })
  return { lines, open, close, modules }
}

/** Byte sizes before splitting, excluding the loader and module table. */
export function moduleSizes(lua: string) {
  return parse(lua).modules.map(({ name, size }) => ({ name, size }))
}

const loader = (files: string[]) =>
  "for _, ____part in ipairs({" +
  files.map((file) => JSON.stringify(file)).join(", ") +
  "}) do\n" +
  "    for ____name, ____fn in pairs(include(____part)(require, __weldId, __weldCleanup)) do ____modules[____name] = ____fn end\n" +
  "end"

const PART_HEAD = "return function(require, __weldId, __weldCleanup)\nreturn {\n"
const PART_TAIL = "}\nend\n"

/**
 * Move modules out of `lua` until the main file fits.
 *
 * `budget` is how many bytes the bundle itself may take in the main file
 * (the file limit minus the runtime prefix and the registration suffix);
 * `firstLine` is the main-file line where the bundle starts; `fileName(n)` names
 * part n (1-based) relative to the include root.
 */
export function splitBundle(
  lua: string,
  opts: {
    budget: number
    firstLine: number
    limit?: number
    fileName: (n: number) => string
    label?: (module: string) => string
  },
): Split {
  const limit = opts.limit ?? FILE_LIMIT
  const { lines, open, close, modules } = parse(lua)
  const oversize = modules.find((m) => bytes(PART_HEAD) + m.size + bytes(PART_TAIL) > limit)
  if (oversize)
    throw Error(
      `Client module "${opts.label?.(oversize.name) ?? oversize.name}" alone exceeds the ${limit}-byte file limit and cannot be split further. ` +
        "Split the TypeScript module it was compiled from.",
    )

  // Fill the main file first, then each part, in source order. Retry with a
  // smaller main budget because the loader grows with the number of parts.
  let reserve = 0
  for (;;) {
    const frame = lines.slice(0, open + 1).concat(lines.slice(close))
    let room = opts.budget - bytes(frame.join("\n")) - reserve
    const main: Module[] = []
    const partFiles: Module[][] = []
    let partRoom = 0
    for (const module of modules) {
      if (module.size <= room) {
        main.push(module)
        room -= module.size
        continue
      }
      if (!partFiles.length || module.size > partRoom) {
        partFiles.push([])
        partRoom = limit - bytes(PART_HEAD) - bytes(PART_TAIL)
      }
      partFiles[partFiles.length - 1].push(module)
      partRoom -= module.size
    }
    const names = partFiles.map((_, i) => opts.fileName(i + 1))
    const extra = partFiles.length ? bytes(loader(names)) + 1 : 0
    if (extra > reserve) {
      reserve = extra
      continue
    }

    const segments: Record<string, Segment[]> = { main: [] }
    const out: string[] = []
    const track = (to: Segment[], at: number, from: number, to2: number) => {
      if (to2 > from) to.push({ line: at, bundle: from + 1, count: to2 - from })
    }
    // Head of the bundle, kept modules, then everything from the closing brace on.
    track(segments.main, opts.firstLine, 0, open + 1)
    out.push(...lines.slice(0, open + 1))
    for (const module of main) {
      track(segments.main, opts.firstLine + out.length, module.start, module.end)
      out.push(...lines.slice(module.start, module.end))
    }
    out.push(lines[close])
    if (partFiles.length) out.push(...loader(names).split("\n"))
    track(segments.main, opts.firstLine + out.length, close + 1, lines.length)
    out.push(...lines.slice(close + 1))

    const parts = partFiles.map((group, index): SplitPart => {
      const file = names[index]
      const body: string[] = PART_HEAD.trimEnd().split("\n")
      segments[file] = []
      for (const module of group) {
        track(segments[file], body.length + 1, module.start, module.end)
        body.push(...lines.slice(module.start, module.end))
      }
      return { file, text: body.join("\n") + "\n" + PART_TAIL }
    })
    return { bundle: out.join("\n"), parts, segments }
  }
}
