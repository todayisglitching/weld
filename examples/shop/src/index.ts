import { Addon, Client, Command, Inject, Optional, Server } from "@weld/core"
import { Network } from "@weld/network"
import type { Economy } from "economy"

const Buy = Network.message(
  "buy",
  {
    itemId: Network.string(32),
    amount: Network.uint(8),
  },
  { perSecond: 2 },
)

@Client()
@Addon({ name: "Shop menu" })
export class Menu {
  @Command("weld_buy")
  buy() {
    Buy.sendToServer({ itemId: "crowbar", amount: 1 })
  }
}

@Server()
@Addon({ name: "Shop" })
export class Shop {
  constructor(@Optional() @Inject("economy", "^0.1.0") private readonly economy?: Economy) {}

  onStart() {
    Buy.onServer((player, request) => {
      if (!this.economy) {
        player.chat("Shop unavailable. Economy is offline.")
        return
      }
      if (!player.Alive() || request.itemId !== "crowbar" || request.amount !== 1) return
      if (player.HasWeapon("weapon_crowbar")) {
        player.chat("You already have a crowbar.")
        return
      }
      const ok = this.economy.purchase(player, 25, () => {
        return IsValid(player.Give("weapon_crowbar"))
      })
      player.chat(ok ? "Crowbar delivered. Credits: " + this.economy.balance(player) : "Purchase declined.")
    })
  }
}
