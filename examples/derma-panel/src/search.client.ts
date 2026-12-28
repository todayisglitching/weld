// Lua 5.1 lower does not case-fold UTF-8. Normalize the catalog once.
const capitals = "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ"
const letters = "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"
export function normalize(value: string) {
  let result = string.lower(value)
  // Each Russian letter occupies two bytes in GLua strings.
  const bytes = string.len(capitals)
  for (let i = 1; i <= bytes; i += 2) {
    const [next] = string.gsub(result, string.sub(capitals, i, i + 1), string.sub(letters, i, i + 1))
    result = next
  }
  return result
}
