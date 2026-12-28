import { Network } from "@weld/network"

export const capacity = 100
export const names = ["", "Аптечка", "Вода", "Рация", "Фонарь", "Ключ", "Карта"]
const id = Network.uint(8)
const index = Network.uint(7)
const ticket = Network.uint(32)
const version = Network.uint(32)

export const Sync = Network.message("sync", { ticket }, { perSecond: 3 })
export const Move = Network.message("move", { ticket, version, from: index, to: index }, { perSecond: 10 })
export const Snapshot = Network.message(
  "snapshot_v4",
  {
    wallet: Network.uint(16),
    work: Network.uint(8),
    ticket,
    version,
    slots: Network.array(id, capacity),
    rejected: Network.bool(),
  },
  { direction: "toClient" },
)
export const Patch = Network.message(
  "patch",
  {
    ticket,
    version,
    from: index,
    to: index,
    left: id,
    right: id,
  },
  { direction: "toClient" },
)

export const prices = [0, 100, 25, 200, 125, 75, 50]
export const Buy = Network.message("buy", { ticket, version, item: id, slot: index }, { perSecond: 3 })
export const Unavailable = Network.message(
  "unavailable",
  { ticket, auth: Network.bool() },
  { direction: "toClient" },
)

// Stable numeric IDs are persisted. Append entries instead of reordering.
export const jobs = [
  { name: "Житель", salary: 0, model: "models/player/Group01/male_07.mdl" },
  { name: "Курьер", salary: 60, model: "models/player/Group01/female_02.mdl" },
  { name: "Медик", salary: 90, model: "models/player/Group03m/male_04.mdl" },
  { name: "Офицер", salary: 120, model: "models/player/police.mdl" },
]
if (jobs.length > 256) throw Error("Inventory supports up to 256 job IDs")
export const payPeriod = 60
export const OpenMenu = Network.message("open_f4", { open: Network.bool() }, { direction: "toClient" })
export const Apply = Network.message("apply_v4", { ticket, version, work: Network.uint(8) }, { perSecond: 2 })
export const Payroll = Network.message(
  "payroll",
  { version, wallet: Network.uint(16) },
  { direction: "toClient" },
)
