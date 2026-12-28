import { Addon, Client, Command, Hook } from "@weld/core"
import { Font, type FontId } from "@weld/drawing"
import { Locale } from "@weld/i18n"
import { DButton,DFrame,DLabel,DTextEntry,Panel,Ui,createTheme,dp,layoutGrid,layoutRow,styleButton,styleInput } from "@weld/ui"
import { Action, Actions, capacity, Code, emptyProfile, Open, prices, type Profile, type Request, Update } from "./protocol"

const lang=CreateClientConVar("weld_rp_language","en",true,false)
const locale=new Locale("en",{
  title:"Reference RP",name:"Character name",create:"Create character",refresh:"Refresh",status:"{name} · {role} · ${wallet}",
  civilian:"Citizen",courier:"Courier",officer:"Officer",water:"Water",box:"Parcel",tools:"Tools",empty:"Empty",
  lock:"Lock aimed door",unlock:"Unlock aimed door",ready:"Ready",auth:"Waiting for Steam authentication",character:"Create a character first",
  stale:"Profile changed; try again",invalid:"Invalid action",denied:"Action denied",funds:"Not enough money",storage:"Storage unavailable",
  waiting:"Waiting for server…",transport:"No confirmed result. Refresh before retrying.",hint:"Select one occupied slot, then a destination."
},{ru:{title:"Пример RP",name:"Имя персонажа",create:"Создать персонажа",refresh:"Обновить",status:"{name} · {role} · ${wallet}",
  civilian:"Гражданин",courier:"Курьер",officer:"Полицейский",water:"Вода",box:"Посылка",tools:"Инструменты",empty:"Пусто",
  lock:"Закрыть дверь",unlock:"Открыть дверь",ready:"Готово",auth:"Ожидается авторизация Steam",character:"Сначала создайте персонажа",
  stale:"Профиль изменился; повторите действие",invalid:"Некорректное действие",denied:"Нет доступа",funds:"Недостаточно денег",
  storage:"Хранилище недоступно",waiting:"Ожидание сервера…",transport:"Нет подтверждения. Сначала обновите профиль.",hint:"Выберите занятый слот, затем место назначения."}})
const roles=["civilian","courier","officer"] as const
const items=["empty","water","box","tools"] as const
const statuses=["ready","auth","character","stale","invalid","denied","funds","storage"] as const
const theme=createTheme()
type Send=(action:number,fields?:Partial<Request>)=>void
type Phrase=Parameters<typeof locale.text>[1]
const t=(key:Phrase)=>locale.text(lang.GetString(),key)
function summary(p:Profile){return p.exists?locale.text(lang.GetString(),"status",{name:p.name,role:t(roles[p.role]),wallet:p.wallet}):t("character")}

@Client()
@Panel("DFrame")
export class ProfileWindow extends DFrame{
  private entry!:DTextEntry
  private create!:DButton
  private refresh!:DButton
  private titleLabel!:DLabel
  private note!:DLabel
  private roleButtons:DButton[]=[]
  private buyButtons:DButton[]=[]
  private doors:DButton[]=[]
  private slots:DButton[]=[]
  private send?:Send
  private p:Profile=emptyProfile()
  private pending=false
  private selected=-1
  init(){
    this.title=t("title");this.deleteOnClose=true;this.draggable=true;this.screenLock=true
    this.titleLabel=this.add(DLabel,{text:t("character"),font:"DermaDefaultBold"})
    this.note=this.add(DLabel,{text:t("ready")})
    this.entry=this.add(DTextEntry,{placeholderText:t("name"),onEnter:()=>this.newCharacter()})
    styleInput(this.entry,theme)
    const button=(label:string,click:()=>void)=>{const b=this.add(DButton,{text:label,onClick:()=>click()});styleButton(b,theme);return b}
    this.create=button(t("create"),()=>this.newCharacter())
    this.refresh=button(t("refresh"),()=>this.send?.(Action.Sync))
    for(let i=0;i<roles.length;i++)this.roleButtons.push(button(t(roles[i]),()=>this.send?.(Action.Role,{role:i})))
    for(let i=1;i<items.length;i++)this.buyButtons.push(button(t(items[i])+" · $"+prices[i],()=>{
      const slot=this.p.slots.indexOf(0);if(slot>=0)this.send?.(Action.Buy,{item:i,to:slot})
    }))
    this.doors=[button(t("lock"),()=>this.send?.(Action.Lock)),button(t("unlock"),()=>this.send?.(Action.Unlock))]
    for(let i=0;i<capacity;i++){
      const b=button(String(i+1),()=>this.click(i));this.slots.push(b)
      b.SetTabPosition(i+20)
    }
    this.resize();this.render(this.p,t("ready"),false)
  }
  bind(send:Send){this.send=send;this.MakePopup();if(!this.p.exists)this.entry.RequestFocus()}
  private newCharacter(){this.send?.(Action.Create,{name:this.entry.GetText()})}
  private click(i:number){
    if(this.pending)return
    if(this.selected>=0){const from=this.selected;this.selected=-1
      if(from!==i)this.send?.(Action.Move,{from,to:i});else this.render(this.p,t("hint"),false)
    }else if(this.p.slots[i]!==0){this.selected=i;this.render(this.p,t("hint"),false)}
  }
  render(p:Profile,note:string,pending:boolean){
    if(this.p.revision!==p.revision)this.selected=-1
    this.p=p;this.pending=pending
    this.titleLabel.SetText(summary(p));this.note.SetText(note)
    this.create.SetVisible(!p.exists);this.entry.SetVisible(!p.exists)
    this.create.SetEnabled(!pending);this.entry.SetEditable(!pending);this.refresh.SetEnabled(!pending)
    for(let i=0;i<roles.length;i++){const b=this.roleButtons[i];b.SetVisible(p.exists);b.SetEnabled(!pending&&p.role!==i)}
    for(let i=0;i<this.buyButtons.length;i++){const b=this.buyButtons[i];b.SetVisible(p.exists);b.SetEnabled(!pending&&p.wallet>=prices[i+1]&&p.slots.includes(0))}
    for(const b of this.doors){b.SetVisible(p.exists&&p.role===2);b.SetEnabled(!pending)}
    for(let i=0;i<capacity;i++){
      const b=this.slots[i],n=p.slots[i]
      b.SetVisible(p.exists);b.SetEnabled(!pending)
      b.SetText((this.selected===i?"*":"")+String(i+1)+(n===0?"":" "+t(items[n])))
      b.SetTooltip(t(items[n]))
    }
  }
  resize(){this.SetSize(dp(1040),dp(870));this.center();this.InvalidateLayout()}
  layout(w:number,h:number){
    super.layout(w,h);if(!this.refresh)return
    const pad=dp(18),width=w-2*pad,gap=dp(6)
    this.titleLabel.SetPos(pad,dp(38));this.titleLabel.SetSize(width-dp(130),dp(32))
    this.refresh.SetPos(w-pad-dp(124),dp(38));this.refresh.SetSize(dp(124),dp(32))
    this.entry.SetPos(pad,dp(82));this.entry.SetSize(width-dp(200),dp(38))
    this.create.SetPos(w-pad-dp(194),dp(82));this.create.SetSize(dp(194),dp(38))
    layoutRow(this.roleButtons,width,dp(38),gap,pad,dp(82))
    layoutRow(this.buyButtons,width,dp(38),gap,pad,dp(128))
    layoutRow(this.doors,width,dp(34),gap,pad,dp(174))
    layoutGrid(this.slots,width,Math.floor((width+gap)/10)-gap,dp(49),gap,pad,dp(220))
    this.note.SetPos(pad,h-dp(44));this.note.SetSize(width,dp(30))
  }
}

@Client()
@Addon({name:"RP client"})
export class RpClient{
  @Font("Roboto",18,600) face!:FontId
  private p=emptyProfile()
  private hud=""
  private window?:ProfileWindow
  private pending=false
  private note=""
  private cancel?:(this:void)=>void
  onStart(){
    Update.onClient(data=>this.accept(data.profile))
    Open.onClient(data=>{if(data.show)this.open()})
    this.note=t("ready")
  }
  onStop(){this.cancel?.();if(this.window?.IsValid())this.window.Remove()}
  private accept(profile:Profile){ // Out-of-order payroll messages must not replace newer replies.
    const delta=(profile.revision-this.p.revision+4294967296)%4294967296
    if(this.p.exists&&(!profile.exists||delta>2147483648))return
    this.p=profile;this.hud=summary(profile);this.render()
  }
  private render(){if(this.window?.IsValid())this.window.render(this.p,this.note,this.pending)}
  private request(action:number,fields:Partial<Request>={}){
    if(this.pending)return
    this.pending=true;this.note=t("waiting");this.render()
    const r:Request={action,revision:this.p.revision,name:"",role:0,item:0,from:0,to:0,...fields}
    this.cancel=Actions.call(r,result=>{
      this.pending=false;this.cancel=undefined
      if(result.ok){const answer=result.value
        this.note=t(statuses[answer.code])
        if(answer.code!==Code.Storage&&answer.code!==Code.Auth)this.accept(answer.profile)
      }else this.note=t("transport")
      this.render()
    })
  }
  @Command("weld_rp")
  open(){
    if(!this.window?.IsValid()){
      this.window=Ui.create(ProfileWindow)
      this.window.bind((action,fields)=>this.request(action,fields))
    }else this.window.MakePopup()
    this.render();this.request(Action.Sync)
  }
  @Hook("OnScreenSizeChanged") resize(){if(this.window?.IsValid())this.window.resize()}
  @Hook("HUDPaint") paint(){if(this.hud!=="")draw.SimpleText(this.hud,this.face,dp(22),dp(22),theme.text)}
}
