import { Addon, Client, Hook } from "@weld/core"
import { Draw, Screen } from "@weld/drawing"
import { Balance } from "../shared/protocol"

@Client()
@Addon({ name: "toolbox hud" })
export class CoinHud {
    private coins = 0
    private readonly color = Color(255, 224, 120)
    private readonly background = Color(10, 14, 22, 200)

    onStart() {
        Balance.onClient(data => { this.coins = data.coins })
    }

    @Hook("HUDPaint")
    paint() {
        const at = Screen.anchor(1, 1, -16, -16)
        Draw.roundedBox(8, at.x - 140, at.y - 36, 140, 36, this.background)
        Draw.text(this.coins + " coins", at.x - 70, at.y - 28, this.color, "DermaDefault", 1)
    }
}
