# Design: scripted entities (SENT) and weapons (SWEP)

> Use the [SENT example](../examples/sent/src/index.ts) and [SWEP example](../examples/swep/src/index.ts) to see the compiled authoring format. This design document explains the engine registration boundary and its constraints.

Status: **approved by the owner (2026-12-25), all six decisions in §11 as recommended**.
Implemented in 0.5. Decisions marked **[approve]**
below were approved as written; recommendations are in bold.

## 1. Goal

Let a normal Weld addon define a scripted entity or a SWEP as a TypeScript
class, with:

- a typed engine table (`ENT`/`SWEP`) rather than raw Lua hand-written tables;
- TypeScript class inheritance and `super` inside the class;
- a separate engine base class (`base_gmodentity`, `weapon_base`, ...);
- client/server method splitting inside the class;
- per-entity state via class fields and networked values via the existing
  typed `GetNW*`/`SetNW*` methods;
- correct registration in both Lua realms.

No ABI change, no `Weld.toml` change and no change to existing decorators.

## 2. Public API

<!-- weld-check -->
```ts
import { Sent, WeldEntity, Logger, Server, Client, type Player } from "@weld/core"

@Sent({ name: "weld_crate", base: "base_gmodentity", type: "anim" })
export class Crate extends WeldEntity {
  PrintName = "Weld crate"
  Spawnable = true
  Model = "models/props_c17/oildrum001.mdl"
  Durability = 100

  Initialize() {
    this.BaseClass.Initialize(this)
    this.Durability = 100
    this.SetNWInt("health", this.Durability)
  }

  @Server()
  Use(activator: Player) {
    this.Durability = Math.max(0, this.Durability - 10)
    this.SetNWInt("health", this.Durability)
    Logger.info("used by " + activator.Nick)
  }

  @Client()
  Think() {
    // client-only presentation; reads the NW value
    print(this.GetNWInt("health", 0))
  }
}
```

<!-- weld-check -->
```ts
import { Server, Swep, WeldWeapon } from "@weld/core"

@Swep({ name: "weapon_weld_blaster", base: "weapon_base" })
export class Blaster extends WeldWeapon {
  PrintName = "Weld blaster"
  Spawnable = true
  ViewModel = "models/weapons/v_pistol.mdl"
  WorldModel = "models/weapons/w_pistol.mdl"

  Primary = { Ammo: "none", ClipSize: 8, DefaultClip: 8, Automatic: false }

  @Server()
  PrimaryAttack() {
    const owner = this.GetOwner()
    if (!IsValid(owner) || this.Clip1 <= 0) return
    this.SendWeaponAnim(0)
    this.SetClip1(this.Clip1 - 1)
    this.SetNextPrimaryFire(CurTime() + 0.2)
  }
}
```

Decorator signatures (**[approve]**):

```ts
Sent(options: { name: string; base?: string; type?: string }): ClassDecorator
Swep(options: { name: string; base?: string }): ClassDecorator
```

The decorators are deliberately named `Sent`/`Swep`, not `Entity`/`Weapon`.
`@weld/core` already exports the `Entity`/`Weapon` types, and Garry's Mod has a
global `Entity(id)` constructor function; importing a value named `Entity`
would shadow that global in the addon file. `Sent`/`Swep` are the engine's own
terms and avoid the collision. (Aliases with the `Entity`/`Weapon` names are
possible if the owner prefers them; they would carry the same shadowing caveat.)

- `name` is required and is the global engine class name. Weld does not
  prefix it. Use an addon-unique name (for example `myaddon_crate`). A SWEP
  name must start with `weapon_`.
- `base` defaults to `base_gmodentity` for `@Sent` and `weapon_base` for
  `@Swep`. The default SENT type is `anim`.
- `WeldEntity`/`WeldWeapon` are empty runtime classes merged with the
  existing `Entity`/`Weapon` interfaces, so `this` inside methods is typed as
  an entity/weapon (including `GetNW*`/`SetNW*`, `BaseClass`, `Remove`, ...).
- A class may extend another `@Sent`/`@Swep` class instead of
  `WeldEntity`/`WeldWeapon`; it then inherits that class's TypeScript
  fields and methods.

## 3. Class-to-engine-table model

A SENT/SWEP class is a **template**, not an object Weld constructs per spawn.
GMod itself creates real entities and copies the registered table. The
generated code therefore:

1. reads the class's fields from the TypeScript class (field initializers and
   a no-argument constructor run **once** on a fresh table);
2. copies every user method from the class prototype chain into that table,
   skipping TSTL internals (`__index`, `constructor`, `____constructor` and
   other `____*` names);
3. sets `Base` (and `Type` for SENT) from the decorator options;
4. registers the table with `scripted_ents.Register(table, name)` on server and
   client for SENT, or `weapons.Register(table, name)` on server and client for
   SWEP.

The engine modules on the Docker server confirm that `Register` stores the
table and `scripted_ents.Get`/`weapons.Get` copies it and merges `Base`;
table-valued fields are deep-copied per entity. Therefore:

- fields are template defaults and become per-entity copies;
- mutable per-entity state that must be fresh on every spawn is still assigned
  in `Initialize` (the normal GMod rule);
- `BaseClass.Initialize(self)` and `BaseClass.Think(self)` work as in ordinary
  GMod code;
- no per-entity Weld runtime object or constructor wrapper is needed.

Registration is planned **programmatically from the generated realm bundles**
(no generated `lua/entities/*.lua` or `lua/weapons/*.lua` files). The client
bundle is already sent by the autorun loader. **[approve]** If the engine test
shows that a file is required by the entity/weapon factory, the fallback is a
generated thin file under `lua/entities/<name>.lua` or
`lua/weapons/<name>.lua` that only performs the same registration. This will be
settled by the first acceptance run, not guessed.

## 4. Inheritance

Two independent inheritance axes:

- **TypeScript inheritance** is flattened. If `Blaster extends BaseBlaster`,
  the base class's fields and methods are part of the generated table, and
  `super.method()` uses TSTL's class/prototype chain as usual.
- **Engine inheritance** is GMod's `Base`. The decorator's `base` option is the
  only way to choose it. The derived table's `BaseClass` is the engine base, not
  the TypeScript base class.

`super.Initialize()` therefore calls the TypeScript base method, while
`this.BaseClass.Initialize(this)` calls the engine base. Both are legal. Weld
does not automatically call either one; the class follows normal GMod rules.

## 5. Realms

- An `@Sent`/`@Swep` class must be reachable in **both** realms. It may not
  live in a client-only/server-only file and may not carry a class-level
  `@Client`/`@Server` decorator.
- Methods may use `@Client()` and `@Server()`. The existing realm transform
  strips opposite-realm methods before TSTL runs. The server table contains
  shared+server methods, the client table shared+client methods; both are
  registered in their realm.
- Fields and metadata are shared. A field initializer that uses a server-only
  API is rejected by the existing realm checks, as with any shared code.
- A server-only SENT is not proposed for 0.5; a shared class with server-only
  lifecycle methods is the supported model.

## 6. Lifecycle and state

- Method names are the exact engine names (`Initialize`, `Think`, `OnRemove`,
  `Use`, `PrimaryAttack`, `Holster`, ...). **[approve]** No lower-camelCase
  aliases in 0.5; the engine surface is large and a partial mapping would be
  misleading.
- `Initialize` is not wrapped. If a class does not define it, GMod's `Get`
  inheritance supplies the base implementation; if it does, the class owns the
  normal GMod responsibility to call its base.
- Instance fields are template defaults. Reference-valued fields are copied by
  the engine per entity; still reset per-entity state in `Initialize` when the
  game can respawn or reuse the entity.
- A no-argument constructor (or field initializers) runs once at registration
  to create the template. Constructors with parameters, constructor
  dependency injection, getters/setters and arrow-function field initializers
  are rejected in entity/weapon classes: they either need a per-instance Weld
  object or a TSTL instance metatable that the engine table does not have.
- Class names are global and are never removed by addon stop. Re-including the
  addon re-registers the table; GMod's `Register` updates existing entities.
  There is no unregister API.

## 7. Networked variables

Use the existing typed `Entity` methods: `SetNWInt`/`GetNWInt`,
`SetNWFloat`/`GetNWFloat`, `SetNWString`/`GetNWString`,
`SetNWBool`/`GetNWBool`, `SetNWVector`/`GetNWVector`,
`SetNWAngle`/`GetNWAngle`, `SetNWEntity`/`GetNWEntity`. The SENT example will
hold a value with `SetNWInt` on the server and read it on the client.

**[approve]** No declarative `@NetVar` field transform in 0.5. It would add a
new property-lowering pass and runtime NW reads, and the existing typed NW
methods cover the same state correctly. It is a candidate for 0.6 if real
addons show the boilerplate is painful.

## 8. Compiler changes (after approval)

- `packages/core/index.ts`: `Sent`/`Swep` decorator declarations,
  `WeldEntity`/`WeldWeapon` classes + merged interfaces, `BaseClass`/`Base`/
  `Type` typing.
- `packages/compiler/graph.ts`: accept the two decorators; validate the class
  shape (exported, concrete, named, shared context, no constructor parameters,
  no accessors, no conflicting `@Addon`/`@Service`/`@Gamemode`, valid and
  unique-ish class name, SWEP `weapon_` prefix); collect class metadata.
- `packages/compiler/registration.ts`: per realm, build the template table,
  run the no-arg constructor, copy methods, set `Base`/`Type`, register. Use
  generated inline code; no bootstrap growth is expected. No DI, no ABI 2
  metadata, no service publication.
- `packages/runtime/bootstrap.lua`: unchanged unless the generated inline
  code needs a tiny shared helper; if it does, measure it and keep it out of
  addons that do not use entities/weapons.

The compiler's existing realm pruning and TSTL emission remain the mechanism;
the new part is the table construction and registration.

## 9. Testing and acceptance

- Type/compiler tests: decorator validation, base inheritance, method/field
  copying markers, realm-specific methods in the right bundle, constructor
  rejection, SWEP name rule, `super` lowering.
- Mock Lua (Lua 5.1 and LuaJIT): stub `scripted_ents.Register`,
  `weapons.Register`, `scripted_ents.Get` and `weapons.Get`; run the generated
  addon and assert the registered table's fields, methods, `Base`, `Type`,
  registration name, and that a client-only method is absent from the server
  table and vice versa.
- Docker acceptance stand: extend the temporary fixture with a SENT and a SWEP;
  spawn the SENT, call `Use`, read/observe the NW value, remove it; give the
  SWEP to a bot, call `PrimaryAttack`, check its state, remove it. This works
  without a game client. The remaining client rendering/input/ViewModel
  behaviour goes on the manual checklist.
- Size/build time: measure before/after with the benchmark; the benchmark addon
  does not use entities/weapons, so no growth is expected unless a shared
  helper is added. The client 64,000-byte guard stays unchanged.

## 10. Examples and docs (step 5)

- `examples/sent` — a spawnable SENT with server `Use`, NW state and client
  presentation (manual client check).
- `examples/swep` — a gun SWEP with server `PrimaryAttack`, ammo/clip state and
  client ViewModel behaviour (manual client check).
- Update `docs/bindings.md` (new decorators and table model),
  `docs/hooks.md` only if a hook signature is needed,
  `docs/limitations.md` (no unregister, client checks, no `@NetVar`) and the
  example table.

## 11. Decisions for approval

1. Decorators/options: `@Sent({ name, base?, type? })` and
   `@Swep({ name, base? })`; `WeldEntity`/`WeldWeapon` base classes. The
   names avoid the global `Entity` collision; aliases are optional.
2. Programmatic registration in both realm bundles (file shims only as a
   fallback if engine testing demands them).
3. Networked variables: typed `GetNW*`/`SetNW*` only; no `@NetVar` transform in
   0.5.
4. Exact engine method names; no camelCase alias table.
5. No automatic base lifecycle calls; TypeScript bases flatten, engine bases
   come from the `base` option.
6. Class names are explicit and global (no automatic addon prefix); SWEP names
   must start with `weapon_`.

Recommended answers are 1 (as written), 2 (programmatic), 3 (no `@NetVar`),
4 (exact names), 5 (agreed), 6 (agreed).
