/** A source edit uses original UTF-16 offsets, as TypeScript does. */
export interface SourceEdit { start: number; end: number; value: string }
interface AppliedEdit { start: number; removed: number; inserted: number }
export interface SourceEditMap {
  originalLines: number[]
  stagedLines: number[]
  originalLength: number
  stagedLength: number
  edits: AppliedEdit[]
}

function lineStarts(text: string): number[] {
  const lines = [0]
  for (const match of text.matchAll(/\r\n|[\n\r\u2028\u2029]/g)) lines.push(match.index! + match[0].length)
  return lines
}

/** Retain the old descending/splice semantics and record each actual splice.
 * TSTL maps generated Lua to staged TS. Inverting these edits then maps that
 * position to original TS, even after multiline lowering and color hoists.
 * A synthesized expression with no exact original token maps to its anchor. */
export function applySourceEdits(source: string, edits: readonly SourceEdit[]): {text: string; map?: SourceEditMap} {
  let text = source
  const applied: AppliedEdit[] = []
  for (const {start, end, value} of [...edits].sort((a,b) => b.start-a.start)) {
    if (text.slice(start, end) === value) continue
    text = text.slice(0,start) + value + text.slice(end)
    applied.push({start, removed: end-start, inserted: value.length})
  }
  if (!applied.length) return {text}
  return {text, map: {originalLines: lineStarts(source), stagedLines: lineStarts(text), originalLength: source.length, stagedLength: text.length, edits: applied}}
}

export function originalPosition(map: SourceEditMap, line: number, column: number): {line: number; column: number} {
  const start = map.stagedLines[line-1]
  if (start === undefined) throw Error(`Invalid staged source position ${line}:${column}`)
  let offset = Math.min(start+column-1, map.stagedLength)
  // Undo the applied splices in reverse order. Outside replacement ranges
  // this preserves the original exact offset, including column shifts.
  for (let i=map.edits.length-1; i>=0; i--) {
    const {start, removed, inserted} = map.edits[i]
    if (offset >= start+inserted) offset += removed-inserted
    else if (offset >= start) offset = start
  }
  offset = Math.min(offset, map.originalLength)
  let low=0, high=map.originalLines.length
  while (low+1<high) {
    const mid=(low+high)>>>1
    if (map.originalLines[mid] <= offset) low=mid
    else high=mid
  }
  return {line: low+1, column: offset-map.originalLines[low]+1}
}
