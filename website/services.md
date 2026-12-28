# Services and plugins

Use this optional SDK when you need lifecycle-managed services or independently installed addons sharing a service. First [learn the package types](./packages). For a real comparison, build `examples/economy` and `examples/shop`; install Economy and Shop separately, then try Shop alone.

## Choose a lifetime

Register a class with `@Service()` and inject it through the constructor. A bundled library gets one instance per consumer and realm. Use a plugin when independently installed addons must share one service in a Lua state.

## Publish a wallet

The economy plugin advertises a token and a semantic version. This example keeps balances in memory. Restarting it resets them.

::: details Source: index.ts
<<< @/../examples/economy/src/index.ts
:::

## Consume it

Declare the provider dependency in `Weld.toml`, import the interface with `import type` and request `@Inject("economy", "^0.1.0")`. Add `@Optional()` if the shop can handle an absent provider. Install both addons separately. ABI 2 starts providers before dependent consumers. See the [shop receiver](./network#purchase).
