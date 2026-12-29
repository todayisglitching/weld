import ts from "typescript"
import type { RegistrationOptions, RegistrationOutput } from "./registration.ts"
import { decorators, fail } from "./realms.ts"
import { literal } from "./syntax.ts"
export function methodRegistration(
  checker: ts.TypeChecker,
  active: (node: ts.Node) => boolean,
  realm: RegistrationOptions["realm"],
  { code }: RegistrationOutput,
) {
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

  function registerMethods(c: ts.ClassDeclaration, id: string) {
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
  }
  function finish(deferred: boolean) {
    if (firstGameMethod && deferred)
      fail(
        firstGameMethod,
        "@GameMethod cannot use deferred external service startup; use bundled services or independent hooks",
      )

    return gameMethods.size > 0
  }
  return { registerMethods, finish }
}
