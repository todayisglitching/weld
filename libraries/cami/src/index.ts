import type { Player } from "@weld/core"

export type AccessLevel = "user" | "admin" | "superadmin"
export type AccessStatus = "allowed" | "denied" | "unavailable" | "invalid" | "timeout" | "busy"
export type Decision = (this: void, allowed: boolean, status: AccessStatus) => void

interface Registration {
  Name: string
  MinAccess: AccessLevel
  Description?: string
}

interface Provider {
  RegisterPrivilege(this: void, entry: Registration): Registration
  GetPrivilege(this: void, name: string): Registration | undefined
  PlayerHasAccess(
    this: void,
    actor: Player,
    name: string,
    reply: (this: void, allowed: boolean) => void,
    target?: Player,
  ): void
}

declare const CAMI: Provider | undefined

const pending = new Set<string>()
let stopped = false
let serial = 0

__weldCleanup(() => {
  stopped = true
  for (const id of pending) timer.Remove(id)
  pending.clear()
  // UnregisterPrivilege is for permanent removals. Do not erase ACLs on reload.
})

function playerSession(ply: Player) {
  return IsValid(ply) && ply.IsPlayer() ? ply.UserID() : -1
}

/** Register in both realms. Only the server can authorize an action. */
export class Privilege {
  readonly name: string
  private entry?: Registration

  constructor(
    key: string,
    private minimum: AccessLevel,
    private description?: string,
  ) {
    if (key.length === 0) throw "CAMI requires a privilege key"
    this.name = __weldId + "." + key
  }

  /** Safe to call at startup and again at Initialize after shared autorun. */
  register(): boolean {
    if (stopped || !CAMI) return false
    try {
      const existing = CAMI.GetPrivilege(this.name)
      if (existing) {
        if (existing.MinAccess !== this.minimum || existing.Description !== this.description) return false
        this.entry = existing
      } else {
        this.entry = CAMI.RegisterPrivilege({
          Name: this.name,
          MinAccess: this.minimum,
          Description: this.description,
        })
      }
      return this.entry !== undefined && CAMI.GetPrivilege(this.name) === this.entry
    } catch (error) {
      this.entry = undefined
      return false
    }
  }

  private registered() {
    if (!this.entry || !CAMI || this.entry.MinAccess !== this.minimum) return false
    try {
      return CAMI.GetPrivilege(this.name) === this.entry
    } catch (error) {
      return false
    }
  }

  /** The callback may run immediately. Returns a cancellation function. */
  check(actor: Player, done: Decision, target?: Player): (this: void) => void {
    const noop = () => {}
    if (stopped) return noop
    const actorId = playerSession(actor)
    const targetId = target === undefined ? undefined : playerSession(target)
    if (actorId < 0 || targetId === -1) {
      done(false, "invalid")
      return noop
    }
    if (!CAMI || !this.registered()) {
      done(false, "unavailable")
      return noop
    }
    if (pending.size >= 128) {
      done(false, "busy")
      return noop
    }
    const provider = CAMI
    const entry = this.entry
    serial++
    const id = __weldId + ".cami." + serial
    pending.add(id)
    const cancel = () => {
      if (pending.delete(id)) timer.Remove(id)
    }
    const settle = (status: AccessStatus) => {
      if (stopped || !pending.has(id)) return
      cancel()
      if (playerSession(actor) !== actorId || (target !== undefined && playerSession(target) !== targetId))
        status = "invalid"
      else if (CAMI !== provider || this.entry !== entry || !this.registered()) status = "unavailable"
      done(status === "allowed", status)
    }
    timer.Create(id, 5, 1, () => settle("timeout"))
    try {
      provider.PlayerHasAccess(
        actor,
        this.name,
        (allowed) => settle(allowed === true ? "allowed" : "denied"),
        target,
      )
    } catch (error) {
      if (!pending.has(id)) throw error
      settle("unavailable")
    }
    return cancel
  }
}
