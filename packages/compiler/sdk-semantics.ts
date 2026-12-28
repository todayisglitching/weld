import ts from "typescript"
import path from "node:path"
import { sdk, sdkFile } from "./project.ts"
import { fail, opposite, type Realm } from "./realms.ts"

/** SDK ABI tags and realm metadata are interpreted once for both bundle passes. */
export function sdkSemantics(program: ts.Program, checker: ts.TypeChecker, scope: (node: ts.Node) => Realm, nativeFile: string) {
  // Keep the side and native ABI attached to the original member declaration.
  const restrictions = new Map<
    ts.Symbol,
    {
      origin: Realm
      alias?: { name: string; text: string }
      prop?: { kind: "set" | "callback"; text: string }
    }
  >()
  const isSdkTagFile = (file: string) => sdkFile(file) || path.resolve(file) === path.resolve(nativeFile)
  function tagComment(tag: ts.JSDocTag) {
    const comment = tag.comment
    return typeof comment === "string" ? comment : (ts.getTextOfJSDocComment(comment) ?? "")
  }
  function loweringTagText(tag: ts.JSDocTag) {
    const comment = tagComment(tag)
    if (comment) return comment
    // TypeScript treats @callback as a special JSDoc tag and drops its comment.
    return tag
      .getText()
      .replace(/^@\w+\s*/, "")
      .split(/[\r\n]/)[0]
      .replace(/\*\/\s*$/, "")
      .trim()
  }
  function restriction(s: ts.Symbol) {
    if (restrictions.has(s)) return restrictions.get(s)!
    let native: Realm | undefined,
      alias: { name: string; text: string } | undefined,
      prop: { kind: "set" | "callback"; text: string } | undefined
    // Read JSDoc per declaration instead of from the merged symbol so an alias
    // tag cannot be supplied by a non-SDK declaration merged into an SDK type.
    for (const declaration of s.declarations ?? []) {
      for (const tag of ts.getJSDocTags(declaration)) {
        const name = tag.tagName.text
        if (name === "weldCall" || name === "weldGet" || name === "weldAccessor") {
          if (!isSdkTagFile(declaration.getSourceFile().fileName))
            fail(declaration, "SDK alias tag @" + name + " is only allowed in Weld SDK declarations")
          const text = tagComment(tag)
          if (!/^[A-Za-z_$][\w$]*$/.test(text))
            fail(declaration, "Invalid SDK alias tag @" + name + ": expected a Lua identifier")
          alias ??= { name, text }
        } else if (name === "set" || name === "callback") {
          if (!isSdkTagFile(declaration.getSourceFile().fileName))
            fail(declaration, "SDK alias tag @" + name + " is only allowed in Weld SDK declarations")
          const text = loweringTagText(tag)
          if (!/^[A-Za-z_$][\w$]*$/.test(text))
            fail(declaration, "Invalid SDK alias tag @" + name + ": expected a Lua identifier")
          prop ??= { kind: name, text }
        } else if ((name === "server" || name === "client") && !native) {
          native = name
        }
      }
    }
    const origin: Realm = native ?? (s.valueDeclaration ? scope(s.valueDeclaration) : "shared")
    const result = { origin, alias, prop }
    restrictions.set(s, result)
    return result
  }
  // Alias tags are compiler-lowering instructions. Reject them anywhere outside
  // the SDK even if the tagged member is never referenced by user code.
  function validateAliasTags() {
    const visit = (n: ts.Node) => {
      for (const tag of ts.getJSDocTags(n)) {
        const name = tag.tagName.text
        if (
          name !== "weldCall" &&
          name !== "weldGet" &&
          name !== "weldAccessor" &&
          name !== "set" &&
          name !== "callback"
        )
          continue
        if (!isSdkTagFile(n.getSourceFile().fileName))
          fail(n, "SDK alias tag @" + name + " is only allowed in Weld SDK declarations")
        const text = loweringTagText(tag)
        if (!/^[A-Za-z_$][\w$]*$/.test(text))
          fail(n, "Invalid SDK alias tag @" + name + ": expected a Lua identifier")
      }
      ts.forEachChild(n, visit)
    }
    for (const file of program.getSourceFiles()) {
      if (program.isSourceFileDefaultLibrary(file)) continue
      if (!/@(?:weld(?:Call|Get|Accessor)|set|callback)\b/.test(file.text)) continue
      visit(file)
    }
  }
  validateAliasTags()
  function hasSdkMetadata(type: ts.Type): boolean {
    const t = checker.getNonNullableType(type)
    if (t.isUnion()) return t.types.some(hasSdkMetadata)
    for (const member of checker.getApparentType(t).getProperties()) {
      const { origin, alias } = restriction(member)
      if (alias || origin === "client" || origin === "server") return true
    }
    return false
  }
  function isNativeMethod(s: ts.Symbol | undefined) {
    return (
      s?.declarations?.some(
        (d) =>
          ts.isMethodSignature(d) &&
          d.parent &&
          ts.isInterfaceDeclaration(d.parent) &&
          path.resolve(d.getSourceFile().fileName) === sdk("core"),
      ) ?? false
    )
  }
  function guardIndirect(n: ts.Node, side: Realm) {
    let target: ts.Type, keys: string[] | undefined
    if (ts.isElementAccessExpression(n)) {
      target = checker.getTypeAtLocation(n.expression)
      const index = checker.getTypeAtLocation(n.argumentExpression)
      if (index.isStringLiteral()) keys = [index.value]
    } else if (ts.isObjectBindingPattern(n)) {
      target = checker.getTypeAtLocation(n)
      if (n.elements.every((e) => !e.dotDotDotToken && ts.isIdentifier(e.propertyName ?? e.name)))
        keys = n.elements.map((e) => (e.propertyName ?? e.name).getText())
    } else if (ts.isSpreadAssignment(n)) {
      target = checker.getTypeAtLocation(n.expression)
    } else return
    const type = checker.getNonNullableType(target)
    const members = keys ? keys.map((k) => type.getProperty(k)) : type.getProperties()
    for (const member of members) {
      if (!member) continue
      const { origin, alias } = restriction(member)
      if (alias || opposite(origin, side))
        fail(n, "Use direct property access for SDK or realm-specific member " + member.name)
    }
  }
  function guardErasure(n: ts.Expression, side: Realm) {
    const dest = checker.getContextualType(n)
    if (!dest || !(dest.flags & ts.TypeFlags.Object)) return
    const src = checker.getApparentType(checker.getTypeAtLocation(n))
    if (src === dest || !(src.flags & ts.TypeFlags.Object)) return
    for (const prop of dest.getProperties()) {
      const original = src.getProperty(prop.name)
      if (!original || original === prop) continue
      const { origin, alias } = restriction(original)
      const target = restriction(prop)
      if (
        origin === target.origin &&
        alias?.name === target.alias?.name &&
        alias?.text === target.alias?.text
      )
        continue
      if (opposite(origin, side) || (alias && !target.alias))
        fail(n, "Structural conversion loses SDK or realm metadata for " + original.name)
    }
  }
  return {restriction,hasSdkMetadata,isNativeMethod,guardIndirect,guardErasure}
}
