/**
 * DOM 快照簿：属性、inline style 与插件创建节点的确定性恢复。
 *
 * 快照按 Element/Node 实例保存，禁止通过选择器把旧快照写到替换后的新节点。
 * restoreDetached 只处理属性/inline style；owned node 由 removeIfOwned/restoreAll 管理。
 */

export interface AttributeSnapshot {
  readonly element: Element
  readonly name: string
  restore(): void
}

export interface InlineStyleSnapshot {
  readonly element: HTMLElement
  readonly property: string
  readonly present: boolean
  readonly value: string
  readonly priority: string
  restore(): void
  restoreTo(element: HTMLElement): void
}

export interface DomNodeSnapshot {
  readonly node: Node
  readonly parent: ParentNode
  readonly nextSibling: Node | null
  readonly siblingSensitive: boolean
  removeIfOwned(): boolean
}

export interface OwnNodeOptions {
  /** 默认 true：宿主改变 nextSibling 即放弃所有权；false 时只校验 parent。 */
  readonly siblingSensitive?: boolean
}

function hasInlineProperty(style: CSSStyleDeclaration, property: string): boolean {
  for (let index = 0; index < style.length; index += 1) {
    if (style.item(index) === property) return true
  }
  return false
}

function aggregate(errors: unknown[], message: string): void {
  if (errors.length > 0) throw new AggregateError(errors, message)
}

export class DomSnapshotBook {
  private readonly attributes = new Map<Element, Map<string, AttributeSnapshot>>()
  private readonly styles = new Map<HTMLElement, Map<string, InlineStyleSnapshot>>()
  private readonly ownedNodes = new Set<DomNodeSnapshot>()

  captureAttribute(element: Element, name: string): AttributeSnapshot {
    let entries = this.attributes.get(element)
    if (entries === undefined) {
      entries = new Map()
      this.attributes.set(element, entries)
    }
    const existing = entries.get(name)
    if (existing !== undefined) return existing

    const original = element.getAttribute(name)
    const snapshot: AttributeSnapshot = {
      element,
      name,
      restore() {
        if (original === null) element.removeAttribute(name)
        else element.setAttribute(name, original)
      },
    }
    entries.set(name, snapshot)
    return snapshot
  }

  captureInlineStyle(element: HTMLElement, property: string): InlineStyleSnapshot {
    let entries = this.styles.get(element)
    if (entries === undefined) {
      entries = new Map()
      this.styles.set(element, entries)
    }
    const existing = entries.get(property)
    if (existing !== undefined) return existing

    const present = hasInlineProperty(element.style, property)
    const value = element.style.getPropertyValue(property)
    const priority = element.style.getPropertyPriority(property)
    const snapshot: InlineStyleSnapshot = {
      element,
      property,
      present,
      value,
      priority,
      restore() { snapshot.restoreTo(element) },
      restoreTo(target: HTMLElement) {
        if (!present) target.style.removeProperty(property)
        else target.style.setProperty(property, value, priority)
      },
    }
    entries.set(property, snapshot)
    return snapshot
  }

  ownNode(node: Node, parent: ParentNode, nextSibling: Node | null, options: OwnNodeOptions = {}): DomNodeSnapshot {
    const siblingSensitive = options.siblingSensitive !== false
    const snapshot: DomNodeSnapshot = {
      node,
      parent,
      nextSibling,
      siblingSensitive,
      removeIfOwned: () => {
        if (!this.ownedNodes.has(snapshot)) return false
        if (node.parentNode !== parent) return false
        if (siblingSensitive && node.nextSibling !== nextSibling) return false
        parent.removeChild(node)
        return true
      },
    }
    this.ownedNodes.add(snapshot)
    return snapshot
  }

  /** 释放 owned node snapshot 引用，不写 DOM；用于节点替换/标题或 tabs 变化时主动回收。 */
  releaseNode(snapshot: DomNodeSnapshot): void {
    this.ownedNodes.delete(snapshot)
  }

  /**
   * 恢复并释放不再满足 keep(element) 的属性/inline style 快照。
   * owned node 不在此处理；它们只由 removeIfOwned/restoreAll 管理。
   */
  restoreDetached(keep: (element: Element) => boolean): void {
    const errors: unknown[] = []

    for (const [element, entries] of this.attributes) {
      if (keep(element)) continue
      for (const snapshot of entries.values()) {
        try { snapshot.restore() } catch (error) { errors.push(error) }
      }
      entries.clear()
      this.attributes.delete(element)
    }

    for (const [element, entries] of this.styles) {
      if (keep(element)) continue
      for (const snapshot of entries.values()) {
        try { snapshot.restore() } catch (error) { errors.push(error) }
      }
      entries.clear()
      this.styles.delete(element)
    }

    aggregate(errors, '[dom-snapshot] detached 快照恢复失败')
  }

  /**
   * 恢复全部属性/inline style，并移除通过 ownership 校验的 owned node。
   * 单项异常不跳过其他项；无论是否异常，最终清空全部 Map/Set。
   */
  restoreAll(): void {
    const errors: unknown[] = []
    try {
      for (const entries of this.attributes.values()) {
        for (const snapshot of entries.values()) {
          try { snapshot.restore() } catch (error) { errors.push(error) }
        }
      }
      for (const entries of this.styles.values()) {
        for (const snapshot of entries.values()) {
          try { snapshot.restore() } catch (error) { errors.push(error) }
        }
      }
      for (const snapshot of this.ownedNodes) {
        try { snapshot.removeIfOwned() } catch (error) { errors.push(error) }
      }
    } finally {
      this.clear()
    }
    aggregate(errors, '[dom-snapshot] 全量快照恢复失败')
  }

  /** 只释放引用，不写 DOM。 */
  clear(): void {
    this.attributes.clear()
    this.styles.clear()
    this.ownedNodes.clear()
  }
}
