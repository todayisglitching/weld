# Gamemode methods and operator settings

> The [gamemode walkthrough](../website/gamemode.md) gives a complete sandbox-derived example. This page distinguishes managed GM overrides from independent engine hooks and documents the optional operator packages.

`@Hook` adds an independent hook; it is not an override of `GM`. Use
`@GameMethod` only on a class decorated `@Gamemode` in a gamemode package.
The first argument is an explicit typed base callback. The defining gamemode's
base receives the real engine `self`, even when a derived mode inherits it.
A missing base returns undefined. The normal engine hook chain can short
circuit the GM method; Weld does not reorder third-party hooks.

```ts
import { Gamemode, GameMethod, Server, type GameBase, type Player } from "@weld/core"
@Gamemode({ name: "City" })
export class City {
  @Server() @GameMethod("PlayerLoadout")
  loadout(base: GameBase<"PlayerLoadout">, player: Player) {
    const result = base(player)
    player.chat("Welcome")
    return result
  }
}
```

Realm-specific methods require `@Server`/`@Client`, duplicate overrides and
combining `@GameMethod` with `@Hook`/`@Command` fail. Multi-return methods and
deferred external service startup are excluded. Local bundled DI is supported.
On cleanup an existing override is restored only if Weld still owns the
method; an independent later replacement is not overwritten. Engine reload
and inherited third-party behavior remain separate live checks.

## Optional operator settings

Add `weld-config = "0.1"`. `@weld/config` is server-only; it reads relative
lowercase `DATA` JSON paths (max 64 KiB). Missing files/fields use validated
defaults; invalid JSON, unknown fields, wrong types and out-of-range values
fail instead of silently resetting the file. No writes or replication occur.
See `examples/config`; its save command is restricted to server console.

## Localization

Add `weld-i18n = "0.1"`. `new Locale("en", fallback, {ru: translations})`
uses typed phrase keys, per-key fallback and explicit language. Plural
objects contain `other` and optionally `one`, `few`, `many`. `text(lang,key,
variables,count)` interpolates literal `{name}`/`{count}`; missing variables
fail. RU integer one/few/many and EN one/other are tested; fractional counts
use other. Call on state changes, not Paint/Think.
