import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { spawnSync } from "node:child_process"
import { analyze } from "../packages/compiler/graph.ts"

const runtime = readFileSync(new URL("../packages/runtime/bootstrap.lua", import.meta.url), "utf8")
function plan(source: string, name = "di") {
  const dir = mkdtempSync(join(tmpdir(), "weld di "))
  try {
    const entry = join(dir, "index.ts")
    writeFileSync(entry, 'import {Service,Hook,Addon,Inject,Optional,Command} from "@weld/core";\n' + source)
    return analyze({ name, version: "0.1.0", entry, dir, outDir: dir, type: "addon", dependencies: {} })
      .server
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}
type Part = ReturnType<typeof plan>
const harness = `
local errors,hooks,commands,timers={},{},{},{}
function ErrorNoHalt(message) errors[#errors+1]=message end
hook={
  Add=function(event,id,fn) hooks[event]=hooks[event] or {}; hooks[event][id]=fn end,
  Remove=function(event,id) if hooks[event] then hooks[event][id]=nil end end,
}
concommand={
  GetTable=function() return commands end,
  Add=function(id,fn) commands[id:lower()]=fn end,
  Remove=function(id) commands[id:lower()]=nil end,
}
timer={
  Simple=function(_,fn) timers[#timers+1]=fn end,
  Create=function() end,
  Remove=function() end,
}
local function flush()
  local guard=0
  while #timers>0 do
    guard=guard+1
    assert(guard<50,"timer loop")
    local queue=timers
    timers={}
    for _,fn in ipairs(queue) do fn() end
  end
end
local function shutdown()
  local list={}
  for _,fn in pairs(hooks.ShutDown or {}) do list[#list+1]=fn end
  for _,fn in ipairs(list) do fn() end
end
local function shutdownHooks()
  local count=0
  for _ in pairs(hooks.ShutDown or {}) do count=count+1 end
  return count
end
`
function addon(name: string, part: Part, definitions: string) {
  return `do
local __weldId=${JSON.stringify(name)}
${runtime}
launch(function()
${definitions}
for _,class in pairs(exports) do class.prototype.__index=class.prototype end
${part.init}
end, ${part.deferred}, ${part.requirements}, ${part.provides})
end
`
}
function runLua(program: string, label: string) {
  const dir = mkdtempSync(join(tmpdir(), "weld lua "))
  try {
    const file = join(dir, "runtime.lua")
    writeFileSync(file, program)
    let ran = 0
    for (const lua of ["lua5.1", "luajit"]) {
      const r = spawnSync(lua, [file], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
      if (r.error) {
        if ((r.error as NodeJS.ErrnoException).code === "ENOENT") continue
        throw r.error
      }
      assert.equal(r.status, 0, `${label}: ${lua}: ${r.stderr}`)
      ran++
    }
    assert.ok(ran, "Install lua5.1 or luajit to run the Weld runtime tests")
  } finally {
    rmSync(dir, { force: true, recursive: true })
  }
}

test("Invalid singleton graphs and token versions fail during analysis", () => {
  assert.throws(
    () => plan("@Service() export class A{constructor(b:B){}} @Service() export class B{constructor(a:A){}}"),
    /DI cycle/,
  )
  assert.throws(() => plan("@Service() export class A{constructor(b:string){}}"), /Missing @Service/)
  assert.throws(
    () => plan('@Service() export class A{constructor(@Inject("foo","bad!") b:string){}}'),
    /SemVer/,
  )
  assert.throws(() => plan("@Service() export class A{constructor(@Optional() b:string){}}"), /undefined/)
})

test("Registration carries required dependencies only and permits deferred providers", () => {
  const provider = plan(`
    @Service({provide:"b",version:"1.0.0"}) export class B {
      constructor(@Inject("a","^1.0.0") readonly a:object){}
    }`)
  assert.equal(provider.deferred, true)
  assert.ok(provider.requirements.includes('token="a"'))
  assert.ok(provider.requirements.includes('range="^1.0.0"'))
  assert.ok(provider.requirements.includes("predicate="))
  assert.ok(provider.provides.includes('"b"'))

  const optionalProvider = plan(`
    @Service({provide:"p",version:"1.0.0"}) export class P {
      constructor(@Optional() @Inject("maybe","^1.0.0") readonly maybe?:object){}
    }`)
  assert.equal(optionalProvider.deferred, true)
  assert.equal(optionalProvider.requirements, "{}")
  assert.ok(optionalProvider.provides.includes('"p"'))

  const required = plan(`
    @Service() export class C {
      constructor(@Inject("a","^1.0.0") readonly a:object, @Optional() @Inject("b","^1.0.0") readonly b?:object){}
    }`)
  assert.ok(required.requirements.includes('token="a"'))
  assert.ok(!required.requirements.includes('token="b"'))
})

test("A provider that consumes an external service starts before its consumer in every load order", () => {
  for (const [index, order] of ["ABC", "ACB", "BAC", "BCA", "CAB", "CBA"].entries()) {
    const prefix = "r" + index
    const a = plan(`@Service({provide:"${prefix}a",version:"1.0.0"}) export class A {}`, `${prefix}A`)
    const b = plan(
      `@Service({provide:"${prefix}b",version:"1.0.0"}) export class B {
      constructor(@Inject("${prefix}a","^1.0.0") readonly a:object){}
    }`,
      `${prefix}B`,
    )
    const c = plan(
      `@Service() export class C {
      constructor(@Inject("${prefix}b",">=1.0.0 <2.0.0") readonly b:object){}
    }`,
      `${prefix}C`,
    )
    assert.equal(a.deferred, false)
    assert.equal(b.deferred, true)
    assert.equal(c.deferred, true)
    const parts: Record<string, string> = {
      A: addon(
        `${prefix}A`,
        a,
        `local exports={c0={prototype={
        ____constructor=function(self) self.tag="A" end,
        onStart=function(self) aStarted=aStarted+1 end
      }}}`,
      ),
      B: addon(
        `${prefix}B`,
        b,
        `local exports={c0={prototype={
        ____constructor=function(self,a) assert(a and a.tag=="A","B started before A"); self.a=a; self.tag="B" end,
        onStart=function(self) bStarted=bStarted+1 end
      }}}`,
      ),
      C: addon(
        `${prefix}C`,
        c,
        `local exports={c0={prototype={
        ____constructor=function(self,b) assert(b and b.tag=="B","C started before B"); seenB=b end,
        onStart=function(self) cStarted=cStarted+1 end
      }}}`,
      ),
    }
    const program = `
${harness}
local aStarted,bStarted,cStarted=0,0,0
local seenB
${order
  .split("")
  .map((key) => parts[key])
  .join("\n")}
flush()
assert(aStarted==1 and bStarted==1 and cStarted==1)
assert(seenB and seenB.tag=="B")
assert(#errors==0,table.concat(errors,"\\n"))
shutdown()
assert(not next(WELD_ABI_2.services))
`
    runLua(program, `chain ${order}`)
  }
})

test("Optional dependencies do not block startup and resolve when available or nil when missing or incompatible", () => {
  const providerIncompatible = plan(
    `@Service({provide:"opt_incompat",version:"2.0.0"}) export class P {}`,
    "providerIncompat",
  )
  const providerCompatible = plan(
    `@Service({provide:"opt_compat",version:"1.2.3"}) export class P {}`,
    "providerCompat",
  )
  const providerDeferred = plan(
    `@Service({provide:"opt_deferred",version:"1.0.0"}) export class P {
    constructor(@Inject("opt_root","^1.0.0") readonly root:object){}
  }`,
    "providerDeferred",
  )
  const root = plan(`@Service({provide:"opt_root",version:"1.0.0"}) export class R {}`, "optRoot")
  const consumer = (name: string, field: string) =>
    addon(
      name,
      plan(
        `@Service() export class C {
    constructor(@Optional() @Inject("${field}","^1.0.0") readonly service?:object){}
  }`,
        name,
      ),
      `local exports={c0={prototype={
    ____constructor=function(self,service) received[${JSON.stringify(field)}]=service end
  }}}`,
    )
  const program = `
${harness}
local received={}
${consumer("optMissing", "opt_missing")}
${consumer("optIncompat", "opt_incompat")}
${consumer("optCompat", "opt_compat")}
${consumer("optDeferred", "opt_deferred")}
${addon("providerIncompat", providerIncompatible, `local exports={c0={prototype={____constructor=function(self) self.tag="incompatible" end}}}`)}
${addon("providerCompat", providerCompatible, `local exports={c0={prototype={____constructor=function(self) self.tag="compatible" end}}}`)}
${addon("providerDeferred", providerDeferred, `local exports={c0={prototype={____constructor=function(self,root) assert(root and root.tag=="root"); self.tag="deferred" end}}}`)}
${addon("optRoot", root, `local exports={c0={prototype={____constructor=function(self) self.tag="root" end}}}`)}
flush()
assert(received.opt_missing==nil)
assert(received.opt_incompat==nil)
assert(received.opt_compat and received.opt_compat.tag=="compatible")
assert(received.opt_deferred and received.opt_deferred.tag=="deferred")
assert(#errors==0,table.concat(errors,"\\n"))
shutdown()
`
  runLua(program, "optional dependencies")
})

test("Required missing and version-mismatched dependencies report and dispose pending addons", () => {
  const missing = plan(
    `@Service() export class C {
    constructor(@Inject("missing_req","^1.0.0") readonly service:object){}
  }`,
    "reqMissing",
  )
  const mismatch = plan(
    `@Service() export class C {
    constructor(@Inject("mismatch_req","^2.0.0") readonly service:object){}
  }`,
    "reqMismatch",
  )
  const provider = plan(`@Service({provide:"mismatch_req",version:"1.0.0"}) export class P {}`, "reqProvider")
  const program = `
${harness}
local constructed=false
${addon("reqMissing", missing, `local exports={c0={prototype={____constructor=function(self,service) constructed=true end}}}`)}
${addon("reqMismatch", mismatch, `local exports={c0={prototype={____constructor=function(self,service) constructed=true end}}}`)}
${addon("reqProvider", provider, `local exports={c0={prototype={____constructor=function(self) self.tag="R" end}}}`)}
flush()
assert(not constructed)
assert(#errors==2,table.concat(errors,"\\n"))
local text=table.concat(errors,"\\n")
assert(text:find("Missing or incompatible plugin: missing_req",1,true))
assert(text:find("Missing or incompatible plugin: mismatch_req (^2.0.0)",1,true))
assert(WELD_ABI_2.services.mismatch_req and WELD_ABI_2.services.mismatch_req.version[1]==1)
assert(WELD_ABI_2.stop.reqMissing==nil and WELD_ABI_2.stop.reqMismatch==nil)
assert(WELD_ABI_2.stop.reqProvider~=nil)
assert(next(WELD_ABI_2.pending)==nil)
assert(shutdownHooks()==1,"failed pending addons dispose their shutdown hook")
shutdown()
assert(#errors==2 and not next(WELD_ABI_2.services))
`
  runLua(program, "required dependencies")
})

test("Duplicate providers and commands still fail and dispose the later instance", () => {
  const root = plan(`@Service({provide:"dup_root",version:"1.0.0"}) export class R {}`, "dupRoot")
  const provider = (name: string) =>
    plan(
      `@Service({provide:"dup",version:"1.0.0"}) export class P {
    constructor(@Inject("dup_root","^1.0.0") readonly root:object){}
  }`,
      name,
    )
  const command = plan(
    `@Addon({name:"Command"}) export class C {
    @Command("shared_cmd") run(){}
  }`,
    "dupCmdA",
  )
  const body = (tag: string) => `local exports={c0={prototype={
    ____constructor=function(self,root) assert(root and root.tag=="R"); self.tag=${JSON.stringify(tag)} end
  }}}`
  const program = `
${harness}
${addon("dupB1", provider("dupB1"), body("B1"))}
${addon("dupB2", provider("dupB2"), body("B2"))}
${addon("dupRoot", root, `local exports={c0={prototype={____constructor=function(self) self.tag="R" end}}}`)}
${addon("dupCmdA", command, `local exports={c0={prototype={____constructor=function(self) end,run=function(self) end}}}`)}
${addon("dupCmdB", command, `local exports={c0={prototype={____constructor=function(self) end,run=function(self) end}}}`)}
flush()
assert(#errors==2,table.concat(errors,"\\n"))
local text=table.concat(errors,"\\n")
assert(text:find("Duplicate provider: dup",1,true))
assert(text:find("Duplicate command: shared_cmd",1,true))
assert(WELD_ABI_2.services.dup and WELD_ABI_2.services.dup.instance.tag=="B1")
assert(WELD_ABI_2.stop.dupB2==nil and WELD_ABI_2.stop.dupB1~=nil)
assert(WELD_ABI_2.stop.dupCmdB==nil and WELD_ABI_2.stop.dupCmdA~=nil)
assert(commands.shared_cmd)
assert(next(WELD_ABI_2.pending)==nil)
shutdown()
assert(#errors==2 and not next(WELD_ABI_2.services) and not commands.shared_cmd)
`
  runLua(program, "duplicates")
})

test("Command names are case-insensitive and duplicates never own the original command", () => {
  const command = (cmd: string, name: string) =>
    plan(
      `@Addon({name:"Command"}) export class C {
    @Command("${cmd}") run(){}
  }`,
      name,
    )
  const a = command("foo", "caseCmdA"),
    b = command("Foo", "caseCmdB")
  const body = (tag: string) => `local exports={c0={prototype={
    ____constructor=function(self) self.tag=${JSON.stringify(tag)} end,
    run=function(self) ran=self.tag end
  }}}`
  const program = `
${harness}
local ran
${addon("caseCmdA", a, body("A"))}
${addon("caseCmdB", b, body("B"))}
flush()
assert(#errors==1,table.concat(errors,"\\n"))
local text=table.concat(errors,"\\n")
assert(text:find("Duplicate command: foo",1,true),text)
assert(commands.foo and not commands.Foo)
assert(WELD_ABI_2.commands.foo and not WELD_ABI_2.commands.Foo)
assert(WELD_ABI_2.stop.caseCmdA~=nil and WELD_ABI_2.stop.caseCmdB==nil)
commands.foo()
assert(ran=="A","duplicate addon replaced the original command")
WELD_ABI_2.stop.caseCmdA()
assert(not commands.foo and not WELD_ABI_2.commands.foo)
shutdown()
assert(#errors==1,table.concat(errors,"\\n"))
assert(not commands.foo and not WELD_ABI_2.commands.foo)
`
  runLua(program, "command case")
})

test("A shared WELD_ABI_2 with missing fields is normalized without replacing the registry", () => {
  const root = plan(`@Service({provide:"legacy_root",version:"1.0.0"}) export class R {}`, "legacyRoot")
  const provider = plan(
    `@Service({provide:"legacy_svc",version:"1.0.0"}) export class P {
    constructor(@Inject("legacy_root","^1.0.0") readonly root:object){}
  }`,
    "legacyProvider",
  )
  const consumer = plan(
    `@Service() export class C {
    constructor(@Inject("legacy_svc","^1.0.0") readonly svc:object){}
  }`,
    "legacyConsumer",
  )
  const program = `
${harness}
_G.WELD_ABI_2={services={},stop={},commands={},pending={}}
local registry=WELD_ABI_2
${addon("legacyRoot", root, `local exports={c0={prototype={____constructor=function(self) self.tag="root" end}}}`)}
assert(WELD_ABI_2==registry,"the existing global registry must be reused")
assert(type(WELD_ABI_2.services)=="table" and type(WELD_ABI_2.stop)=="table")
assert(type(WELD_ABI_2.commands)=="table" and type(WELD_ABI_2.pending)=="table")
assert(WELD_ABI_2.sequence==0)
assert(WELD_ABI_2.scheduled==false)
assert(WELD_ABI_2.shuttingDown==false)
${addon("legacyProvider", provider, `local exports={c0={prototype={____constructor=function(self,root) assert(root and root.tag=="root"); self.tag="provider" end}}}`)}
${addon("legacyConsumer", consumer, `local exports={c0={prototype={____constructor=function(self,svc) assert(svc and svc.tag=="provider"); self.tag="consumer" end}}}`)}
assert(WELD_ABI_2.sequence>=1)
flush()
assert(WELD_ABI_2.services.legacy_svc and WELD_ABI_2.services.legacy_svc.instance.tag=="provider")
assert(#errors==0,table.concat(errors,"\\n"))
shutdown()
assert(#errors==0,table.concat(errors,"\\n"))
assert(not next(WELD_ABI_2.services))
`
  runLua(program, "legacy registry")
})

test("Reloading a provider warns about stale consumers and shutdown suppresses the warning", () => {
  const providerV1 = plan(
    `@Service({provide:"reload_svc",version:"1.0.0"}) export class P {}`,
    "reloadProviderV1",
  )
  const providerV2 = plan(
    `@Service({provide:"reload_svc",version:"2.0.0"}) export class P {}`,
    "reloadProviderV2",
  )
  const consumer = plan(
    `@Service() export class C {
    constructor(@Inject("reload_svc","^1.0.0") readonly svc:object){}
  }`,
    "reloadConsumer",
  )
  const program = `
${harness}
local onStartCount=0
local consumerInstance
${addon(
  "reloadProvider",
  providerV1,
  `local exports={c0={prototype={
  ____constructor=function(self) self.tag="v1" end
}}}`,
)}
${addon(
  "reloadConsumer",
  consumer,
  `local exports={c0={prototype={
  ____constructor=function(self,svc) assert(svc and svc.tag=="v1"); consumerInstance=self; self.svc=svc; self.tag="consumer" end,
  onStart=function(self) onStartCount=onStartCount+1 end
}}}`,
)}
flush()
assert(onStartCount==1 and #errors==0,table.concat(errors,"\\n"))
local seenV1=consumerInstance.svc
local oldEntry=WELD_ABI_2.services.reload_svc
assert(oldEntry and oldEntry.instance==seenV1)
${addon(
  "reloadProvider",
  providerV2,
  `local exports={c0={prototype={
  ____constructor=function(self) self.tag="v2" end
}}}`,
)}
flush()
assert(#errors==1,table.concat(errors,"\\n"))
local text=table.concat(errors,"\\n")
assert(text:find("reload_svc",1,true),text)
assert(text:find("reloadConsumer",1,true),text)
assert(text:find("reload those addons",1,true),text)
assert(consumerInstance.svc==seenV1,"the consumer still runs with its original instance")
assert(onStartCount==1)
assert(WELD_ABI_2.stop.reloadConsumer~=nil)
assert(WELD_ABI_2.services.reload_svc and WELD_ABI_2.services.reload_svc.instance.tag=="v2")
shutdown()
assert(#errors==1,table.concat(errors,"\\n"))
assert(not next(WELD_ABI_2.services))
assert(oldEntry.consumers and not next(oldEntry.consumers))
`
  runLua(program, "stale consumer warning")
})

test("Pending starters are cancelled on stop/reload and running addons are not duplicated", () => {
  const pendingProvider = plan(
    `@Service({provide:"late",version:"1.0.0"}) export class P {
    constructor(@Inject("root","^1.0.0") readonly root:object){}
  }`,
    "pendingP",
  )
  const pendingConsumer = plan(
    `@Service() export class Q {
    constructor(@Inject("never","^1.0.0") readonly service:object){}
  }`,
    "pendingQ",
  )
  const root = plan(`@Service({provide:"root",version:"1.0.0"}) export class R {}`, "lifecycleRoot")
  const running = plan(
    `@Addon({name:"Running"}) export class S {
    @Command("s_cmd") run(){}
    @Hook("Think") tick(){}
    onStart(){}
    onStop(){}
  }`,
    "runningS",
  )
  const providerBody = `local exports={c0={prototype={
    ____constructor=function(self,root) assert(root and root.tag=="R"); self.root=root; self.tag="P"; pConstructed=pConstructed+1; pInstance=self end
  }}}`
  const consumerBody = `local exports={c0={prototype={
    ____constructor=function(self,service) qConstructed=qConstructed+1 end
  }}}`
  const runningBody = `local exports={c0={prototype={
    ____constructor=function(self) end,
    onStart=function(self) sStarted=sStarted+1 end,
    onStop=function(self) sStopped=sStopped+1 end,
    run=function(self) commandRan=commandRan+1 end,
    tick=function(self) end
  }}}`
  const program = `
${harness}
local pConstructed,qConstructed,sStarted,sStopped,commandRan=0,0,0,0,0
local pInstance
${addon("pendingP", pendingProvider, providerBody)}
${addon("pendingQ", pendingConsumer, consumerBody)}
assert(WELD_ABI_2.pending.pendingP and WELD_ABI_2.pending.pendingQ)
${addon("pendingP", pendingProvider, providerBody)}
assert(WELD_ABI_2.pending.pendingP)
assert(WELD_ABI_2.stop.pendingQ)
WELD_ABI_2.stop.pendingQ()
assert(not WELD_ABI_2.pending.pendingQ and not WELD_ABI_2.stop.pendingQ)
${addon("lifecycleRoot", root, `local exports={c0={prototype={____constructor=function(self) self.tag="R" end}}}`)}
flush()
assert(pConstructed==1 and qConstructed==0)
assert(WELD_ABI_2.services.late and WELD_ABI_2.services.late.instance==pInstance)
assert(#errors==0,table.concat(errors,"\\n"))
${addon("runningS", running, runningBody)}
assert(sStarted==1 and sStopped==0)
assert(commands.s_cmd and hooks.Think and hooks.Think["weld/runningS/c0/tick"])
commands.s_cmd()
assert(commandRan==1)
${addon("runningS", running, runningBody)}
assert(sStarted==2 and sStopped==1)
assert(commands.s_cmd and hooks.Think and hooks.Think["weld/runningS/c0/tick"])
commands.s_cmd()
assert(commandRan==2)
shutdown()
assert(sStopped==2)
assert(not next(WELD_ABI_2.services) and not next(WELD_ABI_2.stop) and not next(WELD_ABI_2.pending))
assert(#errors==0,table.concat(errors,"\\n"))
`
  runLua(program, "pending and running lifecycle")
})

test("A chain starts each addon once and shares one provider instance with every consumer", () => {
  const a = plan(`@Service({provide:"chain_a",version:"1.0.0"}) export class A {}`, "chainA")
  const b = plan(
    `@Service({provide:"chain_b",version:"1.0.0"}) export class B {
    constructor(@Inject("chain_a","^1.0.0") readonly a:object){}
  }`,
    "chainB",
  )
  const consumer = (name: string) =>
    plan(
      `@Service() export class C {
    constructor(@Inject("chain_b","^1.0.0") readonly b:object){}
  }`,
      name,
    )
  const c1 = consumer("chainC1"),
    c2 = consumer("chainC2")
  const program = `
${harness}
local aStarts,bStarts,c1Starts,c2Starts=0,0,0,0
local seen1,seen2
${addon(
  "chainC2",
  c2,
  `local exports={c0={prototype={
  ____constructor=function(self,b) seen2=b end,
  onStart=function(self) c2Starts=c2Starts+1 end
}}}`,
)}
${addon(
  "chainC1",
  c1,
  `local exports={c0={prototype={
  ____constructor=function(self,b) seen1=b end,
  onStart=function(self) c1Starts=c1Starts+1 end
}}}`,
)}
${addon(
  "chainB",
  b,
  `local exports={c0={prototype={
  ____constructor=function(self,a) assert(a and a.tag=="A"); self.a=a; self.tag="B" end,
  onStart=function(self) bStarts=bStarts+1 end
}}}`,
)}
${addon(
  "chainA",
  a,
  `local exports={c0={prototype={
  ____constructor=function(self) self.tag="A" end,
  onStart=function(self) aStarts=aStarts+1 end
}}}`,
)}
flush()
assert(aStarts==1 and bStarts==1 and c1Starts==1 and c2Starts==1)
assert(seen1 and seen2 and seen1==seen2 and seen1.tag=="B")
assert(WELD_ABI_2.services.chain_b.instance==seen1)
assert(#errors==0,table.concat(errors,"\\n"))
flush()
assert(aStarts==1 and bStarts==1 and c1Starts==1 and c2Starts==1)
shutdown()
assert(not next(WELD_ABI_2.services))
`
  runLua(program, "single instance chain")
})
