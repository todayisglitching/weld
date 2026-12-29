# Client, server and shared code

> Try the [native realm split](../website/realms.md) first. Use this reference when diagnosing a shared import, decorator or realm restriction; emitted client code is always visible to players.

Garry's Mod has separate server and client Lua states. Weld treats `shared` as
a compile-time classification: shared code is compiled into *both* realm
bundles, not into a third state. Each addon is compiled twice and the two
bundles are independent. Server-realm code is not present in the client file;
client-realm code is not present in the server file.

The compiler performs the split on TypeScript before TypeScriptToLua runs. The
emitted GLua is tested for the absence of the opposite realm's marker strings
in the final files, not only in intermediate output.

Shared files are included in both bundles. If you guard server logic with
`if (SERVER)` inside a shared file, that logic still ships to clients (inside
the guard); runtime guards are not a compile-time split. Put code that must
not ship in a server file, a `@Server()` method/class, or a server-only
module. Conversely, client-only APIs used in shared code are rejected even
when guarded (see below).

## File classification

For a source file inside a package:

1. Any path directory named `client`, `server` or `shared` classifies it, e.g.
   `src/client/hud.ts` or `src/server/wallet.ts`.
2. A filename suffix `.client.ts`, `.server.ts` or `.shared.ts` classifies it.
3. If both a directory and a suffix classify the file and disagree, compilation
   fails with a file-level error. Agreeing classifications are accepted.
4. A file with neither is `shared`.

`.d.ts` files are not affected by the suffix rule. Paths outside the package
(Weld SDK files themselves) are shared. Files in imported libraries are
classified the same way, relative to their own package.

Examples:

```
src/client/hud.ts             client
src/server/wallet.ts          server
src/shared/format.ts          shared
src/entities.ts               shared
src/entities.client.ts        client
src/client/form.shared.ts     error: conflicting file realms
```

## Decorator classification

`@Client()`, `@Server()` and `@Shared()` can decorate a class or a method. The
realm of a node is inherited from its containing file or class; a decorator may
narrow it but may not contradict it:

- A plain (undecorated) class in a shared file is shared. Its methods can be
  individually marked `@Client()`, `@Server()` or `@Shared()`.
- `@Client()` on a class puts the whole class in the client bundle. Its
  unmarked members inherit client. A method marked `@Server()` in that class is
  an error, not a silent split.
- A class or method in `src/client/` is client. Marking it `@Server()` or
  `@Shared()` is an error.
- A method may be marked `@Shared()` only when its enclosing realm is shared.
- Using two different realm decorators on one node is an error.
- A class must allow the compiler to split it. Decorate only classes and
  methods with Weld realm decorators; other uses are rejected.

For example, this is valid in a shared file:

<!-- weld-check -->
```ts
import { Addon, Client, Hook, Server, Shared, type Player } from "@weld/core"
import { Draw } from "@weld/drawing"

const white = Color(255, 255, 255)

@Addon({ name: "Example" })
export class Example {
  @Server()
  @Hook("PlayerInitialSpawn")
  onJoin(player: Player) {
    player.chat("Welcome!")
  }

  @Client()
  @Hook("HUDPaint")
  drawHUD() {
    Draw.text("Hello", 20, 20, white)
  }

  @Shared()
  calculateReward(level: number): number {
    return level * 100
  }
}
```

The client bundle contains `drawHUD` and `calculateReward`; the server bundle
contains `onJoin` and `calculateReward`. The client bundle also contains the
class constructor and field initializers that are safe in that realm. If an
initializer, constructor, callback, static member or field of a class references
server-only code, the client build fails even if that member is never called;
such code must be marked for the server realm or moved into a server method or
file. This is intentional: the compiler does not guess at runtime control flow
or side effects.

## Imports and transitive checks

- Only static imports are supported. Dynamic `import()`, `eval`, `require` and
  `Function` are rejected in Weld code because they defeat physical exclusion
  and the dependency model.
- A runtime import from client code into server code (or the reverse) is an
  error at the import specifier, with file, line and column. This applies
  transitively: a shared module reached from a client file may not contain a
  runtime import of server code.
- Type-only imports are erased and may name types from the opposite realm.
  An import counts as type-only when the clause is `import type` or every named
  binding is marked `type`. A mixed import has a runtime part and is checked as
  such. Use explicit `import type` for contracts.
- A side-effect import of an opposite-realm module in a *shared* file is
  removed from the bundle that does not own that module, with a
  `W-SIDE-EFFECT-DROPPED` warning naming the target. Other forms of
  cross-realm imports fail rather than being silently removed.
- Across package boundaries, a runtime import is allowed only when the target
  is a declared direct dependency of kind `library`. Plugin code is never
  bundled; a plugin contract must be imported with `import type` and reached
  through `@Inject` (see [dependency-injection.md](dependency-injection.md)).
  An undeclared transitive dependency is an error.
- Shared modules are included in both bundles. Unused SDK imports are pruned
  per realm; user library code is not tree-shaken.

## Native functions and side markers

The GMod bindings mark functions that only exist in one state. For example
`LocalPlayer`, `ScrW`, `ScrH`, `Material`, `chat`, `input`, `draw`, `surface`
and the client network send functions are client-only, while
`util.AddNetworkString` and server sends are server-only. The compiler checks
every reference to these declarations:

- client-only API in a server or shared (unmarked) function is an error;
- server-only API in a client or shared (unmarked) function is an error;
- the API is allowed inside an explicitly marked `@Client()`/`@Server()` method
  or class, or in a file of that realm.

Consequently `if (CLIENT) { LocalPlayer() }` in shared code does not compile.
Put the client block in a client-realm method or file, and share the typed
contract instead. This strictness is what lets the compiler certify that code
can physically be removed.

The error is not limited to direct calls. A reference to a method declared in a
server-only method/class from client code is rejected, and so is a reference to
an SDK alias from the wrong side. Indirect access that would lose the compiler's
metadata — bracket access, destructuring, spread and structural conversion of
objects carrying realm-specific members or SDK aliases — is rejected with a
request to use direct property access. Aliases such as `player.health` and
`player.chat(...)` are rewritten only for direct property access; a direct
call becomes `player:Health()` / `player:ChatPrint(...)`.

Explicit `any`/`unknown` casts erase the type information these checks use.
For example, `(player as any).SetHealth(999)` is not rejected and
`(player as any).health` is not lowered. Weld prints a `W-ANY-CAST` warning
when the cast erases SDK realm or lowering metadata, but the warning is not a
proof: keep SDK values typed and use direct property access. The realm and
alias guarantees apply to statically typed SDK values.

## Hooks

`@Hook("Event")` requires a key of the typed `HookMap`. Weld ships 267
Garry's Mod hooks generated from the GMod Wiki, with parameter names, return
types and a full reference in [hooks.md](hooks.md).

Realm classification is driven by JSDoc tags on the `HookMap` members:

- `/** @client */` — client-only events such as `HUDPaint`, `HUDShouldDraw`,
  `CalcView`, `CreateMove` and `PlayerButtonDown`;
- `/** @server */` — server-only events such as `PlayerInitialSpawn`,
  `PlayerSpawn`, `EntityTakeDamage`, `PlayerSay`, `PlayerUse` and
  `PlayerLoadout`;
- `/** @menu */` — hooks that only run in the main menu. A hook is menu-only
  when it has `@menu` and neither `@client` nor `@server`; registering one from
  a Weld bundle (which does not run in the menu state) is an error. Hooks
  tagged both `@client` and `@menu`, such as `CloseDermaMenus`, remain usable
  client hooks.
- no tag — shared events such as `Think`, `Tick`, `EntityFireBullets`,
  `StartCommand` and `ScalePlayerDamage`.

A server method cannot register a client hook and vice versa. A shared method
that registers a realm-specific event is included in both bundles; the engine
only calls it where the event exists. The compiler reads the tags from the
merged `HookMap`, so custom hooks declared through module augmentation with
the same tag convention are checked too:

```ts
declare module "@weld/core" {
  interface HookMap {
    /** @client */
    MyHudEvent: (this: void, value: number) => void
  }
}
```

(The JSDoc comment must be on the line before the member, as usual in
TypeScript.) The same literal-event check applies to direct
`Hooks.add("Event", id, fn)` and native `hook.Add("Event", id, fn)` calls in
explicitly client/server code. A computed event variable is not checked
statically. Managed hook IDs are namespaced and cleaned up on disposal. Native
`hook.Add` callers own their IDs and cleanup.

Hook handler returns follow the GMod chain. A handler that returns `undefined`
(or has no return) continues the chain; returning a boolean, string, entity or
other documented value supplies the override. The typed signatures therefore
end in `| Passive` where the engine accepts a return. Multi-return hooks such as
`CalcMainActivity`, `CalcViewModelView`, `CheckPassword`,
`GetMotionBlurValues` and `PlayerCanHearPlayersVoice` return a
`HookMultiReturn<[...]>` built with `multi(...)`; `@Hook` and `Hooks.add` unpack
it into separate Lua return values. Raw native `hook.Add` is not wrapped and
passes the handler's return value through unchanged, so use `@Hook` or
`Hooks.add` for multi-return hooks.

Hook methods can be declarative (`@Server() @Hook("EntityTakeDamage")`) or
imperative (`Hooks.add("EntityTakeDamage", id, callback)`); both are owned and
removed on reload/shutdown. See [hooks.md](hooks.md) for the complete list.

## Generated bundle layout

The compiler produces a small loader and two bundles:

```
dist/<addon>/
  addon.json
  lua/autorun/weld_<addon>.lua
  lua/weld_<addon>/server.lua
  lua/weld_<addon>/client.lua
```

This simplified loader shows the two entry points. The emitted loader also
sends every split `client_N.lua` and `client_reg_N.lua` part. Both realms can
load their own `*_reg_N.lua` blocks. A transition to a bare addon can stop
an existing managed instance through the loader.

```lua
if SERVER then
    AddCSLuaFile("weld_<addon>/client.lua")
    include("weld_<addon>/server.lua")
else
    include("weld_<addon>/client.lua")
end
```

Files under `lua/autorun/` are sent to clients automatically by GMod. The
client bundle is additionally marked with `AddCSLuaFile` on the server. A
gamemode writes the equivalent logic into `gamemode/init.lua` and
`gamemode/cl_init.lua`. Libraries have no loader; their modules are compiled
into the addons that import them.

A registration is emitted only into the bundle that contains its class. A
server class with a `PlayerInitialSpawn` hook is not registered client-side; a
client HUD class with `@Client()` is not registered server-side. The compiler
generates `listen(...)`/`command(...)` calls, service construction, `onStart`
and cleanup; no decorator objects exist at runtime.

## Diagnostics and tested limits

Unsupported or unsafe constructs fail during `weld build`/`weld check`,
with the TypeScript file and position, rather than producing a bundle that
fails later in game. Covered errors include:

- conflicting file realms and conflicting decorators;
- runtime imports across realms and transitive leaks;
- undeclared dependencies and runtime imports of plugin code;
- realm-specific natives accessed from shared code or the other realm;
- indirect access to lowered aliases and realm-specific members;
- dynamic loading;
- hooks in the wrong realm;
- TypeScript type errors, including invalid hook signatures (for example, a
  `HUDPaint` handler with a `Player` parameter does not type-check);
- dependency injection cycles, missing services and incompatible tokens.

Known limits of the analysis are listed in [limitations.md](limitations.md):
it is flow-insensitive, only literal hook events are checked, and user code is
not tree-shaken. See [architecture.md](architecture.md) for the implementation
and [tests/realms.test.ts](../tests/realms.test.ts) for executable examples.
