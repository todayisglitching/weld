import { Service, Server, type Player } from "@forge/core"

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
