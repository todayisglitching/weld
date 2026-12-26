import { Command, Gamemode, Hook, Logger, Server, type Entity, type Player } from "@weld/core"
import { formatTime, phaseName } from "../shared/format"
import { PHASE_WAITING, Ready } from "../shared/protocol"
import { ArenaState } from "./state"

@Server()
@Gamemode({ name: "arena" })
export class ArenaGame {
    // Bundled DI: Weld constructs the single ArenaState before this class and
    // passes it directly; there is no runtime service lookup.
    constructor(private readonly state: ArenaState) {}

    onStart() {
        // The server is the only authority for scores and phase. A client may
        // only say "I am ready for round N"; the round number and phase are
        // checked against server state, and invalid packets count against the
        // channel's rate limit in @weld/network.
        Ready.onServer((player, request) => {
            if (!IsValid(player) || !player.IsPlayer()) return
            if (request.round !== this.state.round) return
            if (this.state.phase !== PHASE_WAITING) return
            this.state.setReady(player, request.ready)
        })
        this.state.broadcast()
    }

    @Hook("PlayerInitialSpawn")
    onInitialSpawn(player: Player) {
        this.state.setReady(player, false)
        player.chat("Welcome to Arena. Use arena_ready to ready up and arena_status to inspect the match.")
    }

    @Hook("PlayerLoadout")
    onLoadout(player: Player): boolean {
        player.Give("weapon_crowbar")
        player.Give("weapon_pistol")
        return true
    }

    @Hook("PlayerDeath")
    onDeath(victim: Player, _inflictor: Entity, attacker: Entity) {
        this.state.recordKill(attacker, victim)
    }

    @Command("arena_status")
    status(player: Player) {
        const snapshot = this.state.snapshot()
        let top = "no players"
        if (snapshot.topNames.length > 0) {
            top = ""
            for (let i = 0; i < snapshot.topNames.length; i++) {
                if (i > 0) top += ", "
                top += snapshot.topNames[i] + " " + snapshot.topScores[i]
            }
        }
        const message = "[Arena] round " + snapshot.round + " (" + phaseName(snapshot.phase) + "), "
            + formatTime(snapshot.seconds) + " left, first to " + snapshot.scoreLimit
            + ", ready " + snapshot.ready + "/" + snapshot.humans + ". Top: " + top
        this.reply(player, message)
    }

    @Command("arena_reset")
    reset(player: Player) {
        // Server console is allowed; a connected player must be an admin.
        if (IsValid(player) && player.IsPlayer() && !player.IsAdmin()) {
            player.chat("[Arena] Only admins can reset the match.")
            return
        }
        const by = IsValid(player) && player.IsPlayer() ? player.Nick() : "server console"
        this.state.resetMatch(by)
    }

    private reply(player: Player, message: string) {
        if (IsValid(player) && player.IsPlayer()) player.chat(message)
        else Logger.info(message)
    }
}
