import { Gamemode, Service, GameMethod, type GameBase, Hook, Server, Timers, Logger, type Entity, type Player } from "@weld/core"
import { Config } from "@weld/config"
import { Database } from "@weld/store"
import { Action, Actions, capacity, Code, emptyProfile, Open, prices, type Profile, type Request, type Reply, Update } from "./protocol"
import { createStatements, deleteItem, insertItem, replaceItem, updateCharacter } from "./schema"

interface Meta { name:string, role:number, wallet:number, revision:number }
interface Item { slot:number,item:number }
const settings = {startingWallet:Config.number(500,0,65535,true),courierSalary:Config.number(60,0,1000,true),
    payPeriod:Config.number(60,10,3600,true),policeForAdmins:Config.bool(true)}
function ownerOf(ply:Player):string|undefined {
    if(!IsValid(ply)||!ply.IsFullyAuthenticated()||ply.IsBot())return
    const id=ply.SteamID64()
    return id!==""&&id!=="0"?id:undefined
}
function validName(name:string){return name.length>=2&&name.length<=32&&name.trim()===name&&!string.match(name,"[%c]")&&name.trim().length>=2}
function door(ent:Entity){if(!IsValid(ent))return false;const name=ent.GetClass();return name==="prop_door_rotating"||name==="func_door"||name==="func_door_rotating"}

@Server()
@Service({provide:"weld.reference-rp.profile",version:"0.1.0"})
export class Characters {
    private db=new Database("weld_reference_rp")
    private config=Config.read("weld/reference_rp.json",settings)
    private due:Record<string,number>={}
    private cursor=0
    private locked=new WeakMap<Entity,boolean>()
    onStart(){
        this.db.migrate([{version:1,up:db=>{for(const sql of createStatements)db.exec(sql)}}])
        Timers.create("rp_payroll",1,0,()=>this.payroll())
    }
    private load(owner:string):Profile {
        const row=this.db.one<Meta>("SELECT name,role,wallet,revision FROM weld_rp_characters WHERE owner=?",[owner])
        if(!row)return emptyProfile()
        if(!validName(row.name)||!Number.isInteger(row.role)||row.role<0||row.role>2||!Number.isInteger(row.wallet)||row.wallet<0||row.wallet>65535||!Number.isInteger(row.revision)||row.revision<0||row.revision>4294967295)throw Error("Invalid character row")
        const slots=emptyProfile().slots
        for(const item of this.db.all<Item>("SELECT slot,item FROM weld_rp_items WHERE owner=? ORDER BY slot",[owner])){
            if(!Number.isInteger(item.slot)||item.slot<0||item.slot>=capacity||!Number.isInteger(item.item)||item.item<1||item.item>=prices.length)throw Error("Invalid item row")
            slots[item.slot]=item.item
        }
        return {...row,exists:true,slots}
    }
    /** Immutable-by-copy plugin query; does not expose database handles or mutations. */
    lookup(ply:Player):Profile|undefined { const owner=ownerOf(ply);if(!owner)return;return this.load(owner) }
    private change(owner:string,p:Profile,role:number,wallet:number,mutate?:(this:void)=>void){
        this.db.transaction(db=>{
            db.exec(updateCharacter,[role,wallet,(p.revision+1)%4294967296,owner,p.revision])
            if(db.one<{n:number}>("SELECT changes() AS n")?.n!==1)throw Error("Character revision changed")
            mutate?.()
        })
        return this.load(owner)
    }
    private police(ply:Player,p:Profile){return p.role===2&&this.config.policeForAdmins&&ply.IsAdmin()}
    private setLock(ply:Player,p:Profile,lock:boolean):boolean{
        if(!this.police(ply,p))return false
        const trace=ply.GetEyeTrace(),ent=trace.Entity
        if(!trace.Hit||!door(ent)||ply.GetShootPos().Distance(trace.HitPos)>120)return false
        // Explicit desired state, not toggle: a replay cannot invert a lock.
        ent.Fire(lock?"Lock":"Unlock","",0,ply,ply)
        this.locked.set(ent,lock)
        return true
    }
    isLocked(ent:Entity){return this.locked.get(ent)===true}
    disconnect(ply:Player){const id=ply.SteamID64();delete this.due[id]}
    request(ply:Player,r:Request):Reply {
        const no=emptyProfile(),owner=ownerOf(ply)
        if(!owner)return {code:Code.Auth,profile:no}
        try{
            let p=this.load(owner)
            const result=(code:number):Reply=>({code,profile:p})
            if(r.action===Action.Sync)return result(Code.Ok)
            if(r.action===Action.Create){
                if(p.exists||r.revision!==0||!validName(r.name))return result(Code.Invalid)
                this.db.transaction(db=>db.exec("INSERT INTO weld_rp_characters(owner,name,role,wallet,revision) VALUES(?,?,0,?,0)",[owner,r.name,this.config.startingWallet]))
                p=this.load(owner);this.due[owner]=SysTime()+this.config.payPeriod
                return result(Code.Ok)
            }
            if(!p.exists)return result(Code.Character)
            if(r.revision!==p.revision)return result(Code.Stale)
            if(!ply.Alive())return result(Code.Denied)
            if(r.action===Action.Role){
                if(r.role>2||r.role===p.role)return result(Code.Invalid)
                if(r.role===2&&(!this.config.policeForAdmins||!ply.IsAdmin()))return result(Code.Denied)
                p=this.change(owner,p,r.role,p.wallet);this.due[owner]=SysTime()+this.config.payPeriod
            }else if(r.action===Action.Buy){
                if(r.item<1||r.item>=prices.length||r.to>=capacity||p.slots[r.to]!==0)return result(Code.Invalid)
                if(p.wallet<prices[r.item])return result(Code.Funds)
                p=this.change(owner,p,p.role,p.wallet-prices[r.item],()=>this.db.exec(insertItem,[owner,r.to,r.item]))
            }else if(r.action===Action.Move){
                if(r.from>=capacity||r.to>=capacity||r.from===r.to||p.slots[r.from]===0)return result(Code.Invalid)
                const a=p.slots[r.from],b=p.slots[r.to]
                p=this.change(owner,p,p.role,p.wallet,()=>{
                    if(b===0)this.db.exec(deleteItem,[owner,r.from]);else this.db.exec(replaceItem,[owner,r.from,b])
                    this.db.exec(replaceItem,[owner,r.to,a])
                })
            }else if(r.action===Action.Lock||r.action===Action.Unlock){
                if(!this.setLock(ply,p,r.action===Action.Lock))return result(Code.Denied)
            }else return result(Code.Invalid)
            return result(Code.Ok)
        }catch(error){Logger.error("RP storage: "+tostring(error));return {code:Code.Storage,profile:no}}
    }
    private payroll(){
        const players=player.GetHumans(),now=SysTime();if(players.length===0){this.cursor=0;return}
        let budget=8
        for(let step=0;step<players.length;step++){
            const index=(this.cursor+step)%players.length,ply=players[index],owner=ownerOf(ply)
            if(!owner)continue
            if(this.due[owner]===undefined){this.due[owner]=now+this.config.payPeriod;continue}
            if(now<this.due[owner])continue
            this.due[owner]=now+this.config.payPeriod
            try{
                let p=this.load(owner)
                if(p.exists&&p.role===1&&ply.Alive()&&p.wallet<65535&&this.config.courierSalary>0){
                    p=this.change(owner,p,p.role,Math.min(65535,p.wallet+this.config.courierSalary))
                    Update.sendToClient(ply,{profile:p})
                }
            }catch(error){Logger.error("RP payroll: "+tostring(error))}
            if(--budget===0){this.cursor=(index+1)%players.length;return}
        }
        this.cursor=(this.cursor+1)%players.length
    }
}

@Server()
@Gamemode({name:"Reference RP"})
export class Game {
    constructor(private characters:Characters){}
    onStart(){Actions.handle((ply,request)=>this.characters.request(ply,request));Logger.info("Reference RP ready")}
    @GameMethod("PlayerLoadout") loadout(_base:GameBase<"PlayerLoadout">,ply:Player){ply.StripWeapons();return true}
    @GameMethod("PlayerUse") use(base:GameBase<"PlayerUse">,ply:Player,ent:Entity){if(this.characters.isLocked(ent))return false;return base(ply,ent)}
    @GameMethod("PlayerNoClip") noclip(base:GameBase<"PlayerNoClip">,ply:Player,desired:boolean){if(desired&&!ply.IsAdmin())return false;return base(ply,desired)}
    @Hook("ShowSpare2") menu(ply:Player){Open.sendToClient(ply,{show:true})}
    @Hook("PlayerDisconnected") disconnect(ply:Player){this.characters.disconnect(ply)}
}
