// 테마 고르기 (시안 S16, S17). 받지 않은 테마는 받는 명령을 보여 줌
import { Modal, setIcon, type TFile } from 'obsidian'
import { findTheme, themeEntry, THEMES, type Theme } from './env'
import { frontmatterTheme } from './convert'
import { button, themeGuide } from './guide'
import { korean, t } from './i18n'
import type OpenWithSlidev from './main'

export class ThemesModal extends Modal {
  private picked: Theme = THEMES[0]!
  private slidev = ''
  private query = ''
  constructor(private plugin: OpenWithSlidev, private file: TFile | null) { super(plugin.app) }

  async onOpen() {
    const { contentEl: el, plugin, file } = this
    this.setTitle(t.pickTheme)
    this.modalEl.addClass('ows-modal')
    const now = (file && frontmatterTheme(await this.app.vault.cachedRead(file))) || plugin.settings.defaultTheme
    this.picked = themeEntry(now) ?? this.picked
    const found = await plugin.setup()
    this.slidev = found.ok ? found.setup.slidev : ''

    const search = el.createEl('input', { type: 'search', cls: 'ows-search', placeholder: t.searchTheme, attr: { 'aria-label': t.searchTheme } })
    const list = el.createDiv({ cls: 'ows-themes', attr: { role: 'listbox', 'aria-label': t.theme, tabindex: '0' } })
    const guide = el.createDiv({ cls: 'ows-guide' })
    const foot = el.createDiv({ cls: 'ows-foot' })
    const has = (x: Theme) => Boolean(findTheme(x.id, '', this.slidev))
    const text = (x: Theme) => (korean ? x.description : x.descriptionEn)
    const shown = () => THEMES.filter(x => `${x.name} ${x.id} ${text(x)}`.toLowerCase().includes(this.query.toLowerCase()))
      .sort((a, b) => Number(has(b)) - Number(has(a)))

    const draw = () => {
      const scroll = list.scrollTop
      const items = shown()
      list.empty()
      if (!items.length) list.createEl('p', { cls: 'ows-muted', text: t.noTheme })
      for (const x of items) {
        const on = x === this.picked
        const r = list.createDiv({ cls: `ows-theme ${on ? 'is-selected' : ''}`, attr: { role: 'option', 'aria-selected': String(on) } })
        const p = r.createDiv()
        p.createEl('b', { text: x.name })
        p.createSpan({ cls: 'ows-badge', text: x.source === 'official' ? t.official : x.source === 'community' ? t.community : t.recommended })
        p.createEl('small', { text: text(x) })
        if (has(x)) {
          const s = r.createSpan({ cls: 'ows-state mod-success' })
          setIcon(s.createSpan({ cls: 'ows-icon' }), 'check')
          s.createSpan({ text: t.installed })
        } else r.createSpan({ cls: 'ows-state ows-muted', text: t.getCommand })
        r.addEventListener('click', () => { this.picked = x; draw() })
      }
      list.scrollTop = scroll
      const ready = has(this.picked)
      guide.empty()
      if (!ready) themeGuide(guide, plugin, this.picked, draw)
      foot.empty()
      foot.createSpan({ text: ready ? t.themeCount(items.length, THEMES.length) : t.themeFirst })
      const asDefault = button(foot, t.asDefault, () => void this.useDefault(), { cta: !file && ready })
      const forNote = file && button(foot, t.forNote, () => void this.useForNote(file), { cta: ready })
      asDefault.disabled = !ready
      if (forNote) forNote.disabled = !ready
    }
    list.addEventListener('keydown', e => {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
      const items = shown()
      const next = step && items[items.indexOf(this.picked) + step]
      if (!next) return
      e.preventDefault()
      this.picked = next
      draw()
      list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' })
    })
    search.addEventListener('input', () => { this.query = search.value.trim(); draw() })
    draw()
    list.querySelector('.is-selected')?.scrollIntoView({ block: 'nearest' })
  }
  private async useDefault() {
    this.plugin.settings.defaultTheme = this.picked.id
    await this.plugin.saveSettings()
    this.close()
    this.plugin.updateDecks()
  }
  /** 노트 파일을 고치는 유일한 동작. 미리보기는 노트가 바뀐 것을 보고 따라 바뀜 */
  private async useForNote(file: TFile) {
    await this.app.fileManager.processFrontMatter(file, (fm: Record<string, unknown>) => { fm.theme = this.picked.id })
    this.close()
    if (!this.plugin.settings.autoRefresh) this.plugin.updateDecks()
  }
}
