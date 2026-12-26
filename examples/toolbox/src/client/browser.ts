import { Client, Command, Addon, type DFrame } from "@weld/core"
import { CATALOG, type CatalogItem } from "../shared/catalog"
import { t, type Language } from "../shared/locale"
import { Buy } from "../shared/protocol"

export function matches(item: CatalogItem, query: string): boolean {
    if (query === "") return true
    const q = query.toLowerCase()
    return item.name.toLowerCase().includes(q) || item.category === q
}

@Client()
@Addon({ name: "toolbox browser" })
export class Browser {
    private frame: DFrame | undefined
    private language: Language = "en"

    @Command("toolbox_open")
    open(_player: unknown, _cmd: string, args: string[]) {
        const query = args[0] ?? ""
        if (this.frame !== undefined && this.frame.IsValid()) this.frame.Remove()
        const frame = vgui.Create("DFrame")
        frame.SetTitle(t(this.language, "ui.label.000"))
        frame.SetSize(420, 120)
        frame.Center()
        frame.MakePopup()
        this.frame = frame
        const found = CATALOG.filter(item => matches(item, query))
        print("toolbox: " + found.length + " items match '" + query + "'")
        if (found.length > 0) Buy.sendToServer({ index: CATALOG.indexOf(found[0]) })
    }

    @Command("toolbox_lang")
    lang(_player: unknown, _cmd: string, args: string[]) {
        this.language = args[0] === "ru" ? "ru" : "en"
    }
}
