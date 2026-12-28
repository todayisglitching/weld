import { Addon, Hook, Logger, Server, Timers, type Player } from "@weld/core"
import { Database, type Migration } from "@weld/store"
import {
  Apply,
  jobs,
  OpenMenu,
  payPeriod,
  Payroll,
  Buy,
  capacity,
  Move,
  names,
  Patch,
  prices,
  Snapshot,
  Sync,
  Unavailable,
} from "./protocol"
import {
  widenJobId,
  addJob,
  updateEmployment,
  addWallet,
  inventoryTableStatements,
  updateMeta,
} from "./schema"

interface Bag extends MetaRow {
  slots: number[]
  due: number
}
interface MetaRow {
  version: number
  wallet: number
  job: number
}
interface ItemRow {
  slot: number
  item: number
}

const tables = inventoryTableStatements(capacity, names.length - 1)
const migrations: readonly Migration[] = [
  {
    version: 1,
    up: (database) => {
      for (const statement of tables) database.exec(statement)
    },
  },
  { version: 2, up: (db) => db.exec(addWallet) },
  { version: 3, up: (db) => db.exec(addJob) },
  {
    version: 4,
    up: (db) => {
      for (const sql of widenJobId) db.exec(sql)
    },
  },
]

const initial = [1, 2, 3, 4, 5, 6]

/** In-memory authority with one SQLite row per occupied slot. */
@Server()
@Addon({ name: "Inventory storage" })
export class Storage {
  private readonly store = new Database("weld_inventory")
  private f4 = CreateConVar("weld_inventory_f4", "1", 0, "Open Weld jobs on gm_showspare2")
  private checked: Record<string, boolean> = {}
  private retryAt: Record<string, number> = {}
  private bags: Record<string, Bag> = {}

  private fresh() {
    const slots: number[] = []
    for (let i = 0; i < capacity; i++) slots.push(i < initial.length ? initial[i] : 0)
    return slots
  }

  private load(owner: string, create: boolean): Bag | undefined {
    const meta = this.store.one<MetaRow>(
      "SELECT version, wallet, job FROM weld_inventory_meta WHERE owner = ?",
      [owner],
    )
    if (meta === undefined) {
      if (!create) return undefined
      // A meta row distinguishes a new player from a player who emptied
      // the whole inventory after dropping items in a future feature.
      const slots = this.fresh()
      this.store.transaction((database) => {
        database.exec("INSERT INTO weld_inventory_meta (owner, version) VALUES (?, 0)", [owner])
        for (let i = 0; i < initial.length; i++) {
          database.exec("INSERT INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
            owner,
            i,
            initial[i],
          ])
        }
      })
      return { version: 0, wallet: 500, job: 0, due: SysTime() + payPeriod, slots }
    }
    const job = meta.job
    if (!Number.isInteger(job) || job < 0 || job >= jobs.length) throw Error("Unknown stored job")
    const wallet = meta.wallet
    if (!Number.isInteger(wallet) || wallet < 0 || wallet > 65535) throw Error("Invalid stored wallet")
    const version = meta.version
    if (typeof version !== "number" || version < 0 || version > 4294967295 || version !== Math.floor(version))
      throw Error("Invalid stored inventory version")
    const slots: number[] = []
    for (let i = 0; i < capacity; i++) slots.push(0)
    const rows = this.store.all<ItemRow>(
      "SELECT slot, item FROM weld_inventory_items WHERE owner = ? ORDER BY slot",
      [owner],
    )
    for (const row of rows) {
      if (
        typeof row.slot !== "number" ||
        row.slot < 0 ||
        row.slot >= capacity ||
        row.slot !== Math.floor(row.slot) ||
        typeof row.item !== "number" ||
        row.item < 1 ||
        row.item >= names.length ||
        row.item !== Math.floor(row.item)
      )
        throw Error("Invalid stored inventory row")
      slots[row.slot] = row.item
    }
    return { version, wallet, job, due: SysTime() + payPeriod, slots }
  }

  private snapshot(ply: Player, ticket: number, bag: Bag, rejected: boolean) {
    Snapshot.sendToClient(ply, {
      ticket,
      version: bag.version,
      wallet: bag.wallet,
      work: bag.job,
      slots: bag.slots,
      rejected,
    })
  }

  private invalidate(owner: string, now: number) {
    delete this.bags[owner]
    delete this.checked[owner]
    this.retryAt[owner] = now + 5
  }

  private request(ply: Player, ticket: number, handle: (this: void, owner: string, bag: Bag) => void) {
    const owner = ply.SteamID64()
    if (!ply.IsFullyAuthenticated() || ply.IsBot() || owner === "" || owner === "0") {
      Unavailable.sendToClient(ply, { ticket, auth: true })
      return
    }
    try {
      const bag = this.bags[owner] ?? this.load(owner, true)
      if (!bag) throw Error("Missing inventory")
      this.bags[owner] = bag
      handle(owner, bag)
    } catch (error) {
      // A failed commit or competing writer can invalidate the cache.
      this.invalidate(owner, SysTime())
      Logger.error("Inventory error: " + tostring(error))
      Unavailable.sendToClient(ply, { ticket, auth: false })
    }
  }

  private commit(owner: string, bag: Bag, wallet: number, slot: number, item: number, from?: number) {
    const next = (bag.version + 1) % 4294967296
    const previous = bag.slots[slot]
    this.store.transaction((db) => {
      db.exec(updateMeta, [next, wallet, owner, bag.version])
      if (db.one<{ n: number }>("SELECT changes() AS n")?.n !== 1) throw Error("Inventory revision changed")
      if (from === undefined) {
        // INSERT also rejects a purchase if the target is occupied on disk.
        db.exec("INSERT INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [owner, slot, item])
      } else {
        if (previous === 0)
          db.exec("DELETE FROM weld_inventory_items WHERE owner = ? AND slot = ?", [owner, from])
        else
          db.exec("INSERT OR REPLACE INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
            owner,
            from,
            previous,
          ])
        db.exec("INSERT OR REPLACE INTO weld_inventory_items (owner, slot, item) VALUES (?, ?, ?)", [
          owner,
          slot,
          item,
        ])
      }
    })
    if (from !== undefined) bag.slots[from] = previous
    bag.slots[slot] = item
    bag.wallet = wallet
    bag.version = next
  }

  private employment(owner: string, bag: Bag, job: number, wallet: number) {
    const version = (bag.version + 1) % 4294967296
    this.store.transaction((db) => {
      db.exec(updateEmployment, [version, wallet, job, owner, bag.version])
      if (db.one<{ n: number }>("SELECT changes() AS n")?.n !== 1) throw Error("Employment revision changed")
    })
    bag.version = version
    bag.wallet = wallet
    bag.job = job
    bag.due = SysTime() + payPeriod
  }

  private payroll() {
    const now = SysTime()
    let budget = 8
    for (const ply of player.GetHumans()) {
      if (!ply.IsFullyAuthenticated() || ply.IsBot()) continue
      const owner = ply.SteamID64()
      if (owner === "" || owner === "0") continue
      // Resume existing jobs without requiring a menu visit or creating guest accounts.
      if (!this.bags[owner] && !this.checked[owner]) {
        if (now < (this.retryAt[owner] ?? 0)) continue
        try {
          const restored = this.load(owner, false)
          if (restored) this.bags[owner] = restored
          this.checked[owner] = true
          delete this.retryAt[owner]
        } catch (error) {
          this.invalidate(owner, now)
          Logger.error("Payroll load error: " + tostring(error))
        }
        if (--budget === 0) break
        continue
      }
      const bag = this.bags[owner]
      if (!bag || bag.job === 0 || now < bag.due) continue
      if (!ply.Alive() || bag.wallet === 65535) {
        bag.due = now + payPeriod
        continue
      }
      try {
        this.employment(owner, bag, bag.job, Math.min(65535, bag.wallet + jobs[bag.job].salary))
        Payroll.sendToClient(ply, { version: bag.version, wallet: bag.wallet })
      } catch (error) {
        this.invalidate(owner, now)
        Logger.error("Payroll error: " + tostring(error))
      }
      if (--budget === 0) break
    }
  }

  @Hook("ShowSpare2")
  show(ply: Player) {
    if (this.f4.GetBool()) OpenMenu.sendToClient(ply, { open: true })
  }

  @Hook("PlayerDisconnected")
  leave(ply: Player) {
    const owner = ply.SteamID64()
    delete this.bags[owner]
    delete this.checked[owner]
    delete this.retryAt[owner]
  }

  onStart() {
    this.store.migrate(migrations)
    Timers.create("payroll", 1, 0, () => this.payroll())
    Apply.onServer((ply, { ticket, version, work }) =>
      this.request(ply, ticket, (owner, bag) => {
        if (!ply.Alive() || version !== bag.version || work >= jobs.length || work === bag.job) {
          this.snapshot(ply, ticket, bag, true)
          return
        }
        this.employment(owner, bag, work, bag.wallet)
        this.snapshot(ply, ticket, bag, false)
      }),
    )
    Sync.onServer((ply, { ticket }) =>
      this.request(ply, ticket, (_, bag) => this.snapshot(ply, ticket, bag, false)),
    )
    Move.onServer((ply, { ticket, version, from, to }) =>
      this.request(ply, ticket, (owner, bag) => {
        if (
          version !== bag.version ||
          from >= capacity ||
          to >= capacity ||
          from === to ||
          bag.slots[from] === 0 ||
          !ply.Alive()
        ) {
          this.snapshot(ply, ticket, bag, true)
          return
        }
        this.commit(owner, bag, bag.wallet, to, bag.slots[from], from)
        Patch.sendToClient(ply, {
          ticket,
          version: bag.version,
          from,
          to,
          left: bag.slots[from],
          right: bag.slots[to],
        })
      }),
    )
    Buy.onServer((ply, { ticket, version, item, slot }) =>
      this.request(ply, ticket, (owner, bag) => {
        if (
          !ply.Alive() ||
          version !== bag.version ||
          slot >= capacity ||
          bag.slots[slot] !== 0 ||
          item === 0 ||
          item >= prices.length ||
          item >= names.length ||
          prices[item] > bag.wallet
        ) {
          this.snapshot(ply, ticket, bag, true)
          return
        }
        this.commit(owner, bag, bag.wallet - prices[item], slot, item)
        this.snapshot(ply, ticket, bag, false)
      }),
    )
  }
}
