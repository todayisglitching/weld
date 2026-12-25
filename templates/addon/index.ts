import { Addon, Hook, Logger, Server, type Player } from "@forge/core";

@Addon({ name: "__NAME__" })
export class Main {
    onStart() {
        Logger.info("__NAME__ ready");
    }

    @Server()
    @Hook("PlayerInitialSpawn")
    welcome(player: Player) {
        player.chat("Welcome to __NAME__!");
    }
}
