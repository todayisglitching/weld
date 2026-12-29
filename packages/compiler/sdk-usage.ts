import ts from "typescript"
import path from "node:path"
import type { Project } from "../package-manager/index.ts"
import { sdkFile } from "./project.ts"
import { owner, opposite, type Realm } from "./realms.ts"
import { erased } from "./syntax.ts"

export function collectSdkUsage(
  program: ts.Program,
  root: ts.SourceFile,
  projects: Map<string, Project>,
  scope: (n: ts.Node) => Realm,
  realm: "client" | "server",
  compilerOptions: ts.CompilerOptions,
) {
  const checker = program.getTypeChecker()
  const sdkIndex = (file: ts.SourceFile) =>
    sdkFile(file.fileName) && path.basename(file.fileName) === "index.ts"
  const resolveAlias = (s: ts.Symbol | undefined) =>
    s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s
  function moduleTarget(specifier: ts.Expression | undefined, file: ts.SourceFile) {
    if (!specifier || !ts.isStringLiteralLike(specifier)) return undefined
    const resolved = ts.resolveModuleName(
      specifier.text,
      file.fileName,
      compilerOptions,
      ts.sys,
    ).resolvedModule
    return resolved && program.getSourceFile(resolved.resolvedFileName)
  }
  // Named exports of SDK index barrels point at their defining file. The
  // compiler stages only the files whose exports are actually used as values
  // in this realm; unused re-exports become type-only declarations so the
  // public barrel contract stays intact without pulling unused SDK slices.
  type BarrelExport = { symbol: ts.Symbol; target: ts.SourceFile }
  const barrelCache = new Map<ts.SourceFile, Map<string, BarrelExport>>()
  function barrelExports(f: ts.SourceFile) {
    const cached = barrelCache.get(f)
    if (cached) return cached
    const map = new Map<string, BarrelExport>()
    for (const statement of f.statements) {
      if (
        !ts.isExportDeclaration(statement) ||
        statement.isTypeOnly ||
        !statement.moduleSpecifier ||
        !statement.exportClause ||
        !ts.isNamedExports(statement.exportClause)
      )
        continue
      const target = moduleTarget(statement.moduleSpecifier, f)
      if (!target) continue
      for (const specifier of statement.exportClause.elements) {
        const symbol = resolveAlias(checker.getSymbolAtLocation(specifier.name))
        if (symbol) map.set(specifier.name.text, { symbol, target })
      }
    }
    barrelCache.set(f, map)
    return map
  }
  const valueUsed = new Set<ts.Symbol>()
  let rawUsed = false
  const uiRawAliases = new Set<ts.Symbol>()
  const isUiRawSymbol = (sym: ts.Symbol | undefined) =>
    sym?.name === "raw" &&
    !!sym.declarations?.some((declaration) => sdkFile(declaration.getSourceFile().fileName, "drawing"))
  function typeRawProperty(type: ts.Type) {
    const target = checker.getNonNullableType(type)
    if (target.isUnion())
      return target.types.map((part) => checker.getApparentType(part).getProperty("raw")).find(Boolean)
    return checker.getApparentType(target).getProperty("raw")
  }
  function unwrapValueExpression(expression: ts.Expression): ts.Expression {
    while (
      ts.isParenthesizedExpression(expression) ||
      ts.isAsExpression(expression) ||
      ts.isTypeAssertionExpression(expression) ||
      ts.isNonNullExpression(expression) ||
      ts.isSatisfiesExpression(expression)
    )
      expression = expression.expression
    return expression
  }
  function stringLiteralValue(expression: ts.Expression): string | undefined {
    const value = unwrapValueExpression(expression)
    return ts.isStringLiteralLike(value) ? value.text : undefined
  }
  function expressionHasUiRaw(expression: ts.Expression, seen = new Set<ts.Node>()): boolean {
    const value = unwrapValueExpression(expression)
    if (seen.has(value)) return false
    seen.add(value)
    if (isUiRawSymbol(typeRawProperty(checker.getTypeAtLocation(value)))) return true
    if (ts.isIdentifier(value)) {
      const symbol = checker.getSymbolAtLocation(value)
      if (symbol && uiRawAliases.has(symbol)) return true
      for (const declaration of symbol?.declarations ?? []) {
        if (
          (ts.isVariableDeclaration(declaration) || ts.isParameter(declaration)) &&
          declaration.initializer &&
          expressionHasUiRaw(declaration.initializer, seen)
        )
          return true
      }
    }
    return false
  }
  function bindingSourceHasUiRaw(pattern: ts.BindingPattern): boolean {
    if (isUiRawSymbol(typeRawProperty(checker.getTypeAtLocation(pattern)))) return true
    const parent = pattern.parent
    if ((ts.isVariableDeclaration(parent) || ts.isParameter(parent)) && parent.initializer)
      return expressionHasUiRaw(parent.initializer)
    return false
  }
  function mayBeRawKey(type: ts.Type): boolean {
    if (type.isUnion()) return type.types.some(mayBeRawKey)
    if (type.isIntersection()) return type.types.some(mayBeRawKey)
    if (type.isStringLiteral()) return type.value === "raw"
    if (
      type.flags &
      (ts.TypeFlags.Any |
        ts.TypeFlags.Unknown |
        ts.TypeFlags.String |
        ts.TypeFlags.StringLike |
        ts.TypeFlags.TemplateLiteral |
        ts.TypeFlags.TypeParameter |
        ts.TypeFlags.EnumLike)
    )
      return true
    return false
  }
  function keyMayBeRaw(expression: ts.Expression): boolean {
    const literal = stringLiteralValue(expression)
    if (literal !== undefined) return literal === "raw"
    return mayBeRawKey(checker.getTypeAtLocation(expression))
  }
  function bindingKeyMayBeRaw(n: ts.BindingElement): boolean {
    const name = n.propertyName ?? n.name
    if (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) return name.text === "raw"
    if (ts.isComputedPropertyName(name)) return keyMayBeRaw(name.expression)
    return false
  }
  function markAllBarrelExports(file: ts.SourceFile) {
    for (const info of barrelExports(file).values()) valueUsed.add(info.symbol)
  }
  function namespaceAccess(n: ts.Identifier) {
    let current: ts.Node = n
    while (true) {
      const parent = current.parent
      if (!parent) return undefined
      if (
        (ts.isParenthesizedExpression(parent) ||
          ts.isAsExpression(parent) ||
          ts.isTypeAssertionExpression(parent) ||
          ts.isNonNullExpression(parent) ||
          ts.isSatisfiesExpression(parent)) &&
        parent.expression === current
      ) {
        current = parent
        continue
      }
      if (ts.isPropertyAccessExpression(parent) && parent.expression === current)
        return { kind: "property" as const, name: parent.name.text }
      if (ts.isElementAccessExpression(parent) && parent.expression === current)
        return { kind: "element" as const, argument: parent.argumentExpression }
      return undefined
    }
  }
  function markNamespaceUse(n: ts.Identifier, file: ts.SourceFile) {
    const access = namespaceAccess(n)
    if (access?.kind === "property") {
      const info = barrelExports(file).get(access.name)
      if (info) {
        valueUsed.add(info.symbol)
        return
      }
      markAllBarrelExports(file)
      return
    }
    if (access?.kind === "element") {
      const literal = stringLiteralValue(access.argument)
      if (literal !== undefined) {
        const info = barrelExports(file).get(literal)
        if (info) {
          valueUsed.add(info.symbol)
          return
        }
      }
    }
    // Passing the namespace around or indexing it dynamically can read any
    // export, so conservatively keep the whole barrel.
    markAllBarrelExports(file)
  }
  function collectValue(n: ts.Node, typeOnly = false) {
    if (ts.isImportDeclaration(n) || ts.isDecorator(n) || opposite(scope(n), realm)) return
    if (ts.isExportDeclaration(n) && n.isTypeOnly) typeOnly = true
    if (ts.isExportSpecifier(n) && n.isTypeOnly) typeOnly = true
    typeOnly ||= erased(n)
    if (ts.isIdentifier(n)) {
      const ref =
        (ts.isShorthandPropertyAssignment(n.parent)
          ? checker.getShorthandAssignmentValueSymbol(n.parent)
          : ts.isExportSpecifier(n.parent)
            ? checker.getExportSpecifierLocalTargetSymbol(n.parent)
            : undefined) ?? checker.getSymbolAtLocation(n)
      if (ref && !typeOnly) {
        const target = resolveAlias(ref)
        if (target) {
          valueUsed.add(target)
          const moduleFile = target.declarations?.find(ts.isSourceFile)
          if (moduleFile && sdkIndex(moduleFile)) markNamespaceUse(n, moduleFile)
        }
      }
    }
    if (
      !typeOnly &&
      ts.isExportDeclaration(n) &&
      n.moduleSpecifier &&
      (!n.exportClause || ts.isNamespaceExport(n.exportClause))
    ) {
      const target = moduleTarget(n.moduleSpecifier, n.getSourceFile())
      if (target && sdkIndex(target)) markAllBarrelExports(target)
    }
    if (!typeOnly && realm === "client") {
      if (ts.isPropertyAccessExpression(n) && n.name.text === "raw" && expressionHasUiRaw(n.expression))
        rawUsed = true
      else if (
        ts.isElementAccessExpression(n) &&
        expressionHasUiRaw(n.expression) &&
        keyMayBeRaw(n.argumentExpression)
      )
        rawUsed = true
      else if (ts.isBindingElement(n) && bindingKeyMayBeRaw(n) && bindingSourceHasUiRaw(n.parent))
        rawUsed = true
    }
    ts.forEachChild(n, (child) => collectValue(child, typeOnly))
  }
  // Scan only files reachable from the entry through runtime imports, mirroring
  // what `visit` will stage for this realm.
  const reachable = new Set<ts.SourceFile>()
  const reachableFiles: ts.SourceFile[] = []
  const queue: ts.SourceFile[] = []
  if (!opposite(scope(root), realm)) queue.push(root)
  while (queue.length) {
    const file = queue.shift()!
    if (reachable.has(file)) continue
    reachable.add(file)
    if (program.isSourceFileDefaultLibrary(file) || file.isDeclarationFile || sdkFile(file.fileName)) continue
    if (!owner(file.fileName, projects) || opposite(scope(file), realm)) continue
    reachableFiles.push(file)
    const enqueue = (target: ts.SourceFile | undefined) => {
      if (
        !target ||
        reachable.has(target) ||
        program.isSourceFileDefaultLibrary(target) ||
        target.isDeclarationFile ||
        sdkFile(target.fileName) ||
        opposite(scope(target), realm)
      )
        return
      queue.push(target)
    }
    for (const statement of file.statements) {
      if (ts.isImportDeclaration(statement)) {
        const clause = statement.importClause
        if (clause?.isTypeOnly) continue
        const bindings = clause?.namedBindings
        if (
          bindings &&
          ts.isNamedImports(bindings) &&
          !clause?.name &&
          bindings.elements.length > 0 &&
          bindings.elements.every((element) => element.isTypeOnly)
        )
          continue
        enqueue(moduleTarget(statement.moduleSpecifier, file))
      } else if (ts.isExportDeclaration(statement)) {
        if (statement.isTypeOnly || !statement.moduleSpecifier) continue
        const clause = statement.exportClause
        if (
          clause &&
          ts.isNamedExports(clause) &&
          clause.elements.length > 0 &&
          clause.elements.every((element) => element.isTypeOnly)
        )
          continue
        enqueue(moduleTarget(statement.moduleSpecifier, file))
      }
    }
  }
  // Follow simple alias assignments before collecting uses so a later raw
  // access through `let u: any; u = ui` still sees the Ui-derived value.
  const collectAliases = (n: ts.Node) => {
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(n.left) &&
      expressionHasUiRaw(n.right)
    ) {
      const symbol = checker.getSymbolAtLocation(n.left)
      if (symbol) uiRawAliases.add(symbol)
    }
    ts.forEachChild(n, collectAliases)
  }
  for (let pass = 0; pass < 2; pass++) for (const file of reachableFiles) collectAliases(file)
  for (const file of reachableFiles) collectValue(file)

  return { sdkIndex, barrelExports, valueUsed, rawUsed }
}
