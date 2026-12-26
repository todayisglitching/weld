import { Network, type Payload } from "@weld/network"

// Numeric phase codes keep the wire format tiny and explicit.
export const PHASE_WAITING = 0
export const PHASE_ACTIVE = 1
export const PHASE_ENDED = 2

const SnapshotFields = {
    round: Network.uint(16),
    phase: Network.uint(2),
    seconds: Network.uint(16),
    scoreLimit: Network.uint(8),
    ready: Network.uint(8),
    humans: Network.uint(8),
    leader: Network.string(32),
    leaderScore: Network.uint(8),
    topScores: Network.array(Network.uint(8), 4),
    topNames: Network.array(Network.string(32), 4),
}
export type SnapshotData = Payload<typeof SnapshotFields>

const ReadyFields = {
    round: Network.uint(16),
    ready: Network.bool(),
}

// One instance per channel in the whole Lua state. Channels are prefixed with
// the addon id, so the declared names stay short and stable.
export const Snapshot = Network.message("snapshot", SnapshotFields, { direction: "toClient" })
export const Ready = Network.message("ready", ReadyFields, { perSecond: 4 })
