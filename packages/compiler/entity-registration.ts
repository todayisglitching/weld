import { fail } from "./realms.ts"
import type { RegistrationOptions, RegistrationOutput } from "./registration.ts"

export function registerEntities(options: RegistrationOptions, { entry, code }: RegistrationOutput) {
  const entities = options.entities
  if (entities && entities.size) {
    // The engine creates real entities/weapons; Weld only builds the template
    // table. Field initializers run once for the template here, and the engine
    // deep-copies table fields per instance. Methods are copied from the class
    // prototype chain; TSTL internals are skipped. Registration is persistent:
    // there is no unregister API, and re-including the addon re-registers.
    code.push(`local function __weldEntityRegister(cls, name, base, kindType, kind)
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
    let entityIndex = 0
    for (const [c, meta] of entities) {
      const id = "e" + entityIndex++
      if (!c.name) fail(c, "SENT/SWEP classes require a named export")
      entry.push("export { " + c.name.text + " as " + id + ' } from "./' + meta.moduleId + '"')
      const name = JSON.stringify(meta.name),
        base = JSON.stringify(meta.base)
      const type = meta.type ? JSON.stringify(meta.type) : "nil",
        kind = JSON.stringify(meta.kind)
      // A template constructor error is reported with the class name and must
      // not stop other entities or the rest of the addon from registering.
      code.push(
        "do local ok, err = pcall(__weldEntityRegister, exports." +
          id +
          ", " +
          name +
          ", " +
          base +
          ", " +
          type +
          ", " +
          kind +
          "); " +
          "if not ok then report(" +
          JSON.stringify((meta.kind === "sent" ? "SENT " : "SWEP ") + meta.name + " failed to register: ") +
          " .. tostring(err)) end end",
      )
    }
  }
}
