import { Logger, Server, Service, Timers, type ConVar, type Entity, type Player } from "@weld/core"
import {
    PHASE_ACTIVE,
    PHASE_ENDED,
    PHASE_WAITING,
    Snapshot,
    type SnapshotData,
} from "../shared/protocol"

const ROUND_SECONDS = 120
const READY_SECONDS = 15
const ROUND_OVER_SECONDS = 8
const READY_ACCELERATED_SECONDS = 3
const TOP_COUNT = 4
const MAX_NAME = 32
const READY_MIN = 30
const READY_MAX = 900
const LIMIT_MIN = 1
const LIMIT_MAX = 50

function getOrCreateConVar(
    name: string,
    fallback: string,
    flags: number,
    help: string,
    min: number,
    max: number,
): ConVar {
    // ConVars are engine-global. Reusing an existing one makes reloading the
    // gamemode safe and keeps a value the admin changed from the console.
    const existing = GetConVar(name)
    if (existing !== undefined) return existing
    return CreateConVar(name, fallback, flags, help, min, max)
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value))
}

function truncateName(name: string): string {
    // Network.string(32) is a byte bound; Lua strings are byte strings.
    return name.slice(0, MAX_NAME)
}

@Server()
@Service()
export class ArenaState {
    // Replicated and announced so the HUD can show the limit and clients can
    // read the config, but not archived: the example leaves no server.vdf entry.
    private readonly roundSecondsCv = getOrCreateConVar(
        "arena_round_seconds",
        "" + ROUND_SECONDS,
        FCVAR_REPLICATED + FCVAR_NOTIFY,
        "Seconds in one Arena round",
        READY_MIN,
        READY_MAX,
    )
    private readonly scoreLimitCv = getOrCreateConVar(
        "arena_score_limit",
        "10",
        FCVAR_REPLICATED + FCVAR_NOTIFY,
        "Eliminations needed to win an Arena round",
        LIMIT_MIN,
        LIMIT_MAX,
    )

    round = 0
    phase = PHASE_WAITING
    seconds = READY_SECONDS
    scoreLimit = 10

    private scores: Record<string, number> = {}
    private ready: Record<string, boolean> = {}
    private roundSeconds = ROUND_SECONDS
    private hasClock = false

    onStart() {
        this.roundSeconds = clamp(this.roundSecondsCv.GetInt(), READY_MIN, READY_MAX)
        this.scoreLimit = clamp(this.scoreLimitCv.GetInt(), LIMIT_MIN, LIMIT_MAX)
        // Timers.create namespaces the timer with the addon id and removes it
        // when this instance is disposed on reload/shutdown.
        Timers.create("clock", 1, 0, () => this.tick())
        this.hasClock = true
        Logger.info("Arena ready: " + this.roundSeconds + "s rounds, first to " + this.scoreLimit)
        this.broadcast()
    }

    onStop() {
        this.hasClock = false
    }

    tick() {
        if (!this.hasClock) return
        if (this.connectedPlayers().length === 0) return
        if (this.seconds > 0) this.seconds--
        if (this.phase === PHASE_WAITING) {
            if (this.seconds <= 0) this.beginRound()
            else this.broadcast()
        } else if (this.phase === PHASE_ACTIVE) {
            if (this.seconds <= 0) this.finishRound("time expired")
            else this.broadcast()
        } else if (this.phase === PHASE_ENDED) {
            if (this.seconds <= 0) this.openLobby()
            else this.broadcast()
        }
    }

    setReady(player: Player, isReady: boolean) {
        if (this.phase !== PHASE_WAITING) return
        if (!IsValid(player) || !player.IsPlayer()) return
        this.ready[this.playerKey(player)] = isReady
        const humans = this.humanPlayers()
        let readyCount = 0
        for (const human of humans) {
            if (this.ready[this.playerKey(human)]) readyCount++
        }
        // A ready lobby does not have to wait out the whole countdown.
        if (humans.length > 0 && readyCount >= humans.length && this.seconds > READY_ACCELERATED_SECONDS) {
            this.seconds = READY_ACCELERATED_SECONDS
        }
        this.broadcast()
    }

    recordKill(attacker: Entity, victim: Entity) {
        if (this.phase !== PHASE_ACTIVE) return
        if (!IsValid(attacker) || !attacker.IsPlayer()) return
        if (!IsValid(victim) || attacker === victim) return
        const key = this.playerKey(attacker)
        const score = (this.scores[key] ?? 0) + 1
        this.scores[key] = score
        if (score >= this.scoreLimit) {
            this.finishRound(truncateName(attacker.Nick()) + " reached " + this.scoreLimit + " eliminations")
        } else {
            this.broadcast()
        }
    }

    resetMatch(by: string) {
        this.round = 0
        this.phase = PHASE_WAITING
        this.seconds = READY_SECONDS
        this.scores = {}
        this.ready = {}
        this.announce("Arena match reset by " + by + ". Ready up with arena_ready.")
    }

    snapshot(): SnapshotData {
        const top = this.topPlayers()
        const humans = this.humanPlayers()
        let readyCount = 0
        for (const human of humans) {
            if (this.ready[this.playerKey(human)]) readyCount++
        }
        const leader = top.names.length > 0 ? top.names[0] : "-"
        const leaderScore = top.scores.length > 0 ? top.scores[0] : 0
        return {
            round: clamp(this.round, 0, 65535),
            phase: this.phase,
            seconds: clamp(this.seconds, 0, 65535),
            scoreLimit: clamp(this.scoreLimit, 0, 255),
            ready: clamp(readyCount, 0, 255),
            humans: clamp(humans.length, 0, 255),
            leader,
            leaderScore: clamp(leaderScore, 0, 255),
            topScores: top.scores,
            topNames: top.names,
        }
    }

    broadcast() {
        const data = this.snapshot()
        for (const player of this.connectedPlayers()) {
            Snapshot.sendToClient(player, data)
        }
    }

    private beginRound() {
        this.round = Math.min(65535, this.round + 1)
        this.phase = PHASE_ACTIVE
        this.roundSeconds = clamp(this.roundSecondsCv.GetInt(), READY_MIN, READY_MAX)
        this.scoreLimit = clamp(this.scoreLimitCv.GetInt(), LIMIT_MIN, LIMIT_MAX)
        this.seconds = this.roundSeconds
        this.scores = {}
        this.ready = {}
        this.announce("Arena round " + this.round + " started. First to " + this.scoreLimit + " eliminations.")
    }

    private finishRound(reason: string) {
        if (this.phase !== PHASE_ACTIVE) return
        this.phase = PHASE_ENDED
        this.seconds = ROUND_OVER_SECONDS
        const top = this.topPlayers()
        const winner = top.names.length > 0 && top.scores[0] > 0
            ? top.names[0] + " (" + top.scores[0] + ")"
            : "no winner"
        this.announce("Arena round " + this.round + " ended: " + winner + ". " + reason + ".")
    }

    private openLobby() {
        this.phase = PHASE_WAITING
        this.seconds = READY_SECONDS
        this.scores = {}
        this.ready = {}
        this.announce("Arena: next round in " + READY_SECONDS + " seconds. Use arena_ready to shorten the wait.")
    }

    private announce(message: string) {
        Logger.info(message)
        for (const player of this.connectedPlayers()) player.chat(message)
        this.broadcast()
    }

    private connectedPlayers(): Player[] {
        const players: Player[] = []
        for (const ply of player.GetAll()) {
            if (IsValid(ply) && ply.IsPlayer()) players.push(ply)
        }
        return players
    }

    private humanPlayers(): Player[] {
        const players: Player[] = []
        for (const ply of player.GetHumans()) {
            if (IsValid(ply) && ply.IsPlayer()) players.push(ply)
        }
        return players
    }

    private playerKey(player: Player): string {
        const id = player.SteamID64()
        if (id !== "" && id !== "0") return id
        // Bots and offline test clients may not have a SteamID64.
        return "user:" + player.UserID()
    }

    private scoreOf(player: Player): number {
        return this.scores[this.playerKey(player)] ?? 0
    }

    private topPlayers(): { names: string[]; scores: number[] } {
        const names: string[] = []
        const scores: number[] = []
        for (const player of this.connectedPlayers()) {
            const score = clamp(this.scoreOf(player), 0, 255)
            const name = truncateName(player.Nick())
            let at = scores.length
            for (let i = 0; i < scores.length; i++) {
                if (score > scores[i]) {
                    at = i
                    break
                }
            }
            if (at < TOP_COUNT) {
                names.splice(at, 0, name)
                scores.splice(at, 0, score)
                if (names.length > TOP_COUNT) {
                    names.pop()
                    scores.pop()
                }
            }
        }
        return { names, scores }
    }
}
