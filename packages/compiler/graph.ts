import ts from "typescript"
import path from "node:path"
import fs from "node:fs"
import { packages, config, sdk, sdkName, sdkFile } from "./project.ts"
export { packages, config, configure } from "./project.ts"
import type { Project } from "../package-manager/index.ts"
import { decorators, fail, symbol, owner, opposite, realmResolver, type Realm } from "./realms.ts"
import { applySourceEdits, type SourceEdit, type SourceEditMap } from "./source-edits.ts"
import { erased, dynamicReference, nameOnlyPosition } from "./syntax.ts"
import { hookValidator } from "./hook-analysis.ts"
import { uiLowering } from "./ui-lowering.ts"
import { collectSdkUsage } from "./sdk-usage.ts"
export { inspectType, type TypeInspection } from "./inspect.ts"
import { analyzeUi, failUi } from "./ui-analysis.ts"
import { analyzeEntities } from "./entity-analysis.ts"
import { sdkSemantics } from "./sdk-semantics.ts"
export { decorators, fail, symbol, type Realm } from "./realms.ts"
import {
  registration,
  type EntityRegistration,
  type PanelRegistration,
  type SurfaceRegistration,
} from "./registration.ts"

export function diagnostics(errors: readonly ts.Diagnostic[]) {
  const bad = errors.filter((e) => e.category === ts.DiagnosticCategory.Error)
  if (bad.length)
    throw Error(
      ts.formatDiagnostics(bad, {
        getCanonicalFileName: (f) => f,
        getCurrentDirectory: () => process.cwd(),
        getNewLine: () => "\n",
      }),
    )
}
export interface CompilerWarning {
  file: string
  line: number
  column: number
  code: string
  message: string
}
export function analyze(p: Project, options: { release?: boolean } = {}) {
  const { projects, json } = config(p)
  const warnings: CompilerWarning[] = []
  const seenWarnings = new Set<string>()
  function warn(n: ts.Node, code: string, message: string) {
    const file = n.getSourceFile(),
      loc = file.getLineAndCharacterOfPosition(n.getStart())
    const warning = { file: file.fileName, line: loc.line + 1, column: loc.character + 1, code, message }
    const key = [warning.file, warning.line, warning.column, warning.code, warning.message].join("\0")
    if (seenWarnings.has(key)) return
    seenWarnings.add(key)
    warnings.push(warning)
  }
  const parsed = ts.parseJsonConfigFileContent(json, ts.sys, p.dir)
  diagnostics(parsed.errors)
  const compilerOptions = {
    ...parsed.options,
    noEmit: false,
    // Declarations are captured per file in memory. There is no shared output
    // tree, and the SDK and project can live on different Windows drives.
    declaration: true,
    emitDeclarationOnly: true,
  }
  let program = ts.createProgram(parsed.fileNames, compilerOptions)
  // TypeScript treats sources resolved through node_modules as external
  // libraries and silently skips declaration emit for them. Installed Weld
  // ships SDK TS sources (not pre-generated declarations): promote only
  // reachable, authorized SDK/project source modules to explicit roots.
  // Never broaden this to arbitrary npm dependencies or unused SDK entries.
  const externalRoots = program
    .getSourceFiles()
    .filter(
      (file) =>
        !file.isDeclarationFile &&
        program.isSourceFileFromExternalLibrary(file) &&
        (sdkFile(file.fileName) || owner(file.fileName, projects)),
    )
    .map((file) => file.fileName)
  if (externalRoots.length)
    program = ts.createProgram([...new Set([...parsed.fileNames, ...externalRoots])], compilerOptions)
  const checker = program.getTypeChecker()
  const validateHook = hookValidator(program, p, warn)
  const { scope } = realmResolver(checker, projects)
  const nativeFile = path.join(packages, "core/native.d.ts")
  const { uiMeta, panelDefs, surfaceDefs, colorCall } = analyzeUi({
    program,
    checker,
    projects,
    scope,
    warn,
    nativeFile,
  })
  diagnostics(ts.getPreEmitDiagnostics(program))
  const entityDefs = analyzeEntities(program, checker, projects, scope)
  const entitySeen: { server: Set<ts.ClassDeclaration>; client: Set<ts.ClassDeclaration> } = {
    server: new Set(),
    client: new Set(),
  }
  const { restriction, hasSdkMetadata, isNativeMethod, guardIndirect, guardErasure } = sdkSemantics(
    program,
    checker,
    scope,
    nativeFile,
  )
  const { forFile, multiArgSetters, panelCallKind, vguiCreateCall } = uiLowering(
    checker,
    restriction,
    colorCall,
  )
  function split(realm: "server" | "client") {
    const files = new Map<string, string>(),
      names = new Map<ts.SourceFile, string>()
    const classes = new Map<ts.ClassDeclaration, string>()
    const realmEntities = new Map<ts.ClassDeclaration, EntityRegistration>()
    const realmPanels = new Map<ts.ClassDeclaration, PanelRegistration>()
    const realmSurfaces = new Map<ts.ClassDeclaration, SurfaceRegistration>()
    const sources: Record<string, string> = {}
    const sourceEdits: Record<string, SourceEditMap> = {}
    const types = new Map<ts.SourceFile, string>()
    const root = program.getSourceFile(p.entry)!
    const { sdkIndex, barrelExports, valueUsed, rawUsed } = collectSdkUsage(
      program,
      root,
      projects,
      scope,
      realm,
      parsed.options,
    )
    function declare(f: ts.SourceFile): string {
      if (types.has(f)) return types.get(f)!
      const id = "t" + types.size
      types.set(f, id)
      let content = f.isDeclarationFile ? f.text : ""
      if (!content)
        program.emit(
          f,
          (_file, text) => {
            content = text
          },
          undefined,
          true,
        )
      if (!content) fail(f, "Cannot generate dependency types")
      // Rewrite real module specifier literals only. A textual regex would also
      // rewrite examples inside JSDoc comments in declaration files.
      const sf = ts.createSourceFile(id + ".d.ts", content, ts.ScriptTarget.Latest, true)
      const specifiers: ts.StringLiteralLike[] = []
      const collect = (n: ts.Node) => {
        if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) {
          if (n.moduleSpecifier && ts.isStringLiteralLike(n.moduleSpecifier))
            specifiers.push(n.moduleSpecifier)
        } else if (ts.isImportEqualsDeclaration(n) && ts.isExternalModuleReference(n.moduleReference)) {
          const expression = n.moduleReference.expression
          if (expression && ts.isStringLiteralLike(expression)) specifiers.push(expression)
        } else if (ts.isImportTypeNode(n)) {
          const argument = n.argument
          if (ts.isLiteralTypeNode(argument) && ts.isStringLiteralLike(argument.literal))
            specifiers.push(argument.literal)
        }
        ts.forEachChild(n, collect)
      }
      collect(sf)
      const edits: SourceEdit[] = []
      for (const specifier of specifiers) {
        const dep = ts.resolveModuleName(specifier.text, f.fileName, parsed.options, ts.sys).resolvedModule
        const src = dep && program.getSourceFile(dep.resolvedFileName)
        if (!src) continue
        edits.push({
          start: specifier.getStart(sf),
          end: specifier.getEnd(),
          value: JSON.stringify("./" + declare(src)),
        })
      }
      content = applySourceEdits(content, edits).text
      files.set(id + ".d.ts", content)
      return id
    }
    function visit(f: ts.SourceFile): string {
      if (names.has(f)) return names.get(f)!
      const id = "m" + names.size
      names.set(f, id)
      const project = owner(f.fileName, projects)
      const internal = sdkFile(f.fileName)
      if (!internal && !project) fail(f, "Source outside declared packages")
      const requireSdk = (node: ts.Node, target: ts.SourceFile) => {
        if (internal || !project?.strictSdkDependencies) return
        const name = sdkName(target.fileName)
        if (name && !project.sdkDependencies?.includes(name))
          fail(node, "Declare a direct SDK dependency on weld-" + name + " (weld add weld-" + name + ")")
      }
      sources[id] = f.fileName
      const edits: SourceEdit[] = []
      function replace(n: ts.Node, value = "") {
        const original = n.getText()
        edits.push({
          start: n.getStart(),
          end: n.getEnd(),
          value: value + "\n".repeat(original.split("\n").length - 1),
        })
      }
      const { hoistedColors, hoistColor, lowerPanelCall } = forFile(f, internal)
      // SDK modules have no top-level external side effects. Keep explicit
      // side-effect imports and never prune user packages based on usage.
      const used = new Set<ts.Symbol>(),
        referenced = new Set<ts.Symbol>()
      function references(n: ts.Node, typeOnly = false) {
        if (ts.isImportDeclaration(n) || ts.isDecorator(n) || opposite(scope(n), realm)) return
        typeOnly ||= erased(n)
        if (ts.isIdentifier(n)) {
          const ref = ts.isShorthandPropertyAssignment(n.parent)
            ? checker.getShorthandAssignmentValueSymbol(n.parent)
            : ts.isExportSpecifier(n.parent)
              ? checker.getExportSpecifierLocalTargetSymbol(n.parent)
              : checker.getSymbolAtLocation(n)
          if (ref) {
            referenced.add(ref)
            if (!typeOnly) used.add(ref)
          }
        }
        ts.forEachChild(n, (child) => references(child, typeOnly))
      }
      if (!internal) references(f)
      function unusedSdk(c: ts.ImportClause, refs: Set<ts.Symbol>) {
        const bindings = c.namedBindings
        const local = bindings
          ? ts.isNamespaceImport(bindings)
            ? [bindings.name]
            : bindings.elements.map((e) => e.name)
          : []
        if (c.name) local.push(c.name)
        return local.length > 0 && local.every((name) => !refs.has(checker.getSymbolAtLocation(name)!))
      }
      function walk(n: ts.Node) {
        if (ts.isDecorator(n)) {
          replace(n)
          return
        }
        // SDK index barrels re-export their slices. Keep value re-exports only
        // for symbols used in this realm; the rest stay available for type
        // checking as `export type` without staging their runtime module.
        if (
          internal &&
          sdkIndex(f) &&
          ts.isExportDeclaration(n) &&
          n.moduleSpecifier &&
          n.exportClause &&
          ts.isNamedExports(n.exportClause)
        ) {
          const exportsMap = barrelExports(f)
          const groups = new Map<string, { target: ts.SourceFile; value: boolean; specs: string[] }>()
          for (const element of n.exportClause.elements) {
            const name = element.name.text
            const info = exportsMap.get(name)
            const value = !n.isTypeOnly && !element.isTypeOnly && (!info || valueUsed.has(info.symbol))
            const target =
              info?.target ??
              checker.getSymbolAtLocation(n.moduleSpecifier)?.declarations?.find(ts.isSourceFile)
            if (!target) {
              replace(n)
              continue
            }
            const key = (value ? "v:" : "t:") + target.fileName
            const spec =
              (element.propertyName ? element.propertyName.getText(f) + " as " : "") + element.name.getText(f)
            const group = groups.get(key) ?? { target, value, specs: [] }
            group.specs.push(spec)
            groups.set(key, group)
          }
          const lines: string[] = []
          for (const group of groups.values()) {
            const id = group.value ? visit(group.target) : (names.get(group.target) ?? declare(group.target))
            lines.push(
              "export " +
                (group.value ? "" : "type ") +
                "{ " +
                group.specs.join(", ") +
                ' } from "./' +
                id +
                '"',
            )
          }
          replace(n, lines.join("\n"))
          return
        }
        if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) {
          const spec = n.moduleSpecifier
          if (!spec) return
          const clause = ts.isImportDeclaration(n) ? n.importClause : undefined
          const list = ts.isExportDeclaration(n) ? n.exportClause : clause?.namedBindings
          const allTypes =
            list &&
            (ts.isNamedImports(list) || ts.isNamedExports(list)) &&
            !clause?.name &&
            list.elements.length > 0 &&
            list.elements.every((e) => e.isTypeOnly)
          const typeOnly = allTypes || (ts.isImportDeclaration(n) ? clause?.isTypeOnly : n.isTypeOnly)
          const target = checker.getSymbolAtLocation(spec)?.declarations?.find(ts.isSourceFile)
          if (!target) fail(spec, "Import must resolve to a Weld source file")
          requireSdk(spec, target)
          const dep = owner(target.fileName, projects)
          if (project && dep && project !== dep && !Object.values(project.dependencies).includes(dep))
            fail(spec, "Declare a direct dependency on " + dep.name)
          const sdkImport = !internal && clause && sdkFile(target.fileName)
          if (sdkImport && unusedSdk(clause, referenced)) {
            replace(n)
            return
          }
          if (typeOnly || (sdkImport && unusedSdk(clause, used))) {
            replace(spec, JSON.stringify("./" + (names.get(target) ?? declare(target))))
            return
          }
          if (dep && dep !== project && dep.type !== "library")
            fail(spec, "Only libraries can be bundled. Use import type and @Inject for plugins")
          const targetRealm = scope(target)
          if (opposite(targetRealm, realm)) {
            if (ts.isImportDeclaration(n) && !n.importClause && scope(f) === "shared") {
              warn(
                n,
                "W-SIDE-EFFECT-DROPPED",
                "Side-effect import " +
                  spec.getText() +
                  " (" +
                  target.fileName +
                  ") was dropped from the " +
                  realm +
                  " bundle because the module is " +
                  targetRealm +
                  "-only",
              )
              replace(n)
              return
            }
            fail(spec, "Forbidden " + realm + " import of " + targetRealm + " code; use import type")
          }
          replace(spec, JSON.stringify("./" + visit(target)))
          return
        }
        if (ts.isImportTypeNode(n)) {
          const arg = n.argument
          if (!ts.isLiteralTypeNode(arg) || !ts.isStringLiteral(arg.literal))
            fail(n, "Import type must reference a module")
          const spec = arg.literal
          const resolved = ts.resolveModuleName(spec.text, f.fileName, parsed.options, ts.sys).resolvedModule
          const target = resolved && program.getSourceFile(resolved.resolvedFileName)
          if (!target) fail(spec, "Import type must resolve to a Weld source file")
          requireSdk(spec, target)
          const dep = owner(target.fileName, projects)
          if (project && dep && project !== dep && !Object.values(project.dependencies).includes(dep))
            fail(spec, "Declare a direct dependency on " + dep.name)
          replace(spec, JSON.stringify("./" + (names.get(target) ?? declare(target))))
          return
        }
        if (ts.isModuleDeclaration(n) && ts.isStringLiteral(n.name)) {
          const spec = n.name
          const resolved = ts.resolveModuleName(spec.text, f.fileName, parsed.options, ts.sys).resolvedModule
          const target = resolved && program.getSourceFile(resolved.resolvedFileName)
          if (target) {
            requireSdk(spec, target)
            replace(spec, JSON.stringify("./" + (names.get(target) ?? declare(target))))
            return
          }
        }
        if (!internal) {
          if (erased(n)) return
          const side = scope(n)
          if (opposite(side, realm)) {
            replace(n)
            return
          }
          guardIndirect(n, side)
          if (ts.isIdentifier(n) || ts.isPropertyAccessExpression(n) || n.kind === ts.SyntaxKind.ThisKeyword)
            guardErasure(n as ts.Expression, side)
          if (
            ts.isBinaryExpression(n) &&
            n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
            ts.isPropertyAccessExpression(n.left)
          ) {
            const ps = checker.getSymbolAtLocation(n.left.name)
            const prop = ps ? restriction(ps).prop : undefined
            if (prop) {
              if (side !== "client")
                failUi(n, "E-UI-REALM", "Panel property lowering requires a client-realm context")
              const nameStart = n.left.name.getStart(f),
                nameEnd = n.left.name.getEnd()
              if (prop.kind === "callback") {
                edits.push({ start: nameStart, end: nameEnd, value: prop.text })
              } else {
                const multi = multiArgSetters.has(prop.text)
                if (multi) {
                  if (!ts.isArrayLiteralExpression(n.right))
                    failUi(
                      n.right,
                      "E-UI-ARG-LITERAL",
                      "Panel property " + JSON.stringify(prop.text) + " expects a literal tuple",
                    )
                  const arity = prop.text === "SetSize" || prop.text === "SetPos" ? 2 : 4
                  if (
                    n.right.elements.length !== arity ||
                    n.right.elements.some((e) => ts.isSpreadElement(e))
                  )
                    failUi(
                      n.right,
                      "E-UI-ARG-LITERAL",
                      "Panel property " + JSON.stringify(prop.text) + " expects " + arity + " literal values",
                    )
                  edits.push({ start: nameStart, end: nameEnd, value: prop.text + "(" })
                  edits.push({ start: n.operatorToken.getStart(f), end: n.operatorToken.getEnd(), value: "" })
                  edits.push({ start: n.right.getStart(f), end: n.right.getStart(f) + 1, value: "" })
                  edits.push({ start: n.right.getEnd() - 1, end: n.right.getEnd(), value: "" })
                  edits.push({ start: n.getEnd(), end: n.getEnd(), value: ")" })
                } else {
                  edits.push({ start: nameStart, end: nameEnd, value: prop.text + "(" })
                  edits.push({ start: n.operatorToken.getStart(f), end: n.operatorToken.getEnd(), value: "" })
                  edits.push({ start: n.getEnd(), end: n.getEnd(), value: ")" })
                }
              }
            }
          }
          if (ts.isCallExpression(n)) {
            const kind = panelCallKind(n)
            if (kind) {
              const lowered = lowerPanelCall(n, kind, side)
              replace(n, n.parent && ts.isExpressionStatement(n.parent) ? ";" + lowered + ";" : lowered)
              return
            }
            if (
              vguiCreateCall(n) &&
              (n.arguments.length < 2 ||
                (ts.isIdentifier(n.arguments[1]) && n.arguments[1].text === "undefined"))
            )
              warn(
                n,
                "W-PANEL-UNTRACKED",
                "Root vgui.Create(...) is not tracked for addon cleanup; use Ui.create/Ui.open or pass a parent",
              )
            const hoisted = hoistColor(n)
            if (hoisted) replace(n, hoisted)
          }
          validateHook(n, side)
          if (
            (ts.isAsExpression(n) || ts.isTypeAssertionExpression(n)) &&
            (n.type.kind === ts.SyntaxKind.AnyKeyword || n.type.kind === ts.SyntaxKind.UnknownKeyword)
          ) {
            const source = checker.getTypeAtLocation(n.expression)
            if (hasSdkMetadata(source))
              warn(
                n,
                "W-ANY-CAST",
                "Explicit " +
                  n.type.getText() +
                  " cast erases SDK realm/alias metadata for " +
                  checker.typeToString(source),
              )
          }
          if (ts.isClassDeclaration(n)) {
            const ds = decorators(n, checker)
            if (ds.has("Addon") || ds.has("Gamemode") || ds.has("Service")) classes.set(n, id)
            const meta = entityDefs.get(n)
            if (meta) realmEntities.set(n, { moduleId: id, ...meta })
            const panel = panelDefs.get(n)
            if (panel)
              realmPanels.set(n, {
                moduleId: id,
                name: n.name!.text,
                base: panel.base,
                fonts: uiMeta.get(n)?.fonts ?? [],
              })
            const surface = surfaceDefs.get(n)
            if (surface)
              realmSurfaces.set(n, {
                moduleId: id,
                name: n.name!.text,
                ...surface,
                fonts: uiMeta.get(n)?.fonts ?? [],
              })
          }
          if (ts.isIfStatement(n) && side === "shared") {
            let condition = n.expression
            while (ts.isParenthesizedExpression(condition)) condition = condition.expression
            if (
              ts.isPrefixUnaryExpression(condition) &&
              condition.operator === ts.SyntaxKind.ExclamationToken
            )
              condition = condition.operand
            if (ts.isIdentifier(condition) && (condition.text === "SERVER" || condition.text === "CLIENT"))
              warn(
                n,
                "W-REALM-GUARD",
                "Runtime " +
                  condition.text +
                  " guard in shared code does not remove code from either bundle; use @Client/@Server methods or files for physical realm separation",
              )
          }
          if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword)
            fail(n, "Dynamic loading is unsupported")
          if (ts.isIdentifier(n) && !nameOnlyPosition(n)) {
            if (dynamicReference(n, checker)) fail(n, "Dynamic loading is unsupported")
            const s = symbol(checker, n)
            const d = s?.valueDeclaration
            if (d) {
              const { origin, alias } = restriction(s!)
              if (opposite(origin, side))
                fail(n, "Forbidden " + side + " access to " + origin + " member " + n.text)
              if (alias) {
                if (!ts.isPropertyAccessExpression(n.parent) || n.parent.name !== n)
                  fail(n, "SDK aliases require direct property access")
                const call = ts.isCallExpression(n.parent.parent) && n.parent.parent.expression === n.parent
                if (alias.name === "weldCall" && !call) fail(n, "SDK aliases require direct property access")
                const written = alias.name === "weldGet" || (alias.name === "weldAccessor" && !call)
                replace(n, alias.text + (written ? "()" : ""))
              }
              if (
                ts.isPropertyAccessExpression(n.parent) &&
                n.parent.name === n &&
                !(ts.isCallExpression(n.parent.parent) && n.parent.parent.expression === n.parent) &&
                // Overriding a callback (`button.DoClick = ...`) writes the member; it is not read as a value.
                !(
                  ts.isBinaryExpression(n.parent.parent) &&
                  n.parent.parent.left === n.parent &&
                  n.parent.parent.operatorToken.kind === ts.SyntaxKind.EqualsToken
                ) &&
                isNativeMethod(s)
              )
                warn(
                  n,
                  "W-METHOD-VALUE",
                  "SDK method " +
                    n.text +
                    " is used as a value; call " +
                    n.text +
                    "(...) or use a callable accessor property",
                )
            }
          }
        }
        ts.forEachChild(n, walk)
      }
      walk(f)
      if (hoistedColors.size) {
        const declarations: string[] = []
        for (const [text, name] of hoistedColors) declarations.push("const " + name + " = " + text)
        const imports = f.statements.filter(ts.isImportDeclaration)
        const at = imports.length ? imports[imports.length - 1].getEnd() : 0
        edits.push({ start: at, end: at, value: (at ? "\n" : "") + declarations.join("\n") + "\n" })
      }
      const reference = /^\/\/\/ <reference path="\.\/native.d.ts" \/>/.exec(f.text)
      if (reference) edits.push({ start: 0, end: reference[0].length, value: "" })
      edits.push({ start: f.text.length, end: f.text.length, value: "\nexport {}\n" })
      const staged = applySourceEdits(f.text, edits)
      files.set(id + ".ts", staged.text)
      if (staged.map) sourceEdits[id] = staged.map
      return id
    }
    if (!opposite(scope(root), realm)) visit(root)
    const coreFile = program.getSourceFile(sdk("core"))!
    const core = names.get(coreFile) ?? declare(coreFile)
    files.set(
      "native.d.ts",
      fs
        .readFileSync(path.join(packages, "core/native.d.ts"), "utf8")
        .replaceAll('"./index"', '"./' + core + '"'),
    )
    for (const c of realmEntities.keys()) entitySeen[realm].add(c)
    const reg = registration(classes, checker, (n) => !opposite(scope(n), realm), {
      realm,
      realmOf: scope,
      warn,
      entities: realmEntities,
      ui: uiMeta,
      panels: realmPanels,
      surfaces: realmSurfaces,
      release: !!options.release,
      sdkModule: (name) => visit(program.getSourceFile(sdk(name))!),
    })
    // Ui.raw is usable even when the addon only receives a Ui value through a
    // type annotation. Stage the Draw slice and load it for its shared binder
    // side effect whenever client code mentions `raw`.
    let rawImport = ""
    if (rawUsed && realm === "client") {
      const drawFile = program.getSourceFile(path.join(packages, "drawing", "draw.ts"))
      if (drawFile) rawImport = 'import "./' + visit(drawFile) + '"\n'
    }
    files.set("main.ts", rawImport + (names.has(root) ? 'import "./m0"\n' : "") + reg.entry + "\nexport {}\n")
    const typeSources: Record<string, string> = {}
    for (const [file, id] of types) typeSources[id] = file.fileName
    // Runtime sections this bundle actually references. A bundle with no
    // registered class needs neither `construct` nor the DI registry; a bundle
    // with no external injection needs neither the ABI scheduler nor `di`.
    const sections: string[] = []
    if (reg.classes) sections.push("construct")
    if (reg.deferred || reg.provides !== "{}" || reg.instantiated) sections.push("di")
    if (reg.deferred || reg.requirements !== "{}" || reg.optionals !== "{}" || reg.provides !== "{}")
      sections.push("scheduler")
    return { files, sources, sourceEdits, ...reg, types: typeSources, sections }
  }
  const server = split("server"),
    client = split("client")
  for (const c of entityDefs.keys()) {
    if (!entitySeen.server.has(c) || !entitySeen.client.has(c))
      fail(
        c,
        c.getSourceFile().fileName + ": SENT/SWEP class must be reachable from the entry in both realms",
      )
  }
  return { server, client, warnings }
}
