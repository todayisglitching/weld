import { Network } from "@weld/network"

// Client -> server: buy catalog entry `index`. Server -> client: new balance.
export const Buy = Network.message("buy", { index: Network.uint(8) }, { perSecond: 4 })
export const Balance = Network.message("balance", { coins: Network.uint(24) }, { direction: "toClient" })
