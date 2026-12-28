/** Discrete, bounded style magnification to avoid unbounded font caches. @client */
export function uiScale(value: number): number {
  if (value !== value || value === Infinity || value === -Infinity) return 1
  return Math.round(Math.max(0.75, Math.min(1.25, value)) * 20) / 20
}
