import { MarkdownView, Plugin, TFile, type Menu, type TAbstractFile } from 'obsidian'
import { shell } from 'electron'
import { Deck } from './deck'
import { DATA, findBrowser, findSetup, type Browser, type Found } from './env'
import { ExportModal } from './export'
import { FeedbackModal, newAccount } from './feedback-modal'
import { t } from './i18n'
import { Reading } from './reading'
import { DEFAULTS, SettingsTab, type LocalKey, type Settings } from './settings'
import { cleanUp, type Exporter } from './slidev'
import { ThemesModal } from './themes'
import { Tree } from './tree'
import { SlidesView, VIEW } from './view'

const MANUAL = 'https://leekh4232.github.io/hossam-open-with-slidev-for-ops/manual.html'

export default class OpenWithSlidev extends Plugin {
  settings: Settings = DEFAULTS
  /** 노트마다 끝나지 않은 내보내기 */
  exporting = new Map<string, Promise<void>>()
  reading = new Reading(this)
  private tree = new Tree(this)
  private decks = new Map<TFile, Deck>()
  private exporters = new Set<Exporter>()
  private found: Promise<Found> | null = null
  private status!: HTMLElement
  private timers = new Map<Deck, number>()
  private account = newAccount(this.app)
  private feedback: FeedbackModal | null = null

  async onload() {
    this.settings = { ...DEFAULTS, ...(await this.loadData() as Partial<Settings> | null) }
    void cleanUp(DATA).catch(e => console.error('open-with-slidev', e))
    this.status = this.addStatusBarItem()
    this.status.addClass('ows-status')
    this.status.hide()
    this.registerView(VIEW, leaf => new SlidesView(leaf, this))
    this.addSettingTab(new SettingsTab(this))
    this.addRibbonIcon('presentation', t.openMenu, () => void this.openSlides(this.note()))

    const command = (id: string, name: string, run: (f: TFile) => void) => this.addCommand({
      id, name, checkCallback: checking => { const f = this.note(); if (f && !checking) run(f); return Boolean(f) },
    })
    command('open', t.open, f => void this.openSlides(f))
    command('open-in-browser', t.openBrowser, f => void this.openBrowser(f))
    command('export', t.exportCommand, f => this.openExport(f))
    command('choose-theme', t.pickTheme, f => this.openThemes(f))
    this.addCommand({ id: 'stop-all', name: t.stopAll, checkCallback: checking => { if (this.decks.size && !checking) this.stopAll(); return this.decks.size > 0 } })
    this.addCommand({ id: 'open-help', name: t.help, callback: () => this.openHelp() })
    this.addCommand({ id: 'send-feedback', name: t.feedback, callback: () => this.openFeedback() })
    this.register(() => this.feedback?.stop())

    const items = (menu: Menu, file: TAbstractFile | null | undefined) => {
      if (!(file instanceof TFile) || file.extension !== 'md') return
      menu.addItem(i => i.setSection('open').setIcon('presentation').setTitle(t.openMenu).onClick(() => void this.openSlides(file)))
      menu.addItem(i => i.setSection('open').setIcon('download').setTitle(t.exportMenu).onClick(() => this.openExport(file)))
    }
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => items(menu, file)))
    this.registerEvent(this.app.workspace.on('editor-menu', (menu, _, info) => items(menu, info.file)))

    const { vault } = this.app
    this.registerEvent(vault.on('modify', f => this.changed(d => d.uses(f.path))))
    this.registerEvent(vault.on('delete', f => {
      const deck = f instanceof TFile && this.decks.get(f)
      if (deck) { for (const v of this.views()) if (v.file === f) v.clear(); this.close(deck.file) } else this.changed(d => d.uses(f.path))
    }))
    this.registerEvent(vault.on('rename', (f, old) => {
      for (const v of this.views()) if (v.file === f) v.show(v.file)
      this.changed(d => d.uses(old) || d.uses(f.path) || d.hasMissing)
    }))
    // 찾지 못했던 그림이나 public 폴더의 파일이 생겼을 수 있음. 시작할 때 파일마다 불리는 것은 빼려고 준비가 끝난 뒤에 들음
    this.app.workspace.onLayoutReady(() => this.registerEvent(vault.on('create', f => this.changed(d => d.hasMissing || d.uses(f.path)))))

    // 읽기 모드의 슬라이드. 모드를 바꾸면 layout-change, 탭을 옮기면 active-leaf-change와 file-open, 머리말을 고치면 changed가 옴
    const sync = () => this.reading.sync()
    this.app.workspace.onLayoutReady(() => {
      sync()
      this.registerEvent(this.app.workspace.on('layout-change', sync))
      this.registerEvent(this.app.workspace.on('active-leaf-change', sync))
      this.registerEvent(this.app.workspace.on('file-open', sync))
      this.registerEvent(this.app.metadataCache.on('changed', sync))
    })
    this.register(() => this.reading.detach())
    // 슬라이드에서 보던 쪽을 받음 (src/reading.ts)
    this.registerDomEvent(window, 'message', e => this.reading.heard(e))

    // 파일 트리의 슬라이드 노트 표시. 트리가 새로 생기면 layout-change, 머리말과 이름이 바뀌면 changed와 rename이 옴
    this.app.workspace.onLayoutReady(() => {
      this.tree.watch()
      this.registerEvent(this.app.workspace.on('layout-change', () => this.tree.watch()))
      this.registerEvent(this.app.metadataCache.on('changed', () => this.tree.later()))
      this.registerEvent(this.app.metadataCache.on('resolved', () => this.tree.later()))
      this.registerEvent(vault.on('rename', () => this.tree.later()))
    })
    this.register(() => this.tree.detach())

    this.registerEvent(this.app.workspace.on('quit', tasks => { tasks.addPromise(this.stopProcesses()) }))
    this.registerDomEvent(window, 'beforeunload', () => void this.stopProcesses())
  }
  onunload() { void this.stopProcesses() }
  async saveSettings() { await this.saveData(this.settings) }

  // ---------- 찾은 프로그램 ----------
  setup(): Promise<Found> {
    this.found ??= findSetup(this.local('node'), this.local('slidev')).then(f => { if (!f.ok) this.found = null; return f })
    return this.found
  }
  forgetSetup() { this.found = null }
  browser(): Browser | null { return findBrowser(this.local('browser')) }
  local(key: LocalKey) { return (this.app.loadLocalStorage(`open-with-slidev-${key}`) as string | null) ?? '' }
  setLocal(key: LocalKey, value: string) { this.app.saveLocalStorage(`open-with-slidev-${key}`, value || null); this.forgetSetup() }

  // ---------- 화면 ----------
  /** 미리보기 탭이 이 노트를 보여 주는가 */
  inView(file: TFile) { return this.views().some(v => v.file === file) }
  private views() { return this.app.workspace.getLeavesOfType(VIEW).map(l => l.view).filter(v => v instanceof SlidesView) }
  /** 지금 노트. 미리보기를 보고 있으면 그 노트 */
  private note(): TFile | null {
    const file = this.app.workspace.getActiveViewOfType(SlidesView)?.file ?? this.app.workspace.getActiveFile()
    return file?.extension === 'md' ? file : null
  }
  /** 노트마다 보기는 하나. 빈 보기가 있으면 그것을 씀 */
  async openSlides(file: TFile | null) {
    const { workspace } = this.app
    const leaves = workspace.getLeavesOfType(VIEW)
    const fileOf = (l: (typeof leaves)[number]) => (l.getViewState().state?.file as string | undefined)
    const leaf = leaves.find(l => fileOf(l) === file?.path) ?? leaves.find(l => !fileOf(l)) ?? workspace.getLeaf('split')
    await leaf.setViewState({ type: VIEW, active: true, state: { file: file?.path } })
    await workspace.revealLeaf(leaf)
  }
  private async openBrowser(file: TFile) {
    const deck = this.deck(file)
    await deck.update()
    if (deck.state.kind === 'live') await shell.openExternal(deck.url)
    else await this.openSlides(file)   // 왜 안 되는지 미리보기가 알려 줌
  }
  openExport(file: TFile) { new ExportModal(this, file).open() }
  openThemes(file: TFile | null) { new ThemesModal(this, file).open() }
  openHelp() { void shell.openExternal(MANUAL) }
  openFeedback() {
    if (this.feedback?.containerEl.isConnected) return
    this.feedback = new FeedbackModal(this, this.account)
    this.feedback.open()
  }
  openSettings() {
    const { setting } = this.app as unknown as { setting: { open(): void; openTabById(id: string): void } }
    setting.open()
    setting.openTabById(this.manifest.id)
  }
  async openNote(p: string, line: number) {
    const file = this.app.vault.getFileByPath(p)
    if (!file) return
    const { workspace } = this.app
    const leaf = workspace.getLeavesOfType('markdown').find(l => (l.view as MarkdownView).file === file) ?? workspace.getLeaf('tab')
    await leaf.openFile(file, { eState: { line } })
  }

  // ---------- 미리보기 ----------
  deck(file: TFile): Deck {
    let deck = this.decks.get(file)
    if (!deck) {
      deck = new Deck(this, file)
      this.decks.set(file, deck)
      deck.onChange.add(() => this.showStatus())
      void deck.update()
    }
    return deck
  }
  close(file: TFile) {
    const deck = this.decks.get(file)
    this.decks.delete(file)
    this.reading.forget(file)
    void deck?.stop()
    this.showStatus()
  }
  private stopAll() {
    for (const v of this.views()) v.clear()
    for (const f of [...this.decks.keys()]) this.close(f)
  }
  /** 저장이 이어질 때 한 번만 변환하게 잠깐 모음 */
  private changed(affects: (d: Deck) => boolean) {
    if (!this.settings.autoRefresh) return
    for (const deck of this.decks.values()) {
      if (!affects(deck)) continue
      window.clearTimeout(this.timers.get(deck))
      this.timers.set(deck, window.setTimeout(() => { this.timers.delete(deck); void deck.update() }, 200))
    }
  }
  updateDecks() { for (const d of this.decks.values()) void d.update() }
  private showStatus() {
    const ports = [...this.decks.values()].filter(d => d.state.kind === 'live').map(d => d.port)
    this.status.toggle(ports.length > 0)
    this.status.setText(`Slidev ${ports.join(', ')}`)
  }

  // ---------- 끝낼 때 ----------
  track(e: Exporter) { this.exporters.add(e); return e }
  untrack(e: Exporter) { this.exporters.delete(e) }
  private async stopProcesses() {
    await Promise.all([...[...this.decks.values()].map(d => d.stop()), ...[...this.exporters].map(e => e.cancel())])
  }
}
