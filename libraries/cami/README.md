# weld-cami 0.1.0

A standalone Weld library for shared privilege registration and asynchronous
access decisions. Base GMod user groups already work in Weld without this package.

- Declare `weld-cami = { path = "../../cami", version = "^0.1" }` from
  [the probe](../examples/cami-probe/Weld.toml). Adjust the path for your addon.
- Register a `Privilege` in both realms at startup and again at `Initialize`
  for later autorun files. The name is prefixed by the consuming addon ID.
- Use `check(actor, done, target?)` on the server to authorize a player.
  Missing or replaced privileges and provider errors deny access. The callback
  can run immediately. Call the returned function to cancel the pending check.
  Shutdown silently cancels pending requests and leaves shared registrations intact.
- Supply the shared Lua implementation separately. If no compatible CAMI is
  installed, copy `runtime/weld-cami` to `garrysmod/addons/`. No DLL is needed.
  The TypeScript package does not automatically copy files into the server.

## Upstream

`runtime/weld-cami/lua/autorun/sh_cami.lua` is the unmodified
[glua/CAMI source](https://github.com/glua/CAMI/blob/e456f3b4911ef049d2d056c39bab9cec4d65a5ca/lua/autorun/sh_cami.lua),
version 20260927. Copyright 2020 CAMI Contributors. MIT permission notice
retained in the source. SHA-256
`fda624be1c74a1e7f660363dc9ce291e8e0ef529c459f348c3c454e437d1baef`.

See the [English](../../website/cami.md) and [Russian](../../website/ru/cami.md)
guides. Run `node --test tests/cami.test.ts` from the Weld checkout.
