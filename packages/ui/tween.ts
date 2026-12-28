/** A numeric ease-out transition sampled on demand. Times are seconds.
 * @client
 */
export class Tween {
  private start = 0
  private duration = 0
  private from: number
  private target: number

  constructor(initial = 0) {
    this.from = this.target = initial
  }

  snap(value: number) {
    this.from = this.target = value
    this.duration = 0
  }

  /** Repeated requests for the same destination keep the original deadline. */
  to(target: number, seconds: number, now = SysTime()) {
    if (seconds <= 0) {
      this.snap(target)
      return
    }
    if (target === this.target) return
    this.from = this.value(now)
    this.target = target
    this.start = now
    this.duration = seconds
  }

  value(now = SysTime()): number {
    if (this.duration === 0 || now >= this.start + this.duration) return this.target
    if (now <= this.start) return this.from
    const left = 1 - (now - this.start) / this.duration
    return this.target + (this.from - this.target) * left * left * left
  }
}
