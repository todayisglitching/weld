# Player permissions and CAMI

**Goal:** authorize a named action on the server, without making CAMI a requirement of Weld or granting players new permissions. Run the provided read-only probe before writing your own checks.

## Choose the API

| Need | Use |
| --- | --- |
| Check a [GMod player](https://wiki.facepunch.com/gmod/Player) | `ply.IsAdmin()`, `ply.IsSuperAdmin()`, `ply.IsUserGroup("admin")`, `ply.GetUserGroup()` |
| Read an entry from `settings/users.txt` on the server | `util.GetUserGroups()[ply.SteamID()]?.group` |
| Set a live group on the server | `ply.SetUserGroup(group)` |
| Let an admin mod grant a specific addon action | Optional `weld-cami` library |

The first three rows use the built-in Weld bindings. A SteamID may be missing
from the settings table. Use the player's current permissions when authorizing
a live action. With the default GMod implementation a superadmin passes
`IsAdmin()` but does not belong to the exact group `"admin"`.

## Install CAMI

[CAMI](https://github.com/glua/CAMI) is a community Lua interface. It lets
admin mods decide on named privileges. The probe checks the privilege
`cami-probe.inspect` without changing anyone's group. It needs no DLL.

1. If your server already supplies compatible CAMI in both realms, use it.
   Otherwise copy `libraries/cami/runtime/weld-cami` into `garrysmod/addons/`.
   The included [upstream file](https://github.com/glua/CAMI/blob/e456f3b4911ef049d2d056c39bab9cec4d65a5ca/lua/autorun/sh_cami.lua)
   retains its MIT notice.
2. Build the probe from the checkout after installing Weld dependencies.

```sh
cd libraries/examples/cami-probe
node ../../../bin/weld.mjs build --release --locked --offline
```

3. Copy `dist/cami-probe` into `garrysmod/addons/`. Start the server and run
   `weld_cami_probe` in the **player console**. The chat message compares
   native admin status and the CAMI decision. An admin mod may grant a
   non-admin the privilege, or deny it to an admin.

## Implement a privilege

Paths are relative to the consumer manifest. The addon ID prefixes the key.
Register on both sides. A second call at `Initialize` handles late loading.
Use client decisions for display only. Check on the server before acting.

::: details Source: Weld.toml
<<< @/../libraries/examples/cami-probe/Weld.toml
:::

::: details Source: index.ts
<<< @/../libraries/examples/cami-probe/src/index.ts
:::

`check(actor, done, target?)` can answer immediately or later. Pass the affected
player as the target. An explicit `true` is required. Only `allowed` authorizes
the action. A missing provider or changed registration returns `unavailable`.
Other outcomes are `denied`, `invalid`, `timeout` and `busy`.

The limit is 128 pending checks per addon per realm. The timeout is five
seconds on the game timer. Session changes invalidate decisions. The returned
function cancels a pending check without calling the callback. Shutdown also
cancels checks and preserves privileges. Never combine a CAMI denial with an
automatic admin override. If CAMI is loaded without an admin mod, its own
default handler uses the declared minimum access.
