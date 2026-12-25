import { Addon, Client, Hook, Server, type CTakeDamageInfo, type Entity, type Player } from "@forge/core";

@Addon({ name: "hook-showcase" })
export class HookShowcase {
  @Server()
  @Hook("PlayerSay")
  onChat(player: Player, text: string, teamChat: boolean): string | undefined {
    if (!teamChat && text === "!ping") {
      player.chat("pong");
      return "";
    }
  }

  @Server()
  @Hook("EntityTakeDamage")
  onDamage(target: Entity, info: CTakeDamageInfo): boolean | undefined {
    if (info.IsExplosionDamage()) {
      info.ScaleDamage(0.5);
    }
    return undefined;
  }

  @Server()
  @Hook("PlayerLoadout")
  loadout(player: Player): boolean {
    player.Give("weapon_crowbar");
    player.Give("weapon_pistol");
    return true;
  }

  @Client()
  @Hook("HUDShouldDraw")
  hud(name: string): boolean | undefined {
    return name === "CHudCrosshair" ? false : undefined;
  }
}
