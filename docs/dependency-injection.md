# Dependency injection and plugin services

> Read [services and plugins](../website/services.md) for a runnable walkthrough. This reference explains lifetime, startup ordering and optional service contracts for the managed SDK, not requirements for native addons.

Weld has two kinds of reusable code, and they use different mechanisms:

- A **library** is code bundled into its consumer. Annotating a class in a
  bundled library with `@Service()` makes a singleton for that consumer, but it
  is not shared between separately built addons.
- A **plugin** is a separately installed addon that publishes a service through
  the versioned runtime registry. Its consumer only ships a type-only contract
  and resolves the instance at startup. One provider per token exists in a Lua
  state; every consumer in that state receives the same instance.

TypeScript interfaces disappear at runtime. Weld therefore never reflects on
constructor parameter interfaces. For bundled classes it uses the resolved
TypeScript class symbol and generates a direct constructor call; for external
plugins it uses an explicit string token plus a SemVer compatibility range.

## Bundled services

<!-- weld-check -->
```ts
import { Service, type Player } from "@weld/core"

@Service()
export class EconomyService {
  getBalance(player: Player): number {
    return 100
  }
}

@Service()
export class ShopService {
  constructor(private readonly economy: EconomyService) {}

  canBuy(player: Player, price: number): boolean {
    return this.economy.getBalance(player) >= price
  }
}
```

`ShopService`'s constructor parameter type resolves to the `EconomyService`
class in the same compilation graph. The generated server/client bootstrap
constructs exactly one `EconomyService`, passes it directly to the
`ShopService` constructor, and starts both. No runtime lookup occurs for
internal services and time is not spent resolving them per method call. Every
consumer gets the same instance in that realm for that addon.

A class is registered when it carries `@Service()`, `@Addon(...)` or
`@Gamemode(...)`. Registration requires a concrete, named, exported class.
The class does not need to be imported manually by an entry file as long as it
is reachable through a value export/import from the entry module. Services are
constructed before dependents, so the dependency's constructor (and any
dependencies it has) completes first. Hooks and commands are registered with
their owning class, and `onStart`/`onStop` on service classes follow the same
lifecycle as on addon classes. Disposal happens in reverse registration order.

### Compile-time checks

- A dependency cycle among bundled services is a compile error:
  `DI cycle at A`.
- A non-service class or an interface used as a constructor dependency without
  `@Inject` is a compile error: `Missing @Service for ...`.
- A class with dependencies on both `@Addon` and `@Service` receives the same
  singleton.
- A `@Service` class may be provided with metadata and still be injected
  internally by its class type.
- Optional bundled dependencies are not meaningful: if the class is present in
  the bundle it is constructed. Use an external token for a dependency that may
  be absent.
- A registered subclass without its own constructor inherits the base class
  constructor's injection metadata: Weld follows `extends` to the base class
  declaration and passes the resolved arguments. This works for ordinary class
  bases, including abstract and undecorated bases. If the base is a class
  expression/mixin whose declaration cannot be resolved (or has parameters
  that are not injectable), the build fails with a request to declare an
  explicit constructor on the subclass.

## External plugin contracts

A plugin publishes a contract:

<!-- weld-check -->
```ts
// economy/src/index.ts
import { Server, Service, type Player } from "@weld/core"

export interface Economy {
  balance(player: Player): number
  purchase(player: Player, price: number, grant: (this: void) => boolean): boolean
}

@Server()
@Service({ provide: "economy", version: "0.1.0" })
export class Wallet implements Economy {
  private credits: Record<string, number> = {}

  balance(player: Player) {
    return this.credits[player.SteamID64()] ?? 100
  }

  purchase(player: Player, price: number, grant: (this: void) => boolean) {
    if (!IsValid(player) || !player.IsPlayer() || price <= 0 || price !== Math.floor(price)) return false
    const id = player.SteamID64()
    const before = this.balance(player)
    if (!id || id === "0" || before < price) return false
    this.credits[id] = before - price
    let granted = false
    try {
      granted = grant()
    } catch {
      granted = false
    }
    if (!granted) this.credits[id] += price
    return granted
  }
}
```

A consumer declares a type-only dependency on the plugin and injects its
token:

```ts
// shop/src/index.ts
import { Addon, Optional, Inject, Server } from "@weld/core"
import type { Economy } from "economy"

@Server()
@Addon({ name: "Shop" })
export class Shop {
  constructor(
    @Optional()
    @Inject("economy", "^0.1.0")
    private readonly economy?: Economy,
  ) {}

  onStart() {
    if (!this.economy) {
      // The Economy addon is absent or incompatible.
      return
    }
    // this.economy is the Economy service instance
  }
}
```

- `@Inject(token, range, realm?)` requires two literal strings and accepts an
  optional third literal realm (`"server"`, `"client"` or `"shared"`). The
  token is a stable contract name; the range is any SemVer range understood by
  `semver`, for example `"^0.1.0"`, `">=0.1.0 <0.2.0"` or `"0.1.0"`.
  Prerelease contract versions are rejected in ABI 2; providers must publish a
  stable three-component version.
- A required injection whose provider realm is the opposite realm cannot exist
  in that bundle: Weld skips the consumer's registration there, transfers the
  skip to its dependents and reports `W-DI-REALM`. Optional opposite-realm
  injections drop their metadata and receive `nil`. Direct class-type
  injections infer the provider realm from the injected `@Service` class
  (`@Server()`, `@Client()`, `@Shared()` or its file realm) and follow the same
  pruning rules instead of reporting a missing service.
- `@Optional()` requires the parameter to accept `undefined` (normally `?`).
  A missing or incompatible optional service produces `undefined`. A required
  service that is missing or outside the range reports a clear startup error
  and stops that addon's startup.
- The version range is compiled to a small comparison predicate. The provider
  publishes a major/minor/patch tuple; no version parsing happens per use.
- A plugin dependency is imported with `import type`. Importing its runtime
  code fails with a request to use `import type` and `@Inject`; only libraries
  are bundled. Install the plugin as a separate addon.
- The consumer does not need the plugin to be present at build time. The
  contract types come from the plugin's `src` via a path/Git dependency, but
  its code is not emitted into the consumer.

The token is explicit because an erased TypeScript interface cannot identify
a provider at runtime. Sharing the interface in a library and using the token
string on both sides is the intended way to keep contract types aligned. The
runtime registry also stores the version tuple, so incompatible majors,
minors or patch ranges fail deterministically. Two providers publishing the
same token in one Lua state cause a startup error. The ABI registry is
`_G.WELD_ABI_2`; its surface is services, stop callbacks, command ownership
and scheduler state (`pending`, `sequence`, `scheduled`, `shuttingDown`).
Service entries track their consumers; removing a provider while consumers
still hold it reports `Service "<token>" was removed while still used by: ...`
so those addons can be reloaded (the warning is suppressed during global
shutdown). It is not a general service locator for arbitrary method calls.

## Startup order and ABI 2 scheduler

Providers with no external dependencies publish synchronously while autorun
files run. A bundle that contains any external `@Inject` (required or
optional) registers a pending entry with required-token, provided-token and
optional-token metadata and schedules one shared scheduler pass after all
autorun files have been read. The scheduler runs inside a single engine tick
via `timer.Simple(0, ...)`, not per frame. It repeatedly:

1. starts ready providers (the required services are present and the version
   predicate accepts them) to a fixed point, publishing their services. A
   provider whose optional dependency names a token of another pending provider
   waits until that provider has had its startup attempt, so optional
   provider-to-provider ordering does not depend on file load order;
2. starts ready consumers with the same required and optional wait rules;
3. repeats while anything started.

Optional dependencies are not required gates: absence or an already published
incompatible service resolves to `undefined`. A deferred optional injection only
waits while another pending provider declares that token and nothing has been
published for it yet. If optional waits form a cycle, the scheduler starts the
earliest-registered blocked provider (providers are preferred); the registration
sequence is the deterministic tie-breaker. Required dependencies must be present
and compatible before
construction. If a complete pass makes no progress, every remaining pending
entry fails with an explicit `Missing or incompatible plugin: token (range)`
error and its partial registrations are disposed. This means a provider chain
across independently built addons starts irrespective of addon/file load order,
and a provider may itself depend on an external service.

Weld emits only ABI 2 and has no ABI 1 fallback. Plugins compiled by
Weld 0.2 must be rebuilt; the registry name changed and ABI 1 addons cannot
share services with current addons. ABI 2's registry and required-dependency
contract are unchanged: 0.3 ABI 2 bundles remain compatible, but they carry no
optional metadata and keep the legacy optional scheduling. The runtime
`launch` function accepts an optional fifth argument for optional-dependency
metadata; older four-argument bundles keep legacy behavior. A required
dependency that is absent at the scheduler tick is failed, not retried later in
the same session; re-including the addon after the provider appears can start
it. Required provider chains remain deterministic.

Other limits:

- constructor injection only; no property/method injection, no lazy proxies,
  no runtime service lookup, no scoped lifetimes beyond one addon instance;
- one singleton per class per addon and realm; there is no `transient` scope;
- no factory functions, async construction or reflection on interfaces;
- the registry is not a privilege boundary: addons run with the same trust as
  any installed Lua addon.

See [Shop](../examples/shop/src/index.ts) and
[Economy](../examples/economy/src/index.ts) for the complete working pair and
[limitations.md](limitations.md) for runtime and ABI limits.
