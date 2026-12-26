import { Addon, Command, Hook, Server, Logger, type Player } from "@weld/core"
import { find } from "../shared/catalog"
import { Balance, Buy } from "../shared/protocol"
import { Wallet } from "./wallet"

@Server()
@Addon({ name: "toolbox shop" })
export class Shop {
    constructor(private readonly wallet: Wallet) {}

    onStart() {
        Buy.onServer((player, request) => {
            if (!IsValid(player) || !player.IsPlayer()) return
            const item = find(request.index)
            if (item === undefined) return
            if (!this.wallet.spend(player, item.price)) {
                player.chat("Not enough coins for " + item.name)
                return
            }
            player.chat("Bought " + item.name)
            Balance.sendToClient(player, { coins: this.wallet.balance(player) })
        })
        Logger.info("toolbox shop ready")
    }

    @Hook("PlayerInitialSpawn")
    onSpawn(player: Player) {
        Balance.sendToClient(player, { coins: this.wallet.balance(player) })
    }

    @Command("toolbox_balance")
    balance(player: Player) {
        player.chat("You have " + this.wallet.balance(player) + " coins")
    }
}
