import test from "node:test"
import assert from "node:assert/strict"
import {existsSync,mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync,readdirSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {resolveProject} from "../packages/package-manager/index.ts"
import {build,clean,remapTstlErrors} from "../packages/compiler/index.ts"

const files=(root:string)=>!existsSync(root)?[]:readdirSync(root,{recursive:true,withFileTypes:true}).filter(f=>f.isFile())
  .map(f=>join(f.parentPath,f.name).slice(root.length+1).replaceAll("\\","/")).sort()

const mixed=`
    import { Addon, Client, Hook, Server, Shared, Logger, type Player } from "@forge/core";
    @Addon({ name: "Artifacts" })
    export class Artifacts {
      @Server() @Hook("PlayerInitialSpawn")
      join(player: Player) {
        Logger.info("SERVER_IMPL_9f51c7");
        player.chat("SERVER_CHAT_9f51c7");
      }
      @Client() @Hook("HUDPaint")
      paint() { Logger.info("CLIENT_IMPL_4a08de"); print("CLIENT_PAINT_4a08de") }
      @Shared() shared() { return "SHARED_IMPL_7d32" }
    }
`
function fixture(source:string){
  const dir=mkdtempSync(join(tmpdir(),"forge artifact "))
  mkdirSync(join(dir,"src"))
  writeFileSync(join(dir,"Forge.toml"),`[package]\nname = "artifact"\nversion = "0.1.0"\ntype = "addon"\nentry = "src/index.ts"\n\n[dependencies]\nforge-core = "0.1"\n`)
  writeFileSync(join(dir,"src/index.ts"),source)
  return dir
}

test("Final Lua excludes opposite realm implementations and bundles only assets",(t)=>{
  const dir=fixture(mixed)
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  mkdirSync(join(dir,"assets/materials/forge"),{recursive:true})
  writeFileSync(join(dir,"assets/materials/forge/probe.vmt"),'"VertexLitGeneric" { }')
  writeFileSync(join(dir,"tests.lua"),"not shipped")
  writeFileSync(join(dir,"notes.txt"),"not shipped")
  const p=resolveProject(dir,{offline:true})[0]
  const {dir:out}=build(p,{release:true})
  const client=readFileSync(join(out,"lua/forge_artifact/client.lua"),"utf8")
  const server=readFileSync(join(out,"lua/forge_artifact/server.lua"),"utf8")
  const loader=readFileSync(join(out,"lua/autorun/forge_artifact.lua"),"utf8")
  // Physical exclusion, verified on emitted GLua and not only on staged TypeScript.
  assert.doesNotMatch(client,/SERVER_IMPL_9f51c7|SERVER_CHAT_9f51c7|PlayerInitialSpawn/)
  assert.doesNotMatch(server,/CLIENT_IMPL_4a08de|CLIENT_PAINT_4a08de|HUDPaint/)
  assert.match(client,/CLIENT_IMPL_4a08de/)
  assert.match(server,/SERVER_IMPL_9f51c7/)
  for(const part of [client,server]) assert.match(part,/SHARED_IMPL_7d32/)
  // Native aliases lower to direct colon calls.
  assert.match(server,/ChatPrint\("SERVER_CHAT_9f51c7"\)/)
  assert.match(loader,/AddCSLuaFile\("forge_artifact\/client\.lua"\)/)
  assert.match(loader,/include\("forge_artifact\/server\.lua"\)/)
  const names=files(out)
  assert.ok(names.includes("materials/forge/probe.vmt"))
  assert.ok(names.includes("addon.json"))
  assert.ok(!names.some(n=>n.endsWith(".ts")||n.endsWith("tests.lua")||n.endsWith("notes.txt")))
})

test("Release output is reproducible and unrelated files never enter dist",t=>{
  const a=fixture(mixed),b=fixture(mixed)
  t.after(()=>{rmSync(a,{recursive:true,force:true});rmSync(b,{recursive:true,force:true})})
  for(const dir of [a,b]){
    mkdirSync(join(dir,"node_modules/pkg"),{recursive:true})
    writeFileSync(join(dir,"node_modules/pkg/index.ts"),"export const hidden = 1")
    mkdirSync(join(dir,"assets/sound"),{recursive:true})
    writeFileSync(join(dir,"assets/sound/probe.wav"),"RIFF")
  }
  const pa=resolveProject(a,{offline:true})[0],pb=resolveProject(b,{offline:true})[0]
  const outA=build(pa,{release:true}).dir,outB=build(pb,{release:true}).dir
  const map=(root:string)=>Object.fromEntries(files(root).map(n=>[n,readFileSync(join(root,n)).toString("base64")]))
  assert.deepEqual(map(outA),map(outB))
  assert.deepEqual(build(pa,{release:true}).cached,true)
  // An unknown asset kind is a build error rather than a silent omission.
  writeFileSync(join(a,"assets/notes.txt"),"not an asset")
  assert.throws(()=>build(pa,{release:true}),/Unsupported asset/)
  rmSync(join(a,"assets/notes.txt"))
  clean(pa)
  assert.ok(!existsSync(outA))
})

test("check validates assets, emission and the client size guard without writing output", t => {
  const dir=fixture(mixed)
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const p=resolveProject(dir,{offline:true})[0]
  mkdirSync(join(dir,"assets"),{recursive:true})
  writeFileSync(join(dir,"assets/notes.txt"),"not an asset")
  assert.throws(()=>build(p,{check:true}),/Unsupported asset/)
  rmSync(join(dir,"assets/notes.txt"))
  build(p,{check:true})
  assert.ok(!existsSync(join(dir,"dist")))

  const big=fixture(`import { Addon, Client, Hook } from "@forge/core";\n@Client() @Addon({ name: "big" }) export class Big { @Hook("HUDPaint") paint() { print("${"x".repeat(65000)}") } }\n`)
  t.after(()=>rmSync(big,{recursive:true,force:true}))
  const pb=resolveProject(big,{offline:true})[0]
  assert.throws(()=>build(pb,{check:true}),/64 KB/)
  assert.ok(!existsSync(join(big,"dist")))
})

test("inline import() types resolve through the emitted Forge module graph", t => {
  const dir=fixture(`
    import { Addon, Hook, Server } from "@forge/core";
    @Addon({ name: "inline-types" })
    export class InlineTypes {
      @Server() @Hook("EntityEmitSound")
      sound(data: import("@forge/core").EmitSoundInfo): boolean | undefined {
        if (data.Volume === 0) return true;
        return undefined;
      }
      @Server() @Hook("EntityTakeDamage")
      damage(target: import("@forge/core").Entity, info: import("@forge/core").CTakeDamageInfo): boolean | undefined {
        info.ScaleDamage(2);
        return undefined;
      }
    }
  `)
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const p=resolveProject(dir,{offline:true})[0]
  const {dir:out}=build(p,{release:true})
  const server=readFileSync(join(out,"lua/forge_artifact/server.lua"),"utf8")
  assert.match(server,/info:ScaleDamage\(2\)/)
})

test("TSTL diagnostics remap generated type, module and entry names to sources",()=>{
  const message=[
    "t3.d.ts(1,2): error: dependency contract",
    "m1.ts(3,4): error: source module",
    "main.ts(5,6): error: entry",
    "mention of m1.ts maps to the same source",
    "t9.d.ts and m9.ts remain generated",
  ].join("\n")
  const mapped=remapTstlErrors(message,{
    sources:{m0:"/repo/src/index.ts",m1:"/repo/deps/contract/src/index.ts"},
    types:{t3:"/repo/deps/contract/index.d.ts"},
  },"/repo/src/index.ts")
  assert.equal(mapped,[
    "/repo/deps/contract/index.d.ts(1,2): error: dependency contract",
    "/repo/deps/contract/src/index.ts(3,4): error: source module",
    "/repo/src/index.ts(5,6): error: entry",
    "mention of /repo/deps/contract/src/index.ts maps to the same source",
    "t9.d.ts and m9.ts remain generated",
  ].join("\n"))
})
