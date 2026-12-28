import { Network } from "@weld/network"

const row = { n: Network.uint(16), text: Network.string(24) }
export const Echo = Network.rpc(
  "client-smoke",
  {
    items: Network.array(Network.record(row), 4),
    nonce: Network.uint(32),
  },
  {
    count: Network.uint(4),
    sum: Network.uint(16),
    nonce: Network.uint(32),
    text: Network.string(24),
  },
  { version: 1, timeout: 8, maxPending: 2, perSecond: 4 },
)
