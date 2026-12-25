import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {analyze,packages} from './graph.ts'
import type {Project} from '../package-manager/index.ts'
import type {CompilerWarning} from './graph.ts'
export {configure} from './graph.ts'

const require=createRequire(import.meta.url)
const read=(f:string)=>fs.readFileSync(f,'utf8')
const hash=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex')
const runtime=read(path.join(packages,'runtime/bootstrap.lua'))
type Part=ReturnType<typeof analyze>['server']
const exists=(f:string)=>fs.lstatSync(f,{throwIfNoEntry:false})
function write(f:string,v:string|Buffer){
  fs.mkdirSync(path.dirname(f),{recursive:true})
  fs.writeFileSync(f,v)
}
// Atomic replacement prevents readers from observing a truncated cache file.
function writeAtomic(f:string,v:string|Buffer){
  fs.mkdirSync(path.dirname(f),{recursive:true})
  const tmp=f+'.tmp-'+randomUUID()
  try{fs.writeFileSync(tmp,v);fs.renameSync(tmp,f)}
  finally{fs.rmSync(tmp,{force:true})}
}
// Keep the newest cache entries; one slot is always reserved for the key just written.
const CACHE_RETENTION=8

function pruneCache(cache:string,keep:string){
  let names:string[]
  try{names=fs.readdirSync(cache)}catch{return}
  const keys:string[]=[]
  for(const name of names)if(/^[a-f0-9]{64}\.lua$/.test(name))keys.push(name.slice(0,-4))
  const present=new Set(keys)
  for(const name of names){
    const match=/^([a-f0-9]{64})\.lua\.map$/.exec(name)
    if(match && !present.has(match[1]))fs.rmSync(path.join(cache,name),{force:true})
  }
  const ranked=keys.filter(key=>key!==keep).map(key=>({
    key,mtime:fs.statSync(path.join(cache,key+'.lua')).mtimeMs
  })).sort((a,b)=>b.mtime-a.mtime)
  for(const {key} of ranked.slice(Math.max(0,CACHE_RETENTION-1))){
    fs.rmSync(path.join(cache,key+'.lua'),{force:true})
    fs.rmSync(path.join(cache,key+'.lua.map'),{force:true})
  }
}

// Map TSTL diagnostics from generated dependency/entry names back to source.
export function remapTstlErrors(message:string,part:{sources:Record<string,string>,types?:Record<string,string>},entry:string){
  return message.replace(/\b(?:t(\d+)\.d\.ts|m(\d+)\.ts|main\.ts)\b/g,(name,typeId,moduleId)=>{
    if(typeId!==undefined)return part.types?.['t'+typeId]??name
    if(moduleId!==undefined)return part.sources['m'+moduleId]??name
    return entry
  })
}

function transpile(part:Part,release:boolean,cache:string,opt:number,entry:string){
  let manifest:string
  try{manifest=require.resolve('typescript-to-lua/package.json')}
  catch{throw Error('Missing TypeScriptToLua. Run pnpm install in the Forge checkout.')}
  const pkg=JSON.parse(read(manifest))
  const cli=path.resolve(path.dirname(manifest),typeof pkg.bin==='string'?pkg.bin:pkg.bin.tstl)
  const config={
    compilerOptions:{strict:true,experimentalDecorators:true,target:'ESNext',lib:['ES2020'],module:'CommonJS',
      moduleResolution:'node',types:[],rootDir:'.',outDir:'out',removeComments:release,sourceMap:!release,
      skipLibCheck:true,noEmitOnError:true},
    tstl:{luaTarget:'5.1',noHeader:true,noImplicitSelf:true,noImplicitGlobalVariables:true,
      luaLibImport:opt===0?'inline':'require-minimal',luaBundle:'bundle.lua',luaBundleEntry:'main.ts'}
  }
  const key=hash(JSON.stringify([config,pkg.version,require('typescript').version,[...part.files]]))
  const dest=path.join(cache,key+'.lua')
  if(exists(dest))return {lua:read(dest),cached:true,key}
  fs.mkdirSync(cache,{recursive:true})
  const dir=fs.mkdtempSync(path.join(cache,'compile-'))
  try{
    for(const [name,source] of part.files)write(path.join(dir,name),source)
    write(path.join(dir,'tsconfig.json'),JSON.stringify(config))
    const result=spawnSync(process.execPath,[cli,'-p','tsconfig.json','--pretty','false'],{
      cwd:dir,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:8<<20
    })
    if(result.status!==0){
      const message=remapTstlErrors(result.stdout+result.stderr,part,entry)
      throw Error(message||String(result.error??'TSTL failed'))
    }
    const bundle=path.join(dir,'out','bundle.lua')
    const lua=read(bundle)
    if(!lua.trim() || lua.includes(dir))throw Error('Unexpected TSTL bundle or embedded build path')
    if(!release && exists(bundle+'.map'))writeAtomic(dest+'.map',read(bundle+'.map'))
    writeAtomic(dest,lua)
    pruneCache(cache,key)
    return {lua,cached:false,key}
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
}

function tree(dir:string,assets=false){
  const files=new Map<string,Buffer>()
  if(!exists(dir))return files
  if(!exists(dir)?.isDirectory())throw Error('Expected directory without symlinks: '+dir)
  for(const item of fs.readdirSync(dir,{recursive:true,withFileTypes:true})){
    const abs=path.join(item.parentPath,item.name)
    if(item.isDirectory())continue
    if(!item.isFile())throw Error('Unsupported special file or link: '+abs)
    const name=path.relative(dir,abs).replaceAll('\\','/')
    if(assets && (!/^(materials|models|sound|resource|particles|maps)\//.test(name) ||
      /(^|\/)(\.|node_modules\/)|\.(ts|js|lua|dll|exe)$/i.test(name)))throw Error('Unsupported asset: '+name)
    files.set(name,fs.readFileSync(abs))
  }
  return files
}
const digest=(files:Map<string,Buffer>)=>hash(JSON.stringify([...files].map(([n,b])=>[n,hash(b)]).sort()))
function output(p:Project){
  const dir=path.join(p.outDir,p.name)
  const record=path.join(p.dir,'.forge','build-'+hash(dir))
  const next=record+'.next'
  const current=exists(dir)?digest(tree(dir)):undefined
  if(current){
    const saved=exists(record)?.isFile()?read(record):undefined
    // A crash between renaming output and updating the record leaves a valid
    // .next record; accept it so the next build can finish the bookkeeping.
    const pending=exists(next)?.isFile()?read(next):undefined
    if(saved!==current && pending!==current)
      throw Error('Refusing to overwrite unmanaged or edited output '+dir)
  }
  return {dir,record,current}
}
function clearMeta(p:Project){
  for(const realm of ['client','server'])fs.rmSync(path.join(p.dir,'.forge',realm+'.json'),{force:true})
}
export function clean(p:Project){
  const {dir,record,current}=output(p)
  if(current){fs.rmSync(dir,{recursive:true});fs.rmSync(record,{force:true})}
  fs.rmSync(record+'.next',{force:true})
  clearMeta(p)
  const cache=path.join(p.dir,'.forge','lua-cache')
  if(exists(cache)?.isDirectory()){
    for(const f of fs.readdirSync(cache)){
      const target=path.join(cache,f)
      if(/^compile-/.test(f)||/\.tmp-[^/]+$/.test(f)){fs.rmSync(target,{recursive:true,force:true});continue}
      if(/^[a-f0-9]{64}\.lua(\.map)?$/.test(f))fs.rmSync(target,{force:true})
    }
  }
}
function verify(file:string,strict:boolean){
  for(const [command,args] of [['luac5.1',['-p',file]],['luajit',['-bl',file]]] as const){
    const result=spawnSync(command,[...args],{encoding:'utf8',stdio:['ignore','ignore','pipe']})
    if(result.error||result.status===null)continue
    if(result.status!==0)throw Error(result.stderr||'Invalid Lua '+file)
    return true
  }
  if(strict)throw Error('Cannot verify generated Lua: neither luac5.1 nor luajit could be run. Install Lua 5.1 or LuaJIT for check and release builds.')
  return false
}
const verifyWarning=(p:Project):CompilerWarning=>({
  file:p.entry,line:1,column:1,code:'W-LUA-VERIFY',
  message:'Generated Lua was not verified because neither luac5.1 nor luajit could be run. Install Lua 5.1 or LuaJIT.'
})

function assemble(p:Project,graph:ReturnType<typeof analyze>,release:boolean){
  const cache=path.join(p.dir,'.forge','lua-cache')
  const files=tree(path.join(p.dir,'assets'),true)
  const put=(name:string,text:string)=>files.set(name,Buffer.from(text))
  const id='forge_'+p.name
  const gm=p.name.replaceAll('-','_')
  const game=p.type==='gamemode'
  const root=game?'gamemodes/'+gm+'/gamemode/':'lua/'
  const meta:{realm:'server'|'client',value:string}[]=[]
  for(const realm of ['server','client'] as const){
    const part=graph[realm]
    const {lua,key}=transpile(part,release,cache,p.optimization??2,p.entry)
    const prefix='local __forgeId = "'+p.name+'"\n'+runtime+'\nlaunch(function()\nlocal exports = (function(...)\n'
    const text=prefix+lua+'\nend)()\n'+part.init+'\nend, '+part.deferred+', '+part.requirements+', '+part.provides+', '+part.optionals+')\n'
    if(realm==='client'&&Buffer.byteLength(text)>64000)
      throw Error('Client bundle exceeds the conservative 64 KB AddCSLuaFile budget. Split this addon.')
    put(root+id+'/'+realm+'.lua',text)
    if(!release)meta.push({realm,value:JSON.stringify({
      sources:part.sources,offset:prefix.split('\n').length-1,map:'lua-cache/'+key+'.lua.map'
    },null,2)})
  }
  const client=id+'/client.lua',server=id+'/server.lua'
  if(game){
    put('gamemodes/'+gm+'/'+gm+'.txt','"'+gm+'"\n{\n "base" "sandbox"\n "title" "'+p.name+'"\n "category" "other"\n}\n')
    put(root+'init.lua','AddCSLuaFile("cl_init.lua")\nAddCSLuaFile("'+client+'")\nDeriveGamemode("sandbox")\ninclude("'+server+'")\n')
    put(root+'cl_init.lua','DeriveGamemode("sandbox")\ninclude("'+client+'")\n')
  }else if(p.type!=='library'){
    put('lua/autorun/'+id+'.lua','if SERVER then\n    AddCSLuaFile("'+client+'")\n    include("'+server+'")\nelse\n    include("'+client+'")\nend\n')
  }
  if(p.type!=='library')put('addon.json',JSON.stringify({title:p.name,type:game?'gamemode':'ServerContent',tags:[],ignore:[]},null,2)+'\n')
  return {files,meta}
}
// check validates the same emitted artifact as build without touching dist.
function verifyTree(files:Map<string,Buffer>,strict:boolean){
  const dir=fs.mkdtempSync(path.join(tmpdir(),'forge-check-'))
  let unverified=false
  try{
    for(const [name,data] of files){
      if(!name.endsWith('.lua'))continue
      const target=path.join(dir,name)
      write(target,data)
      if(!verify(target,strict))unverified=true
    }
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
  return unverified
}
function warningsFor(p:Project,graph:ReturnType<typeof analyze>,unverified:boolean){
  return unverified?[...graph.warnings,verifyWarning(p)]:graph.warnings
}
function writeMeta(p:Project,meta:{realm:'server'|'client',value:string}[]){
  for(const m of meta)writeAtomic(path.join(p.dir,'.forge',m.realm+'.json'),m.value)
}

export function build(p:Project,opts:{release?:boolean,check?:boolean}={}){
  const graph=analyze(p)
  const release=!!opts.release
  if(opts.check){
    const {files}=assemble(p,graph,release)
    verifyTree(files,true)
    return {dir:path.join(p.outDir,p.name),cached:false,warnings:graph.warnings}
  }
  const {dir,current,record}=output(p)
  const {files,meta}=assemble(p,graph,release)
  const next=digest(files)
  const recordNext=record+'.next'
  if(current===next){
    const unverified=verifyTree(files,release)
    writeAtomic(record,next)
    fs.rmSync(recordNext,{force:true})
    if(release)clearMeta(p);else writeMeta(p,meta)
    return {dir,cached:true,warnings:warningsFor(p,graph,unverified)}
  }
  fs.mkdirSync(p.outDir,{recursive:true})
  const temp=fs.mkdtempSync(path.join(p.outDir,'.forge-'))
  const backup=dir+'.previous-'+randomUUID()
  let unverified=false,renamed=false
  try{
    for(const [name,data] of files){
      const target=path.join(temp,name)
      write(target,data)
      if(name.endsWith('.lua')&&!verify(target,release))unverified=true
    }
    // Publish the digest before dist changes: a crash after the rename can then
    // be recognized as managed instead of blocking every subsequent build.
    writeAtomic(recordNext,next)
    if(current)fs.renameSync(dir,backup)
    try{fs.renameSync(temp,dir);renamed=true}
    catch(e){if(current)fs.renameSync(backup,dir);throw e}
    writeAtomic(record,next)
    fs.rmSync(recordNext,{force:true})
    if(release)clearMeta(p);else writeMeta(p,meta)
    if(current)fs.rmSync(backup,{recursive:true})
  }catch(e){
    if(!renamed)fs.rmSync(recordNext,{force:true})
    throw e
  }finally{fs.rmSync(temp,{recursive:true,force:true})}
  return {dir,cached:false,warnings:warningsFor(p,graph,unverified)}
}
