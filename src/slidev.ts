// Slidev를 별도 프로세스로 실행함: 미리보기 서버와 내보내기.
// 자식은 모두 IPC 연결을 연 채 띄우고 guard.cjs를 먼저 불러, 옵시디언이 어떻게 끝나든 함께 끝남
import * as fs from 'node:fs'
import * as http from 'node:http'
import * as net from 'node:net'
import * as path from 'node:path'
import { execFile, spawn, type ChildProcess } from 'node:child_process'
import { hasTimeout } from './convert'
import { helperFolder } from './helpers'
import { findPlaywright, type Browser, type Setup } from './env'

export interface Job { setup: Setup; data: string; /** slides.md가 든 작업 폴더 */ dir: string; /** 테마 폴더. 'none'이면 테마 없이 */ theme: string }

const sleep = (ms: number) => new Promise<void>(r => { window.setTimeout(r, ms) })
/** 디스크에 적힌 그대로의 경로. macOS는 한글 이름을 두 가지로 열어 주는데 Vite는 디스크의 이름만 씀 */
const diskPath = (p: string) => (fs.existsSync(p) ? fs.realpathSync.native(p) : p)
/** Slidev에 넘기는 경로. `C:\테마`처럼 역슬래시만 있으면 Slidev가 경로가 아니라 잘못된 테마 이름으로 봄 */
const slidevPath = (p: string) => (process.platform === 'win32' ? diskPath(p).replace(/\\/g, '/') : diskPath(p))

// ---------- 프로세스 ----------
interface Child { process: ChildProcess; text(): string }
function launch(job: Job, args: string[], env: Record<string, string>): Child {
  const { NODE_OPTIONS: _, ...parent } = process.env
  const key = Object.keys(parent).find(k => k.toUpperCase() === 'PATH') ?? 'PATH'
  const child = spawn(job.setup.node, args, {
    cwd: diskPath(job.dir),
    stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    windowsHide: true,
    env: { ...parent, [key]: [path.dirname(job.setup.node), parent[key]].filter(Boolean).join(path.delimiter), NO_COLOR: '1', ...env },
  })
  let text = ''
  for (const s of [child.stdout!, child.stderr!]) s.setEncoding('utf8').on('data', (d: string) => { text = (text + d).slice(-50000) })
  // eslint-disable-next-line no-control-regex -- 색 코드를 지움
  return { process: child, text: () => text.replace(/\x1b\[[0-9;]*m/g, '') }
}
/** 연결을 끊으면 guard.cjs가 스스로 끝냄. 2초 안에 끝나지 않으면 강제로 끝냄 */
function stop(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null || !child.pid) return Promise.resolve()
  return new Promise(resolve => {
    const timer = window.setTimeout(() => forceKill(child.pid!), 2000)
    child.once('exit', () => { window.clearTimeout(timer); resolve() })
    if (child.connected) child.disconnect()
  })
}
function forceKill(pid: number) {
  if (process.platform === 'win32') execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {})
  else try { process.kill(pid, 'SIGKILL') } catch { /* 이미 끝남 */ }
}
const alive = (pid: number) => { try { process.kill(pid, 0); return true } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM' } }

/** 원인으로 보이는 줄. 스택과, 정상 실행에도 찍히는 FloatingVue 경고는 건너뜀 */
export function causeOf(text: string): string {
  const lines = text.split(/[\r\n]+/).map(l => l.trim()).filter(l => l && !/^at /.test(l) && !l.includes('Failed to patch FloatingVue'))
  return [...lines].reverse().find(l => /error|not found|cannot|could not|failed|invalid|enoent|eacces/i.test(l)) ?? lines[lines.length - 1] ?? ''
}
export class SlidevError extends Error {
  constructor(text: string, readonly log: string) { super(text) }
}

// ---------- 다른 창, 원본 플러그인과 겹치지 않게 ----------
// data/claims/<이름>.json을 배타적으로 만든 쪽이 그 포트나 캐시를 씀. 형식은 원본 Hossam Open with Slidev for VSCode와 같음
interface Claim { pid: number; port?: number; file?: string; ready?: boolean; owner?: number }
const claimFile = (data: string, name: string) => path.join(data, 'claims', `${name}.json`)
const readClaim = (file: string): Claim | null => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) as Claim } catch { return null } }
function claim(data: string, name: string, info: Partial<Claim>): boolean {
  const file = claimFile(data, name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  for (let i = 0; i < 2; i++) {
    try { fs.writeFileSync(file, JSON.stringify({ ...info, pid: process.pid, owner: process.pid }), { flag: 'wx' }); return true } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
    }
    const old = readClaim(file)
    if (!old || alive(old.pid)) return false
    fs.rmSync(file, { force: true })
  }
  return false
}

/** host의 port가 비었는가. 모든 주소에 묶은 서버는 listen 검사에 안 걸릴 수 있어 접속도 해 봄 */
async function portFree(port: number, host: string): Promise<boolean> {
  const used = await new Promise<boolean>(resolve => {
    const c = net.connect({ port, host, timeout: 500 })
    const done = (r: boolean) => { c.destroy(); resolve(r) }
    c.once('connect', () => done(true)).once('error', () => done(false)).once('timeout', () => done(false))
  })
  return !used && new Promise<boolean>(resolve => {
    const server = net.createServer()
    server.once('error', (e: NodeJS.ErrnoException) => resolve(e.code !== 'EADDRINUSE')).listen(port, host, () => server.close(() => resolve(true)))
  })
}
/** Vite는 localhost를 ::1에 묶는 일이 많아 IPv4와 IPv6를 모두 봄 */
const isFree = async (port: number) => await portFree(port, '127.0.0.1') && await portFree(port, '::1')
const answers = (port: number) => new Promise<boolean>(resolve => {
  const req = http.get({ host: 'localhost', port, timeout: 2000 }, res => { res.resume(); resolve(true) })
  req.on('error', () => resolve(false)).on('timeout', () => req.destroy())
})

function slidevArgs(job: Job): string[] {
  const helpers = helperFolder(job.data)
  // glob-fix: "[01] 과목" 같은 대괄호 경로에서 컴포넌트를 찾게 함
  const preload = ['guard.cjs', 'vite-cache.cjs', ...(/[[\]]/.test(job.dir + job.theme) ? ['glob-fix.cjs'] : [])]
  return [...preload.flatMap(f => ['-r', path.join(helpers, f)]), path.join(job.setup.slidev, 'bin', 'slidev.mjs')]
}

// ---------- 미리보기 서버 ----------
/** 작업 폴더의 setup/main.js. 쪽이 바뀔 때마다 옵시디언에 알림. 읽기 모드가 보던 쪽을 기억하는 데 씀 (src/reading.ts) */
export const PAGE_SETUP = `export default ({ router }) => {
  if (window.parent !== window) router.afterEach(to => window.parent.postMessage({ owsPage: to.path }, '*'))
}
`
export class Server {
  port = 0
  private child: Child | null = null
  private stopped = false
  get url() { return `http://localhost:${this.port}/` }
  get log() { return this.child?.text() ?? '' }

  constructor(private job: Job, /** 스스로 끝났을 때 */ private onExit: () => void) {}

  /** 응답할 때까지 기다림. reuse는 방금 끈 서버의 포트라 잠시 기다려서라도 다시 씀 */
  async start(from: number, reuse = 0): Promise<void> {
    const { job } = this
    for (let i = 0; reuse && i < 25 && !await isFree(reuse); i++) await sleep(200)
    let port = reuse || from
    for (; port <= 65535; port++) if (await isFree(port) && claim(job.data, `port-${port}`, { port, file: path.join(job.dir, 'slides.md') })) break
    if (port > 65535) throw new SlidevError(`No free port from ${from}`, '')
    this.port = port
    const file = claimFile(job.data, `port-${port}`)
    if (this.stopped) { fs.rmSync(file, { force: true }); return }

    const child = this.child = launch(job, [...slidevArgs(job), 'slides.md', '--port', String(port), '--theme', slidevPath(job.theme)], { OWS_PORT: String(port) })
    let ended = false
    let ready = false
    child.process.on('error', () => { ended = true })
    child.process.on('exit', () => {
      ended = true
      fs.rmSync(file, { force: true })
      if (ready && !this.stopped) this.onExit()
    })
    const save = () => { if (child.process.pid && !ended) fs.writeFileSync(file, JSON.stringify({ port, file: path.join(job.dir, 'slides.md'), pid: child.process.pid, ready, owner: process.pid })) }
    save()
    for (const t0 = Date.now(); Date.now() - t0 < 120000 && !ended; await sleep(200)) {
      if (await answers(port) && !ended) { ready = true; save(); return }
    }
    if (this.stopped) return
    const log = child.text()
    await this.stop()
    fs.rmSync(file, { force: true })
    throw new SlidevError(causeOf(log) || 'No response', log)
  }

  async stop(): Promise<void> {
    this.stopped = true
    if (this.child) await stop(this.child.process)
  }
}

// ---------- 내보내기 ----------
export type Format = 'html' | 'pdf' | 'md'
export class Cancelled extends Error {}
/** Slidev의 기본값은 30초. 느린 컴퓨터나 늦게 오는 그림은 그보다 오래 걸림 */
const EXPORT_TIMEOUT = 120000

export class Exporter {
  private child: ChildProcess | null = null
  private cancelled = false
  constructor(private job: Job) {}

  /** 작업 폴더의 out/에 만들고 그 경로를 돌려줌. html과 pdf는 파일, md는 쪽 그림과 slides.md가 든 폴더 */
  async run(format: Format, browser: Browser | null, password: string, onEncrypt: () => void): Promise<string> {
    const { job } = this
    const outDir = path.join(diskPath(job.dir), 'out')
    fs.rmSync(outDir, { recursive: true, force: true })
    fs.mkdirSync(outDir)
    const helpers = helperFolder(job.data)
    const token = (info: object) => Buffer.from(JSON.stringify(info), 'utf8').toString('base64url')
    const guard = ['-r', path.join(helpers, 'guard.cjs')]
    if (format === 'html') {
      const out = path.join(outDir, 'slides.html')
      const root = slidevPath(job.dir)
      await this.step([...guard, path.join(helpers, 'build-html.cjs'), token({ entry: `${root}/slides.md`, root, out, theme: slidevPath(job.theme), slidevPath: job.setup.slidev })], {})
      return out
    }
    // 내보내기도 Vite 캐시를 쓰므로 동시에 도는 다른 내보내기와 겹치지 않는 캐시 이름을 차지함
    let slot = 1
    while (!claim(job.data, `export-${slot}`, {})) slot++
    try {
      const made = format === 'pdf' ? path.join(outDir, password ? 'plain.pdf' : 'slides.pdf') : path.join(outDir, 'md', 'slides.md')
      if (format === 'md') fs.mkdirSync(path.dirname(made))
      // 명령의 값이 노트의 export.timeout을 덮으므로, 노트에 적었으면 넘기지 않음
      const ownTimeout = hasTimeout(fs.readFileSync(path.join(job.dir, 'slides.md'), 'utf8'))
      await this.step(['-r', path.join(helpers, 'export-timeout.cjs'), ...slidevArgs(job), 'export', 'slides.md', '--format', format, '--output', made, '--theme', slidevPath(job.theme),
        ...(ownTimeout ? [] : ['--timeout', String(EXPORT_TIMEOUT)]), ...(browser?.path ? ['--executable-path', browser.path] : [])], { OWS_PORT: `export-${slot}` })
      if (format === 'md') return path.dirname(made)
      if (!password) return made
      onEncrypt()
      const out = path.join(outDir, 'slides.pdf')
      // 비밀번호는 환경 변수로만 넘김. 명령줄은 다른 프로그램이 볼 수 있음
      await this.step([...guard, path.join(helpers, 'encrypt.cjs'), token({ pkgDir: path.join(helpers, 'qpdf'), input: made, output: out })], { OWS_PDF_PASSWORD: password })
      return out
    } finally {
      fs.rmSync(claimFile(job.data, `export-${slot}`), { force: true })
      fs.rmSync(path.join(outDir, 'plain.pdf'), { force: true })
    }
  }

  async cancel(): Promise<void> {
    this.cancelled = true
    if (this.child) await stop(this.child)
  }

  private async step(args: string[], env: Record<string, string>): Promise<void> {
    if (this.cancelled) throw new Cancelled()
    const child = launch(this.job, args, env)
    this.child = child.process
    const code = await new Promise<number | string | null>(resolve => {
      child.process.on('error', e => resolve(e.message)).on('close', resolve)
    })
    this.child = null
    if (this.cancelled) throw new Cancelled()
    if (code !== 0) throw new SlidevError(causeOf(child.text()) || `exit ${code}`, child.text())
  }
}
export const canCapture = (setup: Setup) => Boolean(findPlaywright(setup.slidev))

// ---------- 남은 것 정리 ----------
/** pid가 정말 그 포트의 Slidev인가. 번호를 다른 프로그램이 이어받았을 수 있음 */
function isSlidevProcess(pid: number, port: number): Promise<boolean> {
  return new Promise(resolve => {
    const done = (_: unknown, out: string) => resolve(String(out).includes('slidev.mjs') && String(out).includes(`--port ${port}`))
    if (process.platform === 'win32') execFile('powershell', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], { windowsHide: true }, done)
    else execFile('ps', ['-ww', '-o', 'command=', '-p', String(pid)], done)
  })
}
/** 작업 폴더는 <data>/obsidian/<노트>-<옵시디언 창의 pid>. 창이 이미 사라진 것만 지움 */
export async function cleanUp(data: string): Promise<void> {
  const claims = path.join(data, 'claims')
  for (const name of fs.existsSync(claims) ? fs.readdirSync(claims) : []) {
    const c = readClaim(path.join(claims, name))
    if (!c?.owner || (alive(c.owner) && alive(c.pid))) continue   // owner가 없으면 원본 플러그인의 것임
    if (c.port && c.pid !== c.owner && alive(c.pid) && await isSlidevProcess(c.pid, c.port)) forceKill(c.pid)
    fs.rmSync(path.join(claims, name), { force: true })
  }
  const work = path.join(data, 'obsidian')
  for (const name of fs.existsSync(work) ? fs.readdirSync(work) : []) {
    const pid = Number(/-(\d+)$/.exec(name)?.[1])
    if (pid && !alive(pid)) fs.rmSync(path.join(work, name), { recursive: true, force: true })
  }
  const helpers = path.join(data, 'helpers')
  const current = path.basename(helperFolder(data))
  for (const name of fs.readdirSync(helpers)) if (name !== current) fs.rmSync(path.join(helpers, name), { recursive: true, force: true })
}
