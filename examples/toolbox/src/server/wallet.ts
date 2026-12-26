import { Service, Server, type Player } from "@weld/core"

export const STARTING_COINS = 250

@Server()
@Service()
export class Wallet {
    private readonly coins = new Map<string, number>()

    balance(player: Player): number {
        return this.coins.get(player.SteamID64()) ?? STARTING_COINS
    }

    spend(player: Player, amount: number): boolean {
        const have = this.balance(player)
        if (amount < 0 || amount > have) return false
        this.coins.set(player.SteamID64(), have - amount)
        return true
    }
}
