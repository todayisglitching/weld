import { Addon, Command, Server, type Player } from "@weld/core"
import { MySQL, type ConnectionOptions } from "weld-mysqloo"

@Server()
@Addon({ name: "MySQLOO probe" })
export class Probe {
  private busy = false

  @Command("weld_mysql_probe")
  probe(ply: Player) {
    if (IsValid(ply) || this.busy) return
    const text = file.Read("weld/mysql.json", "DATA")
    const config = text && util.JSONToTable<ConnectionOptions>(text)
    if (!config) {
      print("[MySQL] Check garrysmod/data/weld/mysql.json")
      return
    }
    const db = new MySQL(config)
    this.busy = true
    db.query<{ marker: string }>("SELECT ? AS marker", ["weld"], (result) => {
      this.busy = false
      db.close()
      if (!result.ok) print("[MySQL] " + result.code)
      else print(result.rows[0]?.marker === "weld" ? "[MySQL] OK" : "[MySQL] Unexpected reply")
    })
  }
}
