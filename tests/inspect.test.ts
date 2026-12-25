import test from "node:test"
import assert from "node:assert/strict"
import {mkdtempSync,mkdirSync,writeFileSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {resolveProject} from "../packages/package-manager/index.ts"
import {inspectType} from "../packages/compiler/graph.ts"

test("inspectType reports the inferred type and SDK lowering tags at a position",()=>{
  const dir=mkdtempSync(join(tmpdir(),"forge inspect "))
  try{
    mkdirSync(join(dir,"src"),{recursive:true})
    writeFileSync(join(dir,"Forge.toml"),`[package]
name = "inspect"
version = "0.1.0"
type = "addon"
entry = "src/index.ts"

[dependencies]
forge-core = "0.1"
`)
    const source=`import type { Player } from "@forge/core";\nexport function probe(player: Player) {\n  return player.Nick;\n}\n`
    const entry=join(dir,"src/index.ts")
    writeFileSync(entry,source)
    const p=resolveProject(dir,{offline:true})[0]
    const offset=source.indexOf("player.Nick")+"player.".length
    const before=source.slice(0,offset)
    const line=before.split("\n").length
    const column=offset-before.lastIndexOf("\n")
    const info=inspectType(p,entry,line,column)
    assert.match(info.type,/Accessor<string>|string & \(\(\) => string\)/)
    assert.ok(info.tags.some(t=>t.startsWith("@forgeAccessor")),info.tags.join(","))
    assert.ok(info.declaration?.includes("packages/core/index.ts"))
    assert.equal(info.realm,"shared")
  }finally{rmSync(dir,{recursive:true,force:true})}
})
