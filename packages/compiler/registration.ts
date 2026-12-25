import ts from 'typescript'
import semver from 'semver'
import path from 'node:path'
import {decorators, fail, packages, symbol as resolveSymbol} from './graph.ts'

function literal(arg:ts.Expression|undefined,n:ts.Node){
  if(!arg || !ts.isStringLiteral(arg)|| !/^[a-zA-Z0-9._:/+-]+$/.test(arg.text))fail(n,'Expected a literal identifier')
  return JSON.stringify(arg.text)
}
function predicate(arg:ts.Expression){
  if(!ts.isStringLiteral(arg)||!semver.validRange(arg.text))fail(arg,'Expected a SemVer range')
  const tests=new semver.Range(arg.text).set.map(and=>{
    const terms=and.map(c=>{
      if(!c.value)return 'true'
      const {major:x,minor:y,patch:z,prerelease}=c.semver
      if(prerelease.length){
        // semver synthesizes a `<next-0` upper bound for stable ranges such as
        // ^1.0.0. Only that implicit bound is not an explicit prerelease
        // contract; `>1.0.0-0` and `<2.0.0-0` are rejected.
        const synthesized=c.operator==='<' && prerelease.length===1 && prerelease[0]===0 &&
          !arg.text.includes(c.semver.version)
        if(!synthesized)fail(arg,'Prerelease plugin contracts are unsupported')
      }
      const op=c.operator||'==', cmp=op[0]
      if(op==='==')return '(a=='+x+' and b=='+y+' and c=='+z+')'
      return '(a'+cmp+x+' or a=='+x+' and (b'+cmp+y+' or b=='+y+' and c'+op+z+'))'
    })
    return 'function(a,b,c) return '+(terms.join(' and ')||'true')+' end'
  })
  return {code:'{'+tests.join(',')+'}',text:arg.text}
}
export interface EntityRegistration {
  moduleId: string
  kind: 'sent'|'swep'
  name: string
  base: string
  type?: string
}
interface Options {
  realm?: 'server'|'client'
  realmOf?: (node:ts.Node)=>'server'|'client'|'shared'
  warn?: (node:ts.Node,code:string,message:string)=>void
  entities?: Map<ts.ClassDeclaration,EntityRegistration>
}
export function registration(classes:Map<ts.ClassDeclaration,string>,checker:ts.TypeChecker,active:(n:ts.Node)=>boolean,options:Options={}){
  const done=new Map<ts.ClassDeclaration,string>(), visiting=new Set<ts.ClassDeclaration>()
  const entry:string[]=[],code:string[]=[]
  const requirements:string[]=[],provided:string[]=[],optionals:string[]=[]
  const seenRequirements=new Set<string>(),seenProvided=new Set<string>(),seenOptionals=new Set<string>()
  const realm=options.realm, realmOf=options.realmOf, warn=options.warn
  const coreFile=path.join(packages,'core/index.ts')
  let deferred=false
  const classDec=(n:ts.Node)=>decorators(n,checker)
  // Multi-return hooks return a branded tuple. The marker is checked through
  // the merged HookMap signature by @Hook's type constraint; the optional
  // length comes from the tuple so fixed-arity returns can be unpacked with a
  // constant. A non-literal length (e.g. a number[] hook) falls back to the
  // runtime marker stored by Forge's multi() helper.
  function hookMultiReturn(type:ts.Type):{arity?:number}|undefined{
    if(type.isUnion()){
      for(const member of type.types){
        const found=hookMultiReturn(member)
        if(found)return found
      }
      return undefined
    }
    if(!type.getProperty('__forgeMultiReturn'))return undefined
    const lengthProperty=checker.getPropertyOfType(type,'length')
    const length=lengthProperty&&checker.getTypeOfSymbol(lengthProperty)
    return {arity:length&&length.isNumberLiteral()?length.value:undefined}
  }
  // A subclass without its own constructor inherits the base class constructor.
  // DI must therefore follow the extends chain to find the parameter declarations.
  function constructorOf(c:ts.ClassDeclaration){
    let current:ts.ClassLikeDeclaration=c
    const seen=new Set<ts.Node>()
    for(;;){
      if(seen.has(current))fail(c,'Class inheritance cycle')
      seen.add(current)
      const own=current.members.find(ts.isConstructorDeclaration)
      if(own)return own
      const base:ts.Expression|undefined=current.heritageClauses?.find(h=>h.token===ts.SyntaxKind.ExtendsKeyword)?.types[0]?.expression
      if(!base)return undefined
      const declaration:ts.Declaration|undefined=checker.getTypeAtLocation(base).getSymbol()?.valueDeclaration
      if(!declaration||!(ts.isClassDeclaration(declaration)||ts.isClassExpression(declaration)))
        fail(c,'Cannot resolve the constructor inherited from '+base.getText()+'; declare an explicit constructor with injectable parameters')
      current=declaration
    }
  }
  function serviceClass(c:ts.ClassDeclaration){
    for(const decorator of ts.canHaveDecorators(c)?ts.getDecorators(c)??[]:[]){
      const call=decorator.expression
      if(!ts.isCallExpression(call))continue
      const s=resolveSymbol(checker,call.expression)
      if(s?.name==='Service' && s.valueDeclaration?.getSourceFile().fileName===coreFile)return true
    }
    return false
  }
  function opposite(provider:string|undefined){
    return !!realm && !!provider && provider!=='shared' && provider!==realm
  }
  function injectRealm(call:ts.CallExpression):string|undefined{
    const arg=call.arguments[2]
    if(!arg)return undefined
    if(!ts.isStringLiteral(arg)||!['server','client','shared'].includes(arg.text))
      fail(arg,'Inject realm must be "server", "client" or "shared"')
    return arg.text
  }
  // A bundle cannot provide a service that only exists in the other Lua state.
  // Find every registered class that must be skipped in this realm before
  // emitting registrations, so dependents inherit the skip transitively.
  const skipped=new Map<ts.ClassDeclaration,{reason:string,node:ts.Node}>()
  function markSkipped(c:ts.ClassDeclaration,reason:string,node:ts.Node){
    if(skipped.has(c))return
    skipped.set(c,{reason,node})
    warn?.(node,'W-DI-REALM','Class '+(c.name?.text??'<anonymous>')+' is skipped in the '+realm+
      ' bundle because its '+reason)
  }
  function analyzeSkip(c:ts.ClassDeclaration,stack=new Set<ts.ClassDeclaration>()):boolean{
    if(skipped.has(c))return true
    if(stack.has(c))return false
    stack.add(c)
    let found:{reason:string,node:ts.Node}|undefined
    const ctor=constructorOf(c)
    for(const param of ctor?.parameters??[]){
      const ds=classDec(param),optional=ds.has('Optional'),token=ds.get('Inject')
      if(token){
        const provider=injectRealm(token)
        if(opposite(provider) && !optional){
          found={reason:'required injection '+literal(token.arguments[0],token)+' is @'+provider+'-only',node:param}
          break
        }
        continue
      }
      const type=checker.getNonNullableType(checker.getTypeAtLocation(param))
      const target=type.symbol?.valueDeclaration
      if(!target||!ts.isClassDeclaration(target)||!serviceClass(target))continue
      const provider=realmOf?.(target)
      if(opposite(provider)){
        if(!optional){
          found={reason:'required dependency '+(target.name?.text??'<anonymous>')+' is @'+provider+'-only',node:param}
          break
        }
        continue
      }
      if(classes.has(target) && analyzeSkip(target,stack) && !optional){
        found={reason:'required dependency '+(target.name?.text??'<anonymous>')+' is skipped in the '+realm+
          ' bundle ('+skipped.get(target)!.reason+')',node:param}
        break
      }
    }
    stack.delete(c)
    if(found)markSkipped(c,found.reason,found.node)
    return skipped.has(c)
  }
  for(const c of classes.keys())analyzeSkip(c)
  function instantiate(c:ts.ClassDeclaration):string|undefined{
    if(done.has(c))return done.get(c)!
    if(skipped.has(c))return undefined
    if(visiting.has(c))fail(c,'DI cycle at '+c.name?.text)
    visiting.add(c)
    if(!c.name||!c.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)||c.modifiers.some(m=>m.kind===ts.SyntaxKind.DefaultKeyword||m.kind===ts.SyntaxKind.AbstractKeyword))
      fail(c,'Registered classes require a concrete named export')
    const ctor=constructorOf(c)
    const args:string[]=[]
    const injections:{requirement:string,optional:boolean}[]=[]
    let skip:{reason:string,node:ts.Node}|undefined
    for(const param of ctor?.parameters??[]){
      const ds=classDec(param), optional=ds.has('Optional'),token=ds.get('Inject')
      if(optional&&!param.questionToken&&!checker.isTypeAssignableTo(checker.getUndefinedType(),checker.getTypeAtLocation(param)))fail(param,'Optional injections must permit undefined')
      if(token){
        const provider=injectRealm(token)
        if(opposite(provider)){
          if(optional){args.push('nil');continue}
          skip={reason:'required injection '+literal(token.arguments[0],token)+' is @'+provider+'-only',node:param}
          break
        }
        const key=literal(token.arguments[0],token)
        const range=predicate(token.arguments[1])
        // Only required injections are startup gates. Optional injections are
        // still deferred for the tick and get separate metadata so the runtime
        // can wait for an expected pending provider before resolving to nil.
        const requirement='{token='+key+', range='+JSON.stringify(range.text)+', predicate='+range.code+'}'
        injections.push({requirement,optional})
        args.push('inject('+key+','+range.code+','+optional+')')
        continue
      }
      const type=checker.getNonNullableType(checker.getTypeAtLocation(param))
      const target=type.symbol?.valueDeclaration
      if(target&&ts.isClassDeclaration(target)&&serviceClass(target)){
        if(classes.has(target)){
          const instantiated=instantiate(target)
          if(instantiated){args.push(instantiated);continue}
          if(optional){args.push('nil');continue}
          skip={reason:'required dependency '+(target.name?.text??'<anonymous>')+' is skipped in the '+realm+' bundle',node:param}
          break
        }
        const provider=realmOf?.(target)
        if(opposite(provider)){
          if(optional){args.push('nil');continue}
          skip={reason:'required dependency '+(target.name?.text??'<anonymous>')+' is @'+provider+'-only',node:param}
          break
        }
      }
      if(optional){args.push('nil');continue}
      fail(param,'Missing @Service for '+checker.typeToString(type)+'; import a value or use @Inject')
    }
    if(skip){
      if(!skipped.has(c))markSkipped(c,skip.reason,skip.node)
      visiting.delete(c)
      return undefined
    }
    const id='c'+done.size
    done.set(c,id)
    for(const injection of injections){
      if(injection.optional){
        if(!seenOptionals.has(injection.requirement)){
          seenOptionals.add(injection.requirement)
          optionals.push(injection.requirement)
        }
      }else if(!seenRequirements.has(injection.requirement)){
        seenRequirements.add(injection.requirement)
        requirements.push(injection.requirement)
      }
    }
    if(injections.length)deferred=true
    entry.push('export { '+c.name.text+' as '+id+' } from "./'+classes.get(c)+'"')
    code.push('local '+id+' = construct(exports.'+id+(args.length?', '+args.join(', '):'')+')')
    for(const m of c.members){
      if(!active(m)||!ts.isMethodDeclaration(m))continue
      const ds=classDec(m)
      for(const kind of ['Hook','Command']){
        const call=ds.get(kind)
        if(!call)continue
        if(!ts.isIdentifier(m.name)||m.modifiers?.some(x=>x.kind===ts.SyntaxKind.StaticKeyword))fail(m,'Expected named instance method')
        const name=literal(call.arguments[0],call)
        const key=JSON.stringify(m.name.text)
        const signature=checker.getSignatureFromDeclaration(m)
        const multi=kind==='Hook'&&signature?hookMultiReturn(signature.getReturnType()):undefined
        const cb=multi
          ? 'function(...) local result = '+id+'['+key+']('+id+', ...); if result == nil then return end; '+
            'return unpack(result, 1, '+(multi.arity??'result.__forgeMultiReturn')+') end'
          : 'function(...) return '+id+'['+key+']('+id+', ...) end'
        code.push(kind==='Hook'?'listen('+name+', "'+id+'/'+m.name.text+'", '+cb+')':'command('+name+', '+cb+')')
      }
    }
    code.push('if '+id+'.onStop then __forgeCleanup(function() '+id+':onStop() end) end',
      'if '+id+'.onStart then '+id+':onStart() end')
    const info=classDec(c).get('Service')?.arguments[0]
    if(info){
      if(!ts.isObjectLiteralExpression(info))fail(info,'Expected inline service metadata')
      const field=(k:string)=>info.properties.find((x):x is ts.PropertyAssignment=>ts.isPropertyAssignment(x)&&x.name.getText()===k)?.initializer
      const v=field('version')
      const sem=v&&ts.isStringLiteral(v)?semver.parse(v.text):null
      if(!sem||sem.prerelease.length)fail(info,'Expected stable SemVer')
      const key=literal(field('provide'),info)
      if(!seenProvided.has(key)){
        seenProvided.add(key)
        provided.push(key)
      }
      code.push('publish('+key+', {'+[sem.major,sem.minor,sem.patch].join(',')+'}, '+id+')')
    }
    return id
  }
  const entities=options.entities
  if(entities&&entities.size){
    // The engine creates real entities/weapons; Forge only builds the template
    // table. Field initializers run once for the template here, and the engine
    // deep-copies table fields per instance. Methods are copied from the class
    // prototype chain; TSTL internals are skipped. Registration is persistent:
    // there is no unregister API, and re-including the addon re-registers.
    code.push(`local function __forgeEntityRegister(cls, name, base, kindType, kind)
    local t = {}
    local proto = cls.prototype
    local obj = setmetatable({}, proto)
    if proto.____constructor then obj:____constructor() end
    for k, v in pairs(obj) do
        if type(k) == "string" then t[k] = v end
    end
    local seen = {}
    local node = proto
    while node do
        for k, v in pairs(node) do
            if not seen[k] then
                seen[k] = true
                if type(k) == "string" and type(v) == "function"
                    and k ~= "constructor" and k ~= "__index" and k ~= "__newindex"
                    and k ~= "__tostring" and string.sub(k, 1, 4) ~= "____" then
                    t[k] = v
                end
            end
        end
        node = getmetatable(node)
    end
    t.Base = base
    if kind == "sent" then t.Type = kindType end
    if kind == "sent" then
        scripted_ents.Register(t, name)
    else
        weapons.Register(t, name)
    end
end`)
    let entityIndex=0
    for(const [c, meta] of entities){
      const id='e'+(entityIndex++)
      if(!c.name)fail(c,'SENT/SWEP classes require a named export')
      entry.push('export { '+c.name.text+' as '+id+' } from "./'+meta.moduleId+'"')
      const name=JSON.stringify(meta.name), base=JSON.stringify(meta.base)
      const type=meta.type?JSON.stringify(meta.type):'nil', kind=JSON.stringify(meta.kind)
      // A template constructor error is reported with the class name and must
      // not stop other entities or the rest of the addon from registering.
      code.push('do local ok, err = pcall(__forgeEntityRegister, exports.'+id+', '+name+', '+base+', '+type+', '+kind+'); '+
        'if not ok then report('+JSON.stringify((meta.kind==='sent'?'SENT ':'SWEP ')+meta.name+' failed to register: ')+' .. tostring(err)) end end')
    }
  }
  for(const c of classes.keys())instantiate(c)
  return {
    entry:entry.join('\n'),
    init:code.join('\n'),
    deferred,
    requirements:'{'+requirements.join(', ')+'}',
    provides:'{'+provided.join(', ')+'}',
    optionals:'{'+optionals.join(', ')+'}',
  }
}
