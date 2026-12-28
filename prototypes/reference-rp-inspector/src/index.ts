import { Addon, Command, Inject, Server, type Player } from "@weld/core"
interface Profile {exists:boolean,name:string,role:number,wallet:number,revision:number,slots:number[]}
interface Reader {lookup(ply:Player):Profile|undefined}
@Server()
@Addon({name:"Reference RP inspector"})
export class Inspector{
    constructor(@Inject("weld.reference-rp.profile","^0.1.0") private reader:Reader){}
    @Command("weld_rp_profile")
    profile(ply:Player){
        if(!IsValid(ply))return
        const data=this.reader.lookup(ply)
        ply.chat(data?.exists?data.name+" · wallet "+data.wallet+" · revision "+data.revision:"No character")
    }
}
