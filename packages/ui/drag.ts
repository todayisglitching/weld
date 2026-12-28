import type { Panel } from "../core/index"

/** Native single-panel drag and drop. Membership is local to this instance.
 * @client
 */
export class DragGroup<P extends Panel> {
  private members = new WeakSet<P>()
  private name: string

  constructor(
    name: string,
    private drop: (this: void, source: P, target: P) => void,
  ) {
    this.name = __weldId + "." + name
  }

  attach(target: P) {
    if (this.members.has(target)) return
    this.members.add(target)
    target.Droppable(this.name)
    target.Receiver(this.name, (receiver, panels, dropped) => {
      if (dropped !== true || receiver !== target || !target.IsValid()) return
      const list = panels as P[]
      if (list.length !== 1) return
      const source = list[0]
      if (source !== target && this.members.has(source) && source.IsValid()) this.drop(source, target)
    })
  }
}
