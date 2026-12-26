import { PHASE_ACTIVE, PHASE_ENDED, PHASE_WAITING } from "./protocol"

// Shared runtime helpers: included in both bundles and used by the server
// command output, the HUD and the Derma panel.
export function formatTime(totalSeconds: number): string {
    const seconds = Math.max(0, Math.floor(totalSeconds))
    const minutes = Math.floor(seconds / 60)
    const rest = seconds % 60
    return minutes + ":" + (rest < 10 ? "0" : "") + rest
}

export function phaseName(phase: number): string {
    if (phase === PHASE_ACTIVE) return "live"
    if (phase === PHASE_ENDED) return "round over"
    if (phase === PHASE_WAITING) return "waiting"
    return "unknown"
}
