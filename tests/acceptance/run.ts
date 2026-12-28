// Engine acceptance stand for the local Docker Garry's Mod server.
//
// This is deliberately separate from `pnpm test`: it needs Docker, modifies the
// server's addon directory with temporary weld-acc-* addons, restarts the
// server, drives bots and console commands, and restores the server afterwards.
//
// Run: pnpm acceptance
// Optional environment: WELD_GMOD_SERVER_DIR (directory containing compose.yaml).
//
// Safety rules implemented here:
// - only addons named weld-acc-* are deployed or removed;
// - a removal always verifies that the target is a real directory inside the
//   server's addons directory;
// - full console logs are never printed; only matched assertion/error lines;
// - lines that mention rcon/password are filtered from all reported output;
// - cleanup runs in finally and on SIGINT/SIGTERM, and always restarts the
//   server without the temporary addons.

import { spawnSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { homedir, tmpdir } from "node:os"
import { isAbsolute, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { resolveProject, readProject } from "../../packages/package-manager/index.ts"
import { build } from "../../packages/compiler/index.ts"
import { deploy } from "../../packages/cli/deploy.ts"

const repoRoot = fileURLToPath(new URL("../../", import.meta.url))
const fixtures = join(repoRoot, "tests", "acceptance", "fixtures")
const members = ["z-a", "m-b", "a-c", "main"]
const serverDir = process.env.WELD_GMOD_SERVER_DIR ?? join(homedir(), "Servers", "gmod")
const addonsDir = realpathSync(join(serverDir, "addons"))
const logFile = join(serverDir, "runtime", "log", "console", "gmodserver-console.log")

const BOOT_TIMEOUT = 180_000
const COMMAND_TIMEOUT = 120_000
const MARKER_TIMEOUT = 20_000

const failures: string[] = []
const addonNames = members.map((member) => readProject(join(fixtures, member)).name)
const initialAddons = readdirSync(addonsDir).sort()
let tempDir: string | undefined
let cleanupDone = false
let cleanedUp = false
const runId = randomUUID().replaceAll("-", "").slice(0, 8)
const addonLines = () => addonNames.map((name) => `Adding Filesystem Addon 'addons/${name}'`)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const clean = (text: string) => text.replace(/\x1b\[[0-9;]*m/g, "").replaceAll("\r", "")
const redact = (text: string) =>
  text
    .split("\n")
    .filter((line) => !/rcon|password/i.test(line))
    .join("\n")

function fail(message: string) {
  failures.push(message)
  console.error("FAIL " + message)
}

function check(condition: boolean, message: string) {
  if (condition) console.log("ok   " + message)
  else fail(message)
}

function run(command: string, args: string[], cwd: string, timeout: number) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    timeout,
    maxBuffer: 16 << 20,
    stdio: ["ignore", "pipe", "pipe"],
  })
  if (result.error) throw Error(`${command} failed to run: ${result.error.message}`)
  return result
}

function compose(args: string[], timeout = COMMAND_TIMEOUT) {
  const result = run("docker", ["compose", ...args], serverDir, timeout)
  if (result.status !== 0) {
    throw Error(
      `docker compose ${args[0]} failed:\n${redact(clean(result.stderr || result.stdout)).slice(-2000)}`,
    )
  }
  return result.stdout
}

function send(command: string) {
  const result = run(
    "docker",
    ["compose", "exec", "-T", "--user", "linuxgsm", "gmod", "./gmodserver", "send", command],
    serverDir,
    COMMAND_TIMEOUT,
  )
  if (result.status !== 0) {
    throw Error(
      `Console command failed (${command}):\n${redact(clean(result.stderr || result.stdout)).slice(-1000)}`,
    )
  }
}

function readLog() {
  try {
    return readFileSync(logFile, "utf8")
  } catch {
    return ""
  }
}

function luaErrors(text: string) {
  return clean(text)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^\[ERROR\]/.test(line) || line.includes("[Weld/"))
}

async function waitFor(predicate: () => boolean, timeout: number, description: string) {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (predicate()) return
    await sleep(400)
  }
  throw Error(`Timed out after ${timeout} ms waiting for ${description}`)
}

async function waitForMarker(pattern: RegExp, description: string, timeout = MARKER_TIMEOUT) {
  await waitFor(() => pattern.test(clean(readLog())), timeout, description)
  return pattern.exec(clean(readLog()))
}

function logStat() {
  try {
    return statSync(logFile)
  } catch {
    return undefined
  }
}

// Restarts the server and waits until the new console log shows a finished
// boot. When `markers` are given, it also waits for their addon/startup lines
// or returns early if an error is already logged so the failure is reported
// without waiting the whole timeout.
async function restartAndWait(
  markers: string[],
  expectedAddons: string[] = [],
  absent: string[] = [],
): Promise<string> {
  const before = readLog()
  const beforeStat = logStat()
  compose(["restart"], BOOT_TIMEOUT)
  let bootedWithError = false
  await waitFor(
    () => {
      const after = readLog()
      if (!after || after === before) return false
      const stat = logStat()
      if (beforeStat && stat && stat.mtimeMs <= beforeStat.mtimeMs) return false
      // LinuxGSM rotates the console log, but also appends shutdown lines before
      // it rotates. If the old content is a prefix, only the newly appended part
      // can be evidence of the new boot; otherwise the whole file is new.
      const fresh = before && after.startsWith(before) ? after.slice(before.length) : after
      if (!fresh) return false
      const text = clean(fresh)
      if (absent.some((marker) => text.includes(marker))) return false
      const booted = text.includes("VAC secure mode disabled") || text.includes("Network: IP")
      if (!booted) return false
      if (!expectedAddons.every((line) => text.includes(line))) {
        if (luaErrors(text).length) bootedWithError = true
        return bootedWithError
      }
      if (markers.every((marker) => text.includes(marker))) return true
      if (luaErrors(text).length) bootedWithError = true
      return bootedWithError
    },
    BOOT_TIMEOUT,
    "server boot and Weld startup markers",
  )
  await sleep(750)
  const after = readLog()
  return before && after.startsWith(before) ? after.slice(before.length) : after
}

function verifyInsideAddons(name: string) {
  if (!/^weld-acc-[a-z0-9-]+$/.test(name)) throw Error(`Refusing to remove non-acceptance addon: ${name}`)
  const target = join(addonsDir, name)
  const rel = relative(addonsDir, target)
  if (rel !== name || isAbsolute(rel) || rel.startsWith(".." + sep)) {
    throw Error(`Refusing to remove addon outside the addons directory: ${target}`)
  }
  return target
}

function removeAddon(name: string) {
  const target = verifyInsideAddons(name)
  const stat = lstatSync(target, { throwIfNoEntry: false })
  if (!stat) return false
  if (!stat.isDirectory() || stat.isSymbolicLink()) {
    throw Error(`Refusing to remove a non-directory addon: ${target}`)
  }
  rmSync(target, { recursive: true, force: true })
  console.log(`removed temporary addon ${name}`)
  return true
}

function preflight() {
  if (!existsSync(join(serverDir, "compose.yaml"))) {
    throw Error(`No compose.yaml in ${serverDir}; set WELD_GMOD_SERVER_DIR`)
  }
  if (!lstatSync(addonsDir).isDirectory()) throw Error(`Expected addons directory at ${addonsDir}`)
  for (const member of members) {
    const project = readProject(join(fixtures, member))
    if (!project.name.startsWith("weld-acc-"))
      throw Error(`Fixture ${member} has a non-temporary name ${project.name}`)
  }
  compose(["up", "-d"], BOOT_TIMEOUT)
}

async function cleanup() {
  if (cleanupDone) return
  cleanupDone = true
  console.log("\nCleaning up temporary addons and restarting the server...")
  try {
    for (const name of addonNames) {
      try {
        removeAddon(name)
      } catch (error) {
        fail(`cleanup: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    const text = clean(await restartAndWait([], [], [...addonLines(), "ACC_MAIN_START " + runId]))
    for (const name of addonNames) {
      check(!text.includes(`Adding Filesystem Addon 'addons/${name}'`), `cleanup: ${name} is not loaded`)
    }
    const remaining = readdirSync(addonsDir).filter((name) => addonNames.includes(name))
    check(
      remaining.length === 0,
      `cleanup: no temporary addon directories remain (${remaining.join(", ") || "none"})`,
    )
    for (const name of initialAddons) {
      check(existsSync(join(addonsDir, name)), `cleanup: pre-existing addon ${name} is still present`)
    }
    check(luaErrors(text).length === 0, "cleanup: clean boot has no Lua errors")
    cleanedUp = true
  } catch (error) {
    fail(`cleanup: ${error instanceof Error ? error.message : String(error)}`)
  } finally {
    if (tempDir) rmSync(tempDir, { recursive: true, force: true })
  }
}

async function main() {
  preflight()
  tempDir = mkdtempSync(join(tmpdir(), "weld-acceptance-"))
  cpSync(fixtures, tempDir, { recursive: true })
  // Tag every log marker with a per-run id so a stale log can never satisfy a
  // later run, even if an earlier run was interrupted before cleanup.
  for (const member of members) {
    const src = join(tempDir, member, "src")
    for (const file of readdirSync(src, { recursive: true, withFileTypes: true })) {
      if (!file.isFile() || !file.name.endsWith(".ts")) continue
      const target = join(file.parentPath, file.name)
      writeFileSync(target, readFileSync(target, "utf8").replaceAll("__ACC_RUN__", runId))
    }
  }

  console.log("Building acceptance addons...")
  const projects = members.map((member) => {
    const [project] = resolveProject(join(tempDir!, member), { offline: true })
    build(project, { release: true })
    return project
  })

  // Remove stale copies from an interrupted previous run before deploying.
  for (const name of addonNames) removeAddon(name)
  for (const project of projects) deploy(project, join(project.outDir, project.name), addonsDir)

  const expectedAddonLines = addonLines()
  let text = clean(
    await restartAndWait(
      ["ACC_A_START " + runId, "ACC_B_START " + runId, "ACC_C_START " + runId, "ACC_MAIN_START " + runId],
      expectedAddonLines,
    ),
  )
  const errors = luaErrors(text)
  check(errors.length === 0, "boot log has no Lua or Weld startup errors")
  for (const error of errors.slice(0, 10)) console.error("  " + redact(error))

  check(text.includes("ACC_A_START " + runId), "ABI provider A started")
  check(text.includes("ACC_B_START " + runId + " AB"), "ABI provider B injected A and started")
  check(text.includes("ACC_C_START " + runId + " ABC"), "ABI provider C injected B and started")
  check(
    text.includes("ACC_MAIN_START " + runId + " local ABC"),
    "addon received bundled DI + optional ABI service",
  )

  const order = [
    "ACC_A_START " + runId,
    "ACC_B_START " + runId,
    "ACC_C_START " + runId,
    "ACC_MAIN_START " + runId,
  ].map((marker) => text.indexOf(marker))
  check(
    order.every((value, index) => value >= 0 && (index === 0 || value > order[index - 1])),
    "ABI dependency chain started in A -> B -> C -> consumer order",
  )

  // Server console command registered from @Command on a server method.
  send("weld_acc_ping")
  await waitForMarker(new RegExp(`ACC_COMMAND ${runId}`), "@Command from the server console")
  check(true, "@Command ran from the server console")

  // Bot creation exercises real engine hooks with a real player object. It
  // also wakes the empty server; Source can hibernate while no players exist.
  send("bot")
  await waitForMarker(new RegExp(`ACC_PLAYER_INIT ${runId} `), "PlayerInitialSpawn hook for a bot")
  text = clean(readLog())
  const botName = new RegExp(`ACC_PLAYER_INIT ${runId} (\\S+)`).exec(text)?.[1] ?? ""
  check(botName.length > 0, `bot spawned with a name (${botName})`)

  await waitForMarker(new RegExp(`ACC_TIMER ${runId}`), "timer callback", 15_000)
  check(true, "timer callback ran")

  send(
    `lua_run print("ACC_ABI_${runId}", _G.WELD_ABI_2 and _G.WELD_ABI_2.services["acc.a"] and "a" or "-", ` +
      '_G.WELD_ABI_2 and _G.WELD_ABI_2.services["acc.b"] and "b" or "-", ' +
      '_G.WELD_ABI_2 and _G.WELD_ABI_2.services["acc.c"] and "c" or "-")',
  )
  await waitForMarker(new RegExp(`ACC_ABI_${runId}\\s+a\\s+b\\s+c`), "ABI 2 service registry entries")
  check(true, "ABI 2 registry exposes all three provider services")

  send(`lua_run print("ACC_NET_STR_${runId}", util.NetworkStringToID("weld-acc-main.acceptance"))`)
  const netMatch = await waitForMarker(
    new RegExp(`ACC_NET_STR_${runId}\\s+(\\d+)`),
    "server network string registration",
  )
  check(Number(netMatch?.[1] ?? 0) > 0, "network message registered with the engine")

  // Measure native compression without transmitting anything. Keep the
  // command short enough for Source's console input buffer.
  send(
    `lua_run local n=net n.Start("weld-acc-main.acceptance") local f=function() print("W${runId}",n.BytesWritten()) end f() for _,v in ipairs({0,1,1.5}) do n.WriteVector(Vector(v,v,v)) f() n.WriteAngle(Angle(v,v,v)) f() end n.Abort()`,
  )
  const widths = () =>
    [...clean(readLog()).matchAll(new RegExp(`^W${runId}\\s+\\d+\\s+(\\d+)`, "gm"))].map((match) =>
      Number(match[1]),
    )
  await waitFor(() => widths().length >= 7, MARKER_TIMEOUT, "native Vector/Angle measurements")
  const totals = widths()
  const deltas = totals.slice(1).map((bits, i) => bits - totals[i])
  check(
    deltas.join(",") === "3,3,54,54,69,69",
    `Vector/Angle widths for 0, 1, 1.5 components (bits): ${deltas.join(", ")}`,
  )

  // GMod's lua_run splits on semicolons, so use one expression without local
  // declarations. player.GetBots() returns the bot created above.
  send(`lua_run print("ACC_SAY_RESULT_${runId}", hook.Run("PlayerSay", player.GetBots()[1], "!acc", false))`)
  await waitForMarker(new RegExp(`ACC_SAY ${runId} `), "PlayerSay hook through the engine dispatcher")
  check(true, "PlayerSay hook ran for the bot and logged the reply")
  await waitForMarker(new RegExp(`ACC_SAY_RESULT_${runId}`), "PlayerSay return value")
  check(true, "PlayerSay return value was returned to the hook caller")

  send(`lua_run print("ACC_MULTI_RESULT_${runId}", hook.Run("CheckPassword","1","127.0.0.1","","","ACC"))`)
  await waitForMarker(new RegExp(`ACC_MULTI ${runId} `), "multi-return hook handler")
  const multi = await waitForMarker(
    new RegExp(`ACC_MULTI_RESULT_${runId}\\s+true\\s+acc-multi-ok`),
    "multi-return hook unpacking",
  )
  check(multi !== null, "multi-return hook returned separate true + string values")

  // Everyday API bindings on the real server: ConVar, JSON/trace, data file,
  // sound and timer helpers. The command logs one line only after all succeed.
  send("weld_acc_api")
  const api = await waitForMarker(
    new RegExp(`ACC_API ${runId} 3 3 (\\d+) json-ok (?:hit|miss) w r e gone 1`),
    "everyday API command",
  )
  const convarFlags = Number(api?.[1] ?? 0)
  check(
    api !== null && (convarFlags & (8192 + 256)) === 8192 + 256,
    "ConVar flags include replicated + notify (engine may add its own flags)",
  )
  const fcvarValues = [
    0, 1, 4, 8, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 65536, 131072, 4194304, 16777216,
    268435456, 536870912, 1073741824,
  ]
  const fcvarLine = `ACC_FCVAR ${runId} ${fcvarValues.join(" ")}`
  await waitFor(() => clean(readLog()).includes(fcvarLine), MARKER_TIMEOUT, "FCVAR constant values")
  check(true, "FCVAR constants match the values declared in the SDK")
  check(api !== null, "ConVar, JSON, trace, data file, sound and timer bindings ran on the server")

  // Scripted entity and weapon registered from the bundle: the engine builds a
  // real entity/weapon from the table. Fields, Use/PrimaryAttack and NW state.
  send("weld_acc_entities")
  const entPattern = new RegExp(
    `ACC_ENTITIES ${runId} (\\S+) (\\S+) (\\d+) (\\d+) (-?\\d+) \\| (\\S+) (-?\\d+) (-?\\d+)`,
  )
  const ent = await waitForMarker(entPattern, "SENT/SWEP command").catch((error) => {
    // The log is wiped by the cleanup restart, so show what the engine said now.
    const all = clean(readLog()).split(/\r?\n/)
    const lines = all.slice(Math.max(all.lastIndexOf("weld_acc_entities"), all.length - 30))
    for (const line of lines.slice(0, 30)) console.error("  " + redact(line))
    throw error
  })
  check(ent !== null, "SENT/SWEP command completed")
  check(ent?.[1] === "valid" && ent?.[2] === "weld_acc_crate", "SENT spawned as a valid weld_acc_crate")
  check(ent?.[3] === "100" && Number(ent?.[4]) > 0, "SENT template fields reached the entity")
  check(ent?.[5] === "1", "SENT Use ran on the server and updated NW state")
  check(
    ent?.[6] === "weapon_weld_acc_gun" && ent?.[7] === "6" && ent?.[8] === "1",
    "SWEP given to a bot, ClipSize applied and PrimaryAttack ran",
  )
  check(clean(readLog()).includes("ACC_ENT_USE " + runId + " 1"), "SENT Use logged from the generated class")
  check(clean(readLog()).includes("ACC_SWEP_FIRE " + runId + " 1"), "SWEP PrimaryAttack logged")

  // Final error scan includes everything the commands and bot produced.
  text = clean(readLog())
  const laterErrors = luaErrors(text)
  check(laterErrors.length === 0, "run log has no Lua or Weld errors after commands and bot")
  for (const error of laterErrors.slice(0, 10)) console.error("  " + redact(error))
}

async function stopSignal() {
  await cleanup()
  process.exit(failures.length ? 1 : 130)
}
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    void stopSignal()
  })
}

try {
  await main()
} catch (error) {
  fail(error instanceof Error ? error.message : String(error))
} finally {
  await cleanup()
}
if (!cleanedUp) fail("cleanup did not complete")
if (failures.length) {
  console.error(`\nAcceptance failed with ${failures.length} failure(s).`)
  process.exitCode = 1
} else {
  console.log("\nAcceptance passed: temporary addons removed and the server restarted clean.")
}
