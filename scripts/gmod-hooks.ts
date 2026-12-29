import { readFileSync, writeFileSync } from "node:fs"
import ts from "typescript"

const core = new URL("../packages/core/index.ts", import.meta.url)
const reference = new URL("../docs/hooks.md", import.meta.url)
const source = ts.createSourceFile("index.ts", readFileSync(core, "utf8"), ts.ScriptTarget.Latest, true)
const hooks = source.statements
  .filter(ts.isInterfaceDeclaration)
  .filter((node) => node.name.text === "HookMap")
if (!hooks.length) throw Error("Missing HookMap in packages/core/index.ts")

function returnType(type: ts.TypeNode): string {
  if (ts.isUnionTypeNode(type)) {
    return type.types.map(returnType).filter(Boolean).join(" | ")
  }
  if (ts.isTypeReferenceNode(type)) {
    if (type.typeName.getText() === "Passive") return ""
    if (type.typeName.getText() === "HookMultiReturn") {
      const tuple = type.typeArguments?.[0]
      if (!tuple || !ts.isTupleTypeNode(tuple)) throw Error(`Expected a tuple in ${type.getText()}`)
      return tuple.elements.map((element) => element.getText()).join(", ")
    }
  }
  return type.getText()
}

function row(member: ts.TypeElement) {
  if (
    !ts.isPropertySignature(member) ||
    !ts.isIdentifier(member.name) ||
    !member.type ||
    !ts.isFunctionTypeNode(member.type)
  ) {
    throw Error(`Unsupported hook declaration: ${member.getText()}`)
  }
  const name = member.name.text
  const tags = ts.getJSDocTags(member).map((tag) => tag.tagName.text)
  const realm = tags.includes("alsoMenu")
    ? "Shared and Menu"
    : ["Client", "Server", "Menu"].filter((side) => tags.includes(side.toLowerCase())).join(" and ")
  const args = member.type.parameters.filter((p) => p.name.getText() !== "this").map((p) => p.getText())
  const signature = `${args.join(", ") || "—"} → ${returnType(member.type.type) || "—"}`
    .replace(/\s+/g, " ")
    .replaceAll("|", "\\|")
    .replaceAll("<", "&lt;")
  return `| [${name}](https://wiki.facepunch.com/gmod/GM:${name}) | ${realm || "Shared"} | ${signature} |`
}

const rows = hooks.flatMap((hook) => hook.members.map(row))
const original = readFileSync(reference, "utf8")
const begin = "<!-- weld-hooks:start -->"
const end = "<!-- weld-hooks:end -->"
const start = original.indexOf(begin)
const finish = original.indexOf(end)
if (start < 0 || finish <= start || !rows.length)
  throw Error("Missing hook table or markers in docs/hooks.md")
const newline = original.includes("\r\n") ? "\r\n" : "\n"
const updated = [
  original.slice(0, start + begin.length),
  "| Hook | Realm | Arguments → return |",
  "| --- | --- | --- |",
  ...rows,
  original.slice(finish),
].join(newline)
if (original !== updated) {
  if (!process.argv.includes("--write")) throw Error("Hook reference is stale. Run pnpm sdk:hooks")
  writeFileSync(reference, updated)
}
console.log(`Checked ${rows.length} HookMap entries in docs/hooks.md`)
