# Typed GMod bindings

> Start with the [first addon](../website/start.md). Use this reference to translate a familiar GLua function or method into typed TypeScript; the engine references below remain authoritative.

Weld ships a curated TypeScript declaration of the Garry's Mod API in
[packages/core/index.ts](../packages/core/index.ts), with ambient globals in
[packages/core/native.d.ts](../packages/core/native.d.ts). The 2.0 SDK includes typed
engine classes, library functions, Derma controls and 267 hooks. It covers a
curated subset of the engine API.
Use declaration merging to add missing methods without patching Weld.

## Maintaining the SDK

The editable class bindings live in [scripts/core](../scripts/core/).
Run these commands from a source checkout after installing dependencies.

```sh
pnpm sdk:generate
pnpm check
pnpm coverage
pnpm test
```

Generation works offline. It builds `packages/core/index.ts` from the
reviewed TypeScript fragments, checks the candidate against the native
declarations, then refreshes the table in `docs/hooks.md` used by both
languages. Commit the inputs and generated changes together. The read-only
`pnpm sdk:verify` runs inside `pnpm check` and catches stale outputs.

| Change | Edit |
| --- | --- |
| Entity, Player, Weapon, NPC, Vehicle, PhysObj | `entity`, `player`, `weapon`, `npc`, `vehicle`, `physics` in `scripts/core/*.ts.in` |
| Panel and Derma controls | `panel.ts.in`, `derma.ts.in` |
| Vectors, matrices, materials, traces, handles and other objects | `values.ts.in`, `types.ts.in`, `file.ts.in`, `objects.ts.in` |
| Hook signatures | `hooks.ts.in` |
| Decorators, entity bases and Signal | `runtime.ts.in` |
| Globals and native libraries | `packages/core/native.d.ts` |

The fragments share one TypeScript module. Keep overloads together. For a
getter, write just `readonly GetPos: Accessor<Vector>` and any applicable
`/** @server */` or `/** @client */` tag. The [generator](../scripts/gmod-core.ts)
creates the hidden Lua method and matching annotations. For shared hooks
that also run in the menu use `@alsoMenu`. A lone `@menu` means menu-only.
Keep `native.d.ts` an ambient script. Inline types such as
`import("./index").Player` preserve the global Lua names.

### Reviewing Wiki changes

The initial baseline was recovered from the Weld 2.0 declarations.
The [2026-12-26 inventory](../scripts/gmod-api-snapshot.json) preserves
names. The original extraction scripts and complete Wiki signatures are
unavailable. To check specific class methods against the current Wiki,
use a new JSON path and a new review directory.

```sh
pnpm sdk:fetch --out methods.json Entity:GetPos Entity:SetPos Player:Nick
pnpm sdk:update --docs methods.json --out review
```

Only the fetch step needs the network. It reads public Facepunch Wiki
source pages, records the URL with each signature and marks the cache
as partial. Missing pages or unsupported markup can stop the import.
Save the JSON with the change when its provenance matters. The updater
can also scan `--lua /path/to/garrysmod/lua` without executing Lua. That
provides names and argument hints only.

Review `report.json`, `class.additions.ts` and `native.additions.d.ts`.
Check realm restrictions, optional arguments, nil cases, overloads and
multiple Lua returns before copying selected members into the inputs above.
Record deliberate differences next to the declaration. Add a binding
fixture for the emitted Lua call and any realm restrictions, then regenerate
and run the checks. Neither fetch nor review edits the SDK.

### Class report

Run `pnpm sdk:report > classes-report.md` for a Markdown summary of the
pinned classes. The columns count declared client, server and shared names
once each, including inherited methods. The exceptions list identifies
deprecated, excluded, missing and ambiguous entries. Realm counts describe
the SDK annotations. Use the Wiki review workflow above to check them
against current engine documentation.

## Accessors and methods

Zero-argument getters are callable accessor properties. Both forms compile to
the real colon call:

```ts
player.Nick
player.Nick()
// both become player:Nick()
```

The type is `Accessor<T> = T & (() => T)`. `@weldAccessor` rewrites reads and
calls to a hidden `__weld_*` method; `@customName` emits the real GMod method
name. Parameterised operations and type predicates remain ordinary methods:
`player.HasWeapon("weapon_crowbar")`, `player.Give("weapon_crowbar")`,
`player.IsPlayer()`.

The same pattern applies to `Entity`, `Weapon`, `Vehicle`, `NPC`, `Panel`,
`CTakeDamageInfo`, `CUserCmd`, `CMoveData`, `PhysObj` and other supporting
types. A method used as a value without `()` does not fail TypeScript in a
string expression, but Weld emits `W-METHOD-VALUE`.

## Native permissions

`Player.IsAdmin()`, `IsSuperAdmin()`, `IsUserGroup(name)` and `GetUserGroup()`
use the engine bindings directly. Server code can also call `SetUserGroup(name)`.
For settings records, handle a missing SteamID with
`util.GetUserGroups()[ply.SteamID()]?.group`. The current declaration includes
`undefined` for absent entries. The optional [CAMI library](../libraries/cami/README.md)
handles named privileges for third-party admin mods.

## What is typed

- **Player**: team/admin/bot/connection getters, `GetEyeTrace`,
  `GetEyeTraceNoCursor`, `GetAimVector`, `GetFOV`, weapon and ammo methods,
  movement speeds, `Freeze`, `Kill`, `SetUserGroup`, `Spectate`, PData methods
  (`GetPData`/`SetPData`/`RemovePData`), `GetViewModel`, and more.
- **Entity**: model, color, material, collision and solid state, gravity,
  velocity, angles, parent/owner, move type, networking values
  (`GetNW*`/`SetNW*`), bones, physics objects, health and damage methods.
- **Weapon**: hold type, next-fire timestamps, clips, ammo types, animation,
  primary/secondary attack.
- **Player/Entity/Vehicle/NPC/Panel** supporting types: `GetPos*`, `GetAngles`,
  `GetVelocity`, `SetParent`, `GetOwner`, vehicle driver/passenger access,
  NPC state/target/squad methods and Panel text/size/position/visibility
  methods.
- **Value types**: `Vector` (`Dot`, `DotProduct`, `Cross`, `Add`, `Sub`,
  `Mul`, `Div`, `Normalize`, `Zero`, length getters), `Angle` (`Add`, `Sub`,
  `Mul`, `Div`, `Normalize`, `Zero`, `RotateAroundAxis`, `IsZero`),
  `GameColor:ToHSV()` and a minimal `VMatrix`.
- **Hook objects**: `CTakeDamageInfo` getters/setters, `CUserCmd` mouse getters,
  `CMoveData` angles/buttons, `PhysObj` forces/velocity/damping/mass/material,
  `CRecipientFilter` recipient methods and `NPCMove`/`Vehicle` helpers.
- **Ambient bindings**: existing hooks, timers, console commands, chat, drawing,
  surface, materials, fonts, input and basic networking remain available.

Bound methods that the wiki marks server-only or client-only carry
`@server`/`@client`; the compiler enforces the corresponding realm rules. The
wiki's Shared realm is respected too (for example `Entity:SetModel` is not
server-tagged). Some older declarations deliberately keep their original
realm tags for compatibility.

## Everyday APIs

Weld provides bindings for the APIs a normal addon needs without
leaving TypeScript for raw Lua. They are type declarations and lowering only:
no runtime wrapper is inserted for these calls.

### ConVars

`GetConVar`, `GetConVarNumber`, `GetConVarString` and `ConVarExists` are shared.
`CreateConVar` is marked server-only and `CreateClientConVar` client-only as a
Weld curation (the engine exposes both creation entry points more widely);
server addons should create replicated/archived server convars and client
addons should use the client form. The
`ConVar` interface exposes `GetName`, `GetString`, `GetInt`, `GetFloat`,
`GetBool`, `GetDefault`, `GetMin`, `GetMax`, `GetHelpText`, `GetFlags`,
`SetString`, `SetInt`, `SetFloat` and `SetBool`.

The `FCVAR_*` constants are declared with numeric values verified on the Docker
Garry's Mod server in the 0.5 run; the engine acceptance stand now logs and
asserts every declared value. Common flags include
`FCVAR_ARCHIVE` (128), `FCVAR_REPLICATED` (8192) and `FCVAR_NOTIFY` (256).

Lua 5.1 has no bitwise operators, so TSTL rejects `FCVAR_ARCHIVE | ...`.
Combine flags with `+` instead: every flag is a distinct power of two, so
`FCVAR_ARCHIVE + FCVAR_REPLICATED + FCVAR_NOTIFY` is the same flag set.

```ts
const flags = FCVAR_ARCHIVE + FCVAR_REPLICATED + FCVAR_NOTIFY
const cv = CreateConVar("my_addon_mode", "1", flags, "Mode", 0, 2)
const current = GetConVar("my_addon_mode")
if (current !== undefined) current.SetInt(1)
```

ConVars are engine-global and persist for the Lua state; Weld does not delete
them when an addon stops. Prefix names with the addon name and check
`GetConVar` before calling `CreateConVar` when a reload might re-run the code.

### file and data access

`file.Read`, `file.Write`, `file.Append`, `file.Delete`, `file.Exists`,
`file.Find`, `file.CreateDir`, `file.Size`, `file.Time`, `file.IsDir` and
`file.Rename` are declared. The search path is typed as
`FileSearchPath = "GAME" | "DATA" | "MOD"`. `file.Read` defaults to the data
folder, and `file.Write`/`Append`/`Delete` operate on the data folder. GMod's
own file-name and extension restrictions still apply. `file.Find` takes an
optional `FileSort` (`"nameasc" | "namedesc" | "dateasc" | "datedesc"`) as its
third argument and returns two tables, so destructure it with the multi-return
support. `file.CreateDir` returns nothing and `file.Delete` accepts an optional
search path.

```ts
const [files, directories] = file.Find("my_addon/*.json", "DATA")
```

### util and timers

- `util.TraceLine(input)` and `util.TraceHull(input)` use `TraceInput` /
  `HullTraceInput` and return `TraceResult`; `util.TraceEntity` and
  `util.TraceEntityHull` take an entity as the second argument.
- `util.TableToJSON(value, prettyPrint?)` and `util.JSONToTable<T>(json)`.
  `JSONToTable` returns `undefined` for invalid JSON.
- `timer.Simple`, `timer.Create`, `timer.Remove`, `timer.Exists`,
  `timer.Adjust` and `timer.RepsLeft` are typed ambient calls.
  `timer.Adjust(id, delay, repetitions?, callback?)` returns a boolean. The
  existing `Timers.create(id, seconds, repetitions, fn)` helper namespaces the
  id with the addon id and removes it on addon stop.
- `util.TraceLine` and the other trace helpers are typed as returning
  `TraceResult`; the engine can return nil if they are called before
  `InitPostEntity`, so guard early-startup calls even though the common
  gameplay path is non-optional.

### sound

`sound.Play(sound, position?, level?, pitch?, volume?)` and `sound.Add(info)` are
shared. `sound.Add` takes the engine's single table form: the `SoundInfo` object
must contain `name` and `sound`, plus optional channel, level, volume (a number
or a `[min, max]` array), pitch (a number or a `[min, max]` array),
`pitchstart` and `pitchend` fields. `sound.PlayFile(path, flags?, callback?)` is
client-only; its callback receives a `SoundChannel | undefined` (the channel is
nil on error), an optional numeric error code and an optional error name. The
channel exposes `Play`, `Stop`, `Pause`, `SetVolume`, `SetTime`, `GetLength`,
`SetPos`, `SetPitch`, looping and 3D fade helpers.

### Minimal Derma/vgui surface

`vgui.Create` has typed overloads for `DFrame`, `DPanel`, `DButton` and
`DLabel`, plus `vgui.Create<T>("custom_name")` for a registered panel; the
generic form returns `T | undefined` because the engine can fail to create a
panel. `vgui.Register` returns the registered definition table. The
`Panel` interface carries layout and appearance methods such as `SetSize`,
`SetPos`, `MakePopup`, `Dock`, `DockMargin`, `DockPadding`,
`InvalidateLayout`, `SetBackgroundColor`, `SetTextColor`, `SetFont`,
`SetAlpha`, `SetVisible`, `Remove`, `SizeToContents` and `RequestFocus`.
`DFrame` adds `SetTitle`, `Center`, `SetDraggable` and `SetSizable`; `DButton`
adds `DoClick` and `SetIcon`. The dock constants `FILL`, `LEFT`, `RIGHT`, `TOP`,
`BOTTOM` and `NODOCK` are client-only globals.

`vgui.Register<P>(name, definition, base)` takes a `PanelDefinition<P>` with
optional `Init`, `Paint`, `PerformLayout`, `Think` and `OnRemove` callbacks;
the engine calls them with the panel as `this`. Use the engine method names
(`PerformLayout`, not `layout`). A definition derived from `"DFrame"` or
`"DPanel"` is a normal engine panel; there is no reflection or JS class
instance.

```ts
vgui.Register("my_addon_window", {
  Init() { this.SetText("Ready") },
  PerformLayout(width, height) { print(width, height) },
}, "DPanel")
const panel = vgui.Create<DPanel>("my_addon_window")
```

The low-level `vgui` bindings stay client-only. For typed panels and automatic
cleanup, use `@weld/ui` from the next section; a root panel you create directly
with `vgui.Create` is not tracked. Direct callback assignment such as
`button.DoClick = () => ...` is a plain engine assignment. Real client rendering
and input remain on the manual checklist in [limitations.md](limitations.md).

`tests/api.test.ts` and `tests/api.lua` cover these declarations under Lua 5.1
and LuaJIT; the engine acceptance stand exercises ConVar, file, util, sound and
timer helpers on the real server. Derma and `sound.PlayFile` cannot be verified
by the server-only stand.

### Derma and UI

`@weld/ui` is the typed UI module for client addons. It exports class-based
Derma controls (`DPanel`, `DFrame`, `DLabel`, `DButton`, `DTextEntry`,
`DScrollPanel`, `DListView`, `DComboBox`, `DCheckBox`, `DNumSlider`, `DImage`,
`DProgress`, `DPropertySheet`, `DModelPanel`, `DHTML`), the `Panel(base)`
class decorator, the extended `Ui` singleton (`Ui.create`, `Ui.open`,
`Ui.createRaw`) and the class-level `Surface3D(options)` decorator. All UI
symbols are `@client`; using them from server or shared code is a realm error.

<!-- weld-check -->
```ts
import { Addon, Client, Command } from "@weld/core"
import { DButton, DFrame, DLabel, Dock, Panel, Ui } from "@weld/ui"

@Client()
@Panel("DFrame")
export class ShopWindow extends DFrame {
  init() {
    this.title = "Shop"
    this.size = [360, 240]
    this.center()
    this.add(DLabel, { text: "Hello", dock: Dock.Top })
    this.add(DButton, { text: "Buy", dock: Dock.Bottom, onClick: () => this.buy() })
  }
  paint(w: number, h: number) { super.paint(w, h) }
  private buy() { print("bought") }
}

@Client()
@Addon({ name: "My UI" })
export class MyUi {
  @Command("myui_open")
  open() { Ui.open(ShopWindow) }
}
```

#### `@Panel`

`@Panel("DFrame")` (or another literal engine base) declares a typed panel.
The compiler registers a plain VGUI definition table with
`vgui.Register("<addon>.<Class>", table, base)` and keeps the class usable for
TypeScript checking. `@Panel` classes are client-only, must be named top-level
exports, and cannot have a constructor (`E-PANEL-CTOR`) or also be
`@Addon`/`@Gamemode`/`@Service`. Lowercase methods map to the engine callbacks:
`init → Init`, `paint → Paint`, `paintOver → PaintOver`,
`layout → PerformLayout`, `think → Think`, `onRemove → OnRemove`. The engine
already calls base `Init` before the derived one; `super.paint(...)` and the
other `super` lifecycle calls delegate through `BaseClass`, populated from
`vgui.GetControlTable(base)`.

Panel fields use compiler-lowered setters: assigning `this.title = "Shop"`
calls `SetTitle("Shop")`, assigning `this.size = [w, h]` calls
`SetSize(w, h)`, and `this.dock = Dock.Bottom` calls `Dock(Dock.Bottom)`.
Assigning a callback field (`this.onClick = fn`) maps to the engine callback
(`DoClick`). `this.add(Type, { ... })` lowers to a direct `vgui.Create` plus
setter/callback calls, returning the precise panel type. Props must be inline
literals with known keys; spreads, computed keys and dynamic objects fail with
`E-PANEL-PROPS-DYNAMIC`. The complete setter map is the `PanelBase` class in
`packages/ui/panel-base.ts`; additional Derma setters are declared on the typed
control classes. Controls are split into one file per control behind the
`packages/ui/index.ts` barrel, and the compiler stages only the controls used
by value, so a Derma addon does not carry unused controls.

#### Tracking and cleanup

`Ui.create(Type, props?, parent?)` creates a tracked panel through
`vgui.Create`; with no parent it is a tracked root. `Ui.open(Type, props?,
parent?)` additionally removes the previous root instance of the same class
before creating the new one. `Ui.createRaw(className, parent?)` is the escape
hatch for untyped class names. Weld removes tracked roots when the addon stops
or is re-included; children created with a parent die with their parent.
Root `vgui.Create(...)` calls outside `Ui.create`/`Ui.open` warn with
`W-PANEL-UNTRACKED`. `@Font` fields work on `@Panel` classes and are refreshed
on `OnScreenSizeChanged`.

#### `@Surface3D`

<!-- weld-check -->
```ts
import { Client, type Angle, type Vector } from "@weld/core"
import { Align, Font, FontId, rgb, type Ui } from "@weld/drawing"
import { Surface3D } from "@weld/ui"

const SIGN_POS = Vector(0, 0, 180)
// cam.Start3D2D uses the angle's forward as 2D +X and its up vector as the
// plane normal, so this is a vertical sign facing -X.
const SIGN_ANG = Angle(0, -90, 90)

@Client()
@Surface3D({ pixels: [400, 200], width: 40, maxDistance: 600, face: "world", ignoreZ: true })
export class ShopSign {
  @Font("Roboto", 48, 800) title!: FontId
  private background = rgb(14, 20, 32)
  origin(): Vector | undefined { return SIGN_POS }
  angles(): Angle { return SIGN_ANG }
  paint(ui: Ui) { ui.text("SHOP", 200, 20, this.background, this.title, Align.Center) }
}
```

The compiler emits a `PostDrawTranslucentRenderables` hook (`PostDrawOpaqueRenderables`
when `translucent: false`) that calls `origin()`, culls by squared distance with
`Vector:DistToSqr(EyePos())`, computes a world or player-facing angle, and
balances `cam.Start3D2D`/`cam.End3D2D`. `paint(ui)` runs with `ui` in surface
pixels (scale 1); `Ui` restores the reference viewport afterwards. `ignoreZ`
sets `cam.IgnoreZ(true)` and restores `false`. Both development and release builds
call `paint` through `pcall`, restore the UI and depth state, close the camera
and rethrow any paint error. Options and their numeric fields must be
literal; `pixels` and `width` are required, `maxDistance` defaults to 600,
`face` to `"world"`, `ignoreZ` to false and `translucent` to true. `origin`,
`paint` and (for `face: "world"`) `angles` are required methods. Use [fixed-plane picking](design-ui.md#84-fixed-plane-interaction)
for local ray hits. Weld does not synthesize pointer events or register
SENT-method surfaces.

The compiler, mock-engine and call-sequence tests are
`tests/hud.test.ts`, `tests/derma.test.ts` + `tests/derma.lua` and
`tests/surface.test.ts` + `tests/surface.lua`. The server acceptance stand has
no renderer, so real client rendering, layout, input, font caching across
resolutions, reload-while-open, 3D2D orientation/blur and development and release error recovery
remain on the manual checklist in [limitations.md](limitations.md).

## GMod library coverage

Weld includes curated ambient declarations for the libraries an ordinary addon
reaches for without writing `declare namespace ...` or dropping to raw Lua.
These are type declarations only: no runtime wrapper is inserted. Global and
namespace functions use the ambient `this: void` style, so `team.GetName(2)`
lowers to `team.GetName(2)`, not to a method call with an extra `self`
argument. Methods on Lua objects keep the normal colon form described under
[Accessors and methods](#accessors-and-methods).

Realm tags come from the wiki: server-only functions carry `@server`,
client-only functions `@client`, and shared functions are untagged. The
compiler's normal realm rules still apply, so a shared file cannot call a
server-only binding. The wiki's menu realm is not modeled. Where the wiki
returns several Lua values, the declaration uses the TSTL multi-return tuple
marker and is destructured as shown under
[Multi-return methods](#multi-return-methods) (for example the revision and BSP
version from `game.GetMapVersion`, or the iterator triple from
`ents.Iterator` and `player.Iterator`).

### team and team constants

`team.*` covers the team table: `SetUp`, `GetName`, `GetColor`, `GetScore`,
`SetScore`, `AddScore`, `GetPlayers`, `NumPlayers`, `SetSpawnPoint`,
`GetSpawnPoint`, `GetSpawnPoints`, `SetClass`, `GetClass`, `GetAllTeams`,
`BestAutoJoinTeam`, `Valid`, `Joinable`, `TotalDeaths` and `TotalFrags`. The
default team IDs are declared with the wiki values: `TEAM_CONNECTING` (0),
`TEAM_UNASSIGNED` (1001) and `TEAM_SPECTATOR` (1002). Team calls are shared and
untagged.

```ts
team.SetUp(2, "Builders", Color(80, 140, 255))
print(team.GetName(2), team.GetPlayers(2).length, team.NumPlayers(2))
const joinable = team.Joinable(2)
```

### game

`game.*` adds shared state such as `GetMap`, `GetWorld`, `MaxPlayers`,
`CleanUpMap`, `GetWindSpeed`, `IsDedicated`, `SinglePlayer`, `GetTimeScale`,
`GetIPAddress` and `GetSkillLevel`. Server-only entries include
`ConsoleCommand`, `GetMapChangeCount`, `GetMapNext`, `GetMapVersion`,
`MapLoadType`, `SetTimeScale`, `KickID`, `LoadNextMap`, `SetSkillLevel` and
`SetGlobalState`, and carry `@server`.

```ts
const map = game.GetMap()
const world = game.GetWorld()
const maxPlayers = game.MaxPlayers()
// server file or @Server() method:
game.ConsoleCommand("say Map is " + map + "\n")
```

### ents and player helpers

`ents.*` adds `Create`, `FindByClass`, `FindByName`, `FindInSphere`,
`FindInBox`, `FindInCone`, `GetAll`, `GetByIndex`, `GetCount` and `Iterator`.
`ents.Create` is server-only (`@server`); the find/get declarations are shared.
The SDK also declares
`CreateClientProp`, `FindAlongRay`, `FindInPVS` and `FireTargets`. See
[the native declarations](../packages/core/native.d.ts) for their realm tags.

`player.*` completion adds `GetByID`, `GetBySteamID`, `GetBySteamID64`,
`GetBots`, `GetCount` and `Iterator`; `GetAll` and `GetHumans` were already
typed. These player helpers are shared and untagged. `ents.Iterator()` and
`player.Iterator()` return the typed three-value stateless iterator used by
Lua's generic `for`; the existing array-returning helpers (`GetAll`,
`FindByClass`, ...) are usually more convenient in TypeScript.

```ts
const target = player.GetByID(1)
if (target) print(target.Nick)
const bots = player.GetBots()
const count = player.GetCount()

const props = ents.FindByClass("prop_physics")
const nearby = ents.FindInSphere(vec, 256)
```

### string, table, math and os extensions

Weld declares GMod's library functions under the same library names with the
wiki's casing and argument order. This includes the standard Lua functions
(`string.find`, `string.format`, `table.concat`, `math.floor`, `os.time`, ...)
and GMod's extensions (`string.Trim`, `table.Copy`, `math.Clamp`, ...). A call
lowers directly to the GMod global: `string.Trim(s)`, `table.Copy(t)`,
`math.Clamp(x, 0, 1)` and `os.date("%H:%M")` emit the corresponding Lua calls,
with no runtime wrapper.

The declarations are additive and do not redefine TypeScript or TSTL built-ins.
TypeScript's `String`, `Array` and `Math` members keep their normal semantics;
GMod helpers are not installed on `String.prototype`/`Array.prototype`, and a
TS built-in is not silently rewritten to call a GMod function. Because the
namespaces use the wiki's names and casing, similar names remain separate:
`string.Split`/`string.Trim` are GMod calls, while `s.split`/`s.trim` are
TypeScript methods, and `math.Rand` is not `Math.random`. Use the namespace
spelling to make the GMod call explicit. Standard Lua/TypeScript library
behavior is not silently shadowed.

Representative additions: `string.Explode` (argument order `separator, str`),
`string.Split`, `string.Trim`/`TrimLeft`/`TrimRight`, `string.StartsWith`/
`EndsWith`, `string.ToTable`; `table.Random`, `table.Count`, `table.HasValue`,
`table.Shuffle`, `table.Copy`, `table.Merge`, `table.GetKeys`, `table.IsEmpty`;
`math.Clamp`, `math.Rand`, `math.Approach`, `math.Remap`,
`math.NormalizeAngle`, `math.AngleDifference`, `math.Round`, `math.Sign`;
`os.date` and `os.time` (GMod removes most other `os` functions for security).

```ts
const parts = string.Split("builders,spectators", ",")
const label = string.Trim("  ready  ")
const settings = table.Copy({ retries: 3 })
const damage = math.Clamp(hp - 10, 0, 100)
const stamp = os.date("%Y-%m-%d %H:%M")
```

### http, sql and cookie

`http.Fetch(url, onSuccess?, onFailure?, headers?)` and
`http.Post(url, parameters, onSuccess?, onFailure?, headers?)` are shared, as
is the global `HTTP(parameters)` request-table form. The success callback
receives the response body, its length, the response headers and the HTTP
status code; the failure callback receives an error message. `HTTP` returns a
boolean indicating whether the request was queued. Requests are asynchronous;
callbacks run later, not at the call site.

`sql.*` covers the local SQLite database: `Query`, `QueryTyped`, `QueryRow`,
`QueryValue`, `SQLStr`, `Begin`, `Commit`, `LastError`, `TableExists` and
`IndexExists`. Server and client use different database files (`sv.db` and
`cl.db`). `sql.QueryTyped` (GMod 2025.05.29+) adds typed values and parameter
binding and executes a single statement; `sql.Query` returns every column as a
string, and `sql.SQLStr` escapes values for the string-query path.
`sql.Begin`/`sql.Commit` bracket a transaction; issue `sql.Query("ROLLBACK")`
to roll it back. For migrations, typed transactions and query helpers, see
[SQLite storage](storage.md); most code should use that package instead of raw
SQL strings.

`cookie.*` provides `Set`, `GetString`, `GetNumber` and `Delete`. Cookies are
shared but backed by the realm's database (server: `sv.db`, client: `cl.db`),
so a client cookie and a server cookie are separate.

```ts
http.Fetch("https://example.com/status", (body, length, headers, code) => {
  print(code, length, body)
}, (message) => print("request failed: " + message))

sql.Query("CREATE TABLE IF NOT EXISTS my_scores (name TEXT, score INTEGER)")
const rows = sql.Query("SELECT name, score FROM my_scores ORDER BY score DESC")
if (rows) print(rows)

cookie.Set("my_addon_theme", "dark")
const theme = cookie.GetString("my_addon_theme", "light")
```

### util additions

`util.*` now includes `Effect(name, data, ...)`, `IsInWorld(position)` (server-only,
`@server`), `SteamIDFrom64(id)`, `SteamIDTo64(id)`, `Base64Encode(str, inline?)`,
`Base64Decode(str)`, `CRC(str)`, `SHA256(str)` and `PointContents(position)`,
in addition to the trace, JSON and network-string helpers already documented.
`util.Effect` takes an effect name and effect-data table; `util.IsInWorld`
checks the world bounds. `util.SteamIDFrom64` loses account-type/instance data
by design, and `util.SteamIDTo64` returns the string `"0"` on failure. `CRC` is
a checksum, not a hash; use `SHA256` when a cryptographic hash is needed.

```ts
const digest = util.SHA256("weld")
const encoded = util.Base64Encode("hello", true)
const steam64 = util.SteamIDTo64("STEAM_0:0:0")
```

`file.Open(name, mode, gamePath)` returns a typed `File | undefined` handle.
The shared `File` interface exposes the wiki's read/write, seek/tell, size,
flush, close and typed numeric/boolean helpers (`Read`/`Write`, `ReadLine`,
`ReadBool`, `WriteFloat`, ...). The existing `file.*` bindings (`Read`,
`Write`, `Find`, ...) remain available; `file.AsyncRead` is also declared.

### GMod classes and objects

The wiki classes used by addons are declared as interfaces in
[packages/core/index.ts](../packages/core/index.ts): `Entity`, `Player`,
`Weapon`, `NPC`, `Vehicle` and `PhysObj` were completed with their stable
methods, and `NextBot`, `CSoundPatch`, `CLuaEmitter`, `CNewParticleEffect`,
`ITexture`, `IMesh` and the missing `VMatrix` operations are new. `IMaterial`
is the exported name of the existing `MaterialHandle` interface. `NextBot`
extends `Entity`; the engine-only objects do not.

Zero-argument getters use the same `Accessor<T>` property plus hidden
`__weld_*` method pattern as the pre-1.1 surface, so property and call forms
both lower to the colon call. Parameterised, void and multi-return methods stay
ordinary methods. Realm tags come from each wiki method page (`@server`,
`@client`, or untagged shared); the compiler enforces them on both the
property and hidden-method halves of an accessor. Wiki-deprecated methods and
menu-only methods are omitted; unmodelled engine structures are typed
as `LuaTable` or `LuaValue` when their shape depends on the addon. The declaration
surface is checked by `scripts/gmod-coverage.ts` and the fixture in
`tests/bindings-1-1-complete.test.ts`.

<!-- weld-check -->
```ts
import { Addon, Client, Server } from "@weld/core"

@Addon({ name: "Entity helpers" })
export class EntityHelpers {
  @Server()
  smoke() {
    const ent = Entity(1)
    if (IsValid(ent)) ent.Fire("smoke", "1")
  }

  @Client()
  bounds() {
    const ent = Entity(1)
    if (!IsValid(ent)) return
    const [mins, maxs] = ent.GetRenderBounds()
    print(ent.GetForward, mins, maxs)
  }
}
```

### Client rendering, UI and Derma

`cam`, `render`, `gui`, `notification`, `language`, `surface` and `vgui` are
declared with their client-only wiki functions; `vgui.Create` has typed
overloads for the added Derma classes, including `DImage` and `DProgress`. The
class-based client API in `@weld/ui` is described under
[Derma and UI](#derma-and-ui). `Panel`, `DFrame`, `DLabel` and
`DButton` were completed, and `DTextEntry`, `DListView`, `DScrollPanel`,
`DComboBox`, `DCheckBox`, `DNumSlider`, `DPropertySheet`, `DModelPanel` and
`DHTML` are new client-only interfaces. They follow the wiki inheritance where
the base is modelled (`DTextEntry`/`DListView`/`DScrollPanel`/`DComboBox`/
`DCheckBox`/`DNumSlider`/`DPropertySheet`/`DModelPanel`/`DHTML` ultimately
extend `Panel` through the typed Derma bases). `vgui.Register` keeps its
existing typed `PanelDefinition<P>` surface.

```ts
render.SetStencilEnable(true)
notification.AddProgress("build", "Working", 0.5)
const entry = vgui.Create("DTextEntry")
if (entry !== undefined) entry.SetValue("ready")
```

`IMaterial`, `ITexture`, `IMesh` and `VMatrix` are typed in core; real
rendering and input behaviour remain on the manual client checklist.

### Sandbox glue

`spawnmenu`, `list`, `undo`, `cleanup`, `scripted_ents`, `weapons`, `physenv`,
`navmesh`, `saverestore`, `constraint` and `duplicator` are declared from their
wiki member lists. Realm tags are per function: for example `navmesh` and
`constraint` are server-only, `list`/`physenv`/`saverestore` are shared, and
`undo`/`cleanup`/`duplicator` mix server and shared functions. Four documented
library fields/values that are not functions are omitted; the deprecated and
menu-only entries are listed in the coverage report exclusions.

```ts
if (navmesh.IsLoaded()) {
  const areas = navmesh.GetAllNavAreas() // @server
  print(areas)
}
const allowed = duplicator.IsAllowed("prop_physics")
```

### Coverage report

`pnpm coverage` runs the offline report in
[scripts/gmod-coverage.ts](../scripts/gmod-coverage.ts) against the pinned
wiki listing in
[scripts/gmod-api-snapshot.json](../scripts/gmod-api-snapshot.json)
(fetched 2026-12-26). It diffs each library namespace and class interface
(including merged declarations, accessor pairs, nested namespaces and
interface inheritance) and prints missing non-deprecated functions per
library/class. It exits non-zero when something is missing unless
`--allow-missing` is passed; `--json`, `--snapshot` and `--core` are
available for tooling and tests. The current snapshot has 2,719 members with
0 missing, 106 deprecated members skipped and 4 menu-only entries explicitly
excluded. `tests/coverage.test.ts` covers the diff logic and asserts that the
checked-in snapshot has no missing member names. This is a name-inventory check, not a proof of signature, realm, or runtime correctness for every member.

Mock-engine tests and the type/build suites exercise the emitted calls; the
engine acceptance stand and the manual client checklist cover real engine
behaviour (see [limitations.md](limitations.md)).

## Scripted entities and weapons

`@Sent` and `@Swep` turn a class into a registered `ENT`/`SWEP` table. The
design and the rejected alternatives are in
[design-sent-swep.md](design-sent-swep.md).

```ts
@Sent({ name: "myaddon_crate", base: "base_gmodentity", type: "anim" })
export class Crate extends WeldEntity {
  Durability = 100
  @Server() Use(activator: Player) { /* ... */ }
  @Client() OverlayText() { return "Uses: " + this.GetNWInt("uses", 0) }
}

@Swep({ name: "weapon_myaddon_gun" })
export class Gun extends WeldWeapon {
  Primary = { ClipSize: 8, DefaultClip: 8, Automatic: false, Ammo: "Pistol" }
  @Server() PrimaryAttack() { /* ... */ }
}
```

- The class is a template. Weld builds one table (field initializers and a
  no-argument constructor run once) and registers it with
  `scripted_ents.Register` or `weapons.Register` in both realms; Garry's Mod
  creates the real entities. Registration comes from the realm bundles; no
  generated `lua/entities/*.lua` or `lua/weapons/*.lua` file is needed (verified
  on a real server by `pnpm acceptance`).
- Options are inline string literals. `name` is the global engine class name,
  is not prefixed by Weld and must be unique; SWEP names start with `weapon_`.
  `base` defaults to `base_gmodentity` / `weapon_base`; `type` (SENT only) is
  `anim`, `point` or `brush`, default `anim`.
- Methods use the engine's exact names. `@Server()`/`@Client()` on a method
  strips it from the other realm's table. The class itself must be shared and
  imported from the entry in both realms.
- TypeScript inheritance is flattened (`super.Method()` works). The engine base
  is the `base` option; call it with `this.BaseClass.Method(this)`. Neither
  is called automatically.
- Rejected at compile time: constructor parameters (also inherited), getters
  and setters, function-valued field initializers, `@Hook`/`@Command` methods,
  combining with `@Addon`/`@Gamemode`/`@Service`, non-exported/abstract/default
  classes, duplicate names.
- Do not name a field after an `Entity` accessor (`Health`, ...): the SDK types
  those as accessors and TypeScript rejects the field.
- Networked state uses the typed `GetNW*`/`SetNW*` methods; there is no
  `@NetVar` transform.

## Network values and dynamic data

Use the getter that matches the setter. The [NW2 integer getter](https://wiki.facepunch.com/gmod/Entity:GetNW2Int)
accepts a fallback of another type. Weld preserves that type so narrowing works
without a cast. The same overloads cover NW2 floats, booleans, strings, vectors,
angles and entities, plus `GetNWAngle`. A returned entity may be NULL. Check
`IsValid` before using it.

```ts
const score = player.GetNW2Int("score") // number
const best = player.GetNW2Int("best", false) // number | false
if (best !== false) print(best + 1)
```

`GetNW2Var` returns a `NetworkValue` or the fallback (nil by default).
[Proxy callbacks](https://wiki.facepunch.com/gmod/Entity:SetNW2VarProxy)
receive the entity, key, old value and new value. For arbitrary addon fields
such as `GetVar`, narrow `LuaValue` with a type guard before use. For a
`DComboBox<Data>`, choice data keeps its declared type and can be absent.
[table.SortByKey](https://wiki.facepunch.com/gmod/table.SortByKey) and
`table.GetKeys` infer the input keys, with numeric keys for arrays.

## Multi-return methods

GMod methods that return more than one Lua value use the TSTL multi-return
tuple marker, so destructuring compiles to real multiple return values:

```ts
const [pos, ang] = ent.GetBonePosition(0);
const [linear, angular] = phys.GetDamping();
const [h, s, v] = color.ToHSV();
const [width, height] = panel.GetSize();
const [x, y] = panel.GetPos();
```

A method's return type is a tuple intersected with
`{ readonly __tstlMultiReturn: true }`. Do not treat such a value as an
array or as a property-style getter; destructure or read individual values.
The same mechanism is used by existing bindings such as
`surface.GetTextSize`.

## Scope and extension

- PData methods are on `Player`; GMod does not document them on `Entity`.
- Some wiki pages are deprecated or absent and were intentionally skipped
  (`Player:UniqueID`, `Weapon:GetBase`, ...). Use declaration merging to add
  project-local bindings if needed.
- `VMatrix` is intentionally minimal; add fields through declaration merging
  rather than relying on an unverified complete matrix API.
- Callback argument types and game structures are small interfaces for hook
  arguments, not full replicas of the engine C++ objects.
- `tests/bindings.test.ts` builds server/client fixtures, checks accessor and
  method lowering, verifies realm tags and destructures multi-return methods.
- The hook surface itself is documented in [hooks.md](hooks.md).
