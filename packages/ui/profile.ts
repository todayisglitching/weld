/** Allocation-free sampling after construction. Pass SysTime() at entry to
 * a hook or layout, then record(start) at exit. Values are milliseconds.
 * @client */
export class Profile {
  private total = 0
  private count = 0
  private peak = 0

  record(start: number) {
    const elapsed = (SysTime() - start) * 1000
    if (!(elapsed >= 0 && elapsed < Infinity)) return
    this.count++
    this.peak = Math.max(this.peak, elapsed)
    this.total += elapsed
  }

  sample(reset = false) {
    const result = { count: this.count, mean: this.count > 0 ? this.total / this.count : 0, peak: this.peak }
    if (reset) {
      this.count = 0
      this.peak = 0
      this.total = 0
    }
    return result
  }
}
