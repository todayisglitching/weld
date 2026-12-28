import ts from "typescript"
import path from "node:path"
import { sdkFile } from "./project.ts"
import type { Project } from "../package-manager/index.ts"
import type { UiClassMeta, SurfaceRegistration } from "./registration.ts"
import { decorators, fail, symbol, owner, type Realm } from "./realms.ts"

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
export function failUi(n: ts.Node, code: string, message: string): never {
  return fail(n, code + ": " + message)
}

/** Validate UI directives before general TypeScript errors; expose only facts used by emission. */
export function analyzeUi(input: {
  program: ts.Program
  checker: ts.TypeChecker
  projects: Map<string, Project>
  scope: (n: ts.Node) => Realm
  warn: (n: ts.Node, code: string, message: string) => void
  nativeFile: string
}) {
  const {program,checker,projects,scope,warn,nativeFile}=input
  // ---- HUD/UI decorators and compile-time lowering ----
  // UI decorators are validated before general TypeScript diagnostics so the
  // dedicated diagnostic codes win over the decorator's structural type error.
  const uiMeta = new Map<ts.ClassDeclaration, UiClassMeta>()
  const panelDefs = new Map<ts.ClassDeclaration, { base: string }>()
  const surfaceDefs = new Map<ts.ClassDeclaration, Omit<SurfaceRegistration, "moduleId" | "name" | "fonts">>()
  // W-FONT-COUNT measures distinct @Font(family, size, weight) specs declared
  // by the addon. It is a static lower bound: px() rounding can create more
  // engine fonts per spec when the viewport changes.
  const fontSpecs = new Map<string, ts.Node>()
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
  return {uiMeta, panelDefs, surfaceDefs, colorCall}
}
