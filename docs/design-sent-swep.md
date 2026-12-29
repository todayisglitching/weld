# Design: scripted entities (SENT) and weapons (SWEP)

> Use the [SENT example](../examples/sent/src/index.ts) and [SWEP example](../examples/swep/src/index.ts) to see the compiled authoring format. This design document explains the engine registration boundary and its constraints.

Weld 2.0 supports shared entity and weapon templates. Add `weld-core`
to a native addon before using these decorators.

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

The generated registration uses the engine APIs directly and needs no service token.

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

Decorator signatures:

```ts
Sent(options: { name: string; base?: string; type?: string }): ClassDecorator
Swep(options: { name: string; base?: string }): ClassDecorator
```

The decorators are deliberately named `Sent`/`Swep`, not `Entity`/`Weapon`.
`@weld/core` already exports the `Entity`/`Weapon` types, and Garry's Mod has a
global `Entity(id)` constructor function; importing a value named `Entity`
would shadow that global in the addon file. `Sent`/`Swep` are the engine's own
terms and avoid the collision.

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

Both realm bundles register the templates programmatically using
`scripted_ents.Register` or `weapons.Register`. The loader sends the client
bundle and any split parts. No extra files under `lua/entities` or
`lua/weapons` are needed.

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
- Use a shared SENT class with server-only lifecycle methods.

## 6. Lifecycle and state

- Method names are the exact engine names (`Initialize`, `Think`, `OnRemove`,
  `Use`, `PrimaryAttack`, `Holster`, ...). Weld does not generate lower-camelCase aliases.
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
`SetNWAngle`/`GetNWAngle`, `SetNWEntity`/`GetNWEntity`. The SENT example stores a value with `SetNWInt` on the server and reads it on the client.

There is no `@NetVar` field transform.

## 8. Compiler implementation

- `scripts/core/runtime.ts.in` defines the decorators and base classes.
- `packages/compiler/entity-analysis.ts` checks names, shared context, class
  shape and incompatible decorators. `graph.ts` ensures the entry reaches
  each template in both realms.
- `packages/compiler/entity-registration.ts` emits the template helper and
  registration calls. They run before service construction. Engine instances
  receive no constructor injection.
- `tests/entities.test.ts` and `tests/entities.lua` exercise diagnostics and
  registration in both Lua VMs.

## 9. Engine checks

The server acceptance fixture exercises spawning, Use, Give and PrimaryAttack.
For client prediction, rendering and networking checks, follow the
[manual checklist](limitations.md#manual-in-game-checklist). Check the
[bindings](bindings.md#scripted-entities-and-weapons) before adding a method.
