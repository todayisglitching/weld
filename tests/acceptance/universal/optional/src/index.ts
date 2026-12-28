import { Locale } from "@weld/i18n"
const locale = new Locale("en", { msg: "WELD_OPT_ENGINE_OK" })
print(locale.text("en", "msg"))
