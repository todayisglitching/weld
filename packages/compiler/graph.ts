import ts from "typescript"
import path from "node:path"
import fs from "node:fs"
import { packages, config, sdk, sdkName, sdkFile } from "./project.ts"
export { packages, config, configure } from "./project.ts"
import type { Project } from "../package-manager/index.ts"
import {
  registration,
  type EntityRegistration,
  type UiClassMeta,
  type PanelRegistration,
  type SurfaceRegistration,
} from "./registration.ts"

// Decorators are compiler directives. A decorator is accepted only when its
// declaration comes from one of these SDK packages and is listed here; other
// functions exported by the same package are not decorators. Future SDKs (for
// example a UI/Derma package) add their package and decorator names here.
const decoratorSdks: Record<string, Set<string>> = {
  core: new Set([
    "Sent",
    "Swep",
    "Addon",
    "Gamemode",
    "Service",
    "Hook",
    "GameMethod",
    "Command",
    "Server",
    "Client",
    "Shared",
    "Inject",
    "Optional",
  ]),
  drawing: new Set(["Font", "HudPaint", "HideHud"]),
  ui: new Set(["Panel", "Surface3D"]),
}
// Friendly @HideHud names map to the engine HUD element names accepted by
// HUDShouldDraw. Keep this in sync with HudElement in packages/drawing.
const hudElementNames: Record<string, string> = {
  health: "CHudHealth",
  armor: "CHudBattery",
  ammo: "CHudAmmo",
  secondary_ammo: "CHudSecondaryAmmo",
  crosshair: "CHudCrosshair",
  chat: "CHudChat",
  weapon: "CHudWeapon",
  weapon_selection: "CHudWeaponSelection",
  suit: "CHudSuitPower",
  damage: "CHudDamageIndicator",
  history: "CHudHistoryResource",
  death_notice: "CHudDeathNotice",
  menu: "CHudMenu",
  zoom: "CHudZoom",
  vehicle: "CHudVehicle",
  squad: "CHudSquadStatus",
  geiger: "CHudGeiger",
  quickinfo: "CHUDQuickInfo",
  netgraph: "NetGraph",
  fps: "CFPSPanel",
  voice: "CHudVoiceStatus",
  voice_self: "CHudVoiceSelfStatus",
}
const panelBaseNames = new Set([
  "Panel",
  "EditablePanel",
  "DPanel",
  "DFrame",
  "DLabel",
  "DButton",
  "DTextEntry",
  "DScrollPanel",
  "DListView",
  "DComboBox",
  "DCheckBox",
  "DNumSlider",
  "DImage",
  "DProgress",
  "DPropertySheet",
  "DModelPanel",
  "DHTML",
])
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
export type Realm = "server" | "client" | "shared"
export function fail(n: ts.Node, reason: string): never {
  const f = n.getSourceFile(),
    loc = f.getLineAndCharacterOfPosition(n.getStart())
  throw Error(f.fileName + "(" + (loc.line + 1) + "," + (loc.character + 1) + "): " + reason)
}
export function symbol(checker: ts.TypeChecker, n: ts.Node) {
  const s = checker.getSymbolAtLocation(n)
  return s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s
}
export function decorators(node: ts.Node, checker: ts.TypeChecker) {
  const result = new Map<string, ts.CallExpression>()
  for (const d of ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : []) {
    const call = d.expression
    if (!ts.isCallExpression(call)) fail(d, "Use a Weld decorator factory")
    const s = symbol(checker, call.expression)
    const sdkPackage = s?.valueDeclaration ? sdkName(s.valueDeclaration.getSourceFile().fileName) : undefined
    const allowed = sdkPackage && decoratorSdks[sdkPackage]
    if (!s || !allowed || !allowed.has(s.name)) fail(d, "Unsupported decorator")
    if (result.has(s.name)) fail(d, "Duplicate decorator " + s.name)
    result.set(s.name, call)
  }
  return result
}
interface EntityMeta {
  kind: "sent" | "swep"
  name: string
  base: string
  type?: string
}
// SENT/SWEP decorator options are compile-time literals. Keeping them literal
// avoids hidden runtime configuration and lets the class name be validated.
function entityOptions(call: ts.CallExpression, kind: "sent" | "swep"): EntityMeta {
  const arg = call.arguments[0]
  if (!arg || !ts.isObjectLiteralExpression(arg)) fail(call, "Expected an inline " + kind + " options object")
  const values = new Map<string, string>()
  for (const p of arg.properties) {
    if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)))
      fail(p, "Expected a literal option")
    const key = p.name.text
    if (values.has(key)) fail(p, "Duplicate option " + key)
    if (!ts.isStringLiteral(p.initializer)) fail(p, "Expected a literal string for " + key)
    values.set(key, p.initializer.text)
  }
  const allowed = kind === "sent" ? ["name", "base", "type"] : ["name", "base"]
  for (const key of values.keys()) if (!allowed.includes(key)) fail(call, "Unknown option " + key)
  const name = values.get("name")
  if (!name) fail(call, "Missing name option")
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) fail(call, "Invalid engine class name " + name)
  if (kind === "swep" && !name.startsWith("weapon_")) fail(call, "SWEP class names must start with weapon_")
  const base = values.get("base") ?? (kind === "sent" ? "base_gmodentity" : "weapon_base")
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(base)) fail(call, "Invalid base class name " + base)
  let type: string | undefined
  if (kind === "sent") {
    type = values.get("type") ?? "anim"
    if (!["anim", "point", "brush"].includes(type)) fail(call, "SENT type must be anim, point or brush")
  }
  return { kind, name, base, type }
}

function owner(file: string, projects: Map<string, Project>) {
  return [...projects.values()]
    .filter((p) => {
      // TypeScript uses "/" even when the package manager returns Windows paths.
      const relative = path.relative(p.dir, file)
      return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep)
    })
    .sort((a, b) => b.dir.length - a.dir.length)[0]
}
function fileRealm(f: ts.SourceFile, projects: Map<string, Project>): Realm {
  const dir = owner(f.fileName, projects)?.dir
  if (!dir) return "shared"
  const parts = path.relative(dir, f.fileName).split(path.sep)
  const ext = parts.pop()?.match(/\.(client|server|shared)\.ts$/)?.[1]
  const sides = new Set(
    [...parts.filter((x) => ["client", "server", "shared"].includes(x)), ext].filter(Boolean),
  )
  if (sides.size > 1) fail(f, "Conflicting file realms")
  return ([...sides][0] as Realm) || "shared"
}
const isSdkFile = (file: string) => sdkFile(file)

// An extends expression uses a runtime constructor. Other type references are erased.
function erased(n: ts.Node) {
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
// HookMap members carry @client/@server/@menu JSDoc tags. Reading the merged
// interface also honours user declaration merging for custom hooks. A hook is
// menu-only only when it has @menu without @client/@server; hooks such as
// CloseDermaMenus are both client and menu state hooks and remain usable.
function hookRealms(program: ts.Program) {
  const flags = new Map<string, { client: boolean; server: boolean; menu: boolean }>()
  const scan = (node: ts.Node) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === "HookMap") {
      for (const member of node.members) {
        if (!member.name || !ts.isIdentifier(member.name)) continue
        const name = member.name.text
        const state = flags.get(name) ?? { client: false, server: false, menu: false }
        for (const tag of ts.getJSDocTags(member)) {
          if (tag.tagName.text === "client") state.client = true
          else if (tag.tagName.text === "server") state.server = true
          else if (tag.tagName.text === "menu") state.menu = true
        }
        flags.set(name, state)
      }
    }
    if (ts.isModuleDeclaration(node) && node.body && ts.isModuleBlock(node.body))
      for (const child of node.body.statements) scan(child)
  }
  for (const file of program.getSourceFiles()) for (const stmt of file.statements) scan(stmt)
  const client = new Set<string>(),
    server = new Set<string>(),
    menu = new Set<string>()
  for (const [name, state] of flags) {
    if (state.client) client.add(name)
    if (state.server) server.add(name)
    if (state.menu && !state.client && !state.server) menu.add(name)
  }
  return { clientHooks: client, serverHooks: server, menuHooks: menu }
}
// Identifiers that only declare or name a member are not value references.
// Property access names remain value/alias references and are not skipped.
function nameOnlyPosition(n: ts.Identifier) {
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
function dynamicReference(n: ts.Identifier, checker: ts.TypeChecker) {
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
function opposite(a: Realm, b: Realm) {
  return a !== "shared" && a !== b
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
  const { clientHooks, serverHooks, menuHooks } = hookRealms(program)
  const scopes = new Map<ts.Node, Realm>()
  function scope(n: ts.Node): Realm {
    if (scopes.has(n)) return scopes.get(n)!
    if (ts.isSourceFile(n)) return fileRealm(n, projects)
    const inherited = scope(n.parent)
    const explicit = [...decorators(n, checker).keys()].filter((k) =>
      ["Client", "Server", "Shared"].includes(k),
    )
    const side = explicit[0]?.toLowerCase() as Realm | undefined
    if (explicit.length > 1 || (side && opposite(inherited, side))) fail(n, "Conflicting realm decorators")
    if (side && !ts.isMethodDeclaration(n) && !ts.isClassDeclaration(n))
      fail(n, "Split only classes or methods")
    scopes.set(n, side ?? inherited)
    return side ?? inherited
  }
  // ---- HUD/UI decorators and compile-time lowering ----
  // UI decorators are validated before general TypeScript diagnostics so the
  // dedicated diagnostic codes win over the decorator's structural type error.
  const nativeFile = path.join(packages, "core/native.d.ts")
  const uiMeta = new Map<ts.ClassDeclaration, UiClassMeta>()
  const panelDefs = new Map<ts.ClassDeclaration, { base: string }>()
  const surfaceDefs = new Map<ts.ClassDeclaration, Omit<SurfaceRegistration, "moduleId" | "name" | "fonts">>()
  // W-FONT-COUNT measures distinct @Font(family, size, weight) specs declared
  // by the addon. It is a static lower bound: px() rounding can create more
  // engine fonts per spec when the viewport changes.
  const fontSpecs = new Map<string, ts.Node>()
  function failUi(n: ts.Node, code: string, message: string): never {
    return fail(n, code + ": " + message)
  }
  function rawDecorated(n: ts.Node) {
    return (ts.canHaveDecorators(n) ? (ts.getDecorators(n) ?? []) : []).length > 0
  }
  function numberLiteral(expr: ts.Expression | undefined): number | undefined {
    if (!expr) return undefined
    if (ts.isParenthesizedExpression(expr)) return numberLiteral(expr.expression)
    if (ts.isNumericLiteral(expr)) return Number(expr.text)
    if (ts.isPrefixUnaryExpression(expr) && expr.operator === ts.SyntaxKind.MinusToken) {
      const value = numberLiteral(expr.operand)
      return value === undefined ? undefined : -value
    }
    return undefined
  }
  function colorCallKind(n: ts.CallExpression): "rgb" | "rgba" | undefined {
    const s = symbol(checker, n.expression)
    if (!s || !s.valueDeclaration || !sdkFile(s.valueDeclaration.getSourceFile().fileName, "drawing"))
      return undefined
    return s.name === "rgb" || s.name === "rgba" ? s.name : undefined
  }
  function validHexColor(value: string) {
    return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(value)
  }
  function colorCallInfo(n: ts.CallExpression, kind: "rgb" | "rgba"): { literal: boolean; invalid?: string } {
    const args = n.arguments
    if (kind === "rgb") {
      return { literal: args.length === 3 && args.every((a) => numberLiteral(a) !== undefined) }
    }
    if (args.length === 1 && ts.isStringLiteralLike(args[0])) {
      return validHexColor(args[0].text)
        ? { literal: true }
        : {
            literal: false,
            invalid:
              "Invalid rgba color literal " +
              JSON.stringify(args[0].text) +
              '; expected "#rgb", "#rrggbb" or "#rrggbbaa"',
          }
    }
    return {
      literal: (args.length === 3 || args.length === 4) && args.every((a) => numberLiteral(a) !== undefined),
    }
  }
  function colorCall(n: ts.CallExpression) {
    const kind = colorCallKind(n)
    return kind ? { kind, info: colorCallInfo(n, kind) } : undefined
  }
  function nativeColorCall(n: ts.CallExpression) {
    const s = symbol(checker, n.expression)
    return (
      s?.name === "Color" &&
      !!s.valueDeclaration &&
      path.resolve(s.valueDeclaration.getSourceFile().fileName) === nativeFile
    )
  }
  function classInstanceType(c: ts.ClassDeclaration): ts.Type | undefined {
    const sym = c.name ? checker.getSymbolAtLocation(c.name) : undefined
    return sym ? checker.getDeclaredTypeOfSymbol(sym) : checker.getTypeAtLocation(c)
  }
  function surfaceOptions(call: ts.CallExpression, c: ts.ClassDeclaration) {
    const arg = call.arguments[0]
    if (!arg || !ts.isObjectLiteralExpression(arg))
      failUi(call, "E-UI-ARG-LITERAL", "@Surface3D requires one inline options object")
    const values = new Map<string, ts.Expression>()
    for (const prop of arg.properties) {
      if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)))
        failUi(prop, "E-UI-ARG-LITERAL", "@Surface3D options must be literal key/value pairs")
      const name = prop.name.text
      if (values.has(name))
        failUi(prop, "E-UI-ARG-LITERAL", "Duplicate @Surface3D option " + JSON.stringify(name))
      values.set(name, prop.initializer)
    }
    const allowed = new Set(["pixels", "width", "maxDistance", "face", "ignoreZ", "translucent"])
    for (const key of values.keys())
      if (!allowed.has(key))
        failUi(values.get(key)!, "E-UI-ARG-LITERAL", "Unknown @Surface3D option " + JSON.stringify(key))
    const pixelsExpr = values.get("pixels")
    if (
      !pixelsExpr ||
      !ts.isArrayLiteralExpression(pixelsExpr) ||
      pixelsExpr.elements.length !== 2 ||
      pixelsExpr.elements.some((e) => ts.isSpreadElement(e))
    )
      failUi(
        pixelsExpr ?? arg,
        "E-UI-ARG-LITERAL",
        "@Surface3D pixels must be a literal [width, height] pair",
      )
    const pixelValues = pixelsExpr.elements.map((e) => numberLiteral(e))
    if (pixelValues.some((v) => v === undefined || !(v > 0)))
      failUi(pixelsExpr, "E-UI-ARG-LITERAL", "@Surface3D pixels must be positive numbers")
    const pixels: [number, number] = [pixelValues[0]!, pixelValues[1]!]
    const widthExpr = values.get("width")
    const width = numberLiteral(widthExpr)
    if (width === undefined || !(width > 0))
      failUi(widthExpr ?? arg, "E-UI-ARG-LITERAL", "@Surface3D width must be a positive numeric literal")
    let maxDistance = 600
    if (values.has("maxDistance")) {
      const value = numberLiteral(values.get("maxDistance"))
      if (value === undefined || !(value > 0))
        failUi(
          values.get("maxDistance")!,
          "E-UI-ARG-LITERAL",
          "@Surface3D maxDistance must be a positive numeric literal",
        )
      maxDistance = value
    }
    let face: "world" | "player" = "world"
    if (values.has("face")) {
      const value = values.get("face")!
      if (!ts.isStringLiteralLike(value) || !["world", "player"].includes(value.text))
        failUi(value, "E-UI-ARG-LITERAL", '@Surface3D face must be "world" or "player"')
      face = value.text as "world" | "player"
    }
    let ignoreZ = false
    if (values.has("ignoreZ")) {
      const value = values.get("ignoreZ")!
      if (value.kind === ts.SyntaxKind.TrueKeyword) ignoreZ = true
      else if (value.kind === ts.SyntaxKind.FalseKeyword) ignoreZ = false
      else failUi(value, "E-UI-ARG-LITERAL", "@Surface3D ignoreZ must be a boolean literal")
    }
    let translucent = true
    if (values.has("translucent")) {
      const value = values.get("translucent")!
      if (value.kind === ts.SyntaxKind.TrueKeyword) translucent = true
      else if (value.kind === ts.SyntaxKind.FalseKeyword) translucent = false
      else failUi(value, "E-UI-ARG-LITERAL", "@Surface3D translucent must be a boolean literal")
    }
    const type = classInstanceType(c)
    if (
      !type ||
      !type.getProperty("origin") ||
      !type.getProperty("paint") ||
      (face === "world" && !type.getProperty("angles"))
    )
      failUi(
        c,
        "E-UI-ARG-LITERAL",
        "@Surface3D classes require origin() and paint(ui)" +
          (face === "world" ? ', and angles() for face "world"' : ""),
      )
    return { pixels, width, maxDistance, face, ignoreZ, translucent }
  }

  function scanUiClass(c: ts.ClassDeclaration) {
    let hasUi = false
    let ds: Map<string, ts.CallExpression> | undefined
    if (rawDecorated(c)) {
      ds = decorators(c, checker)
      if (ds.has("HideHud") || ds.has("Font") || ds.has("HudPaint") || ds.has("Panel") || ds.has("Surface3D"))
        hasUi = true
    }
    for (const m of c.members) {
      if (!rawDecorated(m)) continue
      const mds = decorators(m, checker)
      if (mds.has("Font") || mds.has("HudPaint") || mds.has("HideHud")) hasUi = true
    }
    if (!hasUi) return
    ds = ds ?? (rawDecorated(c) ? decorators(c, checker) : new Map<string, ts.CallExpression>())
    const panel = ds.get("Panel")
    const surface = ds.get("Surface3D")
    if (scope(c) !== "client")
      failUi(
        c,
        "E-UI-REALM",
        "UI decorators require a client-realm class; mark it @Client() or move it to a client file",
      )
    if (panel) {
      if (ds.has("Addon") || ds.has("Gamemode") || ds.has("Service"))
        failUi(c, "E-UI-ARG-LITERAL", "A @Panel class cannot also be @Addon, @Gamemode or @Service")
      if (
        !c.name ||
        !c.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
        c.modifiers.some(
          (m) => m.kind === ts.SyntaxKind.DefaultKeyword || m.kind === ts.SyntaxKind.AbstractKeyword,
        )
      )
        failUi(c, "E-PANEL-NAME", "@Panel classes require a concrete named export")
      if (!ts.isSourceFile(c.parent)) failUi(c, "E-PANEL-NAME", "@Panel classes must be top-level exports")
      const ctor = c.members.find(ts.isConstructorDeclaration)
      if (ctor) failUi(ctor, "E-PANEL-CTOR", "@Panel classes cannot have a constructor")
      if (panel.arguments.length !== 1 || !ts.isStringLiteralLike(panel.arguments[0]))
        failUi(panel, "E-UI-ARG-LITERAL", "@Panel requires one literal engine base class name")
      const base = panel.arguments[0].text
      if (!panelBaseNames.has(base))
        failUi(
          panel.arguments[0],
          "E-UI-ARG-LITERAL",
          "Unknown @Panel base " +
            JSON.stringify(base) +
            "; expected one of " +
            [...panelBaseNames].join(", "),
        )
      panelDefs.set(c, { base })
    } else if (surface) {
      if (ds.has("Addon") || ds.has("Gamemode") || ds.has("Service"))
        failUi(c, "E-UI-ARG-LITERAL", "A @Surface3D class cannot also be @Addon, @Gamemode or @Service")
      if (
        !c.name ||
        !c.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
        c.modifiers.some(
          (m) => m.kind === ts.SyntaxKind.DefaultKeyword || m.kind === ts.SyntaxKind.AbstractKeyword,
        )
      )
        failUi(c, "E-PANEL-NAME", "@Surface3D classes require a concrete named export")
      if (!ts.isSourceFile(c.parent))
        failUi(c, "E-PANEL-NAME", "@Surface3D classes must be top-level exports")
      const ctor = c.members.find(ts.isConstructorDeclaration)
      if (ctor && ctor.parameters.length)
        failUi(ctor, "E-UI-ARG-LITERAL", "@Surface3D classes cannot have constructor parameters")
      surfaceDefs.set(c, surfaceOptions(surface, c))
    } else if (!(ds.has("Addon") || ds.has("Gamemode") || ds.has("Service"))) {
      failUi(
        c,
        "E-UI-UNREGISTERED",
        "HUD decorators require the class to be registered with @Addon, @Gamemode or @Service",
      )
    }
    if (ds.has("Font")) failUi(c, "E-UI-ARG-LITERAL", "@Font must decorate a property")
    if (ds.has("HudPaint")) failUi(c, "E-UI-ARG-LITERAL", "@HudPaint must decorate a method")
    const meta: UiClassMeta = { fonts: [], hudPaint: [], hideHud: [] }
    const hide = ds.get("HideHud")
    if ((panel || surface) && hide)
      failUi(hide, "E-UI-ARG-LITERAL", "@HideHud cannot be combined with @Panel or @Surface3D")
    if (hide) {
      const seen = new Set<string>()
      for (const arg of hide.arguments) {
        if (!ts.isStringLiteralLike(arg))
          failUi(arg, "E-UI-ARG-LITERAL", "@HideHud arguments must be string literals")
        const name = arg.text
        const engine = hudElementNames[name]
        if (!engine)
          failUi(
            arg,
            "E-UI-ARG-LITERAL",
            "Unknown HUD element " +
              JSON.stringify(name) +
              "; expected one of " +
              Object.keys(hudElementNames).join(", "),
          )
        if (seen.has(engine))
          failUi(arg, "E-UI-ARG-LITERAL", "Duplicate @HideHud element " + JSON.stringify(name))
        seen.add(engine)
        meta.hideHud.push(engine)
      }
      for (const m of c.members) {
        if (!ts.isMethodDeclaration(m) || !rawDecorated(m)) continue
        const hook = decorators(m, checker).get("Hook")
        if (hook && ts.isStringLiteralLike(hook.arguments[0]) && hook.arguments[0].text === "HUDShouldDraw")
          failUi(
            m,
            "E-UI-HUDSHOULDDRAW-DUP",
            '@HideHud cannot be combined with @Hook("HUDShouldDraw") in the same class',
          )
      }
    }
    for (const m of c.members) {
      if (!rawDecorated(m)) continue
      const mds = decorators(m, checker)
      if (ts.isPropertyDeclaration(m)) {
        if (mds.has("HideHud")) failUi(m, "E-UI-ARG-LITERAL", "@HideHud must decorate a class")
        if (mds.has("HudPaint")) failUi(m, "E-UI-ARG-LITERAL", "@HudPaint must decorate a method")
        const font = mds.get("Font")
        if (font) {
          if (m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword))
            failUi(m, "E-UI-ARG-LITERAL", "@Font must decorate an instance property")
          if (!ts.isIdentifier(m.name) && !ts.isStringLiteral(m.name))
            failUi(m, "E-UI-ARG-LITERAL", "@Font property must have an identifier or string name")
          if (font.arguments.length < 2 || font.arguments.length > 3)
            failUi(font, "E-UI-ARG-LITERAL", "Expected @Font(family, size, weight?)")
          const familyArg = font.arguments[0]
          if (!familyArg || !ts.isStringLiteralLike(familyArg))
            failUi(familyArg ?? font, "E-UI-ARG-LITERAL", "@Font family must be a string literal")
          const size = numberLiteral(font.arguments[1])
          if (size === undefined)
            failUi(font.arguments[1] ?? font, "E-UI-ARG-LITERAL", "@Font size must be a numeric literal")
          if (!(size > 0))
            failUi(font.arguments[1] ?? font, "E-UI-ARG-LITERAL", "@Font size must be positive")
          let weight = 500
          if (font.arguments.length === 3) {
            const value = numberLiteral(font.arguments[2])
            if (value === undefined)
              failUi(font.arguments[2], "E-UI-ARG-LITERAL", "@Font weight must be a numeric literal")
            weight = value
          }
          meta.fonts.push({ property: m.name.text, family: familyArg.text, size, weight })
          const key = familyArg.text + "|" + String(size) + "|" + String(weight)
          if (!fontSpecs.has(key)) fontSpecs.set(key, m)
        }
      } else if (ts.isMethodDeclaration(m)) {
        if (mds.has("Font")) failUi(m, "E-UI-ARG-LITERAL", "@Font must decorate a property")
        if (mds.has("HideHud")) failUi(m, "E-UI-ARG-LITERAL", "@HideHud must decorate a class")
        const hudPaint = mds.get("HudPaint")
        if ((panel || surface) && hudPaint)
          failUi(m, "E-UI-ARG-LITERAL", "@HudPaint is not supported on @Panel/@Surface3D classes")
        if (hudPaint) {
          if (!ts.isIdentifier(m.name) || m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword))
            failUi(m, "E-UI-ARG-LITERAL", "@HudPaint must decorate a named instance method")
          if (scope(m) !== "client") failUi(m, "E-UI-REALM", "@HudPaint requires a client-realm method")
          if (hudPaint.arguments.length > 1)
            failUi(
              hudPaint.arguments[1],
              "E-UI-ARG-LITERAL",
              "@HudPaint accepts at most one options argument",
            )
          const spec: { method: string; event: "HUDPaint" | "HUDPaintBackground"; alive: boolean } = {
            method: m.name.text,
            event: "HUDPaint",
            alive: false,
          }
          const arg = hudPaint.arguments[0]
          if (arg) {
            if (!ts.isObjectLiteralExpression(arg))
              failUi(arg, "E-UI-ARG-LITERAL", "@HudPaint options must be an inline object literal")
            const seen = new Set<string>()
            for (const prop of arg.properties) {
              if (
                !ts.isPropertyAssignment(prop) ||
                !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name))
              )
                failUi(prop, "E-UI-ARG-LITERAL", "@HudPaint options must be literal key/value pairs")
              const name = prop.name.text
              if (seen.has(name))
                failUi(prop, "E-UI-ARG-LITERAL", "Duplicate @HudPaint option " + JSON.stringify(name))
              seen.add(name)
              if (name === "alive") {
                if (prop.initializer.kind === ts.SyntaxKind.TrueKeyword) spec.alive = true
                else if (prop.initializer.kind === ts.SyntaxKind.FalseKeyword) spec.alive = false
                else
                  failUi(
                    prop.initializer,
                    "E-UI-ARG-LITERAL",
                    '@HudPaint option "alive" must be a boolean literal',
                  )
              } else if (name === "layer") {
                if (
                  !ts.isStringLiteralLike(prop.initializer) ||
                  !["paint", "paintBackground"].includes(prop.initializer.text)
                )
                  failUi(
                    prop.initializer,
                    "E-UI-ARG-LITERAL",
                    '@HudPaint option "layer" must be "paint" or "paintBackground"',
                  )
                spec.event = prop.initializer.text === "paintBackground" ? "HUDPaintBackground" : "HUDPaint"
              } else {
                failUi(prop, "E-UI-ARG-LITERAL", "Unknown @HudPaint option " + JSON.stringify(name))
              }
            }
          }
          meta.hudPaint.push(spec)
        }
      } else if (mds.has("Font") || mds.has("HudPaint") || mds.has("HideHud")) {
        failUi(m, "E-UI-ARG-LITERAL", "UI decorators are not supported on this class member")
      }
    }
    uiMeta.set(c, meta)
  }
  const perFrameEvents = new Set(["HUDPaint", "HUDPaintBackground", "PostDrawTranslucentRenderables"])
  function scanAllocation(n: ts.Node, method: string) {
    if (ts.isTypeNode(n)) return
    if (ts.isObjectLiteralExpression(n) || ts.isArrayLiteralExpression(n)) {
      warn(
        n,
        "W-UI-ALLOC",
        "Per-frame method " + method + " creates a table here; move the value out of the frame path",
      )
    }
    if (ts.isArrowFunction(n) || ts.isFunctionExpression(n)) {
      warn(
        n,
        "W-UI-ALLOC",
        "Per-frame method " + method + " creates a closure here; hoist it out of the frame path",
      )
    }
    if (ts.isCallExpression(n)) {
      const info = colorCall(n)
      if (info) {
        if (!info.info.literal && !info.info.invalid)
          warn(
            n,
            "W-UI-ALLOC",
            "Per-frame method " +
              method +
              " calls non-literal " +
              info.kind +
              "(...); hoist literal colors to module scope",
          )
      } else if (nativeColorCall(n)) {
        warn(
          n,
          "W-UI-ALLOC",
          "Per-frame method " + method + " calls Color(...); hoist it or reuse a ReadonlyColor",
        )
      }
    }
    ts.forEachChild(n, (child) => scanAllocation(child, method))
  }
  function validateUserFile(f: ts.SourceFile) {
    const walk = (n: ts.Node) => {
      if (ts.isTypeNode(n)) return
      if (ts.isCallExpression(n)) {
        const info = colorCall(n)
        if (info?.info.invalid) failUi(n, "E-UI-ARG-LITERAL", info.info.invalid)
      }
      if (ts.isMethodDeclaration(n) && rawDecorated(n)) {
        const ds = decorators(n, checker)
        const hook = ds.get("Hook")
        const frame =
          ds.has("HudPaint") ||
          (hook &&
            hook.arguments[0] &&
            ts.isStringLiteralLike(hook.arguments[0]) &&
            perFrameEvents.has(hook.arguments[0].text))
        if (frame && n.body) scanAllocation(n.body, ts.isIdentifier(n.name) ? n.name.text : n.name.getText())
      }
      const cls = n.parent && ts.isClassDeclaration(n.parent) ? n.parent : undefined
      if (
        cls &&
        (panelDefs.has(cls) || surfaceDefs.has(cls)) &&
        ts.isMethodDeclaration(n) &&
        n.body &&
        ts.isIdentifier(n.name) &&
        (n.name.text === "paint" || n.name.text === "paintOver")
      )
        scanAllocation(n.body, n.name.text)
      ts.forEachChild(n, walk)
    }
    walk(f)
  }
  for (const file of program.getSourceFiles()) {
    if (program.isSourceFileDefaultLibrary(file) || !owner(file.fileName, projects)) continue
    const walk = (n: ts.Node) => {
      if (ts.isClassDeclaration(n)) scanUiClass(n)
      ts.forEachChild(n, walk)
    }
    walk(file)
  }
  for (const file of program.getSourceFiles()) {
    if (program.isSourceFileDefaultLibrary(file) || !owner(file.fileName, projects)) continue
    validateUserFile(file)
  }
  if (fontSpecs.size > 24) {
    const nodes = [...fontSpecs.values()]
    warn(
      nodes[24] ?? nodes[0],
      "W-FONT-COUNT",
      "Addon declares " +
        fontSpecs.size +
        " distinct @Font specifications (limit 24); px() can create additional engine fonts across resolution changes. Share font specs where possible",
    )
  }
  diagnostics(ts.getPreEmitDiagnostics(program))
  // SENT/SWEP classes are templates for both realms. Validate them once here so
  // a class in a client-only file (invisible to the server split) fails with a
  // clear error instead of silently registering only in one realm.
  const entityDefs = new Map<ts.ClassDeclaration, EntityMeta>()
  const entityNames = new Map<string, ts.ClassDeclaration>()
  function entityConstructor(c: ts.ClassDeclaration) {
    let current: ts.ClassLikeDeclaration = c
    const seen = new Set<ts.Node>()
    for (;;) {
      if (seen.has(current)) fail(c, "Class inheritance cycle")
      seen.add(current)
      const own = current.members.find(ts.isConstructorDeclaration)
      if (own) return own
      const base: ts.Expression | undefined = current.heritageClauses?.find(
        (h) => h.token === ts.SyntaxKind.ExtendsKeyword,
      )?.types[0]?.expression
      if (!base) return undefined
      const declaration: ts.Declaration | undefined = checker
        .getTypeAtLocation(base)
        .getSymbol()?.valueDeclaration
      if (!declaration || !(ts.isClassDeclaration(declaration) || ts.isClassExpression(declaration)))
        return undefined
      current = declaration
    }
  }
  function scanEntityClass(n: ts.ClassDeclaration) {
    const ds = decorators(n, checker)
    const sent = ds.get("Sent"),
      swep = ds.get("Swep")
    if (!sent && !swep) return
    if (sent && swep) fail(n, "A class cannot be both @Sent and @Swep")
    if (
      !n.name ||
      !n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
      n.modifiers.some(
        (m) => m.kind === ts.SyntaxKind.DefaultKeyword || m.kind === ts.SyntaxKind.AbstractKeyword,
      )
    )
      fail(n, "SENT/SWEP classes require a concrete named export")
    if (!ts.isSourceFile(n.parent)) fail(n, "SENT/SWEP classes must be top-level exports")
    if (ds.has("Addon") || ds.has("Gamemode") || ds.has("Service"))
      fail(n, "SENT/SWEP classes cannot also be @Addon, @Gamemode or @Service")
    if (scope(n) !== "shared")
      fail(n, "SENT/SWEP classes must be shared; use @Server/@Client methods for realm-specific code")
    const ctor = entityConstructor(n)
    if (ctor && ctor.parameters.length) fail(ctor, "SENT/SWEP classes cannot have constructor parameters")
    // The TypeScript base classes are flattened into the same engine table, so
    // they must obey the same member rules. Stop at the SDK base classes.
    const coreFile = sdk("core")
    let level: ts.ClassLikeDeclaration | undefined = n
    const checked = new Set<ts.Node>()
    while (level && !checked.has(level)) {
      checked.add(level)
      for (const m of level.members) {
        if (ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m))
          fail(m, "SENT/SWEP classes do not support getters or setters; use methods or fields")
        if (
          ts.isPropertyDeclaration(m) &&
          m.initializer &&
          (ts.isArrowFunction(m.initializer) || ts.isFunctionExpression(m.initializer))
        )
          fail(m, "SENT/SWEP classes cannot use function-valued field initializers; declare a method instead")
        if (ts.isMethodDeclaration(m)) {
          const mds = decorators(m, checker)
          if (mds.has("Hook") || mds.has("Command"))
            fail(m, "Hooks and commands are not supported on SENT/SWEP classes; use a separate @Addon class")
        }
      }
      const base: ts.Expression | undefined = level.heritageClauses?.find(
        (h) => h.token === ts.SyntaxKind.ExtendsKeyword,
      )?.types[0]?.expression
      if (!base) break
      const declaration: ts.Declaration | undefined = checker
        .getTypeAtLocation(base)
        .getSymbol()?.valueDeclaration
      if (!declaration || !(ts.isClassDeclaration(declaration) || ts.isClassExpression(declaration))) break
      if (path.resolve(declaration.getSourceFile().fileName) === path.resolve(coreFile)) break
      level = declaration
    }
    const meta = sent ? entityOptions(sent, "sent") : entityOptions(swep!, "swep")
    const previous = entityNames.get(meta.name)
    if (previous && previous !== n) fail(n, "Duplicate SENT/SWEP class name " + meta.name)
    entityNames.set(meta.name, n)
    entityDefs.set(n, meta)
  }
  for (const file of program.getSourceFiles()) {
    if (program.isSourceFileDefaultLibrary(file) || !owner(file.fileName, projects)) continue
    const scan = (n: ts.Node) => {
      if (ts.isClassDeclaration(n)) scanEntityClass(n)
      ts.forEachChild(n, scan)
    }
    scan(file)
  }
  const entitySeen: { server: Set<ts.ClassDeclaration>; client: Set<ts.ClassDeclaration> } = {
    server: new Set(),
    client: new Set(),
  }
  // Keep the side and native ABI attached to the original member declaration.
  const restrictions = new Map<
    ts.Symbol,
    {
      origin: Realm
      alias?: { name: string; text: string }
      prop?: { kind: "set" | "callback"; text: string }
    }
  >()
  const isSdkTagFile = (file: string) => isSdkFile(file) || path.resolve(file) === path.resolve(nativeFile)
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
  const multiArgSetters = new Set(["SetSize", "SetPos", "DockMargin", "DockPadding"])
  function panelInstanceType(expr: ts.Expression): ts.Type | undefined {
    const sym = symbol(checker, expr)
    if (sym) {
      const declared = checker.getDeclaredTypeOfSymbol(sym)
      if (declared && !(declared.flags & ts.TypeFlags.Any)) return declared
    }
    const type = checker.getTypeAtLocation(expr)
    const signature = type.getConstructSignatures()[0]
    return signature?.getReturnType()
  }
  function panelPropSpec(type: ts.Type | undefined, key: string) {
    if (!type) return undefined
    const prop = type.getProperty(key) ?? checker.getApparentType(type).getProperty(key)
    return prop ? restriction(prop).prop : undefined
  }
  function panelPropLines(
    panelVar: string,
    type: ts.Type | undefined,
    props: ts.ObjectLiteralExpression | undefined,
    f: ts.SourceFile,
  ) {
    const lines: string[] = []
    if (!props) return lines
    for (const prop of props.properties) {
      if (!ts.isPropertyAssignment(prop) || !(ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)))
        failUi(
          prop,
          "E-PANEL-PROPS-DYNAMIC",
          "Panel props must be literal key/value pairs with no spread or computed keys",
        )
      const key = prop.name.text
      const spec = panelPropSpec(type, key)
      if (!spec) failUi(prop, "E-PANEL-PROPS-DYNAMIC", "Unknown panel property " + JSON.stringify(key))
      const value = prop.initializer
      if (spec.kind === "callback") {
        lines.push(panelVar + "." + spec.text + " = " + value.getText(f))
        continue
      }
      if (multiArgSetters.has(spec.text)) {
        if (!ts.isArrayLiteralExpression(value))
          failUi(
            value,
            "E-UI-ARG-LITERAL",
            "Panel property " + JSON.stringify(key) + " expects a literal tuple for " + spec.text,
          )
        const arity = spec.text === "SetSize" || spec.text === "SetPos" ? 2 : 4
        if (value.elements.length !== arity || value.elements.some((e) => ts.isSpreadElement(e)))
          failUi(
            value,
            "E-UI-ARG-LITERAL",
            "Panel property " +
              JSON.stringify(key) +
              " expects " +
              arity +
              " literal values for " +
              spec.text,
          )
        lines.push(
          panelVar + "." + spec.text + "(" + value.elements.map((e) => e.getText(f)).join(", ") + ")",
        )
      } else {
        lines.push(panelVar + "." + spec.text + "(" + value.getText(f) + ")")
      }
    }
    return lines
  }
  function vguiCreateCall(n: ts.CallExpression) {
    if (!ts.isPropertyAccessExpression(n.expression)) return false
    const s = symbol(checker, n.expression)
    const nativeFile = path.join(packages, "core/native.d.ts")
    return (
      s?.declarations?.some(
        (d) =>
          path.resolve(d.getSourceFile().fileName) === nativeFile &&
          ts.isFunctionDeclaration(d) &&
          d.name?.text === "Create" &&
          d.parent &&
          ts.isModuleBlock(d.parent) &&
          d.parent.parent &&
          ts.isModuleDeclaration(d.parent.parent) &&
          d.parent.parent.name.getText() === "vgui",
      ) ?? false
    )
  }
  function panelCallKind(n: ts.CallExpression): "add" | "create" | "open" | undefined {
    if (!ts.isPropertyAccessExpression(n.expression)) return undefined
    const s = symbol(checker, n.expression)
    if (!s || !s.valueDeclaration || !sdkFile(s.valueDeclaration.getSourceFile().fileName, "ui"))
      return undefined
    return s.name === "add" || s.name === "create" || s.name === "open" ? s.name : undefined
  }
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
  function split(realm: "server" | "client") {
    const files = new Map<string, string>(),
      names = new Map<ts.SourceFile, string>()
    const classes = new Map<ts.ClassDeclaration, string>()
    const realmEntities = new Map<ts.ClassDeclaration, EntityRegistration>()
    const realmPanels = new Map<ts.ClassDeclaration, PanelRegistration>()
    const realmSurfaces = new Map<ts.ClassDeclaration, SurfaceRegistration>()
    const sources: Record<string, string> = {}
    const types = new Map<ts.SourceFile, string>()
    const root = program.getSourceFile(p.entry)!
    const sdkIndex = (file: ts.SourceFile) =>
      isSdkFile(file.fileName) && path.basename(file.fileName) === "index.ts"
    const resolveAlias = (s: ts.Symbol | undefined) =>
      s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s
    function moduleTarget(specifier: ts.Expression | undefined, file: ts.SourceFile) {
      if (!specifier || !ts.isStringLiteralLike(specifier)) return undefined
      const resolved = ts.resolveModuleName(
        specifier.text,
        file.fileName,
        parsed.options,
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
      if (program.isSourceFileDefaultLibrary(file) || file.isDeclarationFile || isSdkFile(file.fileName))
        continue
      if (!owner(file.fileName, projects) || opposite(scope(file), realm)) continue
      reachableFiles.push(file)
      const enqueue = (target: ts.SourceFile | undefined) => {
        if (
          !target ||
          reachable.has(target) ||
          program.isSourceFileDefaultLibrary(target) ||
          target.isDeclarationFile ||
          isSdkFile(target.fileName) ||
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
      const edits: { start: number; end: number; value: string }[] = []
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
      for (const edit of edits.sort((a, b) => b.start - a.start))
        content = content.slice(0, edit.start) + edit.value + content.slice(edit.end)
      files.set(id + ".d.ts", content)
      return id
    }
    function visit(f: ts.SourceFile): string {
      if (names.has(f)) return names.get(f)!
      const id = "m" + names.size
      names.set(f, id)
      const project = owner(f.fileName, projects)
      const internal = isSdkFile(f.fileName)
      if (!internal && !project) fail(f, "Source outside declared packages")
      const requireSdk = (node: ts.Node, target: ts.SourceFile) => {
        if (internal || !project?.strictSdkDependencies) return
        const name = sdkName(target.fileName)
        if (name && !project.sdkDependencies?.includes(name))
          fail(node, "Declare a direct SDK dependency on weld-" + name + " (weld add weld-" + name + ")")
      }
      sources[id] = f.fileName
      const edits: { start: number; end: number; value: string }[] = []
      function replace(n: ts.Node, value = "") {
        const original = n.getText()
        edits.push({
          start: n.getStart(),
          end: n.getEnd(),
          value: value + "\n".repeat(original.split("\n").length - 1),
        })
      }
      // Literal rgb/rgba calls are compile-time constants. They are hoisted to
      // one module-level const after imports and call sites reference it.
      const hoistedColors = new Map<string, string>()
      const usedIdentifiers = new Set<string>()
      let colorIndex = 0
      if (!internal) {
        const collect = (n: ts.Node) => {
          if (ts.isIdentifier(n)) usedIdentifiers.add(n.text)
          ts.forEachChild(n, collect)
        }
        collect(f)
      }
      function hoistColor(n: ts.CallExpression): string | undefined {
        if (internal) return undefined
        const info = colorCall(n)
        if (!info || !info.info.literal) return undefined
        const text = n.getText(f)
        let name = hoistedColors.get(text)
        if (!name) {
          do {
            name = "__weld_color_" + colorIndex++
          } while (usedIdentifiers.has(name))
          usedIdentifiers.add(name)
          hoistedColors.set(text, name)
        }
        return name
      }
      let panelIndex = 0
      function lowerPanelCall(n: ts.CallExpression, kind: "add" | "create" | "open", side: Realm): string {
        if (side !== "client") failUi(n, "E-UI-REALM", "Panel calls require a client-realm context")
        const args = n.arguments
        const typeArg = args[0]
        if (!typeArg) failUi(n, "E-UI-ARG-LITERAL", "Expected a panel class argument")
        const instanceType = panelInstanceType(typeArg)
        if (!instanceType) failUi(typeArg, "E-UI-ARG-LITERAL", "Expected a panel class argument")
        const typeExprText = typeArg.getText(f)
        let props: ts.ObjectLiteralExpression | undefined
        let parentText: string | undefined
        if (kind === "add") {
          if (args.length > 2)
            failUi(
              args[2],
              "E-PANEL-PROPS-DYNAMIC",
              "Panel add expects only a class and an optional literal props object",
            )
          const propsArg = args[1]
          if (propsArg) {
            if (!ts.isObjectLiteralExpression(propsArg))
              failUi(propsArg, "E-PANEL-PROPS-DYNAMIC", "Panel add props must be an inline object literal")
            props = propsArg
          }
          parentText = ts.isPropertyAccessExpression(n.expression)
            ? n.expression.expression.getText(f)
            : "undefined"
        } else {
          if (args.length > 3)
            failUi(args[3], "E-UI-ARG-LITERAL", "Ui." + kind + " accepts at most three arguments")
          const propsArg = args[1]
          if (propsArg && propsArg.kind !== ts.SyntaxKind.UndefinedKeyword) {
            if (!ts.isObjectLiteralExpression(propsArg))
              failUi(
                propsArg,
                "E-PANEL-PROPS-DYNAMIC",
                "Ui." + kind + " props must be an inline object literal",
              )
            props = propsArg
          }
          parentText = args[2]?.getText(f)
        }
        const receiver = ts.isPropertyAccessExpression(n.expression)
          ? n.expression.expression.getText(f)
          : "Ui"
        const idx = panelIndex++
        const typeVar = "__weld_panel_type_" + idx
        const panelVar = "__weld_panel_" + idx
        const parentVar = "__weld_parent_" + idx
        const propsLines = panelPropLines(panelVar, instanceType, props, f).map((l) => l + ";")
        const lines: string[] = ["(() => {", "const " + typeVar + " = " + typeExprText + ";"]
        if (kind === "add") {
          lines.push(
            "const " +
              panelVar +
              " = vgui.Create((" +
              typeVar +
              " as any).__weldPanelName, " +
              parentText +
              ") as unknown as InstanceType<typeof " +
              typeVar +
              ">;",
          )
          lines.push(...propsLines)
          lines.push("return " + panelVar + ";")
        } else if (kind === "create") {
          lines.push("const " + parentVar + " = " + (parentText ?? "undefined") + ";")
          lines.push(
            "const " +
              panelVar +
              " = vgui.Create((" +
              typeVar +
              " as any).__weldPanelName, " +
              parentVar +
              ") as unknown as InstanceType<typeof " +
              typeVar +
              ">;",
          )
          lines.push(...propsLines)
          lines.push("return " + receiver + ".__track(" + panelVar + ", " + parentVar + ");")
        } else {
          lines.push("const " + parentVar + " = " + (parentText ?? "undefined") + ";")
          lines.push("return " + receiver + ".__open(" + typeVar + ", " + parentVar + ", () => {")
          lines.push(
            "const " +
              panelVar +
              " = vgui.Create((" +
              typeVar +
              " as any).__weldPanelName, " +
              parentVar +
              ") as unknown as InstanceType<typeof " +
              typeVar +
              ">;",
          )
          lines.push(...propsLines)
          lines.push("return " + panelVar + ";")
          lines.push("});")
        }
        lines.push("})()")
        return lines.join("\n")
      }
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
          const sdkImport = !internal && clause && isSdkFile(target.fileName)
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
          if (ts.isMethodDeclaration(n)) {
            const methodDecorators = decorators(n, checker)
            const gameMethod = methodDecorators.get("GameMethod")
            if (gameMethod) {
              if (
                p.type !== "gamemode" ||
                !ts.isClassDeclaration(n.parent) ||
                !decorators(n.parent, checker).has("Gamemode")
              )
                fail(n, "@GameMethod requires @Gamemode in a gamemode package")
              if (methodDecorators.has("Hook") || methodDecorators.has("Command"))
                fail(n, "@GameMethod cannot also be @Hook or @Command")
              if (!ts.isStringLiteralLike(gameMethod.arguments[0]))
                fail(n, "@GameMethod requires a literal name")
            }
            const event = (methodDecorators.get("Hook") ?? gameMethod)?.arguments[0]
            if (event && ts.isStringLiteralLike(event)) {
              if (menuHooks.has(event.text))
                fail(
                  n,
                  'Menu-only hook "' +
                    event.text +
                    '" cannot be registered; Weld bundles do not run in the menu state',
                )
              const isClient = clientHooks.has(event.text),
                isServer = serverHooks.has(event.text)
              if ((side === "server" && isClient) || (side === "client" && isServer))
                fail(n, "Forbidden " + side + " hook " + event.text)
              if (gameMethod && side === "shared" && (isClient || isServer))
                fail(n, "@GameMethod " + event.text + " requires @" + (isClient ? "Client" : "Server"))
              if (side === "shared" && (isClient || isServer))
                warn(
                  n,
                  "W-HOOK-SHARED",
                  'Hook "' +
                    event.text +
                    '" is ' +
                    (isClient ? "client" : "server") +
                    "-only but the handler is shared; mark it @" +
                    (isClient ? "Client" : "Server") +
                    " to avoid registering it in both bundles",
                )
              for (const param of n.parameters) {
                const type = checker.getTypeAtLocation(param)
                if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown))
                  warn(
                    param,
                    "W-HOOK-PARAM",
                    'Hook "' +
                      event.text +
                      '" parameter ' +
                      (ts.isIdentifier(param.name) ? param.name.text : "?") +
                      " has type " +
                      checker.typeToString(type) +
                      "; type it from the HookMap signature",
                  )
              }
            } else if (event) {
              warn(
                event,
                "W-HOOK-DYNAMIC",
                "Hook name is not a literal string; the compiler cannot check its realm or registration",
              )
            }
          }
          if (ts.isCallExpression(n) && n.arguments.length && ts.isPropertyAccessExpression(n.expression)) {
            const target = symbol(checker, n.expression)?.valueDeclaration
            const event = n.arguments[0]
            let owner: { ns: string; name: string | undefined } | undefined
            if (
              target &&
              ts.isFunctionDeclaration(target) &&
              target.parent &&
              ts.isModuleBlock(target.parent) &&
              target.parent.parent &&
              ts.isModuleDeclaration(target.parent.parent)
            )
              owner = { ns: target.parent.parent.name.getText(), name: target.name?.getText() }
            const hookAdd =
              owner &&
              [sdk("core"), path.join(packages, "core/native.d.ts")].includes(
                path.resolve(target!.getSourceFile().fileName),
              ) &&
              ((owner.ns === "Hooks" && owner.name === "add") ||
                (owner.ns === "hook" && owner.name === "Add"))
            if (hookAdd) {
              if (!ts.isStringLiteralLike(event))
                warn(
                  event,
                  "W-HOOK-DYNAMIC",
                  "Hook name is not a literal string; the compiler cannot check its realm",
                )
              else if (menuHooks.has(event.text))
                fail(
                  n,
                  'Menu-only hook "' +
                    event.text +
                    '" cannot be registered; Weld bundles do not run in the menu state',
                )
              else if (
                (side === "server" && clientHooks.has(event.text)) ||
                (side === "client" && serverHooks.has(event.text))
              )
                fail(n, "Forbidden " + side + " hook " + event.text)
              else if (side === "shared" && (clientHooks.has(event.text) || serverHooks.has(event.text)))
                warn(
                  n,
                  "W-HOOK-SHARED",
                  'Hook "' + event.text + '" is realm-specific but registered from shared code',
                )
            }
          }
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
      let code = f.text
      for (const e of edits.sort((a, b) => b.start - a.start))
        code = code.slice(0, e.start) + e.value + code.slice(e.end)
      files.set(
        id + ".ts",
        code.replace(/^\/\/\/ <reference path="\.\/native.d.ts" \/>/, "") + "\nexport {}\n",
      )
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
    return { files, sources, ...reg, types: typeSources, sections }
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
  function realmAt(node: ts.Node) {
    let current: ts.Node | undefined = node
    while (current) {
      if (ts.isMethodDeclaration(current) || ts.isClassDeclaration(current)) {
        for (const decorator of ts.getDecorators(current) ?? []) {
          const call = decorator.expression
          if (
            ts.isCallExpression(call) &&
            ts.isIdentifier(call.expression) &&
            ["Client", "Server", "Shared"].includes(call.expression.text)
          )
            return {
              realm: call.expression.text.toLowerCase(),
              realmOrigin: ts.SyntaxKind[current.kind] + " decorator",
            }
        }
      }
      current = current.parent
    }
    try {
      return { realm: fileRealm(sf!, projects), realmOrigin: "file" }
    } catch {
      return { realm: "unknown", realmOrigin: "conflicting file realms" }
    }
  }
  const realm = realmAt(node)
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
