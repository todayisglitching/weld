import { test, type TestContext } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync, readdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { execFileSync } from "node:child_process"
import { resolveProject, readProject } from "../packages/package-manager/index.ts"
import { build, remapTstlErrors } from "../packages/compiler/index.ts"
import { inspectType } from "../packages/compiler/graph.ts"
import { mapGeneratedLocation } from "../packages/compiler/error-map.ts"
import { applySourceEdits, originalPosition } from "../packages/compiler/source-edits.ts"
import { snapshot, watchedSdkDirectories } from "../packages/cli/watch.ts"
import { sdkNames } from "../packages/package-manager/sdk.ts"
import { panelPropMap } from "../packages/ui/prop-metadata.ts"

function fixture(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "weld refactor "))
  t.after(() => rmSync(dir, {recursive:true, force:true}))
  const project = (name:string, source:string, extra = "", type="addon") => {
    const p = join(dir,name)
    mkdirSync(join(p,"src"),{recursive:true})
    writeFileSync(join(p,"Weld.toml"),`[package]\nname="${name}"\nversion="0.1.0"\ntype="${type}"\nentry="src/index.ts"\n${extra}`)
    writeFileSync(join(p,"src/index.ts"),source)
    return p
  }
  return {dir, project}
}

test("maps through literal color hoists and multiline Derma lowering in development and release", (t) => {
  const {project}=fixture(t)
  const source = [
    'import { rgb } from "@weld/drawing"',
    'import { Ui, DPanel } from "@weld/ui"',
    'const color = rgb(1,2,3)',
    'const panel = Ui.create(DPanel, {size: [100, 50]})',
    'print("MAP_AFTER_LOWERING_PROBE", color, panel)',
  ].join("\n")
  const dir=project("map-probe",source,'[dependencies]\nweld-drawing="0.1"\nweld-ui="0.1"\n')
  // Ordinary client-only source, not a fake server realm.
  const manifest=join(dir,"Weld.toml")
  writeFileSync(manifest,readFileSync(manifest,"utf8").replace("src/index.ts","src/index.client.ts"))
  writeFileSync(join(dir,"src/index.client.ts"),source)
  rmSync(join(dir,"src/index.ts"))
  const p=resolveProject(dir,{offline:true})[0]
  for (const release of [false,true]) {
    const result=build(p,{release,keepMaps:release})
    const generated=join(result.dir,"lua","weld_map-probe","client.lua")
    const line=readFileSync(generated,"utf8").split("\n").findIndex((line)=>line.includes('MAP_AFTER_LOWERING_PROBE'))+1
    assert.ok(line>0)
    const mapped=mapGeneratedLocation(p,generated,line,undefined,result.buildId)
    assert.equal(mapped.file,p.entry)
    assert.equal(mapped.line,5)
    assert.equal(mapped.column,1)
  }
})

test("source edit ledger handles multiline edits, CRLF and shifts in diagnostic columns", () => {
  const staged=applySourceEdits("abc\r\nprint('x')",[{start:0,end:3,value:"longer\ntext"}])
  assert.deepEqual(originalPosition(staged.map!,3,1),{line:2,column:1})
  assert.equal(remapTstlErrors("m0.ts(3,1): error: probe",{sources:{m0:"/src.ts"},sourceEdits:{m0:staged.map!}},"/src.ts"),"/src.ts(2,1): error: probe")
})

test("inspect recognizes aliased and namespace realm decorators", (t) => {
  const {project}=fixture(t)
  const source = ['import { Addon, Server as S } from "@weld/core"', 'import * as C from "@weld/core"', '@Addon({name:"Probe"})', 'class Probe {', '@S()', 'server() { print("SERVER") }', '@C.Client()', 'client() { print("CLIENT") }', '}'].join("\n")
  const dir=project("realm-probe",source,'[dependencies]\nweld-core="0.1"\n')
  const p=resolveProject(dir,{offline:true})[0]
  assert.equal(inspectType(p,p.entry,6,12).realm,"server")
  assert.equal(inspectType(p,p.entry,8,12).realm,"client")
})

test("preview refuses a symlinked ancestor and preview edits are watched", (t) => {
  const {dir,project}=fixture(t)
  const app=project("preview-probe",'print("probe")','[addon]\npreview="art/test.png"\n')
  const outside=join(dir,"outside")
  mkdirSync(outside)
  writeFileSync(join(outside,"test.png"),"synthetic")
  symlinkSync(outside,join(app,"art"),"junction")
  assert.throws(()=>readProject(app),/symbolic links|symlink/i)
  rmSync(join(app,"art"),{force:true})
  mkdirSync(join(app,"art"))
  const preview=join(app,"art","test.png")
  writeFileSync(preview,"first")
  const p=readProject(app)
  const before=snapshot([p])
  writeFileSync(preview,"second-longer")
  assert.notEqual(snapshot([p]),before)
  assert.deepEqual(watchedSdkDirectories.map((p)=>basename(p)).sort(),[...sdkNames,"runtime"].sort())
})

test("locked offline Git resolution detects changes to cached files", (t) => {
  const {dir,project}=fixture(t)
  const app=project("app",'print("x")','[dependencies]\nlib={git="../lib",rev="HEAD"}\n')
  const lib=project("lib","export const value = 1\n","","library")
  const home=process.env.WELD_HOME
  process.env.WELD_HOME=join(dir,"cache")
  t.after(()=>{if (home===undefined) delete process.env.WELD_HOME;else process.env.WELD_HOME=home})
  const git=(...args:string[])=>execFileSync("git",["-C",lib,"-c","user.name=Test","-c","user.email=test@example.invalid","-c","commit.gpgsign=false",...args],{stdio:"ignore"})
  git("init","-q","--template=");git("add",".");git("commit","-qm","fixture")
  const dep=resolveProject(app)[0].dependencies.lib
  const lock=readFileSync(join(app,"Weld.lock"),"utf8")
  assert.equal(resolveProject(app,{locked:true,offline:true})[0].dependencies.lib.entry,dep.entry)
  writeFileSync(dep.entry,"export const value = 2\n")
  assert.throws(()=>resolveProject(app,{locked:true,offline:true}),/Git cache checkout.*modified/)
  writeFileSync(dep.entry,"export const value = 1\n")
  writeFileSync(join(dep.dir,"extra.ts"),"export {}")
  assert.throws(()=>resolveProject(app,{locked:true,offline:true}),/Git cache checkout.*modified/)
  assert.equal(readFileSync(join(app,"Weld.lock"),"utf8"),lock)
})

test("UI runtime property registry agrees with SDK annotations", () => {
  const path = new URL("../packages/ui/",import.meta.url)
  const tags=new Map<string,string>()
  for (const file of readdirSync(path).filter((file)=>file.endsWith(".ts"))) {
    const source=readFileSync(new URL(file,path),"utf8")
    for (const match of source.matchAll(/\/\*\*\s*@(set|callback)\s+(\w+)\s*\*\/\s*(\w+)!?:/g)) {
      const [,kind,name,key]=match
      const spec=panelPropMap[key]
      assert.deepEqual([spec?.kind,spec?.name],[kind,name],`${file}: ${key}`)
      tags.set(key,`${kind}:${name}`)
    }
  }
  assert.deepEqual([...tags.keys()].sort(),Object.keys(panelPropMap).sort())
})
