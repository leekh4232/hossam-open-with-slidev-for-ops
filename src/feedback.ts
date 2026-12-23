// 「불편한 점 보내기」의 로그인과 이슈 등록. 모든 Hossam 앱의 공통 규격을 따름
// https://github.com/leekh4232/hossam-repo-sync/blob/main/docs/feedback-spec.md
// 옵시디언 밖(Node.js)에서도 시험하므로 통신과 보관은 밖에서 받음. 토큰과 device_code는 오류에도 넣지 않음
import * as fs from 'node:fs'
import * as path from 'node:path'

/** 모든 Hossam 앱이 함께 쓰는 GitHub App의 Client ID. 공개해도 되는 값 */
const CLIENT_ID = 'Iv23li9tblDqvQfLGF2q'
const REPO = 'leekh4232/hossam-open-with-slidev-for-ops'
export const ISSUES_PAGE = `https://github.com/${REPO}/issues`
export const REVOKE_PAGE = 'https://github.com/settings/apps/authorizations'
const ISSUES_URL = `https://api.github.com/repos/${REPO}/issues`
const DEVICE_URL = 'https://github.com/login/device/code'
const TOKEN_URL = 'https://github.com/login/oauth/access_token'
export const TITLE_MAX = 256
const REFRESH_EARLY = 5 * 60_000

export interface Answer { status: number; headers: Record<string, string>; text: string }
/** 상태 코드가 무엇이든 답을 돌려주고, 답을 받지 못했을 때만 오류를 냄 */
export type Post = (url: string, contentType: string, body: string, headers: Record<string, string>) => Promise<Answer>
export type Reason = 'offline' | 'loginBusy' | 'loginFailed' | 'expired' | 'denied' | 'flowOff' | 'badClient'
  | 'unsent' | 'unauthorized' | 'forbidden' | 'notFound' | 'closed' | 'invalid' | 'limited' | 'refused' | 'unexpected'

/** 등록되지 않은 것이 확실한 실패. answer는 GitHub이 답한 message */
export class FeedbackError extends Error {
  constructor(readonly reason: Reason, readonly detail = '', readonly answer = '') { super(reason) }
}
/** 보냈지만 등록됐는지 모름. 자동으로 다시 보내면 안 됨 */
export class MaybeRegistered extends Error {}
export class Cancelled extends Error {}

// ---------- 쓰던 글 ----------
export interface Draft { title: string; body: string; /** 보냈지만 등록됐는지 모르는 글 */ uncertain: boolean }
export const NO_DRAFT: Draft = { title: '', body: '', uncertain: false }

export function loadDraft(file: string): Draft {
  try { return { ...NO_DRAFT, ...JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Draft> } } catch { return NO_DRAFT }
}
/** 저장하지 못해도 글은 창에 남아 있으므로 막지 않음 */
export function saveDraft(file: string, draft: Draft): void {
  try {
    if (!draft.title.trim() && !draft.body.trim()) { fs.rmSync(file, { force: true }); return }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(draft), { mode: 0o600 })
  } catch { /* 위와 같음 */ }
}

// ---------- 보내기 한 번 ----------
/** 취소와 전송 시작 가운데 하나만 일어나게 함 */
export class Job {
  /** 이슈 등록 요청을 보내기 시작함. 이때부터는 취소할 수 없음 */
  posting = false
  private cancelled = false
  private wake = () => {}

  /** 이미 보내기 시작했으면 false */
  cancel(): boolean {
    if (this.posting) return false
    this.cancelled = true
    this.wake()
    return true
  }
  check(): void { if (this.cancelled) throw new Cancelled() }
  startPost(): void { this.check(); this.posting = true }
  async wait(seconds: number): Promise<void> {
    await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, seconds * 1000)
      this.wake = () => { clearTimeout(timer); resolve() }
    })
    this.check()
  }
}

// ---------- 로그인 ----------
type Data = Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v : '')
function parse(raw: string): Data {
  try {
    const data = JSON.parse(raw) as unknown
    return data && typeof data === 'object' ? data as Data : {}
  } catch { return {} }
}

/** 시각은 Date.now() 기준. 0이면 만료 없음 */
interface Tokens { access: string; accessUntil: number; refresh: string; refreshUntil: number }
const alive = (until: number, early = 0) => !until || Date.now() < until - early
/** 토큰이 없는 답(오류)이면 null */
function tokensIn(data: Data): Tokens | null {
  const access = text(data.access_token)
  const until = (seconds: unknown) => (seconds ? Date.now() + Number(seconds) * 1000 : 0)
  return access ? { access, accessUntil: until(data.expires_in), refresh: text(data.refresh_token), refreshUntil: until(data.refresh_token_expires_in) } : null
}

/** 기기 로그인의 답에 든 error */
const LOGIN_ERRORS: Record<string, Reason> = {
  expired_token: 'expired', access_denied: 'denied', device_flow_disabled: 'flowOff', incorrect_client_credentials: 'badClient',
}
function loginError(data: Data): FeedbackError {
  const error = text(data.error)
  const known = LOGIN_ERRORS[error]
  return known ? new FeedbackError(known) : new FeedbackError('loginFailed', error)
}

/** 토큰을 보관하는 곳. 쓸 수 없으면 save가 오류를 냄 */
export interface Store { load(): string | null; save(value: string): void; clear(): void }
/** 사용자가 브라우저에 입력할 코드. device_code는 화면으로 넘기지 않음 */
export interface DeviceCode { code: string; url: string }

/** 이 앱의 GitHub 로그인 */
export class Account {
  /** 거짓이면 보관하지 못해 앱을 끄면 로그아웃됨 */
  saved = true
  private tokens: Tokens | null = null
  private last: Promise<unknown> = Promise.resolve()
  constructor(readonly post: Post, private store: Store) {}

  signedIn(): boolean { return Boolean(this.tokens ??= this.load()) }

  /** 쓸 수 있는 토큰. 만료됐으면 갱신하고, 로그인해야 하면 null */
  token(): Promise<string | null> {
    return this.locked(async () => {
      const tokens = this.tokens ??= this.load()
      if (!tokens) return null
      if (alive(tokens.accessUntil, REFRESH_EARLY)) return tokens.access
      const fresh = tokens.refresh && alive(tokens.refreshUntil)
        ? tokensIn(await this.ask(TOKEN_URL, { grant_type: 'refresh_token', refresh_token: tokens.refresh })) : null
      this.keep(fresh)
      return fresh?.access ?? null
    })
  }

  /** 기기 로그인. 사용자가 브라우저에서 마칠 때까지 기다림 */
  async signIn(job: Job, onCode: (code: DeviceCode) => void): Promise<string> {
    const device = await this.ask(DEVICE_URL, {})
    job.check()
    const [deviceCode, code, url] = [text(device.device_code), text(device.user_code), text(device.verification_uri)]
    if (!deviceCode || !code || !url.startsWith('https://github.com/')) throw loginError(device)
    const deadline = Date.now() + (Number(device.expires_in) || 900) * 1000
    let interval = Number(device.interval) || 5
    onCode({ code, url })
    for (;;) {
      await job.wait(interval)
      if (Date.now() >= deadline) throw new FeedbackError('expired')
      let answer: Data
      try {
        answer = await this.ask(TOKEN_URL, { device_code: deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' })
      } catch (e) {
        if (!(e instanceof FeedbackError) || (e.reason !== 'offline' && e.reason !== 'loginBusy')) throw e
        interval += 5   // 잠깐 끊긴 것일 수 있어 코드가 만료될 때까지 천천히 다시 물음
        continue
      }
      const tokens = tokensIn(answer)
      if (tokens) {
        // 취소한 뒤에 도착한 토큰은 보관하지 않음
        await this.locked(() => { job.check(); this.keep(tokens) })
        return tokens.access
      }
      if (answer.error === 'slow_down') interval = Math.max(interval + 5, Number(answer.interval) || 0)
      else if (answer.error !== 'authorization_pending') throw loginError(answer)
    }
  }

  /** 이 컴퓨터의 로그인 정보를 지움. 보관한 곳에서 지우지 못하면 오류를 냄 */
  signOut(): Promise<void> {
    return this.locked(() => { this.tokens = null; this.saved = true; this.store.clear() })
  }
  /** 서버가 받지 않는 토큰을 버림 */
  expire(): Promise<void> { return this.locked(() => this.keep(null)) }

  /** 갱신을 동시에 두 번 하면 한쪽의 새 토큰이 무효가 되므로 차례로 함 */
  private locked<T>(run: () => T | Promise<T>): Promise<T> {
    const next = this.last.then(run)
    this.last = next.catch(() => {})
    return next
  }
  private load(): Tokens | null {
    try {
      const saved = parse(this.store.load() ?? '')
      return text(saved.access) ? saved as unknown as Tokens : null
    } catch { return null }
  }
  private keep(tokens: Tokens | null): void {
    this.tokens = tokens
    this.saved = true
    if (tokens) try { this.store.save(JSON.stringify(tokens)); return } catch { this.saved = false }
    try { this.store.clear() } catch { /* 무효가 된 옛 토큰이라 남아도 쓸 수 없음 */ }
  }
  /** 로그인 서버에 물음. GitHub은 실패도 error로 답하므로 그대로 돌려줌 */
  private async ask(url: string, fields: Record<string, string>): Promise<Data> {
    let answer: Answer
    try {
      answer = await this.post(url, 'application/x-www-form-urlencoded', new URLSearchParams({ client_id: CLIENT_ID, ...fields }).toString(), { Accept: 'application/json' })
    } catch { throw new FeedbackError('offline') }
    const { status } = answer
    if (status === 429 || status >= 500) throw new FeedbackError('loginBusy', `HTTP ${status}`)
    const data = parse(answer.text)
    if (status !== 200 && !data.error) throw new FeedbackError('loginFailed', `HTTP ${status}`)
    return data
  }
}

// ---------- 이슈 등록 ----------
export interface Issue { number: number; url: string }
const REFUSALS: Record<number, Reason> = { 401: 'unauthorized', 403: 'forbidden', 404: 'notFound', 410: 'closed', 422: 'invalid', 429: 'limited' }
/** 서버에 연결하기 전에 난 오류(Chromium의 이름). 여기에 없으면 요청이 나갔을 수 있다고 봄 */
const NOT_CONNECTED = /ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE|CONNECTION_REFUSED|CONNECTION_TIMED_OUT|PROXY_CONNECTION_FAILED|CERT_\w+)/

/** 이슈의 본문. about(앱 버전과 운영체제) 말고는 아무것도 붙이지 않음 */
export const issueBody = (body: string, about: string) => `${body.trim()}\n\n---\n\n${about}`.trimStart()

async function createIssue(post: Post, token: string, title: string, body: string): Promise<Issue> {
  let answer: Answer
  try {
    answer = await post(ISSUES_URL, 'application/json', JSON.stringify({ title, body }),
      { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2026-03-10', Authorization: `Bearer ${token}` })
  } catch (e) {
    throw NOT_CONNECTED.test(String(e)) ? new FeedbackError('unsent') : new MaybeRegistered()
  }
  const { status } = answer
  const data = parse(answer.text)
  if (status === 201 && typeof data.number === 'number' && text(data.html_url).startsWith('https://github.com/')) return { number: data.number, url: text(data.html_url) }
  if (status < 300 || status >= 500) throw new MaybeRegistered()   // 등록한 뒤에 답만 잘못됐을 수 있음
  const headers = Object.fromEntries(Object.entries(answer.headers).map(([k, v]) => [k.toLowerCase(), v]))
  const limited = status === 403 && ('retry-after' in headers || headers['x-ratelimit-remaining'] === '0')
  throw new FeedbackError(limited ? 'limited' : REFUSALS[status] ?? 'refused', `HTTP ${status}`, text(data.message).slice(0, 300))
}

/**
 * 로그인이 필요하면 이어서 하고 이슈를 등록함.
 * progress에는 코드를 보여 줄 때 DeviceCode를, 보내기 시작할 때 null을 넘김
 */
export async function send(account: Account, job: Job, draft: Draft, about: string, save: (draft: Draft) => void, progress: (code: DeviceCode | null) => void): Promise<Issue> {
  let token = await account.token()
  let signedInNow = !token
  for (;;) {
    token ??= await account.signIn(job, progress)
    job.startPost()
    progress(null)
    // 답을 받기 전에 앱이 꺼져도 다음에 알 수 있게 먼저 적어 둠
    save({ ...draft, uncertain: true })
    try {
      const issue = await createIssue(account.post, token, draft.title.trim(), issueBody(draft.body, about))
      save(NO_DRAFT)
      return issue
    } catch (e) {
      if (!(e instanceof FeedbackError)) throw e
      save(draft)   // 등록되지 않은 것이 확실하므로 보내기 전 상태로 되돌림
      if (e.reason !== 'unauthorized' || signedInNow) throw e
      await account.expire()
      token = null
      signedInNow = true
      job.posting = false
    }
  }
}
