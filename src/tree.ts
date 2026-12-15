// 파일 트리에서 슬라이드 노트 항목에 data-slidev-deck 속성을 붙임. 그림은 보관함의 CSS 스니펫이 그림
import type OpenWithSlidev from './main'

const ATTR = 'data-slidev-deck'

export class Tree {
  private observers = new Map<HTMLElement, MutationObserver>()
  private timer = 0

  constructor(private plugin: OpenWithSlidev) {}

  /** 트리는 보이는 항목만 그리고 스크롤하면 다시 그리므로, 트리 안이 바뀔 때마다 모아서 다시 붙임 */
  watch() {
    const roots = this.plugin.app.workspace.getLeavesOfType('file-explorer').map(l => l.view.containerEl)
    for (const [el, o] of this.observers) if (!roots.includes(el)) { o.disconnect(); this.observers.delete(el) }
    for (const el of roots) {
      if (this.observers.has(el)) continue
      const o = new MutationObserver(() => this.later())
      o.observe(el, { childList: true, subtree: true })
      this.observers.set(el, o)
    }
    this.mark()
  }
  later() { window.clearTimeout(this.timer); this.timer = window.setTimeout(() => this.mark(), 50) }

  private mark() {
    const { vault } = this.plugin.app
    for (const el of this.observers.keys()) {
      for (const title of Array.from(el.querySelectorAll<HTMLElement>('.nav-file-title[data-path]'))) {
        const file = vault.getFileByPath(title.getAttribute('data-path') ?? '')
        const deck = this.plugin.reading.isDeck(file)
        if (title.hasAttribute(ATTR) !== deck) title.toggleAttribute(ATTR, deck)
      }
    }
  }

  /** 플러그인을 끌 때 */
  detach() {
    window.clearTimeout(this.timer)
    for (const [el, o] of this.observers) {
      o.disconnect()
      for (const title of Array.from(el.querySelectorAll(`[${ATTR}]`))) title.removeAttribute(ATTR)
    }
    this.observers.clear()
  }
}
