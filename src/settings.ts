// 설정 (시안 S18). 경로 세 가지는 컴퓨터마다 다르므로 동기화되는 data.json에 넣지 않음
import { PluginSettingTab, Setting } from 'obsidian'
import * as fs from 'node:fs'
import { shell } from 'electron'
import { DATA, findTheme, themeEntry, THEMES } from './env'
import { t } from './i18n'
import type OpenWithSlidev from './main'

export interface Settings { defaultTheme: string; autoRefresh: boolean; stopOnClose: boolean; readingSlides: boolean; startPort: number; exportFolder: string }
export const DEFAULTS: Settings = { defaultTheme: 'default', autoRefresh: true, stopOnClose: true, readingSlides: true, startPort: 3030, exportFolder: '' }
export type LocalKey = 'node' | 'slidev' | 'browser'

export class SettingsTab extends PluginSettingTab {
  icon = 'presentation'
  constructor(private plugin: OpenWithSlidev) { super(plugin.app, plugin) }

  display() {
    const { containerEl: el, plugin } = this
    const s = plugin.settings
    const save = () => void plugin.saveSettings()
    el.empty()
    const theme = new Setting(el).setName(t.defaultTheme).setDesc(t.defaultThemeText)
    // 중괄호가 필요함: Setting에는 then()이 있어, Promise 안에서 돌려주면 끝없이 되풀이됨
    void plugin.setup().then(found => { theme.addDropdown(c => {
      const slidev = found.ok ? found.setup.slidev : ''
      for (const x of THEMES) if (x.id === s.defaultTheme || findTheme(x.id, '', slidev)) c.addOption(x.id, x.name)
      c.setValue(themeEntry(s.defaultTheme)?.id ?? 'default').onChange(v => { s.defaultTheme = v; save(); plugin.updateDecks() })
    }) })
    new Setting(el).setName(t.autoRefresh).setDesc(t.autoRefreshText).addToggle(c => c.setValue(s.autoRefresh).onChange(v => { s.autoRefresh = v; save() }))
    new Setting(el).setName(t.stopOnClose).setDesc(t.stopOnCloseText).addToggle(c => c.setValue(s.stopOnClose).onChange(v => { s.stopOnClose = v; save() }))
    new Setting(el).setName(t.readingSlides).setDesc(t.readingSlidesText).addToggle(c => c.setValue(s.readingSlides).onChange(v => { s.readingSlides = v; save(); plugin.reading.sync() }))
    new Setting(el).setName(t.startPort).setDesc(t.startPortText).addText(c => c.setValue(String(s.startPort)).onChange(v => {
      const n = Number(v)
      if (Number.isInteger(n) && n >= 1024 && n <= 65535) { s.startPort = n; save() }
    }))

    new Setting(el).setName(t.exportCommand).setHeading()
    new Setting(el).setName(t.folder).setDesc(t.exportFolderText).addText(c => c.setPlaceholder(t.noteFolder).setValue(s.exportFolder).onChange(v => { s.exportFolder = v.trim(); save() }))
    const browser = this.local('browser', t.browser)
    const showBrowser = () => { const b = plugin.browser(); browser.setDesc(this.status('browser', b?.name ?? '')) }
    showBrowser()

    new Setting(el).setName(t.nodeAndSlidev).setHeading()
    const node = this.local('node', t.nodePath)
    const slidev = this.local('slidev', t.slidevPath)
    const showSetup = () => {
      for (const x of [node, slidev]) x.setDesc(t.finding)
      void plugin.setup().then(f => {
        node.setDesc(this.status('node', f.ok ? f.setup.nodeVersion : f.nodeVersion))
        slidev.setDesc(this.status('slidev', f.ok ? f.setup.slidevVersion : ''))
      })
    }
    showSetup()
    this.onLocal = showBrowser
    this.onSetup = showSetup
    new Setting(el).setName(t.dataFolder).setDesc(t.dataFolderText).addButton(b => b.setButtonText(t.openFolder).onClick(() => { fs.mkdirSync(DATA, { recursive: true }); void shell.openPath(DATA) }))
  }
  private onLocal = () => {}
  private onSetup = () => {}
  private status(key: LocalKey, now: string) {
    if (this.plugin.local(key)) return now ? t.now(now) : t.badPath
    return now ? t.autoNow(now) : t.autoNone
  }
  private local(key: LocalKey, name: string): Setting {
    return new Setting(this.containerEl).setName(name).addText(c => {
      c.setPlaceholder(t.auto).setValue(this.plugin.local(key))
      // 글자를 칠 때마다 프로그램을 실행해 보지 않게 칸을 떠날 때 확인함
      c.inputEl.addEventListener('change', () => {
        this.plugin.setLocal(key, c.getValue().trim().replace(/^"|"$/g, ''))
        if (key === 'browser') this.onLocal()
        else this.onSetup()
      })
    })
  }
}
