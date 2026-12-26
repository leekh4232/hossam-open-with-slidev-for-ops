// 미리보기와 창이 함께 쓰는 조각: 버튼, 명령 상자, 준비 안내(S3, S5), 테마 안내
import { Notice, setIcon } from 'obsidian'
import { shell } from 'electron'
import { clearBroken, installCommand, themeCommand, type Found, type Theme } from './env'
import { t } from './i18n'
import type OpenWithSlidev from './main'

export function button(parent: HTMLElement, text: string, onClick: () => void, o: { cta?: boolean; icon?: string } = {}): HTMLButtonElement {
  const b = parent.createEl('button', { cls: o.cta ? 'mod-cta' : '' })
  if (o.icon) setIcon(b.createSpan({ cls: 'ows-icon' }), o.icon)
  b.createSpan({ text })
  b.addEventListener('click', onClick)
  return b
}
/** 서버를 띄우는 동안 가운데에 도는 아이콘만 둠. 화면 읽기 프로그램에는 글자로 알림 */
export function loading(parent: HTMLElement): void {
  const el = parent.createDiv({ cls: 'ows-loading', attr: { role: 'status', 'aria-label': t.starting } })
  setIcon(el.createSpan({ cls: 'ows-icon ows-busy' }), 'loader-circle')
}
export function heading(parent: HTMLElement, icon: string, text: string, cls = ''): void {
  const h = parent.createDiv({ cls: `ows-heading ${cls}`, attr: { role: 'heading', 'aria-level': '3' } })
  setIcon(h.createSpan({ cls: 'ows-icon' }), icon)
  h.createSpan({ text })
}
export function row(parent: HTMLElement, label: string, value: string, cls = ''): HTMLElement {
  const r = parent.createDiv({ cls: 'ows-row' })
  r.createSpan({ cls: 'ows-label', text: label })
  r.createSpan({ cls: `ows-value ${cls}`, text: value })
  return r
}
export async function copy(text: string): Promise<void> {
  await navigator.clipboard.writeText(text)
  new Notice(t.copied)
}
/** 터미널에서 실행할 명령. 플러그인이 대신 실행하지 않음 */
export const commandBox = (parent: HTMLElement, command: string) => parent.createDiv({ cls: 'ows-log', text: command })
const copyButton = (parent: HTMLElement, command: string, before = () => {}) => button(parent, t.copyCommand, () => { before(); void copy(command) }, { cta: true, icon: 'copy' })

export function setupGuide(el: HTMLElement, plugin: OpenWithSlidev, found: Found & { ok: false }, again: () => void): void {
  const retry = () => { plugin.forgetSetup(); again() }
  if (found.reason === 'slidev') {
    heading(el, 'download', t.needSlidev)
    el.createEl('p', { text: t.needSlidevText })
    commandBox(el, installCommand())
    const rows = el.createDiv({ cls: 'ows-rows' })
    row(rows, t.willGet, t.willGetText)
    row(rows, 'Node.js', t.nodeFound(found.nodeVersion), 'mod-success')
    const b = el.createDiv({ cls: 'ows-buttons' })
    copyButton(b, installCommand())
    button(b, t.findAgain, retry, { icon: 'refresh-cw' })
    const p = el.createEl('p', { cls: 'ows-muted', text: `${t.slidevElsewhere} ` })
    p.createEl('a', { text: t.openSettings, href: '#' }).addEventListener('click', e => { e.preventDefault(); plugin.openSettings() })
    return
  }
  heading(el, 'triangle-alert', found.nodeVersion ? t.oldNode(found.nodeVersion) : t.noNode, 'mod-warning')
  el.createEl('p', { text: t.needNodeText(found.need) })
  const b = el.createDiv({ cls: 'ows-buttons' })
  button(b, t.getNode, () => void shell.openExternal('https://nodejs.org/en/download'), { cta: true, icon: 'external-link' })
  button(b, t.findAgain, retry, { icon: 'refresh-cw' })
  const win = process.platform === 'win32'
  el.createEl('p', { cls: 'ows-muted', text: t.nodeElsewhere(win ? 'where.exe node' : 'which node') })
  const line = el.createDiv({ cls: 'ows-input-line' })
  const input = line.createEl('input', { type: 'text', placeholder: t.nodeExample(win ? 'C:\\Program Files\\nodejs\\node.exe' : '/opt/homebrew/bin/node'), value: plugin.local('node'), attr: { 'aria-label': t.nodePath } })
  const use = () => { plugin.setLocal('node', input.value.trim()); retry() }
  input.addEventListener('keydown', e => { if (e.key === 'Enter') use() })
  button(line, t.confirm, use)
}

export function themeGuide(el: HTMLElement, plugin: OpenWithSlidev, theme: Theme, again: () => void): HTMLElement {
  el.createEl('p', { text: t.themeCommandText(theme.name) })
  commandBox(el, themeCommand(theme))
  const b = el.createDiv({ cls: 'ows-buttons' })
  copyButton(b, themeCommand(theme), () => clearBroken(theme))
  button(b, t.findAgain, again, { icon: 'refresh-cw' })
  return b
}
