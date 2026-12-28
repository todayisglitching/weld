export type Plural = { one?: string; few?: string; many?: string; other: string }
export type Phrase = string | Plural
export type Variables = Record<string, string | number>
type Dictionary<K extends string> = Record<K, Phrase>

function form(language: string, count: number): keyof Plural {
  const n = Math.abs(count)
  if (n !== Math.floor(n) || n === Infinity) return "other"
  if (language === "ru") {
    const mod10 = n % 10,
      mod100 = n % 100
    if (mod10 === 1 && mod100 !== 11) return "one"
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "few"
    return "many"
  }
  return n === 1 ? "one" : "other"
}
function render(template: string, variables: Variables, count?: number): string {
  let result = "",
    cursor = 0
  while (cursor < template.length) {
    const open = template.indexOf("{", cursor)
    if (open < 0) return result + template.slice(cursor)
    const close = template.indexOf("}", open + 1)
    if (close < 0) throw Error("Weld Locale: unclosed placeholder")
    result += template.slice(cursor, open)
    const name = template.slice(open + 1, close)
    const value = name === "count" && count !== undefined ? count : variables[name]
    if (typeof value !== "string" && typeof value !== "number")
      throw Error("Weld Locale: missing variable " + name)
    result += String(value)
    cursor = close + 1
  }
  return result
}

/** Shared, typed dictionary with per-key fallback and English/Russian plurals.
 * Call on state changes, not Paint/Think. Locale selection is explicit. */
export class Locale<K extends string> {
  constructor(
    private fallbackLanguage: string,
    private fallback: Dictionary<K>,
    private translations: Record<string, Partial<Dictionary<K>>> = {},
  ) {}
  text(language: string, key: K, variables: Variables = {}, count?: number): string {
    const lang = language.toLowerCase().split("-")[0]
    const translated = this.translations[lang]?.[key]
    const phrase = translated ?? this.fallback[key]
    if (phrase === undefined) throw Error("Weld Locale: unknown phrase " + key)
    if (typeof phrase === "string") return render(phrase, variables, count)
    if (count === undefined || count !== count || count === Infinity || count === -Infinity)
      throw Error("Weld Locale: plural needs a finite count")
    const category = form(translated === undefined ? this.fallbackLanguage : lang, count)
    return render(phrase[category] ?? phrase.other, variables, count)
  }
}
