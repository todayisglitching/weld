import type { GameColor } from "@weld/core"

export interface Job {
  name: string
  command: string
  color: GameColor
  model: string
  description: string
  weapons: string[]
  max: number
  salary: number
  admin: 0 | 1 | 2
  vote: boolean
  hasLicense: boolean
  category: string
}

interface Provider {
  createJob(this: void, name: string, job: Job): number | undefined
  // Only the first Lua result is needed.
  getJobByCommand(this: void, command: string): Job | undefined
}

declare const DarkRP: Provider | undefined

const event = "loadCustomDarkRPItems"
const id = __weldId + ".darkrp.jobs"
const jobs: Job[] = []
const commands = new Set<string>()

function validate(job: Job) {
  if (
    !string.match(job.command, "^[a-z][a-z0-9_]*$") ||
    job.name.trim() === "" ||
    job.model.trim() === "" ||
    job.category.trim() === "" ||
    job.description.trim() === ""
  )
    throw "Invalid DarkRP job definition: " + job.command
  for (const n of [job.max, job.salary]) {
    if (n < 0 || n % 1 !== 0) throw "Invalid DarkRP limit or salary: " + job.command
  }
}

function install(this: void) {
  const api = DarkRP
  if (!api || !api.createJob || !api.getJobByCommand) return
  for (const job of jobs) {
    const cmd = job.command
    if (
      api.getJobByCommand(cmd) ||
      (job.vote && api.getJobByCommand("vote" + cmd)) ||
      (cmd.startsWith("vote") && api.getJobByCommand(cmd.slice(4))?.vote)
    ) {
      print("[weld-darkrp] Job command already registered: " + cmd)
      continue
    }
    // DarkRP mutates its argument (team, name, category, callbacks).
    if (api.createJob(job.name, { ...job, weapons: [...job.weapons] }) === undefined)
      print("[weld-darkrp] Job skipped: " + cmd)
  }
}

/** Call from shared startup before DarkRP loads custom items. */
export function registerJobs(this: void, batch: readonly Job[]) {
  const reserved = new Set<string>()
  for (const job of batch) {
    validate(job)
    const names = job.vote ? [job.command, "vote" + job.command] : [job.command]
    for (const cmd of names) {
      if (commands.has(cmd) || reserved.has(cmd)) throw "Duplicate DarkRP command: " + cmd
      reserved.add(cmd)
    }
  }
  if (jobs.length === 0 && batch.length > 0) {
    // This event belongs to DarkRP, outside the native HookMap.
    const add = hook.Add as unknown as (this: void, event: string, id: string, fn: typeof install) => void
    add(event, id, install)
    __weldCleanup(() => hook.Remove(event, id))
  }
  for (const cmd of reserved) commands.add(cmd)
  for (const job of batch) jobs.push({ ...job, weapons: [...job.weapons] })
}
