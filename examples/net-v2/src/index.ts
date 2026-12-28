import { Addon, Client, Command, Logger, Server, type Player } from "@weld/core"
import { Network } from "@weld/network"

// Networking v2 field kinds: float (32-bit), bool (1 bit), Vector and Angle
// (native compressed encoding) and a bounded array of scalars.
const Snapshot = Network.message(
  "snapshot",
  {
    speed: Network.float(),
    grounded: Network.bool(),
    position: Network.vector(),
    facing: Network.angle(),
    scores: Network.array(Network.uint(8), 4),
  },
  { direction: "toClient" },
)

@Server()
@Addon({ name: "net v2 server" })
export class NetServer {
  @Command("weld_example_snapshot")
  send(player: Player) {
    if (player === undefined) return
    Snapshot.sendToClient(player, {
      speed: 312.5,
      grounded: true,
      position: player.GetPos(),
      facing: player.EyeAngles(),
      scores: [1, 2, 3],
    })
  }
}

@Client()
@Addon({ name: "net v2 client" })
export class NetClient {
  onStart() {
    Snapshot.onClient((data) => {
      Logger.info(
        "snapshot speed=" +
          data.speed +
          " grounded=" +
          (data.grounded ? "yes" : "no") +
          " scores=" +
          data.scores.length,
      )
    })
  }
}
