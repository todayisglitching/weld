import ts from "typescript"
import path from "node:path"
import { sdkName } from "./project.ts"
import type { Project } from "../package-manager/index.ts"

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
export function owner(file: string, projects: Map<string, Project>) {
  return [...projects.values()]
    .filter((p) => {
      // TypeScript uses "/" even when the package manager returns Windows paths.
      const relative = path.relative(p.dir, file)
      return !path.isAbsolute(relative) && relative !== ".." && !relative.startsWith(".." + path.sep)
    })
    .sort((a, b) => b.dir.length - a.dir.length)[0]
}
export function fileRealm(f: ts.SourceFile, projects: Map<string, Project>): Realm {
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
export function opposite(a: Realm, b: Realm) {
  return a !== "shared" && a !== b
}
/** Compiler and editor diagnostics share a single symbol-based scope policy. */
export function realmResolver(checker: ts.TypeChecker, projects: Map<string, Project>) {
  const scopes = new Map<ts.Node, { realm: Realm; realmOrigin: string }>()
  function at(n: ts.Node): { realm: Realm; realmOrigin: string } {
    const cached = scopes.get(n)
    if (cached) return cached
    if (ts.isSourceFile(n)) {
      const result = { realm: fileRealm(n, projects), realmOrigin: "file" }
      scopes.set(n, result)
      return result
    }
    const inherited = at(n.parent)
    const explicit = [...decorators(n, checker).keys()].filter((k) =>
      ["Client", "Server", "Shared"].includes(k),
    )
    const side = explicit[0]?.toLowerCase() as Realm | undefined
    if (explicit.length > 1 || (side && opposite(inherited.realm, side))) fail(n, "Conflicting realm decorators")
    if (side && !ts.isMethodDeclaration(n) && !ts.isClassDeclaration(n)) fail(n, "Split only classes or methods")
    const result = side ? { realm: side, realmOrigin: ts.SyntaxKind[n.kind] + " decorator" } : inherited
    scopes.set(n, result)
    return result
  }
  return { at, scope: (n: ts.Node) => at(n).realm }
}
