# Hook reference

Use the native hook API if you need no managed lifetime. Choose `@Hook` or `Hooks.add` from the optional core SDK for managed registration. The table lists the TypeScript signatures from `HookMap`. Check the realm and return type before choosing a handler.

Use `@Hook("PlayerInitialSpawn")` on a method of a registered class. Match its realm to the table. Return nothing for a passive listener. For multiple values use `multi(...)` from `@weld/core` with `@Hook` or `Hooks.add`. Menu hooks belong to the game menu.

Search by name or follow a hook to the engine wiki.

| Hook | Realm | Arguments → return |
| --- | --- | --- |
<!-- weld-hooks -->
