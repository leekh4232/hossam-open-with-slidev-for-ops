// 「불편한 점 보내기」 창: 제목과 내용을 받아 GitHub 이슈로 등록함
import * as os from 'node:os'
import * as path from 'node:path'
import { Modal, requestUrl, type App, type FileSystemAdapter } from 'obsidian'
import { shell } from 'electron'
import { hash } from './deck'
import { DATA } from './env'
import { Account, Cancelled, FeedbackError, ISSUES_PAGE, Job, loadDraft, MaybeRegistered, REVOKE_PAGE, saveDraft, send, TITLE_MAX, type DeviceCode, type Draft, type Post, type Store } from './feedback'
import { button, commandBox, copy } from './guide'
import { t } from './i18n'
import type OpenWithSlidev from './main'

const TIMEOUT = 30_000
const SECRET = 'open-with-slidev-feedback'
type Part = string | { text: string; url: string }

/** requestUrl에는 시간 제한과 리디렉션 설정이 없음. 시간 제한만 여기서 둠 */
const post: Post = async (url, contentType, body, headers) => {
  let timer = 0
  const late = new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new Error('timeout')), TIMEOUT) })
  try {
    const { status, headers: answered, text } = await Promise.race([
      requestUrl({ url, method: 'POST', contentType, body, headers: { 'User-Agent': 'hossam-open-with-slidev-for-ops', ...headers }, throw: false }), late])
    return { status, headers: answered, text }
  } finally { window.clearTimeout(timer) }
}

/** 옵시디언의 SecretStorage. 이 컴퓨터에만 암호화해 두고 동기화하지 않음. 지우는 함수가 없어 빈 값으로 덮음 */
function secretStore({ secretStorage }: App): Store {
  // Linux에는 암호화하지 못하는 컴퓨터가 있고 플러그인이 그것을 알 수 없어 보관하지 않음
  if (process.platform !== 'darwin' && process.platform !== 'win32') return { load: () => null, save: () => { throw new Error('no secret storage') }, clear: () => {} }
  return { load: () => secretStorage.getSecret(SECRET), save: v => secretStorage.setSecret(SECRET, v), clear: () => secretStorage.setSecret(SECRET, '') }
}
export const newAccount = (app: App) => new Account(post, secretStore(app))

function osName(): string {
  const name = process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'Windows' : 'Linux'
  // Electron이 주는 함수. os.release()는 macOS에서 커널 버전을 돌려줌
  const electron = process as unknown as { getSystemVersion?(): string }
  return `${name} ${electron.getSystemVersion?.() ?? os.release()}`
}

export class FeedbackModal extends Modal {
  private job: Job | null = null
  private uncertain = false
  private readonly file: string
  private readonly about: string
  private subject!: HTMLInputElement
  private message!: HTMLTextAreaElement
  private login!: HTMLElement
  private status!: HTMLElement
  private who!: HTMLElement
  private signOutButton!: HTMLButtonElement
  private closeButton!: HTMLButtonElement
  private sendButton!: HTMLButtonElement

  constructor(plugin: OpenWithSlidev, private account: Account) {
    super(plugin.app)
    this.file = path.join(DATA, 'feedback', `${hash((plugin.app.vault.adapter as FileSystemAdapter).getBasePath())}.json`)
    this.about = `${plugin.manifest.name} ${plugin.manifest.version} · ${osName()}`
  }

  onOpen() {
    const { contentEl: el } = this
    this.setTitle(t.feedback)
    this.modalEl.addClass('ows-modal')
    const draft = loadDraft(this.file)
    this.uncertain = draft.uncertain
    el.createEl('p', { text: t.feedbackNotice })
    this.subject = el.createEl('label', { cls: 'ows-field', text: t.feedbackTitle }).createEl('input', { type: 'text', value: draft.title, placeholder: t.feedbackTitleHint, attr: { maxlength: TITLE_MAX } })
    this.message = el.createEl('label', { cls: 'ows-field', text: t.feedbackBody }).createEl('textarea', { placeholder: t.feedbackBodyHint, attr: { rows: 8, maxlength: 60000 } })
    this.message.value = draft.body
    for (const input of [this.subject, this.message]) input.addEventListener('input', () => { this.save(); this.sync() })
    el.createEl('p', { cls: 'ows-muted', text: t.feedbackAbout(this.about) })
    this.login = el.createDiv({ cls: 'ows-guide' })
    this.status = el.createDiv({ cls: 'ows-feedback-status', attr: { role: 'status' } })
    const foot = el.createDiv({ cls: 'ows-foot' })
    this.who = foot.createSpan()
    this.signOutButton = button(foot, t.signOut, () => void this.signOut())
    this.closeButton = button(foot, t.close, () => { if (this.job) this.cancel(); else this.close() })
    this.sendButton = button(foot, t.send, () => { if (this.uncertain) new AgainModal(this.app, () => void this.send(), () => this.clear()).open(); else void this.send() }, { cta: true })
    this.sync()
    if (this.uncertain) this.say(t.feedbackLast, ...t.feedbackMaybe(ISSUES_PAGE))
  }

  /** Esc, 바깥 누르기, 닫기 단추가 모두 여기로 옴. 보내는 중에는 결과를 받을 때까지 닫지 않음 */
  close() {
    if (this.stop()) super.close()
    else this.say(t.feedbackWait)
  }
  /** 진행 중인 로그인을 그만둠. 이미 보내기 시작했으면 false */
  stop(): boolean {
    if (this.job && !this.job.cancel()) return false
    this.job = null
    return true
  }
  private cancel() {
    if (!this.stop()) return
    this.finish()
    this.say(t.feedbackCancelled)
  }

  // ---------- 화면 ----------
  private draft(): Draft { return { title: this.subject.value, body: this.message.value, uncertain: this.uncertain } }
  private save() { saveDraft(this.file, this.draft()) }
  private say(...parts: Part[]) {
    this.status.empty()
    for (const p of parts) {
      if (typeof p === 'string') this.status.appendText(p)
      else this.status.createEl('a', { text: p.text, href: p.url })
    }
  }
  private sync() {
    const busy = Boolean(this.job)
    const signedIn = this.account.signedIn()
    this.subject.readOnly = this.message.readOnly = busy
    this.sendButton.disabled = busy || !this.subject.value.trim()
    this.closeButton.setText(busy ? t.cancel : t.close)
    this.signOutButton.disabled = busy
    this.signOutButton.toggle(signedIn)
    this.who.setText(!signedIn ? t.signedOut : this.account.saved ? t.signedIn : t.signedInForNow)
  }
  private finish() {
    this.job = null
    this.login.empty()
    this.closeButton.disabled = false
    this.sync()
  }
  private clear() {
    this.subject.value = this.message.value = ''
    this.uncertain = false
    this.save()
    this.sync()
    this.say()
  }

  // ---------- 보내기 ----------
  private async send() {
    const job = this.job = new Job()
    const current = () => this.job === job   // 취소한 뒤에 늦게 온 것은 버림
    this.sync()
    this.say(t.feedbackChecking)
    try {
      const issue = await send(this.account, job, this.draft(), this.about, d => saveDraft(this.file, d), code => { if (current()) this.progress(code) })
      if (!current()) return
      this.finish()
      this.clear()
      this.say(t.feedbackSent, { text: t.feedbackIssue(issue.number), url: issue.url })
    } catch (e) {
      if (!current() || e instanceof Cancelled) return
      this.finish()
      if (e instanceof MaybeRegistered || (job.posting && !(e instanceof FeedbackError))) {
        this.uncertain = true
        this.say(t.feedbackNoAnswer, ...t.feedbackMaybe(ISSUES_PAGE))
        return
      }
      // 예상하지 못한 오류의 글에는 토큰이 섞일 수 있어 보여 주지 않음
      const { reason, detail, answer } = e instanceof FeedbackError ? e : new FeedbackError('unexpected')
      this.say(`${t.feedbackErrors[reason]}${detail && ` (${detail})`}.\n${answer && `${t.feedbackAnswer(answer)}\n`}${t.feedbackKept}`)
    }
  }
  private progress(code: DeviceCode | null) {
    this.login.empty()
    this.closeButton.disabled = !code
    if (!code) { this.say(t.feedbackSending); return }
    const open = () => void shell.openExternal(code.url)
    this.login.createEl('p', { text: t.feedbackLogin })
    commandBox(this.login, code.code)
    const buttons = this.login.createDiv({ cls: 'ows-buttons' })
    button(buttons, t.copyCode, () => void copy(code.code), { icon: 'copy' })
    button(buttons, t.openAgain, open, { icon: 'external-link' })
    this.say(t.feedbackWaiting)
    open()
  }
  private async signOut() {
    const done = await this.account.signOut().then(() => true, () => false)
    this.sync()
    this.say(done ? t.signedOutDone : t.signOutFailed, ...t.feedbackRevoke(REVOKE_PAGE))
  }
}

/** 앞서 보낸 글이 등록됐는지 모를 때 다시 보낼지 물음 */
class AgainModal extends Modal {
  constructor(app: App, private again: () => void, private clear: () => void) { super(app) }
  onOpen() {
    const { contentEl: el } = this
    this.setTitle(t.feedback)
    this.modalEl.addClass('ows-modal')
    el.createEl('p', { text: t.feedbackAgainText })
    const foot = el.createDiv({ cls: 'ows-foot' })
    const choice = (text: string, run: () => void, cta = false) => button(foot, text, () => { this.close(); run() }, { cta })
    choice(t.seeIssues, () => void shell.openExternal(ISSUES_PAGE), true)
    choice(t.sendAgain, this.again)
    choice(t.clearDraft, this.clear)
    choice(t.cancel, () => {})
  }
}
