import { FILE_LIMIT, type SplitPart } from "./split.ts"

// Generated registration statements are closed top-level blocks. The only
// shared locals are compiler-generated class instances and helper functions.
// Move those to a private per-launch table when registration would exceed Lua
// 5.1's local/upvalue budget or occupy most of the client's first file.
const declaration = /^local (function )?([A-Za-z_][A-Za-z0-9_]*)/
const tokens = /--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_][A-Za-z0-9_]*/g
const params =
  "__weldCtx, exports, __weldId, __weldCleanup, construct, listen, command, report, publish, inject, __weldGame"
const head = `return function(${params})\n`
const tail = "\nend\n"
const bytes = (value: string) => Buffer.byteLength(value)

export function splitRegistration(
  blocks: readonly string[],
  fileName: (index: number) => string,
  limit = FILE_LIMIT,
): { init: string; parts: SplitPart[] } {
  const init = blocks.join("\n")
  const locals = new Set(
    blocks.flatMap((block) => {
      const match = declaration.exec(block)
      return match ? [match[2]] : []
    }),
  )
  // Keep the compact historical layout for small addons. 48 also leaves room
  // for runtime helper upvalues in generated resize listeners (Lua 5.1: 60).
  if (locals.size <= 48 && bytes(init) <= 38000) return { init, parts: [] }

  const rewrite = (block: string) => {
    let value = block.replace(
      declaration,
      (_, fn: string | undefined, name: string) => `__weldCtx.${name}${fn ? " = function" : ""}`,
    )
    // Only the compiler's own declared identifiers are rewritten, never
    // strings/comments or property/method names (e.g. exports.c0).
    value = value.replace(tokens, (token, at: number) => {
      if (!locals.has(token)) return token
      const before = value.slice(0, at).trimEnd().slice(-1)
      return before === "." || before === ":" ? token : `__weldCtx.${token}`
    })
    return value
  }
  const parts: SplitPart[] = []
  let body: string[] = []
  let size = bytes(head) + bytes(tail)
  const flush = () => {
    if (!body.length) return
    parts.push({ file: fileName(parts.length + 1), text: head + body.join("\n") + tail })
    body = []
    size = bytes(head) + bytes(tail)
  }
  for (const block of blocks) {
    const text = rewrite(block)
    const length = bytes(text)
    if (bytes(head) + length + bytes(tail) > limit)
      throw Error(
        `Generated registration block "${block.split("\n")[0].slice(0, 100)}" exceeds the ${limit}-byte file limit.`,
      )
    if (size + length + (body.length ? 1 : 0) > limit) flush()
    size += length + (body.length ? 1 : 0)
    body.push(text)
  }
  flush()
  const names = parts.map((part) => JSON.stringify(part.file)).join(", ")
  return {
    parts,
    init:
      `do\nlocal __weldCtx = {}\nfor _, __weldPart in ipairs({${names}}) do\n` +
      `    include(__weldPart)(${params})\nend\nend`,
  }
}
