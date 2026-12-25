# Typed GMod bindings

Forge ships a curated TypeScript declaration of the Garry's Mod API in
[packages/core/index.ts](../packages/core/index.ts), with ambient globals in
[packages/core/native.d.ts](../packages/core/native.d.ts). Forge 0.3 widened
the object model; Forge 0.4 keeps that surface and completes the typed hook set.
The declaration surface remains a curated subset, not a generated complete API.
Use declaration merging to add missing methods without patching Forge.

## Accessors and methods

Zero-argument getters are callable accessor properties. Both forms compile to
the real colon call:

```ts
player.Nick
player.Nick()
// both become player:Nick()
```

The type is `Accessor<T> = T & (() => T)`. `@forgeAccessor` rewrites reads and
calls to a hidden `__forge_*` method; `@customName` emits the real GMod method
name. Parameterised operations and type predicates remain ordinary methods:
`player.HasWeapon("weapon_crowbar")`, `player.Give("weapon_crowbar")`,
`player.IsPlayer()`.

The same pattern applies to `Entity`, `Weapon`, `Vehicle`, `NPC`, `Panel`,
`CTakeDamageInfo`, `CUserCmd`, `CMoveData`, `PhysObj` and other supporting
types. A method used as a value without `()` does not fail TypeScript in a
string expression, but Forge emits `W-METHOD-VALUE`.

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

## Everyday APIs (0.5)

Forge 0.5 adds curated bindings for the APIs a normal addon needs without
leaving TypeScript for raw Lua. They are type declarations and lowering only:
no runtime wrapper is inserted for these calls.

### ConVars

`GetConVar`, `GetConVarNumber`, `GetConVarString` and `ConVarExists` are shared.
`CreateConVar` is marked server-only and `CreateClientConVar` client-only as a
Forge curation (the engine exposes both creation entry points more widely);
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

ConVars are engine-global and persist for the Lua state; Forge does not delete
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

Derma is client-only, and Forge does not add an automatic panel registry yet:
a root panel you create with `vgui.Create` is not removed when the addon stops.
Remove it from `onStop` if it should not survive a reload. Assigning a callback
method such as `button.DoClick = () => ...` compiles to the engine assignment
and emits the advisory `W-METHOD-VALUE` warning; the warning is expected for
that callback style. Real client rendering and input remain on the manual
checklist in [limitations.md](limitations.md).

`tests/api.test.ts` and `tests/api.lua` cover these declarations under Lua 5.1
and LuaJIT; the engine acceptance stand exercises ConVar, file, util, sound and
timer helpers on the real server. Derma and `sound.PlayFile` cannot be verified
by the server-only stand.

## Scripted entities and weapons (0.5)

`@Sent` and `@Swep` turn a class into a registered `ENT`/`SWEP` table. The
design and the rejected alternatives are in
[design-sent-swep.md](design-sent-swep.md).

```ts
@Sent({ name: "myaddon_crate", base: "base_gmodentity", type: "anim" })
export class Crate extends ForgeEntity {
  Durability = 100
  @Server() Use(activator: Player) { /* ... */ }
  @Client() OverlayText() { return "Uses: " + this.GetNWInt("uses", 0) }
}

@Swep({ name: "weapon_myaddon_gun" })
export class Gun extends ForgeWeapon {
  Primary = { ClipSize: 8, DefaultClip: 8, Automatic: false, Ammo: "Pistol" }
  @Server() PrimaryAttack() { /* ... */ }
}
```

- The class is a template. Forge builds one table (field initializers and a
  no-argument constructor run once) and registers it with
  `scripted_ents.Register` or `weapons.Register` in both realms; Garry's Mod
  creates the real entities. Registration comes from the realm bundles; no
  generated `lua/entities/*.lua` or `lua/weapons/*.lua` file is needed (verified
  on a real server by `pnpm acceptance`).
- Options are inline string literals. `name` is the global engine class name,
  is not prefixed by Forge and must be unique; SWEP names start with `weapon_`.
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
  `@NetVar` transform in 0.5.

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
`{ readonly __tstlMultiReturn: unknown }`. Do not treat such a value as an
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
