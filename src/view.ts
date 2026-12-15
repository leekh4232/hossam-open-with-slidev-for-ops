// 미리보기 탭 (시안 S1~S6)
import { FuzzySuggestModal, ItemView, setIcon, type TFile, type ViewStateResult, type WorkspaceLeaf } from 'obsidian'
import { shell } from 'electron'
import { themeEntry } from './env'
import { button, copy, heading, row, setupGuide, themeGuide } from './guide'
import { t } from './i18n'
import type { Deck } from './deck'
import type OpenWithSlidev from './main'

export const VIEW = 'open-with-slidev'

class NotePicker extends FuzzySuggestModal<TFile> {
  constructor(private view: SlidesView) { super(view.app); this.setPlaceholder(t.pickNote) }
  getItems() { return this.app.vault.getMarkdownFiles() }
  getItemText(f: TFile) { return f.path }
  onChooseItem(f: TFile) { this.view.show(f) }
}

export class SlidesView extends ItemView {
  file: TFile | null = null
  private deck: Deck | null = null
  private actions: HTMLElement[] = []
  private frame: HTMLIFrameElement | null = null
  private rows: HTMLElement | null = null
  private readonly draw = () => this.render()

  constructor(leaf: WorkspaceLeaf, private plugin: OpenWithSlidev) {
    super(leaf)
    this.icon = 'presentation'
    this.navigation = false
  }
  getViewType() { return VIEW }
  getDisplayText() { return this.file ? t.viewOf(this.file.basename) : t.view }
  getState() { return { ...super.getState(), file: this.file?.path } }
  async setState(state: unknown, result: ViewStateResult) {
    const p = (state as { file?: string } | null)?.file
    this.show(p ? this.app.vault.getFileByPath(p) : null)
    await super.setState(state, result)
  }
  async onOpen() {
    this.contentEl.addClass('ows-view')
    // addAction은 왼쪽에 덧붙이므로 시안의 순서와 거꾸로 부름
    this.actions = [
      this.addAction('refresh-cw', t.refresh, () => this.refresh()),
      this.addAction('external-link', t.openBrowser, () => void (this.deck && shell.openExternal(this.deck.url))),
      this.addAction('download', t.exportCommand, () => { if (this.file) this.plugin.openExport(this.file) }),
      this.addAction('palette', t.pickTheme, () => this.plugin.openThemes(this.file)),
    ]
    this.render()
  }
  async onClose() { this.leave() }

  show(file: TFile | null) {
    if (file !== this.file || !this.deck) {
      this.leave()
      this.file = file
      this.deck = file && this.plugin.deck(file)
      this.deck?.onChange.add(this.draw)
    }
    this.render()
    this.app.workspace.requestSaveLayout()
  }
  /** 노트가 지워졌거나 미리보기를 모두 껐을 때 */
  clear() { this.deck?.onChange.delete(this.draw); this.deck = null; this.file = null; this.render() }
  private leave() {
    if (!this.deck) return
    this.deck.onChange.delete(this.draw)
    if (this.plugin.settings.stopOnClose && !this.plugin.reading.uses(this.deck.file)) this.plugin.close(this.deck.file)
    this.deck = null
  }
  private refresh() {
    void this.deck?.update().then(() => { const f = this.frame; if (f && this.deck?.state.kind === 'live') f.src = this.deck.url })
  }

  private render() {
    const el = this.contentEl
    const state = this.deck?.state
    const live = state?.kind === 'live'
    for (const a of this.actions) a.toggle(live)
    // 제목 글자는 옵시디언이 스스로 고치지 않음
    ;(this.leaf as WorkspaceLeaf & { updateHeader?(): void }).updateHeader?.()
    this.containerEl.querySelector('.view-header-title')?.setText(this.getDisplayText())
    if (live && this.frame && this.rows) return this.renderRows(this.rows)

    this.frame = this.rows = null
    el.empty()
    if (live) {
      const box = el.createDiv({ cls: 'ows-live' })
      // 슬라이드는 다른 주소의 페이지라 옵시디언 안을 읽거나 바꿀 수 없음
      this.frame = box.createEl('iframe', { attr: { src: this.deck!.url, title: this.getDisplayText(), sandbox: 'allow-scripts allow-same-origin allow-popups allow-forms', allow: 'fullscreen' } })
      this.rows = box.createDiv({ cls: 'ows-rows' })
      return this.renderRows(this.rows)
    }
    const box = el.createDiv({ cls: 'ows-center' })
    const again = () => void this.deck?.update()
    if (!this.deck || !state) {
      heading(box, 'presentation', t.noNote)
      box.createEl('p', { text: t.noNoteText })
      button(box.createDiv({ cls: 'ows-buttons' }), t.pickNote, () => new NotePicker(this).open(), { cta: true })
    } else if (state.kind === 'starting') {
      heading(box, 'loader-circle', t.starting, 'ows-busy')
    } else if (state.kind === 'setup') {
      setupGuide(box, this.plugin, state.found, again)
    } else if (state.kind === 'theme' && themeEntry(state.name)) {
      const theme = themeEntry(state.name)!
      heading(box, 'palette', t.needTheme(theme.name))
      const buttons = themeGuide(box, this.plugin, theme, again)
      button(buttons, t.otherTheme, () => this.plugin.openThemes(this.file))
    } else {
      const unknown = state.kind === 'theme'
      heading(box, 'circle-alert', t.failed, 'mod-error')
      box.createEl('p', { text: unknown ? t.unknownTheme(state.name) : state.kind === 'error' && state.message || t.serverEnded })
      const b = box.createDiv({ cls: 'ows-buttons' })
      if (unknown) {
        button(b, t.otherTheme, () => this.plugin.openThemes(this.file), { cta: true })
        button(b, t.openNote, () => void this.plugin.openNote(this.file!.path, 0))
      }
      button(b, t.restart, again, { cta: !unknown, icon: 'refresh-cw' })
      if (state.kind === 'error' && state.log) {
        box.createDiv({ cls: 'ows-log', text: state.log.trim().split('\n').slice(-12).join('\n') })
        button(box.createDiv({ cls: 'ows-buttons' }), t.copyLog, () => void copy(state.log), { icon: 'copy' })
      }
    }
  }

  /** 테마, 주소, 바꾸지 못한 것 (S1 아래쪽) */
  private renderRows(el: HTMLElement) {
    const deck = this.deck!
    el.empty()
    const line = (icon: string, label: string, value: string, action: string, run: () => void, cls = '') => {
      const r = row(el, label, value)
      if (cls) r.addClass(cls)
      const i = createSpan({ cls: 'ows-icon' })
      setIcon(i, icon)
      r.prepend(i)
      r.createEl('a', { text: action, href: '#' }).addEventListener('click', e => { e.preventDefault(); run() })
    }
    line('palette', t.theme, themeEntry(deck.theme.name)?.name ?? deck.theme.name, t.change, () => this.plugin.openThemes(this.file))
    line('globe', t.address, `localhost:${deck.port}`, t.openBrowser, () => void shell.openExternal(deck.url))
    for (const { issue, path } of deck.notices) {
      line('triangle-alert', t[issue.kind], issue.name + (issue.page ? t.page(issue.page) : ''), t.seeNote, () => void this.plugin.openNote(path, issue.line), 'mod-warning')
    }
  }
}
