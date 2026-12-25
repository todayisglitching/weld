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
