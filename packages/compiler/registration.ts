import ts from "typescript"
import semver from "semver"
import path from "node:path"
import { decorators, fail, symbol as resolveSymbol } from "./realms.ts"
import { packages } from "./project.ts"

function literal(arg: ts.Expression | undefined, n: ts.Node) {
  if (!arg || !ts.isStringLiteral(arg) || !/^[a-zA-Z0-9._:/+-]+$/.test(arg.text))
    fail(n, "Expected a literal identifier")
  return JSON.stringify(arg.text)
}
function predicate(arg: ts.Expression) {
  if (!ts.isStringLiteral(arg) || !semver.validRange(arg.text)) fail(arg, "Expected a SemVer range")
  const tests = new semver.Range(arg.text).set.map((and) => {
    const terms = and.map((c) => {
      if (!c.value) return "true"
      const { major: x, minor: y, patch: z, prerelease } = c.semver
      if (prerelease.length) {
        // semver synthesizes a `<next-0` upper bound for stable ranges such as
        // ^1.0.0. Only that implicit bound is not an explicit prerelease
        // contract; `>1.0.0-0` and `<2.0.0-0` are rejected.
        const synthesized =
          c.operator === "<" &&
          prerelease.length === 1 &&
          prerelease[0] === 0 &&
          !arg.text.includes(c.semver.version)
        if (!synthesized) fail(arg, "Prerelease plugin contracts are unsupported")
      }
      const op = c.operator || "==",
        cmp = op[0]
      if (op === "==") return "(a==" + x + " and b==" + y + " and c==" + z + ")"
      return "(a" + cmp + x + " or a==" + x + " and (b" + cmp + y + " or b==" + y + " and c" + op + z + "))"
    })
    return "function(a,b,c) return " + (terms.join(" and ") || "true") + " end"
  })
  return { code: "{" + tests.join(",") + "}", text: arg.text }
}
export interface EntityRegistration {
  moduleId: string
  kind: "sent" | "swep"
  name: string
  base: string
  type?: string
}
/** Validated compile-time UI decorator metadata for one registered class. */
export interface UiFontSpec {
  property: string
  family: string
  size: number
  weight: number
}
export interface UiHudPaintSpec {
  method: string
  event: "HUDPaint" | "HUDPaintBackground"
  alive: boolean
}
export interface UiClassMeta {
  fonts: UiFontSpec[]
  hudPaint: UiHudPaintSpec[]
  hideHud: string[]
}
export interface PanelRegistration {
  moduleId: string
  name: string
  base: string
  fonts: UiFontSpec[]
}
export interface SurfaceRegistration {
  moduleId: string
  name: string
  fonts: UiFontSpec[]
  pixels: [number, number]
  width: number
  maxDistance: number
  face: "world" | "player"
  ignoreZ: boolean
  translucent: boolean
}
interface Options {
  realm?: "server" | "client"
  realmOf?: (node: ts.Node) => "server" | "client" | "shared"
  warn?: (node: ts.Node, code: string, message: string) => void
  entities?: Map<ts.ClassDeclaration, EntityRegistration>
  ui?: Map<ts.ClassDeclaration, UiClassMeta>
  panels?: Map<ts.ClassDeclaration, PanelRegistration>
  surfaces?: Map<ts.ClassDeclaration, SurfaceRegistration>
  release?: boolean
  /** Stage and return the module id of an SDK entry such as `drawing`. */
  sdkModule?: (name: string) => string
}
export function registration(
  classes: Map<ts.ClassDeclaration, string>,
  checker: ts.TypeChecker,
  active: (n: ts.Node) => boolean,
  options: Options = {},
) {
  const done = new Map<ts.ClassDeclaration, string>(),
    visiting = new Set<ts.ClassDeclaration>()
  const entry: string[] = [],
    code: string[] = []
  const requirements: string[] = [],
    provided: string[] = [],
    optionals: string[] = []
  const seenRequirements = new Set<string>(),
    seenProvided = new Set<string>(),
    seenOptionals = new Set<string>()
  const realm = options.realm,
    realmOf = options.realmOf,
    warn = options.warn
  const ui = options.ui
  const coreFile = path.join(packages, "core/index.ts")
  let deferred = false
  const gameMethods = new Set<string>()
  let firstGameMethod: ts.Node | undefined
  // Drawing runtime pieces needed by generated HUD code. Imports are added to
  // main.ts only for the exports actually used, and drawing is staged only
  // when at least one UI class asks for it.
  let needsUi = false,
    needsFonts = false,
    needsReset = false,
    needsSurface = false
  const uiResize: string[] = []
  const classDec = (n: ts.Node) => decorators(n, checker)
  // Multi-return hooks return a branded tuple. The marker is checked through
  // the merged HookMap signature by @Hook's type constraint; the optional
  // length comes from the tuple so fixed-arity returns can be unpacked with a
  // constant. A non-literal length (e.g. a number[] hook) falls back to the
  // runtime marker stored by Weld's multi() helper.
  function hookMultiReturn(type: ts.Type): { arity?: number } | undefined {
    if (type.isUnion()) {
      for (const member of type.types) {
        const found = hookMultiReturn(member)
        if (found) return found
      }
      return undefined
    }
    if (!type.getProperty("__weldMultiReturn")) return undefined
    const lengthProperty = checker.getPropertyOfType(type, "length")
    const length = lengthProperty && checker.getTypeOfSymbol(lengthProperty)
    return { arity: length && length.isNumberLiteral() ? length.value : undefined }
  }
  // A subclass without its own constructor inherits the base class constructor.
  // DI must therefore follow the extends chain to find the parameter declarations.
  function constructorOf(c: ts.ClassDeclaration) {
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
        fail(
          c,
          "Cannot resolve the constructor inherited from " +
            base.getText() +
            "; declare an explicit constructor with injectable parameters",
        )
      current = declaration
    }
  }
  function serviceClass(c: ts.ClassDeclaration) {
    for (const decorator of ts.canHaveDecorators(c) ? (ts.getDecorators(c) ?? []) : []) {
      const call = decorator.expression
      if (!ts.isCallExpression(call)) continue
      const s = resolveSymbol(checker, call.expression)
      if (
        s?.name === "Service" &&
        s.valueDeclaration &&
        path.resolve(s.valueDeclaration.getSourceFile().fileName) === coreFile
      )
        return true
    }
    return false
  }
  function opposite(provider: string | undefined) {
    return !!realm && !!provider && provider !== "shared" && provider !== realm
  }
  function injectRealm(call: ts.CallExpression): string | undefined {
    const arg = call.arguments[2]
    if (!arg) return undefined
    if (!ts.isStringLiteral(arg) || !["server", "client", "shared"].includes(arg.text))
      fail(arg, 'Inject realm must be "server", "client" or "shared"')
    return arg.text
  }
  // A bundle cannot provide a service that only exists in the other Lua state.
  // Find every registered class that must be skipped in this realm before
  // emitting registrations, so dependents inherit the skip transitively.
  const skipped = new Map<ts.ClassDeclaration, { reason: string; node: ts.Node }>()
  function markSkipped(c: ts.ClassDeclaration, reason: string, node: ts.Node) {
    if (skipped.has(c)) return
    skipped.set(c, { reason, node })
    warn?.(
      node,
      "W-DI-REALM",
      "Class " +
        (c.name?.text ?? "<anonymous>") +
        " is skipped in the " +
        realm +
        " bundle because its " +
        reason,
    )
  }
  function analyzeSkip(c: ts.ClassDeclaration, stack = new Set<ts.ClassDeclaration>()): boolean {
    if (skipped.has(c)) return true
    if (stack.has(c)) return false
    stack.add(c)
    let found: { reason: string; node: ts.Node } | undefined
    const ctor = constructorOf(c)
    for (const param of ctor?.parameters ?? []) {
      const ds = classDec(param),
        optional = ds.has("Optional"),
        token = ds.get("Inject")
      if (token) {
        const provider = injectRealm(token)
        if (opposite(provider) && !optional) {
          found = {
            reason: "required injection " + literal(token.arguments[0], token) + " is @" + provider + "-only",
            node: param,
          }
          break
        }
        continue
      }
      const type = checker.getNonNullableType(checker.getTypeAtLocation(param))
      const target = type.symbol?.valueDeclaration
      if (!target || !ts.isClassDeclaration(target) || !serviceClass(target)) continue
      const provider = realmOf?.(target)
      if (opposite(provider)) {
        if (!optional) {
          found = {
            reason:
              "required dependency " + (target.name?.text ?? "<anonymous>") + " is @" + provider + "-only",
            node: param,
          }
          break
        }
        continue
      }
      if (classes.has(target) && analyzeSkip(target, stack) && !optional) {
        found = {
          reason:
            "required dependency " +
            (target.name?.text ?? "<anonymous>") +
            " is skipped in the " +
            realm +
            " bundle (" +
            skipped.get(target)!.reason +
            ")",
          node: param,
        }
        break
      }
    }
    stack.delete(c)
    if (found) markSkipped(c, found.reason, found.node)
    return skipped.has(c)
  }
  for (const c of classes.keys()) analyzeSkip(c)
  function instantiate(c: ts.ClassDeclaration): string | undefined {
    if (done.has(c)) return done.get(c)!
    if (skipped.has(c)) return undefined
    if (visiting.has(c)) fail(c, "DI cycle at " + c.name?.text)
    visiting.add(c)
    if (
      !c.name ||
      !c.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
      c.modifiers.some(
        (m) => m.kind === ts.SyntaxKind.DefaultKeyword || m.kind === ts.SyntaxKind.AbstractKeyword,
      )
    )
      fail(c, "Registered classes require a concrete named export")
    const ctor = constructorOf(c)
    const args: string[] = []
    const injections: { requirement: string; optional: boolean }[] = []
    let skip: { reason: string; node: ts.Node } | undefined
    for (const param of ctor?.parameters ?? []) {
      const ds = classDec(param),
        optional = ds.has("Optional"),
        token = ds.get("Inject")
      if (
        optional &&
        !param.questionToken &&
        !checker.isTypeAssignableTo(checker.getUndefinedType(), checker.getTypeAtLocation(param))
      )
        fail(param, "Optional injections must permit undefined")
      if (token) {
        const provider = injectRealm(token)
        if (opposite(provider)) {
          if (optional) {
            args.push("nil")
            continue
          }
          skip = {
            reason: "required injection " + literal(token.arguments[0], token) + " is @" + provider + "-only",
            node: param,
          }
          break
        }
        const key = literal(token.arguments[0], token)
        const range = predicate(token.arguments[1])
        // Only required injections are startup gates. Optional injections are
        // still deferred for the tick and get separate metadata so the runtime
        // can wait for an expected pending provider before resolving to nil.
        const requirement =
          "{token=" + key + ", range=" + JSON.stringify(range.text) + ", predicate=" + range.code + "}"
        injections.push({ requirement, optional })
        args.push("inject(" + key + "," + range.code + "," + optional + ")")
        continue
      }
      const type = checker.getNonNullableType(checker.getTypeAtLocation(param))
      const target = type.symbol?.valueDeclaration
      if (target && ts.isClassDeclaration(target) && serviceClass(target)) {
        if (classes.has(target)) {
          const instantiated = instantiate(target)
          if (instantiated) {
            args.push(instantiated)
            continue
          }
          if (optional) {
            args.push("nil")
            continue
          }
          skip = {
            reason:
              "required dependency " +
              (target.name?.text ?? "<anonymous>") +
              " is skipped in the " +
              realm +
              " bundle",
            node: param,
          }
          break
        }
        const provider = realmOf?.(target)
        if (opposite(provider)) {
          if (optional) {
            args.push("nil")
            continue
          }
          skip = {
            reason:
              "required dependency " + (target.name?.text ?? "<anonymous>") + " is @" + provider + "-only",
            node: param,
          }
          break
        }
      }
      if (optional) {
        args.push("nil")
        continue
      }
      fail(param, "Missing @Service for " + checker.typeToString(type) + "; import a value or use @Inject")
    }
    if (skip) {
      if (!skipped.has(c)) markSkipped(c, skip.reason, skip.node)
      visiting.delete(c)
      return undefined
    }
    const id = "c" + done.size
    done.set(c, id)
    for (const injection of injections) {
      if (injection.optional) {
        if (!seenOptionals.has(injection.requirement)) {
          seenOptionals.add(injection.requirement)
          optionals.push(injection.requirement)
        }
      } else if (!seenRequirements.has(injection.requirement)) {
        seenRequirements.add(injection.requirement)
        requirements.push(injection.requirement)
      }
    }
    if (injections.length) deferred = true
    entry.push("export { " + c.name.text + " as " + id + ' } from "./' + classes.get(c) + '"')
    code.push(
      "local " + id + " = construct(exports." + id + (args.length ? ", " + args.join(", ") : "") + ")",
    )
    for (const m of c.members) {
      if (!active(m) || !ts.isMethodDeclaration(m)) continue
      const ds = classDec(m)
      const gm = ds.get("GameMethod")
      if (gm) {
        if (!ts.isIdentifier(m.name) || m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword))
          fail(m, "Expected named instance @GameMethod")
        const name = literal(gm.arguments[0], gm)
        if (gameMethods.has(name)) fail(m, "Duplicate @GameMethod " + name + " in " + realm + " realm")
        if (gameMethods.size === 0)
          code.push(`local function __weldGameMethod(name, callback)
    local owner = __weldGame
    if type(owner) ~= "table" then error("Weld: no gamemode table for " .. name) end
    local previous = rawget(owner, name)
    local wrapper
    local function inherited()
        local base = owner.BaseClass
        return base and base[name]
    end
    wrapper = function(gm, ...)
        local method = inherited()
        local function base(...)
            if type(method) == "function" and method ~= wrapper then return method(gm, ...) end
        end
        return callback(base, ...)
    end
    owner[name] = wrapper
    __weldCleanup(function()
        local function restore(target)
            if target and target[name] == wrapper then target[name] = previous or inherited() end
        end
        restore(owner)
        if gmod and gmod.GetGamemode then restore(gmod.GetGamemode()) end
    end)
end`)
        gameMethods.add(name)
        firstGameMethod = firstGameMethod ?? m
        const key = JSON.stringify(m.name.text)
        code.push(
          "__weldGameMethod(" +
            name +
            ", function(base, ...) return " +
            id +
            "[" +
            key +
            "](" +
            id +
            ", base, ...) end)",
        )
      }
      for (const kind of ["Hook", "Command"]) {
        const call = ds.get(kind)
        if (!call) continue
        if (!ts.isIdentifier(m.name) || m.modifiers?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword))
          fail(m, "Expected named instance method")
        const name = literal(call.arguments[0], call)
        const key = JSON.stringify(m.name.text)
        const signature = checker.getSignatureFromDeclaration(m)
        const multi = kind === "Hook" && signature ? hookMultiReturn(signature.getReturnType()) : undefined
        const cb = multi
          ? "function(...) local result = " +
            id +
            "[" +
            key +
            "](" +
            id +
            ", ...); if result == nil then return end; " +
            "return unpack(result, 1, " +
            (multi.arity ?? "result.__weldMultiReturn") +
            ") end"
          : "function(...) return " + id + "[" + key + "](" + id + ", ...) end"
        code.push(
          kind === "Hook"
            ? "listen(" + name + ', "' + id + "/" + m.name.text + '", ' + cb + ")"
            : "command(" + name + ", " + cb + ")",
        )
      }
    }
    const uiMeta = ui?.get(c)
    if (uiMeta) {
      for (const spec of uiMeta.hudPaint) {
        needsUi = true
        needsReset = true
        const key = JSON.stringify(spec.method)
        const alive = spec.alive ? "if not IsValid(me) or not me:Alive() then return end; " : ""
        code.push(
          "listen(" +
            JSON.stringify(spec.event) +
            ", " +
            JSON.stringify(id + "/" + spec.method) +
            ", function() local me = LocalPlayer(); " +
            alive +
            "exports.__weldResetUi(); " +
            id +
            "[" +
            key +
            "](" +
            id +
            ", me, exports.__weldUi) end)",
        )
      }
      if (uiMeta.fonts.length) {
        needsFonts = true
        needsReset = true
        for (const font of uiMeta.fonts) {
          const assignment =
            id +
            "[" +
            JSON.stringify(font.property) +
            "] = exports.__weldFonts.get(" +
            JSON.stringify(font.family) +
            ", exports.__weldPx(" +
            String(font.size) +
            "), " +
            String(font.weight) +
            ")"
          code.push(assignment)
          uiResize.push(assignment)
        }
      }
      if (uiMeta.hideHud.length) {
        const names = uiMeta.hideHud.map((n) => "name == " + JSON.stringify(n)).join(" or ")
        code.push(
          'listen("HUDShouldDraw", ' +
            JSON.stringify(id + "/hidehud") +
            ", function(name) if " +
            names +
            " then local me = LocalPlayer(); if IsValid(me) and me:Alive() then return false end end end)",
        )
      }
    }
    code.push(
      "if " + id + ".onStop then __weldCleanup(function() " + id + ":onStop() end) end",
      "if " + id + ".onStart then " + id + ":onStart() end",
    )
    const info = classDec(c).get("Service")?.arguments[0]
    if (info) {
      if (!ts.isObjectLiteralExpression(info)) fail(info, "Expected inline service metadata")
      const field = (k: string) =>
        info.properties.find(
          (x): x is ts.PropertyAssignment => ts.isPropertyAssignment(x) && x.name.getText() === k,
        )?.initializer
      const v = field("version")
      const sem = v && ts.isStringLiteral(v) ? semver.parse(v.text) : null
      if (!sem || sem.prerelease.length) fail(info, "Expected stable SemVer")
      const key = literal(field("provide"), info)
      if (!seenProvided.has(key)) {
        seenProvided.add(key)
        provided.push(key)
      }
      code.push("publish(" + key + ", {" + [sem.major, sem.minor, sem.patch].join(",") + "}, " + id + ")")
    }
    return id
  }
  const entities = options.entities
  if (entities && entities.size) {
    // The engine creates real entities/weapons; Weld only builds the template
    // table. Field initializers run once for the template here, and the engine
    // deep-copies table fields per instance. Methods are copied from the class
    // prototype chain; TSTL internals are skipped. Registration is persistent:
    // there is no unregister API, and re-including the addon re-registers.
    code.push(`local function __weldEntityRegister(cls, name, base, kindType, kind)
    local t = {}
    local proto = cls.prototype
    local obj = setmetatable({}, proto)
    if proto.____constructor then obj:____constructor() end
    for k, v in pairs(obj) do
        if type(k) == "string" then t[k] = v end
    end
    local seen = {}
    local node = proto
    while node do
        for k, v in pairs(node) do
            if not seen[k] then
                seen[k] = true
                if type(k) == "string" and type(v) == "function"
                    and k ~= "constructor" and k ~= "__index" and k ~= "__newindex"
                    and k ~= "__tostring" and string.sub(k, 1, 4) ~= "____" then
                    t[k] = v
                end
            end
        end
        node = getmetatable(node)
    end
    t.Base = base
    if kind == "sent" then t.Type = kindType end
    if kind == "sent" then
        scripted_ents.Register(t, name)
    else
        weapons.Register(t, name)
    end
end`)
    let entityIndex = 0
    for (const [c, meta] of entities) {
      const id = "e" + entityIndex++
      if (!c.name) fail(c, "SENT/SWEP classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      const name = JSON.stringify(meta.name),
        base = JSON.stringify(meta.base)
      const type = meta.type ? JSON.stringify(meta.type) : "nil",
        kind = JSON.stringify(meta.kind)
      // A template constructor error is reported with the class name and must
      // not stop other entities or the rest of the addon from registering.
      code.push(
        "do local ok, err = pcall(__weldEntityRegister, exports." +
          id +
          ", " +
          name +
          ", " +
          base +
          ", " +
          type +
          ", " +
          kind +
          "); " +
          "if not ok then report(" +
          JSON.stringify((meta.kind === "sent" ? "SENT " : "SWEP ") + meta.name + " failed to register: ") +
          " .. tostring(err)) end end",
      )
    }
  }
  const surfaces = options.surfaces
  if (surfaces && surfaces.size) {
    needsUi = true
    needsSurface = true
    code.push(`local function __weldSurfaceInstance(cls)
    local self = setmetatable({}, cls.prototype)
    if self.____constructor then self:____constructor() end
    return self
end`)
    let surfaceIndex = 0
    for (const [c, meta] of surfaces) {
      const idx = surfaceIndex++
      const id = "s" + idx
      if (!c.name) fail(c, "@Surface3D classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      code.push("local " + id + " = __weldSurfaceInstance(exports." + id + ")")
      if (meta.fonts.length) {
        needsFonts = true
        needsReset = true
        code.push(
          [
            "local function __weld_surface_fonts_" + idx + "(self)",
            ...meta.fonts.map(
              (font) =>
                "  self[" +
                JSON.stringify(font.property) +
                "] = exports.__weldFonts.get(" +
                JSON.stringify(font.family) +
                ", exports.__weldPx(" +
                String(font.size) +
                "), " +
                String(font.weight) +
                ")",
            ),
            "end",
          ].join("\n"),
        )
        code.push("__weld_surface_fonts_" + idx + "(" + id + ")")
        uiResize.push("__weld_surface_fonts_" + idx + "(" + id + ")")
      }
      const event = meta.translucent ? "PostDrawTranslucentRenderables" : "PostDrawOpaqueRenderables"
      const scale = String(meta.width / meta.pixels[0])
      const maxSq = String(meta.maxDistance * meta.maxDistance)
      const lines: string[] = []
      lines.push('listen("' + event + '", "' + id + '/surface", function(bDrawingDepth, bDrawingSkybox)')
      lines.push("  if bDrawingDepth or bDrawingSkybox then return end")
      lines.push("  local pos = " + id + ":origin()")
      lines.push("  if pos == nil then return end")
      lines.push("  local eye = EyePos()")
      lines.push("  if pos:DistToSqr(eye) > " + maxSq + " then return end")
      if (meta.face === "world") {
        lines.push("  local ang = " + id + ":angles()")
      } else {
        lines.push("  local ang = (pos - eye):GetNormalized():Angle()")
        lines.push("  ang.p = 0")
        lines.push("  ang:RotateAroundAxis(ang:Up(), -90)")
        lines.push("  ang:RotateAroundAxis(ang:Forward(), 90)")
      }
      lines.push("  cam.Start3D2D(pos, ang, " + scale + ")")
      if (meta.ignoreZ) lines.push("  cam.IgnoreZ(true)")
      lines.push(
        "  exports.__weldBeginSurfaceUi(" + String(meta.pixels[0]) + ", " + String(meta.pixels[1]) + ")",
      )
      // Always unwind the shared drawing state before propagating a paint error.
      lines.push("  local ok, err = pcall(" + id + ".paint, " + id + ", exports.__weldUi)")
      lines.push("  exports.__weldEndSurfaceUi()")
      if (meta.ignoreZ) lines.push("  cam.IgnoreZ(false)")
      lines.push("  cam.End3D2D()")
      lines.push("  if not ok then error(err, 0) end")
      lines.push("end)")
      code.push(lines.join("\n"))
    }
  }
  const panels = options.panels
  if (panels && panels.size) {
    code.push(`local function __weldPanelRegister(cls, className, base, instances, assignFonts)
    local t = {}
    local proto = cls.prototype
    local lifecycle = { init = "Init", paint = "Paint", paintOver = "PaintOver", layout = "PerformLayout", think = "Think", onRemove = "OnRemove" }
    local seen = {}
    local userInit
    for k, v in pairs(proto) do
        if type(k) == "string" and type(v) == "function" then
            if k ~= "____constructor" and string.sub(k, 1, 4) ~= "____" and k ~= "constructor" and k ~= "__index" and k ~= "__newindex" then
                local name = lifecycle[k] or k
                if k == "init" then userInit = v else t[name] = v end
                seen[k] = true
                seen[name] = true
            end
        end
    end
    local node = getmetatable(proto)
    while node do
        for k, v in pairs(node) do
            if type(k) == "string" and type(v) == "function" and not seen[k]
                and not lifecycle[k] and k ~= "____constructor" and k ~= "constructor"
                and k ~= "__index" and k ~= "__newindex" and string.sub(k, 1, 4) ~= "____" then
                t[k] = v
                seen[k] = true
            end
        end
        node = getmetatable(node)
    end
    local baseTable = vgui.GetControlTable(base)
    if not baseTable then
        local bc = rawget(_G, "baseclass")
        if bc and bc.Get then baseTable = bc.Get(base) end
    end
    t.BaseClass = baseTable
    t.Init = function(self)
        if proto.____constructor then proto.____constructor(self) end
        self.BaseClass = baseTable
        if instances then instances[self] = true end
        if assignFonts then assignFonts(self) end
        if userInit then userInit(self) end
    end
    cls.__weldPanelName = className
    vgui.Register(className, t, base)
end`)
    let panelIndex = 0
    const panelRefresh: string[] = []
    for (const [c, meta] of panels) {
      const idx = panelIndex++
      const id = "p" + idx
      if (!c.name) fail(c, "@Panel classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      let instancesExpr = "nil",
        fontsExpr = "nil"
      if (meta.fonts.length) {
        needsFonts = true
        needsReset = true
        const instances = "__weld_panel_instances_" + idx
        code.push("local " + instances + ' = setmetatable({}, { __mode = "k" })')
        code.push(
          [
            "local function __weld_panel_fonts_" + idx + "(self)",
            ...meta.fonts.map(
              (font) =>
                "  self[" +
                JSON.stringify(font.property) +
                "] = exports.__weldFonts.get(" +
                JSON.stringify(font.family) +
                ", exports.__weldPx(" +
                String(font.size) +
                "), " +
                String(font.weight) +
                ")",
            ),
            "end",
          ].join("\n"),
        )
        instancesExpr = instances
        fontsExpr = "__weld_panel_fonts_" + idx
        panelRefresh.push(
          "for self in pairs(" +
            instances +
            ") do if IsValid(self) then __weld_panel_fonts_" +
            idx +
            "(self) end end",
        )
      }
      const className = '__weldId .. "." .. ' + JSON.stringify(c.name.text)
      code.push(
        "do local ok, err = pcall(__weldPanelRegister, exports." +
          id +
          ", " +
          className +
          ", " +
          JSON.stringify(meta.base) +
          ", " +
          instancesExpr +
          ", " +
          fontsExpr +
          "); " +
          "if not ok then report(" +
          JSON.stringify("Panel " + c.name.text + " failed to register: ") +
          " .. tostring(err)) end end",
      )
    }
    if (panelRefresh.length) {
      code.push(
        'listen("OnScreenSizeChanged", "__weld_ui_panels", function() exports.__weldResetUi(); ' +
          panelRefresh.join("; ") +
          " end)",
      )
    }
  }
  for (const c of classes.keys()) instantiate(c)
  if (needsReset) {
    const refresh = uiResize.length
      ? "exports.__weldResetUi(); " + uiResize.join("; ")
      : "exports.__weldResetUi()"
    code.push('listen("OnScreenSizeChanged", "__weld_ui", function() ' + refresh + " end)")
  }
  if (needsUi || needsFonts) {
    if (!options.sdkModule) throw Error("Internal compiler error: UI code requires the drawing SDK module")
    const bindings: { from: string; as: string }[] = []
    if (needsUi) bindings.push({ from: "Ui", as: "__weldUi" })
    if (needsReset) bindings.push({ from: "resetUi", as: "__weldResetUi" })
    if (needsFonts) {
      bindings.push({ from: "Fonts", as: "__weldFonts" })
      bindings.push({ from: "px", as: "__weldPx" })
    }
    if (needsSurface) {
      bindings.push({ from: "beginSurfaceUi", as: "__weldBeginSurfaceUi" })
      bindings.push({ from: "endSurfaceUi", as: "__weldEndSurfaceUi" })
    }
    if (bindings.length) {
      const moduleId = options.sdkModule("drawing")
      // Re-export the bindings so the generated init code (outside the TSTL
      // bundle) can reach them through the main module's exports table. A
      // plain import would be elided by TypeScriptToLua as unused.
      entry.unshift(
        "export { " + bindings.map((b) => b.as).join(", ") + " }",
        "import { " + bindings.map((b) => b.from + " as " + b.as).join(", ") + ' } from "./' + moduleId + '"',
      )
    }
  }
  if (firstGameMethod && deferred)
    fail(
      firstGameMethod,
      "@GameMethod cannot use deferred external service startup; use bundled services or independent hooks",
    )
  return {
    gameMethods: gameMethods.size > 0,
    entry: entry.join("\n"),
    init: code.join("\n"),
    registrationBlocks: code,
    deferred,
    // Runtime-section hints: `construct` and the DI registry are only needed
    // for classes that are instantiated or publish a service. Entity classes
    // register through the self-contained __weldEntityRegister helper.
    instantiated: done.size > 0 || provided.length > 0,
    classes: done.size > 0 || provided.length > 0,
    requirements: "{" + requirements.join(", ") + "}",
    provides: "{" + provided.join(", ") + "}",
    optionals: "{" + optionals.join(", ") + "}",
  }
}
