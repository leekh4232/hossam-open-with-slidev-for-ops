// 읽기 모드에서 Slidev 노트를 슬라이드로 보여 줌. 읽기 화면 위에 덮고, 편집 모드로 바꾸면 옵시디언이 읽기 화면째 숨김
import { MarkdownView, setIcon, type TFile, type WorkspaceLeaf } from 'obsidian'
import { shell } from 'electron'
import { isDeck } from './env'
import { heading } from './guide'
import { t } from './i18n'
import type { Deck } from './deck'
import type OpenWithSlidev from './main'

/** 읽기 모드로 본 노트 가운데 서버를 켜 둘 수. 넘으면 가장 오래전에 본 것부터 끔 */
const KEEP = 2

class Cover {
  hidden = false
  private el: HTMLElement
  private frame: HTMLIFrameElement | null = null
  private readonly draw = () => this.render()

  constructor(private plugin: OpenWithSlidev, readonly view: MarkdownView, readonly deck: Deck, private pages: Map<TFile, number>) {
    const host = view.previewMode.containerEl
    host.addClass('ows-reading-host')
    this.el = host.createDiv({ cls: 'ows-reading' })
    deck.onChange.add(this.draw)
    this.render()
  }
  remove() {
    this.deck.onChange.delete(this.draw)
    this.el.parentElement?.removeClass('ows-reading-host')
    this.el.remove()
  }
  /** 원고를 보는 동안에는 슬라이드로 돌아가는 단추만 남김 */
  private toggle(hidden: boolean) { this.hidden = hidden; this.frame = null; this.render() }
  /** 이 노트에서 마지막으로 보던 쪽의 주소 */
  private get url() { const n = this.pages.get(this.deck.file); return this.deck.url + (n && n > 1 ? String(n) : '') }
  /** 슬라이드가 보낸 쪽 번호 (Deck이 작업 폴더에 둔 setup/main.ts) */
  heard(e: MessageEvent) {
    if (!this.frame || e.source !== this.frame.contentWindow) return false
    const page = (e.data as { owsPage?: unknown } | null)?.owsPage
    const m = typeof page === 'string' ? /^\/(\d+)/.exec(page) : null
    if (m) this.pages.set(this.deck.file, Number(m[1]))
    return true
  }
  private refresh() {
    void this.deck.update().then(() => { if (this.frame && this.deck.state.kind === 'live') this.frame.src = this.url })
  }

  render() {
    const { deck, el } = this
    const live = deck.state.kind === 'live'
    el.toggleClass('is-manuscript', this.hidden)
    if (!this.hidden && live && this.frame) return
    this.frame = null
    el.empty()
    const bar = el.createDiv({ cls: 'ows-reading-bar' })
    const tool = (icon: string, label: string, run: () => void) => {
      const b = bar.createEl('button', { cls: 'clickable-icon', attr: { 'aria-label': label } })
      setIcon(b, icon)
      b.addEventListener('click', run)
    }
    if (this.hidden) return tool('presentation', t.showSlides, () => this.toggle(false))
    tool('file-text', t.showManuscript, () => this.toggle(true))
    if (live) {
      tool('refresh-cw', t.refresh, () => this.refresh())
      tool('external-link', t.openBrowser, () => void shell.openExternal(deck.url))
      // 슬라이드는 다른 주소의 페이지라 옵시디언 안을 읽거나 바꿀 수 없음
      this.frame = el.createEl('iframe', { attr: { src: this.url, title: t.viewOf(deck.file.basename), sandbox: 'allow-scripts allow-same-origin allow-popups allow-forms', allow: 'fullscreen' } })
      return
    }
    if (deck.state.kind === 'starting') {
      // 글자 없이 가운데에 도는 아이콘만 둠. 화면 읽기 프로그램에는 글자로 알림
      const loading = el.createDiv({ cls: 'ows-reading-loading', attr: { role: 'status', 'aria-label': t.starting } })
      setIcon(loading.createSpan({ cls: 'ows-icon ows-busy' }), 'loader-circle')
      return
    }
    const box = el.createDiv({ cls: 'ows-center' })
    // 준비 안내와 오류는 미리보기 탭이 자세히 보여 줌
    heading(box, 'circle-alert', t.failed, 'mod-error')
    const b = box.createDiv({ cls: 'ows-buttons' })
    const open = b.createEl('button', { text: t.seeDetails, cls: 'mod-cta' })
    open.addEventListener('click', () => void this.plugin.openSlides(deck.file))
  }
}

export class Reading {
  private covers = new Map<WorkspaceLeaf, Cover>()
  /** 읽기 모드로 본 노트. 뒤쪽이 최근 */
  private recent: TFile[] = []
  /** 노트마다 마지막으로 보던 쪽. 서버가 꺼졌다 다시 떠도 이 쪽으로 감. 옵시디언을 닫으면 잊음 */
  private pages = new Map<TFile, number>()

  constructor(private plugin: OpenWithSlidev) {}

  isDeck(file: TFile | null): file is TFile { return Boolean(file && isDeck(this.plugin.app.metadataCache.getFileCache(file)?.frontmatter)) }
  uses(file: TFile) { return [...this.covers.values()].some(c => c.deck.file === file) }

  /** 보이는 탭마다 덮개를 붙이거나 뗌. 뒤에 숨은 탭은 서버를 띄우지 않으려고 그대로 둠 */
  sync() {
    const { plugin } = this
    for (const leaf of plugin.app.workspace.getLeavesOfType('markdown')) {
      const view = leaf.view
      if (!(view instanceof MarkdownView)) continue
      const cover = this.covers.get(leaf)
      const want = plugin.settings.readingSlides && view.getMode() === 'preview' && this.isDeck(view.file)
      if (cover && (!want || cover.deck.file !== view.file || cover.view !== view)) { cover.remove(); this.covers.delete(leaf) }
      if (!want || !view.containerEl.isShown()) continue
      const file = view.file!
      if (!this.covers.has(leaf)) this.covers.set(leaf, new Cover(plugin, view, plugin.deck(file), this.pages))
      this.recent = [...this.recent.filter(f => f !== file), file]
    }
    for (const [leaf, cover] of this.covers) if (!plugin.app.workspace.getLeavesOfType('markdown').includes(leaf)) { cover.remove(); this.covers.delete(leaf) }
    this.trim()
  }
  heard(e: MessageEvent) { for (const c of this.covers.values()) if (c.heard(e)) return }
  /** 서버가 꺼진 노트의 덮개를 뗌. 다음에 그 노트를 보면 다시 붙음 */
  forget(file: TFile) { for (const [leaf, c] of this.covers) if (c.deck.file === file) { c.remove(); this.covers.delete(leaf) } }
  detach() { for (const c of this.covers.values()) c.remove(); this.covers.clear() }

  /** 오래전에 본 노트의 서버를 끔. 보이는 덮개와 미리보기 탭이 쓰는 노트는 남김 */
  private trim() {
    const { plugin } = this
    const shown = new Set([...this.covers.values()].filter(c => c.view.containerEl.isShown()).map(c => c.deck.file))
    const old = this.recent.slice(0, Math.max(0, this.recent.length - KEEP)).filter(f => !shown.has(f) && !plugin.inView(f))
    if (!old.length) return
    this.recent = this.recent.filter(f => !old.includes(f))
    for (const [leaf, cover] of this.covers) if (old.includes(cover.deck.file)) { cover.remove(); this.covers.delete(leaf) }
    for (const f of old) plugin.close(f)
  }
}
