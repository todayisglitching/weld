import ts from "typescript"
import type { Project } from "../package-manager/index.ts"
import path from "node:path"
import { config } from "./project.ts"
import { realmResolver } from "./realms.ts"
export interface TypeInspection {
  file: string
  line: number
  column: number
  sourceLine: string
  nodeKind: string
  text: string
  type: string
  symbol?: string
  aliased?: string
  declaration?: string
  tags: string[]
  realm: string
  realmOrigin: string
}

/** Type-checker lookup for `weld inspect file:line:column` (1-based positions). */
export function inspectType(p: Project, file: string, line: number, column: number): TypeInspection {
  const target = path.resolve(file)
  const { json, projects } = config(p)
  const parsed = ts.parseJsonConfigFileContent(json, ts.sys, p.dir)
  const program = ts.createProgram(parsed.fileNames, parsed.options)
  const checker = program.getTypeChecker()
  const sf = program.getSourceFiles().find((f) => path.resolve(f.fileName) === target)
  if (!sf) throw Error(`File is not part of the TypeScript program: ${file}`)
  const lines = sf.text.split(/\r?\n/)
  const sourceLine = lines[line - 1]
  if (!sourceLine) throw Error(`Line ${line} is outside ${file}`)
  if (column < 1 || column > sourceLine.length + 1)
    throw Error(`Column ${column} is outside line ${line} (1..${sourceLine.length + 1})`)
  const position = sf.getPositionOfLineAndCharacter(line - 1, column - 1)
  function deepest(node: ts.Node): ts.Node {
    let best = node
    for (const child of node.getChildren(sf)) {
      if (
        position >= child.getStart(sf) &&
        position < child.getEnd() &&
        child.kind !== ts.SyntaxKind.EndOfFileToken
      )
        best = deepest(child)
    }
    return best
  }
  const node = deepest(sf)
  let type = checker.getTypeAtLocation(node)
  let sym = checker.getSymbolAtLocation(node)
  if (!sym && ts.isCallExpression(node)) sym = checker.getSymbolAtLocation(node.expression)
  if (!sym && ts.isPropertyAccessExpression(node)) sym = checker.getSymbolAtLocation(node.name)
  const resolved = sym && sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym
  const tags: string[] = []
  const seenTags = new Set<string>()
  for (const declaration of resolved?.declarations ?? []) {
    for (const tag of ts.getJSDocTags(declaration)) {
      const comment =
        typeof tag.comment === "string"
          ? tag.comment
          : Array.isArray(tag.comment)
            ? tag.comment.map(String).join(" ")
            : ""
      const text = "@" + tag.tagName.text + (comment ? " " + comment : "")
      if (!seenTags.has(text)) {
        seenTags.add(text)
        tags.push(text)
      }
    }
  }
  let realm: { realm: string; realmOrigin: string }
  try {
    realm = realmResolver(checker, projects).at(node)
  } catch (error) {
    realm = { realm: "unknown", realmOrigin: error instanceof Error ? error.message : String(error) }
  }
  const declaration = resolved?.declarations?.[0]
  let declarationText: string | undefined
  if (declaration) {
    const df = declaration.getSourceFile()
    const loc = df.getLineAndCharacterOfPosition(declaration.getStart())
    declarationText = `${df.fileName}:${loc.line + 1}:${loc.character + 1}`
  }
  return {
    file: sf.fileName,
    line,
    column,
    sourceLine,
    nodeKind: ts.SyntaxKind[node.kind],
    text: node.getText(sf).slice(0, 160),
    type: checker.typeToString(type, node, ts.TypeFormatFlags.NoTruncation),
    symbol: sym?.name,
    aliased: sym && sym !== resolved ? resolved?.name : undefined,
    declaration: declarationText,
    tags,
    realm: realm.realm,
    realmOrigin: realm.realmOrigin,
  }
}
