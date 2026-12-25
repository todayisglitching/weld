import { Gamemode, Server, Hook, type Player } from "@forge/core";

@Gamemode({ name: "minimal-gamemode" })
export class Game {
    @Server()
    @Hook("PlayerLoadout")
    loadout(player: Player) {
        player.Give("weapon_crowbar");
        player.Give("weapon_pistol");
        return true;
    }

    @Server()
    @Hook("PlayerInitialSpawn")
    greet(player: Player) {
        player.chat("Welcome to minimal-gamemode! You start with a crowbar and a pistol.");
    }
}
