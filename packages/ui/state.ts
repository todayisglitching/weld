import { Signal } from "../core/index"

/** Synchronous observable value. Keep the disposer and call it on close/removal.
 * @client
 */
export class UiState<T> {
  private changed = new Signal<number>()
  private revision = 0

  constructor(private current: T) {}

  get(): T {
    return this.current
  }

  set(value: T) {
    if (this.current === value) return
    this.current = value
    this.changed.emit(++this.revision)
  }

  /** Deliver the current value immediately, then each distinct change.
   * A nested set supersedes pending notifications for the earlier value.
   */
  watch(apply: (this: void, value: T) => void): (this: void) => void {
    let active = true
    const stop = this.changed.on((revision) => {
      if (active && revision === this.revision) apply(this.current)
    })
    try {
      apply(this.current)
    } catch (error) {
      stop()
      throw error
    }
    return () => {
      if (!active) return
      active = false
      stop()
    }
  }
}
