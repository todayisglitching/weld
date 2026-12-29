import type ts from "typescript"
import { fail } from "./realms.ts"
import type { RegistrationOptions, RegistrationOutput } from "./registration.ts"
export function uiRegistration(options: RegistrationOptions, { entry, code }: RegistrationOutput) {
  const ui = options.ui
  // Drawing runtime pieces needed by generated HUD code. Imports are added to
  // main.ts only for the exports actually used, and drawing is staged only
  // when at least one UI class asks for it.
  let needsUi = false,
    needsFonts = false,
    needsReset = false,
    needsSurface = false
  const uiResize: string[] = []
  const surfaces = options.surfaces
  if (surfaces && surfaces.size) {
    needsUi = true
    needsSurface = true
    code.push(`local function __weldSurfaceInstance(cls)
    local self = setmetatable({}, cls.prototype)
    if self.____constructor then self:____constructor() end
    return self
end`)
    let surfaceIndex = 0
    for (const [c, meta] of surfaces) {
      const idx = surfaceIndex++
      const id = "s" + idx
      if (!c.name) fail(c, "@Surface3D classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      code.push("local " + id + " = __weldSurfaceInstance(exports." + id + ")")
      if (meta.fonts.length) {
        needsFonts = true
        needsReset = true
        code.push(
          [
            "local function __weld_surface_fonts_" + idx + "(self)",
            ...meta.fonts.map(
              (font) =>
                "  self[" +
                JSON.stringify(font.property) +
                "] = exports.__weldFonts.get(" +
                JSON.stringify(font.family) +
                ", exports.__weldPx(" +
                String(font.size) +
                "), " +
                String(font.weight) +
                ")",
            ),
            "end",
          ].join("\n"),
        )
        code.push("__weld_surface_fonts_" + idx + "(" + id + ")")
        uiResize.push("__weld_surface_fonts_" + idx + "(" + id + ")")
      }
      const event = meta.translucent ? "PostDrawTranslucentRenderables" : "PostDrawOpaqueRenderables"
      const scale = String(meta.width / meta.pixels[0])
      const maxSq = String(meta.maxDistance * meta.maxDistance)
      const lines: string[] = []
      lines.push('listen("' + event + '", "' + id + '/surface", function(bDrawingDepth, bDrawingSkybox)')
      lines.push("  if bDrawingDepth or bDrawingSkybox then return end")
      lines.push("  local pos = " + id + ":origin()")
      lines.push("  if pos == nil then return end")
      lines.push("  local eye = EyePos()")
      lines.push("  if pos:DistToSqr(eye) > " + maxSq + " then return end")
      if (meta.face === "world") {
        lines.push("  local ang = " + id + ":angles()")
      } else {
        lines.push("  local ang = (pos - eye):GetNormalized():Angle()")
        lines.push("  ang.p = 0")
        lines.push("  ang:RotateAroundAxis(ang:Up(), -90)")
        lines.push("  ang:RotateAroundAxis(ang:Forward(), 90)")
      }
      lines.push("  cam.Start3D2D(pos, ang, " + scale + ")")
      if (meta.ignoreZ) lines.push("  cam.IgnoreZ(true)")
      lines.push(
        "  exports.__weldBeginSurfaceUi(" + String(meta.pixels[0]) + ", " + String(meta.pixels[1]) + ")",
      )
      // Always unwind the shared drawing state before propagating a paint error.
      lines.push("  local ok, err = pcall(" + id + ".paint, " + id + ", exports.__weldUi)")
      lines.push("  exports.__weldEndSurfaceUi()")
      if (meta.ignoreZ) lines.push("  cam.IgnoreZ(false)")
      lines.push("  cam.End3D2D()")
      lines.push("  if not ok then error(err, 0) end")
      lines.push("end)")
      code.push(lines.join("\n"))
    }
  }
  const panels = options.panels
  if (panels && panels.size) {
    code.push(`local function __weldPanelRegister(cls, className, base, instances, assignFonts)
    local t = {}
    local proto = cls.prototype
    local lifecycle = { init = "Init", paint = "Paint", paintOver = "PaintOver", layout = "PerformLayout", think = "Think", onRemove = "OnRemove" }
    local seen = {}
    local userInit
    for k, v in pairs(proto) do
        if type(k) == "string" and type(v) == "function" then
            if k ~= "____constructor" and string.sub(k, 1, 4) ~= "____" and k ~= "constructor" and k ~= "__index" and k ~= "__newindex" then
                local name = lifecycle[k] or k
                if k == "init" then userInit = v else t[name] = v end
                seen[k] = true
                seen[name] = true
            end
        end
    end
    local node = getmetatable(proto)
    while node do
        for k, v in pairs(node) do
            if type(k) == "string" and type(v) == "function" and not seen[k]
                and not lifecycle[k] and k ~= "____constructor" and k ~= "constructor"
                and k ~= "__index" and k ~= "__newindex" and string.sub(k, 1, 4) ~= "____" then
                t[k] = v
                seen[k] = true
            end
        end
        node = getmetatable(node)
    end
    local baseTable = vgui.GetControlTable(base)
    if not baseTable then
        local bc = rawget(_G, "baseclass")
        if bc and bc.Get then baseTable = bc.Get(base) end
    end
    t.BaseClass = baseTable
    t.Init = function(self)
        if proto.____constructor then proto.____constructor(self) end
        self.BaseClass = baseTable
        if instances then instances[self] = true end
        if assignFonts then assignFonts(self) end
        if userInit then userInit(self) end
    end
    cls.__weldPanelName = className
    vgui.Register(className, t, base)
end`)
    let panelIndex = 0
    const panelRefresh: string[] = []
    for (const [c, meta] of panels) {
      const idx = panelIndex++
      const id = "p" + idx
      if (!c.name) fail(c, "@Panel classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      let instancesExpr = "nil",
        fontsExpr = "nil"
      if (meta.fonts.length) {
        needsFonts = true
        needsReset = true
        const instances = "__weld_panel_instances_" + idx
        code.push("local " + instances + ' = setmetatable({}, { __mode = "k" })')
        code.push(
          [
            "local function __weld_panel_fonts_" + idx + "(self)",
            ...meta.fonts.map(
              (font) =>
                "  self[" +
                JSON.stringify(font.property) +
                "] = exports.__weldFonts.get(" +
                JSON.stringify(font.family) +
                ", exports.__weldPx(" +
                String(font.size) +
                "), " +
                String(font.weight) +
                ")",
            ),
            "end",
          ].join("\n"),
        )
        instancesExpr = instances
        fontsExpr = "__weld_panel_fonts_" + idx
        panelRefresh.push(
          "for self in pairs(" +
            instances +
            ") do if IsValid(self) then __weld_panel_fonts_" +
            idx +
            "(self) end end",
        )
      }
      const className = '__weldId .. "." .. ' + JSON.stringify(c.name.text)
      code.push(
        "do local ok, err = pcall(__weldPanelRegister, exports." +
          id +
          ", " +
          className +
          ", " +
          JSON.stringify(meta.base) +
          ", " +
          instancesExpr +
          ", " +
          fontsExpr +
          "); " +
          "if not ok then report(" +
          JSON.stringify("Panel " + c.name.text + " failed to register: ") +
          " .. tostring(err)) end end",
      )
    }
    if (panelRefresh.length) {
      code.push(
        'listen("OnScreenSizeChanged", "__weld_ui_panels", function() exports.__weldResetUi(); ' +
          panelRefresh.join("; ") +
          " end)",
      )
    }
  }

  function registerHud(c: ts.ClassDeclaration, id: string) {
    const uiMeta = ui?.get(c)
    if (uiMeta) {
      for (const spec of uiMeta.hudPaint) {
        needsUi = true
        needsReset = true
        const key = JSON.stringify(spec.method)
        const alive = spec.alive ? "if not IsValid(me) or not me:Alive() then return end; " : ""
        code.push(
          "listen(" +
            JSON.stringify(spec.event) +
            ", " +
            JSON.stringify(id + "/" + spec.method) +
            ", function() local me = LocalPlayer(); " +
            alive +
            "exports.__weldResetUi(); " +
            id +
            "[" +
            key +
            "](" +
            id +
            ", me, exports.__weldUi) end)",
        )
      }
      if (uiMeta.fonts.length) {
        needsFonts = true
        needsReset = true
        for (const font of uiMeta.fonts) {
          const assignment =
            id +
            "[" +
            JSON.stringify(font.property) +
            "] = exports.__weldFonts.get(" +
            JSON.stringify(font.family) +
            ", exports.__weldPx(" +
            String(font.size) +
            "), " +
            String(font.weight) +
            ")"
          code.push(assignment)
          uiResize.push(assignment)
        }
      }
      if (uiMeta.hideHud.length) {
        const names = uiMeta.hideHud.map((n) => "name == " + JSON.stringify(n)).join(" or ")
        code.push(
          'listen("HUDShouldDraw", ' +
            JSON.stringify(id + "/hidehud") +
            ", function(name) if " +
            names +
            " then local me = LocalPlayer(); if IsValid(me) and me:Alive() then return false end end end)",
        )
      }
    }
  }
  function finish() {
    if (needsReset) {
      const refresh = uiResize.length
        ? "exports.__weldResetUi(); " + uiResize.join("; ")
        : "exports.__weldResetUi()"
      code.push('listen("OnScreenSizeChanged", "__weld_ui", function() ' + refresh + " end)")
    }
    if (needsUi || needsFonts) {
      if (!options.sdkModule) throw Error("Internal compiler error: UI code requires the drawing SDK module")
      const bindings: { from: string; as: string }[] = []
      if (needsUi) bindings.push({ from: "Ui", as: "__weldUi" })
      if (needsReset) bindings.push({ from: "resetUi", as: "__weldResetUi" })
      if (needsFonts) {
        bindings.push({ from: "Fonts", as: "__weldFonts" })
        bindings.push({ from: "px", as: "__weldPx" })
      }
      if (needsSurface) {
        bindings.push({ from: "beginSurfaceUi", as: "__weldBeginSurfaceUi" })
        bindings.push({ from: "endSurfaceUi", as: "__weldEndSurfaceUi" })
      }
      if (bindings.length) {
        const moduleId = options.sdkModule("drawing")
        // Re-export the bindings so the generated init code (outside the TSTL
        // bundle) can reach them through the main module's exports table. A
        // plain import would be elided by TypeScriptToLua as unused.
        entry.unshift(
          "export { " + bindings.map((b) => b.as).join(", ") + " }",
          "import { " +
            bindings.map((b) => b.from + " as " + b.as).join(", ") +
            ' } from "./' +
            moduleId +
            '"',
        )
      }
    }
  }
  return { registerHud, finish }
}
