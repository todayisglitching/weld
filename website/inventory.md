<script setup>
import InventoryDemo from "./.vitepress/theme/InventoryDemo.vue"
</script>

# F4, jobs and inventory

This is a **standalone demonstration addon**, not an RP framework and not a dependency of Weld. Follow one F4 interaction from a UI selection to a server transaction and back to the client.

Open **Jobs**, choose Medic and confirm. Press **+1 minute**, then buy a first aid kit for 100 ₽ in the shop. Starting from 500 ₽, the 90 ₽ salary and the purchase leave 490 ₽.

The time shortcut and badges belong to this local browser demo. In game the server controls time and money, and a 3D model previews the selected role.

<InventoryDemo />

## Run in Garry’s Mod

Run `weld build --release --offline --locked` at the repository root. Copy
`examples/inventory/dist/inventory` to the server's `garrysmod/addons/`.
Start the server, join and run `weld_inventory` in the client console.
Close and reopen the window. The server stores the layout in SQLite under your
SteamID, so it survives reconnects and server restarts. See [storage](./storage)
for the migration and transaction API.

## Jobs and payroll

Press **F4** or run `weld_f4`. Set `weld_inventory_f4 0` in the server config if another addon owns F4. The console commands still work.
In the inventory, drag items or select two slots to move or swap. Right-click an empty slot to buy into it.

Schema 4 supports 256 job IDs. The migration preserves jobs, items, wallet balances and revisions. Back up the database before upgrading. Deploy both realms together for the new `snapshot_v4` and `apply_v4` channels. Keep job IDs in order and append new jobs.
Resident is unpaid. Courier earns 60 ₽, Medic 90 ₽ and Officer 120 ₽ per minute.
Roles affect income within this sample. They grant no permissions and leave player models and DarkRP teams untouched.

The clock restarts on a job change or account reload. Only living players online at payday receive a payment.
Missed payments do not accumulate. Wallets cap at 65,535 ₽.
The timer processes at most eight restores or payments per pass, so a busy server can delay payment.

## Shop and storage

In game, right-click an item to select it for exchange or move it to the first free slot.
Schema version 2 grants 500 ₽ once to new and existing inventories.
This sample wallet is independent of other addons. The server sets prices and commits the debit,
item and revision together. Replaying a request with an old revision is rejected.
Back up the database before upgrading.

Access requires an authenticated SteamID64. Legacy `user:*` records remain untouched and inaccessible.
Bots and unauthenticated players cannot use the shop.

## Network flow

The client sends a request ID, a revision and two indices from 0 to 99.
The server checks the revision, player life state, bounds and source item.
It replies only to that player with two updated slots (94 payload bits)
or a full snapshot on rejection (896 bits). The window requests all slots
when a revision is skipped. After three seconds without a response,
click **Обновить** (Refresh) to retry. Late replies with old request IDs are ignored.
After a write error, refresh to reload the inventory before continuing.

<<< @/../examples/inventory/src/protocol.ts

::: details Server
<<< @/../examples/inventory/src/storage.server.ts
:::

::: details Schema
<<< @/../examples/inventory/src/schema.ts
:::

::: details Window and slots
<<< @/../examples/inventory/src/bag.client.ts
:::
