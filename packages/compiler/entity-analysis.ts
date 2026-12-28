import ts from "typescript"
import path from "node:path"
import { sdk } from "./project.ts"
import { decorators, fail, owner, type Realm } from "./realms.ts"
import type { Project } from "../package-manager/index.ts"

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

export function analyzeEntities(program: ts.Program, checker: ts.TypeChecker, projects: Map<string, Project>, scope: (node: ts.Node) => Realm) {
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
  return entityDefs
}
