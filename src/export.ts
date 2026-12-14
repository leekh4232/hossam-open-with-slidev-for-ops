// 내보내기 (시안 S10~S15): 형식과 이름을 고르는 창, 진행 창, 끝난 뒤 알림, 실패 창
import * as fs from 'node:fs'
import * as path from 'node:path'
import { Modal, normalizePath, Notice, Setting, setIcon, type App, type TFile } from 'obsidian'
import { shell } from 'electron'
import { build, chooseTheme, fullPath, workFolder } from './deck'
import { chromiumCommand, DATA, findPlaywright, installCommand, themeEntry, type Found } from './env'
import { button, commandBox, copy, heading, row, setupGuide, themeGuide } from './guide'
import { t } from './i18n'
import { Cancelled, Exporter, SlidevError, type Format } from './slidev'
import type OpenWithSlidev from './main'

const NAMES: Record<Format, string> = { html: 'HTML', pdf: 'PDF', md: 'Markdown' }
interface Choice { format: Format; folder: string; /** html, pdf의 파일 이름. md면 폴더 이름 */ name: string; mdName: string; password: string }
/** 다시 해 볼 수 있게 이유를 나눔 */
type Problem = { kind: 'setup'; found: Found & { ok: false } } | { kind: 'theme'; name: string } | { kind: 'browser' } | { kind: 'playwright' }
class Blocked extends Error { constructor(readonly problem: Problem) { super(problem.kind) } }

const join = (folder: string, name: string) => normalizePath(`${folder}/${name}`)
const withExt = (name: string, ext: string) => (name.toLowerCase().endsWith(`.${ext}`) ? name : `${name}.${ext}`)

export class ExportModal extends Modal {
  private folder: string
  private names: Record<Format, string>
  private mdName: string
  private locked = false
  private passwords = ['', '']
  private visible = false

  constructor(private plugin: OpenWithSlidev, private file: TFile, private format: Format = 'html') {
    super(plugin.app)
    const base = file.basename
    this.folder = plugin.settings.exportFolder || (file.parent?.isRoot() ? '' : file.parent?.path ?? '')
    this.names = { html: `${base}.html`, pdf: `${base}.pdf`, md: `${base}-slides` }
    this.mdName = `${base}-slides.md`
  }
  onOpen() { this.setTitle(t.exportTitle); this.modalEl.addClass('ows-modal'); this.render() }

  private render() {
    const { contentEl: el, format } = this
    el.empty()
    const seg = el.createDiv({ cls: 'ows-seg' })
    for (const [f, text] of [['html', t.htmlText], ['pdf', t.pdfText], ['md', t.mdText]] as const) {
      const b = seg.createEl('button', { attr: { 'aria-pressed': String(f === format) } })
      b.createEl('b', { text: NAMES[f] })
      b.createEl('small', { text })
      b.addEventListener('click', () => { this.format = f; this.render() })
    }
    const name = new Setting(el)
    const showExists = () => {
      const there = this.app.vault.getAbstractFileByPath(join(this.folder, format === 'md' ? this.names.md : withExt(this.names[format], format)))
      name.setDesc(there ? t.exists : format === 'md' ? t.mdFolderText : '')
      name.descEl.toggleClass('mod-warning', Boolean(there))
    }
    const folder = new Setting(el).setName(t.folder).setDesc(t.folderText).addText(c => c.setValue(this.folder).onChange(v => { this.folder = v.trim(); showExists() }))
    el.insertBefore(folder.settingEl, name.settingEl)
    name.setName(format === 'md' ? t.mdFolder : t.fileName).addText(c => c.setValue(this.names[format]).onChange(v => { this.names[format] = v.trim(); showExists() }))
    showExists()
    if (format === 'md') new Setting(el).setName(t.mdName).setDesc(t.mdNameText).addText(c => c.setValue(this.mdName).onChange(v => { this.mdName = v.trim() }))
    if (format === 'pdf') {
      new Setting(el).setName(t.usePassword).setDesc(t.usePasswordText).addToggle(c => c.setValue(this.locked).onChange(v => { this.locked = v; this.render() }))
      if (this.locked) {
        const inputs: HTMLInputElement[] = []
        for (const i of [0, 1]) {
          const s = new Setting(el).setName(i ? t.passwordAgain : t.password).setDesc(i ? '' : t.passwordText)
          s.addText(c => {
            c.setValue(this.passwords[i]!).onChange(v => { this.passwords[i] = v })
            c.inputEl.type = this.visible ? 'text' : 'password'
            inputs.push(c.inputEl)
          })
          if (!i) s.addExtraButton(b => b.setIcon('eye').setTooltip(t.showPassword).onClick(() => { this.visible = !this.visible; for (const n of inputs) n.type = this.visible ? 'text' : 'password' }))
        }
      }
    }
    const foot = el.createDiv({ cls: 'ows-foot' })
    const note = foot.createSpan({ text: format === 'html' ? t.htmlFoot : format === 'md' ? t.mdFoot : '', attr: { role: 'status' } })
    button(foot, t.cancel, () => this.close())
    button(foot, t.doExport, () => {
      const problem = this.check()
      if (problem) { note.setText(problem); note.addClass('mod-error'); return }
      this.close()
      startExport(this.plugin, this.file, {
        format, folder: this.folder, name: format === 'md' ? this.names.md : withExt(this.names[format], format), mdName: withExt(this.mdName, 'md'),
        password: format === 'pdf' && this.locked ? this.passwords[0]! : '',
      })
    }, { cta: true })
  }
  private check(): string {
    const names = this.format === 'md' ? [this.names.md, this.mdName] : [this.names[this.format]]
    if (names.some(n => !n)) return t.nameEmpty
    if (names.some(n => /[\\/:*?"<>|]/.test(n))) return t.badName
    if (this.format === 'pdf' && this.locked) {
      if (!this.passwords[0]) return t.passwordEmpty
      if (this.passwords[0] !== this.passwords[1]) return t.passwordDiffers
    }
    return ''
  }
}

/** 창을 닫아도 계속 진행하고 끝나면 알림이 뜸 */
class ProgressModal extends Modal {
  private started = Date.now()
  private timer = 0
  current = 0
  constructor(app: App, private name: string, private steps: { text: string; detail: string }[], private stopExport: () => void) { super(app) }
  onOpen() {
    this.setTitle(t.exporting(this.name))
    this.modalEl.addClass('ows-modal')
    this.render()
    this.timer = window.setInterval(() => this.render(), 1000)
  }
  onClose() { window.clearInterval(this.timer); this.timer = 0 }
  to(step: number) { this.current = step; if (this.timer) this.render() }
  private render() {
    const el = this.contentEl
    const focus = el.contains(activeDocument.activeElement) && activeDocument.activeElement?.getAttribute('data-ows')
    el.empty()
    const ul = el.createEl('ul', { cls: 'ows-steps' })
    this.steps.forEach((s, i) => {
      const li = ul.createEl('li', { cls: i > this.current ? 'ows-muted' : '' })
      setIcon(li.createSpan({ cls: `ows-icon ${i < this.current ? 'mod-success' : i === this.current ? 'ows-busy' : ''}` }), i < this.current ? 'check' : i === this.current ? 'loader-circle' : 'minus')
      li.createSpan({ text: s.text })
      li.createEl('small', { text: s.detail })
    })
    el.createEl('progress', { cls: 'ows-progress', attr: { max: this.steps.length, value: this.current, 'aria-label': t.exporting(this.name) } })
    const foot = el.createDiv({ cls: 'ows-foot' })
    foot.createSpan({ text: t.seconds(Math.round((Date.now() - this.started) / 1000)) })
    const buttons = [button(foot, t.stop, this.stopExport), button(foot, t.closeWindow, () => this.close())]
    buttons.forEach((b, i) => { b.dataset.ows = String(i); if (focus === String(i)) b.focus() })
  }
}

function startExport(plugin: OpenWithSlidev, file: TFile, c: Choice): void {
  const { app } = plugin
  const name = NAMES[c.format]
  let exporter: Exporter | null = null
  let cancelled = false
  const steps = [t.stepConvert, t.stepMake(name), ...(c.password ? [t.stepEncrypt] : []), t.stepSave].map(text => ({ text, detail: '' }))
  const progress = new ProgressModal(app, name, steps, () => { cancelled = true; void exporter?.cancel() })
  progress.open()
  const dir = workFolder(app, file, 'e')

  const work = async () => {
    const found = await plugin.setup()
    if (!found.ok) throw new Blocked({ kind: 'setup', found })
    const theme = await chooseTheme(plugin, file, found.setup)
    if (!theme.dir) throw new Blocked({ kind: 'theme', name: theme.name })
    const browser = c.format === 'html' ? null : plugin.browser()
    if (c.format !== 'html') {
      if (!findPlaywright(found.setup.slidev)) throw new Blocked({ kind: 'playwright' })
      if (!browser) throw new Blocked({ kind: 'browser' })
    }
    const built = await build(app, file, dir)
    steps[0]!.detail = t.converted(built.pictures, built.notices.length)
    if (cancelled) throw new Cancelled()
    progress.to(1)
    exporter = plugin.track(new Exporter({ setup: found.setup, data: DATA, dir, theme: theme.dir }))
    const made = await exporter.run(c.format, browser, c.password, () => progress.to(2))
    progress.to(steps.length - 1)
    return save(app, made, c)
  }
  const job = plugin.exporting.get(file.path) ?? Promise.resolve()
  // 같은 노트를 겹쳐 내보내면 작업 폴더가 같으므로 차례로 함
  const next = job.then(work).then(saved => {
    progress.close()
    doneNotice(app, name, saved, Boolean(c.password))
  }, (e: unknown) => {
    progress.close()
    if (e instanceof Cancelled) new Notice(t.cancelled)
    else new FailModal(plugin, file, c, e).open()
  }).finally(() => {
    if (exporter) plugin.untrack(exporter)
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  })
  plugin.exporting.set(file.path, next)
}

/** 다 만든 파일을 보관함에 넣음. 열어 볼 파일의 보관함 경로를 돌려줌 */
async function save(app: App, made: string, c: Choice): Promise<string> {
  const { vault } = app
  const folder = async (p: string) => { if (p && p !== '/' && !vault.getFolderByPath(p)) await vault.createFolder(p) }
  const put = async (p: string, from: string) => {
    const b = await fs.promises.readFile(from)
    const data = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
    const old = vault.getFileByPath(p)
    if (old) await vault.modifyBinary(old, data)
    else await vault.createBinary(p, data)
  }
  await folder(normalizePath(c.folder))
  const target = join(c.folder, c.name)
  if (c.format !== 'md') { await put(target, made); return target }
  await folder(target)
  for (const n of await fs.promises.readdir(made)) await put(join(target, n === 'slides.md' ? c.mdName : n), path.join(made, n))
  return join(target, c.mdName)
}

function doneNotice(app: App, name: string, saved: string, locked: boolean): void {
  const full = fullPath(app, saved)
  const size = fs.statSync(full).size
  const text = size < 1048576 ? `${Math.max(1, Math.round(size / 1024))}KB` : `${(size / 1048576).toFixed(1)}MB`
  const notice = new Notice(createFragment(f => {
    const head = f.createDiv({ cls: 'ows-done' })
    setIcon(head.createSpan({ cls: 'ows-icon mod-success' }), 'check')
    const body = head.createDiv()
    body.createEl('b', { text: t.done(name) })
    body.createDiv({ text: saved })
    if (!saved.endsWith('.md')) body.createDiv({ text: (locked ? t.locked : '') + text })
    const b = f.createDiv({ cls: 'ows-buttons' })
    button(b, t.openFile, () => void (saved.endsWith('.md') ? app.workspace.openLinkText(saved, '', 'tab') : shell.openPath(full)))
    button(b, t.showInFolder, () => shell.showItemInFolder(full))
  }), 15000)
  notice.messageEl.addClass('ows-notice')
}

class FailModal extends Modal {
  constructor(private plugin: OpenWithSlidev, private file: TFile, private c: Choice, private error: unknown) { super(plugin.app) }
  onOpen() {
    const { contentEl: el, plugin, file, c, error } = this
    const name = NAMES[c.format]
    this.modalEl.addClass('ows-modal')
    const again = () => { this.close(); startExport(plugin, file, c) }
    const problem = error instanceof Blocked ? error.problem : null
    if (problem?.kind === 'setup') return setupGuide(el, plugin, problem.found, again)
    this.setTitle(t.exportFailed(name))
    if (problem?.kind === 'theme') {
      const theme = themeEntry(problem.name)
      if (theme) { themeGuide(el, plugin, theme, again); return }
      el.createEl('p', { text: t.unknownTheme(problem.name) })
      button(el.createDiv({ cls: 'ows-foot' }), t.otherTheme, () => { this.close(); plugin.openThemes(file) }, { cta: true })
      return
    }
    if (problem) void plugin.setup().then(found => {
      const playwright = found.ok ? findPlaywright(found.setup.slidev) : ''
      const command = problem.kind === 'browser' ? chromiumCommand(playwright) : installCommand()
      el.createEl('p', { text: problem.kind === 'browser' ? t.noBrowser : t.noPlaywright })
      commandBox(el, command)
      row(el.createDiv({ cls: 'ows-rows' }), t.made, t.madeNone)
      const foot = el.createDiv({ cls: 'ows-foot' })
      if (problem.kind === 'browser') button(foot, t.browserPath, () => { this.close(); plugin.openSettings() })
      button(foot, t.asHtml, () => { this.close(); new ExportModal(plugin, file, 'html').open() })
      button(foot, t.copyCommand, () => void copy(command), { cta: true, icon: 'copy' })
    })
    else {
      const log = error instanceof SlidevError ? error.log.trim() : ''
      heading(el, 'circle-alert', error instanceof Error ? error.message : String(error), 'mod-error')
      row(el.createDiv({ cls: 'ows-rows' }), t.made, t.madeNone)
      if (log) commandBox(el, log.split('\n').slice(-12).join('\n'))
      const foot = el.createDiv({ cls: 'ows-foot' })
      if (log) button(foot, t.copyLog, () => void copy(log), { icon: 'copy' })
      button(foot, t.closeWindow, () => this.close(), { cta: true })
    }
  }
}
