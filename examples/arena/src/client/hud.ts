import { Addon, Client, Command, Hook, type DButton, type DFrame, type DLabel } from "@weld/core"
import { Draw, Screen } from "@weld/drawing"
import { formatTime, phaseName } from "../shared/format"
import {
    PHASE_ACTIVE,
    PHASE_ENDED,
    PHASE_WAITING,
    Ready,
    Snapshot,
    type SnapshotData,
} from "../shared/protocol"

@Client()
@Addon({ name: "arena hud" })
export class ArenaHud {
    private readonly panelColor = Color(12, 18, 28, 220)
    private readonly textColor = Color(232, 240, 251)
    private readonly mutedColor = Color(158, 177, 201)
    private readonly waitingColor = Color(102, 171, 255)
    private readonly activeColor = Color(79, 229, 179)
    private readonly endedColor = Color(255, 196, 87)

    private snapshot: SnapshotData | undefined
    private titleFont = ""
    private bodyFont = ""
    private frame: DFrame | undefined
    private statusLabel: DLabel | undefined
    private standingLabel: DLabel | undefined
    private readyButton: DButton | undefined

    onStart() {
        this.titleFont = Draw.font("title", "Roboto", 26, 800)
        this.bodyFont = Draw.font("body", "Roboto", 17, 600)
        Snapshot.onClient(data => {
            this.snapshot = data
            this.refreshPanel()
        })
    }

    onStop() {
        if (this.frame !== undefined && this.frame.IsValid()) this.frame.Remove()
        this.frame = undefined
        this.statusLabel = undefined
        this.standingLabel = undefined
        this.readyButton = undefined
        this.snapshot = undefined
    }

    @Command("arena_ready")
    ready() {
        this.requestReady()
    }

    @Command("arena_panel")
    panel() {
        this.openPanel()
    }

    @Hook("HUDPaint")
    paint() {
        const data = this.snapshot
        if (data === undefined) return
        const width = 560
        const height = data.phase === PHASE_WAITING ? 168 : 146
        const center = Screen.anchor(0.5, 0, 0, 18)
        const x = center.x - width / 2
        const y = center.y
        const accent = data.phase === PHASE_ACTIVE
            ? this.activeColor
            : data.phase === PHASE_ENDED ? this.endedColor : this.waitingColor

        Draw.roundedBox(10, x, y, width, height, this.panelColor)
        Draw.text("ARENA  ROUND " + data.round, center.x, y + 12, accent, this.titleFont, 1)
        Draw.text(
            phaseName(data.phase) + "  " + formatTime(data.seconds)
                + "  /  first to " + data.scoreLimit,
            center.x, y + 48, this.textColor, this.bodyFont, 1,
        )
        if (data.phase === PHASE_WAITING) {
            Draw.text(
                "Ready " + data.ready + " / " + data.humans + "  -  run arena_ready",
                center.x, y + 74, this.mutedColor, this.bodyFont, 1,
            )
        }
        Draw.text(this.standingsText(data), center.x, y + height - 34, this.mutedColor, this.bodyFont, 1)
    }

    private requestReady() {
        const data = this.snapshot
        if (data === undefined || data.phase !== PHASE_WAITING) return
        // Only the server mutates the lobby. The payload carries the round the
        // client saw; the server rejects a stale or forged round number.
        Ready.sendToServer({ round: data.round, ready: true })
    }

    private standingsText(data: SnapshotData): string {
        if (data.topNames.length === 0) return "No players connected."
        let text = ""
        for (let i = 0; i < data.topNames.length; i++) {
            if (i > 0) text += "   "
            text += data.topNames[i] + " " + data.topScores[i]
        }
        return text
    }

    private openPanel() {
        if (this.frame !== undefined && this.frame.IsValid()) {
            this.frame.MakePopup()
            this.refreshPanel()
            return
        }
        const frame = vgui.Create("DFrame")
        frame.SetTitle("Arena")
        frame.SetSize(380, 230)
        frame.Center()
        frame.MakePopup()
        frame.SetDraggable(true)
        frame.SetSizable(false)
        this.frame = frame

        const status = vgui.Create("DLabel", frame)
        status.Dock(TOP)
        status.SetText("Waiting for server state.")
        this.statusLabel = status

        const standing = vgui.Create("DLabel", frame)
        standing.Dock(TOP)
        standing.SetText("Top: no players")
        this.standingLabel = standing

        const button = vgui.Create("DButton", frame)
        button.SetText("Ready up (arena_ready)")
        button.Dock(BOTTOM)
        // Assigning the callback is the engine's callback style; a panel
        // callback assignment is a write, not an SDK method read.
        button.DoClick = () => this.requestReady()
        this.readyButton = button
        this.refreshPanel()
    }

    private refreshPanel() {
        const data = this.snapshot
        const status = this.statusLabel
        if (status !== undefined && status.IsValid()) {
            status.SetText(data === undefined
                ? "Waiting for server state."
                : "Round " + data.round + " - " + phaseName(data.phase) + " - "
                    + formatTime(data.seconds) + " left")
        }
        const standing = this.standingLabel
        if (standing !== undefined && standing.IsValid()) {
            standing.SetText(data === undefined
                ? "Top: no players"
                : "First to " + data.scoreLimit + " - ready " + data.ready + "/" + data.humans
                    + ". Top: " + this.standingsText(data))
        }
        const button = this.readyButton
        if (button !== undefined && button.IsValid()) {
            button.SetEnabled(data !== undefined && data.phase === PHASE_WAITING)
        }
    }
}
