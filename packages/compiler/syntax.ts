import ts from "typescript"
import { symbol, fail } from "./realms.ts"
// An extends expression uses a runtime constructor. Other type references are erased.
export function erased(n: ts.Node) {
  return (
    ts.isTypeNode(n) &&
    !(
      ts.isExpressionWithTypeArguments(n) &&
      ts.isHeritageClause(n.parent) &&
      n.parent.token === ts.SyntaxKind.ExtendsKeyword &&
      ts.isClassLike(n.parent.parent)
    )
  )
}
// Identifiers that only declare or name a member are not value references.
// Property access names remain value/alias references and are not skipped.
export function nameOnlyPosition(n: ts.Identifier) {
  const p = n.parent
  if (ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return p.label === n
  if (ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) return p.name === n || p.propertyName === n
  if (ts.isImportClause(p) || ts.isNamespaceImport(p) || ts.isNamespaceExport(p)) return p.name === n
  if (ts.isPropertyAccessExpression(p)) return false
  if (
    ts.isPropertySignature(p) ||
    ts.isMethodSignature(p) ||
    ts.isPropertyDeclaration(p) ||
    ts.isMethodDeclaration(p) ||
    ts.isVariableDeclaration(p) ||
    ts.isParameter(p) ||
    ts.isFunctionDeclaration(p) ||
    ts.isClassDeclaration(p) ||
    ts.isClassExpression(p) ||
    ts.isInterfaceDeclaration(p) ||
    ts.isTypeAliasDeclaration(p) ||
    ts.isEnumDeclaration(p) ||
    ts.isEnumMember(p) ||
    ts.isModuleDeclaration(p) ||
    ts.isBindingElement(p) ||
    ts.isGetAccessorDeclaration(p) ||
    ts.isSetAccessorDeclaration(p) ||
    ts.isPropertyAssignment(p) ||
    ts.isTypeParameterDeclaration(p) ||
    ts.isImportEqualsDeclaration(p)
  )
    return p.name === n
  return false
}
const dynamicGlobals = new Set(["eval", "require", "Function"])
// A reference such as eval(...), (eval)(...), const f = eval, or new Function
// must not bypass the static loader check. Property and declaration names with
// these spellings are ordinary identifiers, not calls to the Lua globals.
export function dynamicReference(n: ts.Identifier, checker: ts.TypeChecker) {
  if (!dynamicGlobals.has(n.text)) return false
  const parent = n.parent
  if ((ts.isPropertyAccessExpression(parent) || ts.isPropertyAccessChain(parent)) && parent.name === n)
    return false
  if (ts.isQualifiedName(parent) && parent.right === n) return false
  if (
    (ts.isPropertyAssignment(parent) ||
      ts.isPropertyDeclaration(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isMethodSignature(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isGetAccessorDeclaration(parent) ||
      ts.isSetAccessorDeclaration(parent) ||
      ts.isEnumMember(parent)) &&
    parent.name === n
  )
    return false
  if (
    (ts.isImportSpecifier(parent) || ts.isExportSpecifier(parent)) &&
    (parent.propertyName === n || parent.name === n)
  )
    return false
  const s = symbol(checker, n)
  if (!s) return false
  const declarations = s.declarations ?? []
  // A declaration in a .d.ts is obviously ambient. A dependency can also write
  // `declare function require(...)` inside a .ts module; that symbol has no
  // value initializer either, so treat any declaration without a runtime value
  // as the global loader rather than a local binding.
  return declarations.some((d) => {
    if (d.getSourceFile().isDeclarationFile) return true
    if (ts.isFunctionDeclaration(d)) return !d.body
    if (ts.isVariableDeclaration(d)) return !d.initializer
    if (ts.isModuleDeclaration(d)) return true
    return false
  })
}

export function literal(arg: ts.Expression | undefined, n: ts.Node) {
  if (!arg || !ts.isStringLiteral(arg) || !/^[a-zA-Z0-9._:/+-]+$/.test(arg.text))
    fail(n, "Expected a literal identifier")
  return JSON.stringify(arg.text)
}
