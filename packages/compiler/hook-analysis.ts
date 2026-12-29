import ts from "typescript"
import type { Project } from "../package-manager/index.ts"
import path from "node:path"
import { decorators, fail, symbol, type Realm } from "./realms.ts"
import { sdk, packages } from "./project.ts"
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

export function hookValidator(
  program: ts.Program,
  p: Project,
  warn: (n: ts.Node, code: string, message: string) => void,
) {
  const checker = program.getTypeChecker()
  const { clientHooks, serverHooks, menuHooks } = hookRealms(program)
  return function validateHook(n: ts.Node, side: Realm) {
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
        if (!ts.isStringLiteralLike(gameMethod.arguments[0])) fail(n, "@GameMethod requires a literal name")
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
        ((owner.ns === "Hooks" && owner.name === "add") || (owner.ns === "hook" && owner.name === "Add"))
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
  }
}
