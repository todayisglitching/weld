# Networking

Declare each channel once at module scope in a shared module so that both ends agree on the schema. The server calls [util.AddNetworkString](https://wiki.facepunch.com/gmod/util.AddNetworkString) automatically. Forge prefixes the channel with the addon ID, inserts a dot and lowercases the result. The SDK limits the resulting name to 127 bytes. Message names should be short stable ASCII identifiers.

```ts
import { Addon, Client, Command, Server } from "@forge/core"
import { Network } from "@forge/network"

const Buy = Network.message("buy", {
  itemId: Network.string(32),
  amount: Network.uint(8)
}, { perSecond: 2 })

@Addon({ name: "Store" })
export class Store {
  @Client()
  @Command("my_buy")
  buy() { Buy.sendToServer({ itemId: "crowbar", amount: 1 }) }

  @Server()
  onStart() {
    Buy.onServer((player, request) => {
      if (!player.Alive() || request.amount !== 1 || request.itemId !== "crowbar") return
      player.chat("Valid request received.")
    })
  }
}
```

For server replies define a separate channel with `{ direction: "toClient" }`, call `sendToClient(player, data)` on the server and register `onClient(data => { ... })` on the client. A wrong direction throws. Only one listener per channel is allowed, as in [net.Receive](https://wiki.facepunch.com/gmod/net.Receive). Register once in a lifecycle method. Stop removes the receiver. The engine retains pooled network string IDs.

## Wire format and limits

Fields are sorted by key once when the message is declared. Keep keys ASCII and identical on both ends. A protocol change requires updating both ends together or choosing a fresh name. The wire carries no field names or schema version.

| Type | Encoding | Bounds |
| --- | --- | --- |
| `Network.uint(n)` | `net.WriteUInt(value, n)` | integer from 0 through 2ⁿ − 1, n from 1 through 32 |
| `Network.string(n)` | 16-bit byte length, then `net.WriteData` for nonempty input | 0 through n bytes, n at most 4094 |

Strings are [binary Lua strings](https://wiki.facepunch.com/gmod/binary_string). Embedded zero bytes are preserved. Validate text encoding separately when required. An entire schema must fit 1 through 32768 payload bits. The sender checks all fields before opening a net buffer. The receiver checks the length from the engine before each read, rejects truncated values, oversized lengths and trailing bits, and silently drops malformed packets. A valid purchase above is 80 bits. The SDK applies a per-sender, per-channel, one-second fixed window on the server, defaulting to five attempts. Invalid packets also count. Bursts on both sides of a second boundary remain possible. Forge 0.4 compiles one- and two-field schemas into specialized reader/writer paths; larger schemas use the general per-field path. All paths keep the same bounds and validation checks. Keep the aggregate budget of all channels below the [engine networking limits](https://wiki.facepunch.com/gmod/Networking_Usage).

## Server authority

The sender comes from the engine. Validate game state, permissions, prices and transaction outcomes in your server code. Never accept a balance or a player identity from the payload.

In [Shop](../examples/shop/src/index.ts), run `forge_buy` in the client console while alive without a crowbar. [Economy](../examples/economy/src/index.ts) starts with 100 credits per SteamID64 for this Lua session. A successful grant costs 25. An already-owned weapon or missing service results in a chat message. A failed grant refunds the debit. The example uses a synchronous grant callback and in-memory credits. It provides no persistence, cross-process transactions or crash recovery. Test with both addons installed, then restart without Economy to check graceful degradation.
