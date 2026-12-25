import { Addon, Hook, Server, type Player } from "@forge/core";
import { formatMoney } from "shared-library";

@Addon({ name: "welcome" })
export class Welcome {
    @Server()
    @Hook("PlayerInitialSpawn")
    join(player: Player) {
        player.chat("Welcome! Today's prize is " + formatMoney(250) + ".");
    }
}
