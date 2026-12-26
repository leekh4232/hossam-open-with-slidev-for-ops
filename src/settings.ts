// 설정 (시안 S18). 경로 세 가지는 컴퓨터마다 다르므로 동기화되는 data.json에 넣지 않음
import { PluginSettingTab, Setting, type SettingDefinitionItem } from 'obsidian'
import * as fs from 'node:fs'
import { shell } from 'electron'
import { DATA, findTheme, themeEntry, THEMES } from './env'
import { t } from './i18n'
import type OpenWithSlidev from './main'

export interface Settings { defaultTheme: string; autoRefresh: boolean; stopOnClose: boolean; readingSlides: boolean; startPort: number; exportFolder: string }
export const DEFAULTS: Settings = { defaultTheme: 'default', autoRefresh: true, stopOnClose: true, readingSlides: true, startPort: 3030, exportFolder: '' }
export type LocalKey = 'node' | 'slidev' | 'browser'

// 옵시디언 1.13의 선언형 설정. 저장할 때 다른 일(덱 갱신 등)도 해야 하므로 모든 줄을 render로 그림
export class SettingsTab extends PluginSettingTab {
  icon = 'presentation'
  constructor(private plugin: OpenWithSlidev) { super(plugin.app, plugin) }

  // 탭을 등록할 때 검색 색인용으로도 불리므로 여기서는 아무것도 실행하지 않음
  getSettingDefinitions(): SettingDefinitionItem[] {
    const { plugin } = this
    const s = plugin.settings
    const save = () => void plugin.saveSettings()
    let browser: Setting | undefined, node: Setting | undefined, slidev: Setting | undefined
    const showBrowser = () => { const b = plugin.browser(); browser?.setDesc(this.status('browser', b?.name ?? '')) }
    const showSetup = () => {
      for (const x of [node, slidev]) x?.setDesc(t.finding)
      void plugin.setup().then(f => {
        node?.setDesc(this.status('node', f.ok ? f.setup.nodeVersion : f.nodeVersion))
        slidev?.setDesc(this.status('slidev', f.ok ? f.setup.slidevVersion : ''))
      })
    }
    return [
      { name: t.defaultTheme, desc: t.defaultThemeText, render: theme => {
        // 중괄호가 필요함: Setting에는 then()이 있어, Promise 안에서 돌려주면 끝없이 되풀이됨
        void plugin.setup().then(found => { theme.addDropdown(c => {
          const slidev = found.ok ? found.setup.slidev : ''
          for (const x of THEMES) if (x.id === s.defaultTheme || findTheme(x.id, '', slidev)) c.addOption(x.id, x.name)
          c.setValue(themeEntry(s.defaultTheme)?.id ?? 'default').onChange(v => { s.defaultTheme = v; save(); plugin.updateDecks() })
        }) })
      } },
      { name: t.autoRefresh, desc: t.autoRefreshText, render: x => { x.addToggle(c => c.setValue(s.autoRefresh).onChange(v => { s.autoRefresh = v; save() })) } },
      { name: t.stopOnClose, desc: t.stopOnCloseText, render: x => { x.addToggle(c => c.setValue(s.stopOnClose).onChange(v => { s.stopOnClose = v; save() })) } },
      { name: t.readingSlides, desc: t.readingSlidesText, render: x => { x.addToggle(c => c.setValue(s.readingSlides).onChange(v => { s.readingSlides = v; save(); plugin.reading.sync() })) } },
      { name: t.startPort, desc: t.startPortText, render: x => { x.addText(c => c.setValue(String(s.startPort)).onChange(v => {
        const n = Number(v)
        if (Number.isInteger(n) && n >= 1024 && n <= 65535) { s.startPort = n; save() }
      })) } },
      { type: 'group', heading: t.exportCommand, items: [
        { name: t.folder, desc: t.exportFolderText, render: x => { x.addText(c => c.setPlaceholder(t.noteFolder).setValue(s.exportFolder).onChange(v => { s.exportFolder = v.trim(); save() })) } },
        { name: t.browser, render: x => { browser = this.local(x, 'browser', showBrowser); showBrowser() } },
      ] },
      { type: 'group', heading: t.nodeAndSlidev, items: [
        { name: t.nodePath, render: x => { node = this.local(x, 'node', showSetup) } },
        // 두 줄의 설명을 한 번에 채우므로 둘째 줄을 그린 뒤 찾음
        { name: t.slidevPath, render: x => { slidev = this.local(x, 'slidev', showSetup); showSetup() } },
        { name: t.dataFolder, desc: t.dataFolderText, render: x => { x.addButton(b => b.setButtonText(t.openFolder).onClick(() => { fs.mkdirSync(DATA, { recursive: true }); void shell.openPath(DATA) })) } },
      ] },
      { name: t.help, desc: t.helpText, render: x => { x.addButton(b => b.setButtonText(t.openHelp).onClick(() => plugin.openHelp())) } },
      { name: t.feedback, desc: t.feedbackText, render: x => { x.addButton(b => b.setButtonText(t.feedback).onClick(() => plugin.openFeedback())) } },
    ]
  }
  private status(key: LocalKey, now: string) {
    if (this.plugin.local(key)) return now ? t.now(now) : t.badPath
    return now ? t.autoNow(now) : t.autoNone
  }
  private local(setting: Setting, key: LocalKey, changed: () => void): Setting {
    return setting.addText(c => {
      c.setPlaceholder(t.auto).setValue(this.plugin.local(key))
      // 글자를 칠 때마다 프로그램을 실행해 보지 않게 칸을 떠날 때 확인함
      c.inputEl.addEventListener('change', () => {
        this.plugin.setLocal(key, c.getValue().trim().replace(/^"|"$/g, ''))
        changed()
      })
    })
  }
}
