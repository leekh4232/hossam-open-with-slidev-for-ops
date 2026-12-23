// 「불편한 점 보내기」의 핵심을 가짜 GitHub으로 봄: 로그인 답 처리, 갱신, 결과를 모름
import test from 'node:test'
import assert from 'node:assert/strict'
import { Account, Cancelled, FeedbackError, Job, MaybeRegistered, send, type Answer, type Draft, type Post } from '../src/feedback'

type Reply = Partial<Omit<Answer, 'text'>> & { data?: object } | Error
const DEVICE: Reply = { data: { device_code: '비밀', user_code: 'AB-12', verification_uri: 'https://github.com/login/device', interval: 5, expires_in: 900 } }
const TOKEN: Reply = { data: { access_token: 'new', expires_in: 28800, refresh_token: 'r2', refresh_token_expires_in: 1e7 } }
const CREATED: Reply = { status: 201, data: { number: 7, html_url: 'https://github.com/o/r/issues/7' } }
const error = (name: string, more = {}): Reply => ({ data: { error: name, ...more } })
const draft: Draft = { title: '제목', body: '내용', uncertain: false }

/** 기다리지 않고 기다릴 시간만 적음 */
class QuickJob extends Job {
  waits: number[] = []
  override async wait(seconds: number) { this.waits.push(seconds); this.check() }
}
/** 정해 둔 답을 차례로 돌려주는 가짜 GitHub */
function fake(replies: Reply[], saved: object | null = null) {
  const asked: { url: string; body: string; auth?: string }[] = []
  const drafts: Draft[] = []
  let secret = saved && JSON.stringify(saved)
  const post: Post = async (url, _type, body, headers) => {
    asked.push({ url, body, auth: headers.Authorization })
    const reply = replies.shift()
    assert.ok(reply, `예상하지 못한 요청: ${url}`)
    if (reply instanceof Error) throw reply
    return { status: reply.status ?? 200, headers: reply.headers ?? {}, text: JSON.stringify(reply.data ?? {}) }
  }
  const account = new Account(post, { load: () => secret, save: v => { secret = v }, clear: () => { secret = null } })
  const job = new QuickJob()
  const run = (d = draft) => send(account, job, d, '앱 1.0 · macOS 1', x => drafts.push(x), () => {})
  return { asked, drafts, account, job, run, secret: () => secret }
}
const failed = (reason: string) => (e: unknown) => e instanceof FeedbackError && e.reason === reason
const tokens = (accessUntil: number) => ({ access: 'old', accessUntil, refresh: 'r1', refreshUntil: 0 })

test('로그인을 기다렸다가 이어서 등록함', async () => {
  const f = fake([DEVICE, error('authorization_pending'), error('slow_down', { interval: 20 }), new Error('net::ERR_FAILED'), TOKEN, CREATED])
  assert.equal((await f.run()).number, 7)
  assert.deepEqual(f.job.waits, [5, 5, 20, 25])
  assert.equal(f.asked.at(-1)!.auth, 'Bearer new')
  assert.deepEqual(JSON.parse(f.asked.at(-1)!.body), { title: '제목', body: '내용\n\n---\n\n앱 1.0 · macOS 1' })
  assert.deepEqual(f.drafts.map(d => [d.title, d.uncertain]), [['제목', true], ['', false]])
})

test('로그인 실패는 등록하지 않고 멈춤', async () => {
  for (const [name, reason] of [['expired_token', 'expired'], ['access_denied', 'denied'], ['device_flow_disabled', 'flowOff'], ['incorrect_client_credentials', 'badClient'], ['other', 'loginFailed']] as const) {
    await assert.rejects(fake([DEVICE, error(name)]).run(), failed(reason))
  }
  await assert.rejects(fake([{ status: 503 }]).run(), failed('loginBusy'))
})

test('취소한 뒤에 도착한 토큰은 버림', async () => {
  const f = fake([DEVICE, TOKEN])
  const { post } = f.account
  Object.assign(f.account, { post: async (...a: Parameters<Post>) => { const r = await post(...a); if (f.asked.length === 2) f.job.cancel(); return r } })
  await assert.rejects(f.run(), Cancelled)
  assert.equal(f.secret(), null)
})

test('만료된 토큰은 한 번만 갱신해 바로 바꿔 둠', async () => {
  const f = fake([TOKEN], tokens(Date.now() + 60_000))
  assert.deepEqual(await Promise.all([f.account.token(), f.account.token()]), ['new', 'new'])
  assert.equal((JSON.parse(f.secret()!) as { refresh: string }).refresh, 'r2')
})

test('갱신 거절은 토큰을 버리고, 연결 실패는 남겨 둠', async () => {
  const refused = fake([error('bad_refresh_token')], tokens(1))
  assert.equal(await refused.account.token(), null)
  assert.equal(refused.secret(), null)
  const offline = fake([new Error('net::ERR_FAILED')], tokens(1))
  await assert.rejects(offline.account.token(), failed('offline'))
  assert.ok(offline.secret())
})

test('결과를 모르면 다시 보내지 않고 표시를 남김', async () => {
  for (const reply of [new Error('net::ERR_CONNECTION_RESET'), new Error('timeout'), { status: 502 }, { status: 201 }, { status: 200, data: [] }]) {
    const f = fake([reply], tokens(0))
    await assert.rejects(f.run(), MaybeRegistered)
    assert.equal(f.asked.length, 1)
    assert.equal(f.drafts.at(-1)!.uncertain, true)
    assert.equal(f.job.cancel(), false)
  }
})

test('확실한 실패는 보내기 전 표시로 되돌림', async () => {
  for (const [reply, reason] of [[new Error('net::ERR_INTERNET_DISCONNECTED'), 'unsent'], [{ status: 403 }, 'forbidden'], [{ status: 403, headers: { 'Retry-After': '60' } }, 'limited'], [{ status: 410 }, 'closed']] as const) {
    for (const uncertain of [false, true]) {
      const f = fake([reply], tokens(0))
      await assert.rejects(f.run({ ...draft, uncertain }), failed(reason))
      assert.equal(f.drafts.at(-1)!.uncertain, uncertain)
    }
  }
})

test('401이면 다시 로그인해 한 번만 더 보냄', async () => {
  const f = fake([{ status: 401 }, DEVICE, TOKEN, { status: 401 }], tokens(0))
  await assert.rejects(f.run(), failed('unauthorized'))
  assert.equal(f.asked.length, 4)
})
