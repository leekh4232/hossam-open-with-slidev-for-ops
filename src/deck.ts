// 노트 하나의 미리보기. 노트를 작업 폴더에 변환해 두고 서버를 하나 띄움. 화면은 onChange를 듣고 다시 그림
import * as fs from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { FileSystemAdapter, getLinkpath, normalizePath, type App, type TFile } from 'obsidian'
import { convert, dataSlot, frontmatterTheme, type Issue } from './convert'
import { DATA, findTheme, type Found, type Setup } from './env'
import { PAGE_SETUP, Server, SlidevError } from './slidev'
import type OpenWithSlidev from './main'

export const fullPath = (app: App, p: string) => (app.vault.adapter as FileSystemAdapter).getFullPath(p)
export const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12)
const MIME: Record<string, string> = { jpg: 'jpeg', svg: 'svg+xml' }

/** 끝의 pid로 어느 옵시디언 창이 만든 것인지 앎 (slidev.ts의 cleanUp) */
export const workFolder = (app: App, file: TFile, use: 'p' | 'e') => path.join(DATA, 'obsidian', `${hash(fullPath(app, file.path))}${use}-${process.pid}`)

/** 노트 옆 public 폴더의 보관함 경로. `/`로 끝남. Slidev는 이 폴더의 파일을 `/그림.png`처럼 씀 */
const publicFolder = (file: TFile) => `${normalizePath(`${file.parent?.path ?? ''}/public`)}/`

export interface Notice { issue: Issue; path: string }
export interface Built { notices: Notice[]; /** 쓰인 파일의 보관함 경로 */ used: Set<string>; pictures: number }

/** 노트와 노트에 쓰인 그림, 노트 옆 public 폴더만 작업 폴더에 둠. 보관함은 읽기만 함 */
export async function build(app: App, file: TFile, dir: string): Promise<Built> {
  const notices: Notice[] = []
  const pictures = new Set<string>()
  const done = new Map<string, string>()   // 노트 경로 → 작업 폴더 안 이름
  const assets = path.join(dir, 'assets')
  fs.mkdirSync(assets, { recursive: true })

  const copy = async (from: string, target: string) => {
    const source = fullPath(app, from)
    const s = await fs.promises.stat(source)
    const old = await fs.promises.stat(target).catch(() => null)
    if (old && old.size === s.size && old.mtimeMs === s.mtimeMs) return
    await fs.promises.copyFile(source, target)
    await fs.promises.utimes(target, s.atime, s.mtime)
  }
  const add = async (note: TFile, name: string) => {
    done.set(note.path, name)
    const r = convert(await app.vault.read(note), {
      main: note === file,
      assetName: p => hash(p) + path.extname(p).toLowerCase(),
      resolve: link => {
        const found = app.metadataCache.getFirstLinkpathDest(getLinkpath(link), note.path)
          ?? app.vault.getFileByPath(normalizePath(path.posix.join(note.parent?.path ?? '', link)))
        return found?.path ?? null
      },
    })
    notices.push(...r.issues.map(issue => ({ issue: note === file ? issue : { ...issue, page: null }, path: note.path })))
    let text = r.text
    for (const [from, to] of r.assets) {
      pictures.add(from)
      await copy(from, path.join(assets, to))
      if (!text.includes(dataSlot(to))) continue
      const ext = path.extname(to).slice(1)
      const data = await fs.promises.readFile(path.join(assets, to), 'base64')
      text = text.replaceAll(dataSlot(to), `data:image/${MIME[ext] ?? ext};base64,${data}`)
    }
    for (const [from, to] of r.notes) {
      const other = app.vault.getFileByPath(from)
      if (other && !done.has(from)) await add(other, to)
    }
    // 끼운 노트와 그림을 먼저 두고, 임시 이름으로 쓴 뒤 바꿔 덮음. 반쯤 쓴 파일을 Slidev가 읽지 않음
    const target = path.join(dir, name)
    if (await fs.promises.readFile(target, 'utf8').catch(() => null) === text) return
    await fs.promises.writeFile(`${target}.tmp`, text)
    await fs.promises.rename(`${target}.tmp`, target)
  }
  const copyPublic = async () => {
    const [folder, target] = [publicFolder(file), path.join(dir, 'public')]
    const files = new Map(app.vault.getFiles().filter(f => f.path.startsWith(folder)).map(f => [f.path.slice(folder.length), f.path]))
    // 보관함에서 없어진 것을 먼저 지움. 나중에 지우면 이름의 대소문자만 바뀐 파일은 새 사본이 지워짐
    for (const name of await fs.promises.readdir(target, { recursive: true }).catch(() => [])) {
      const old = path.join(target, name)
      if (!files.has(name.replaceAll(path.sep, '/')) && (await fs.promises.stat(old)).isFile()) await fs.promises.rm(old)
    }
    for (const [name, from] of files) {
      await fs.promises.mkdir(path.dirname(path.join(target, name)), { recursive: true })
      await copy(from, path.join(target, name))
    }
  }
  await copyPublic()
  await add(file, 'slides.md')
  return { notices, used: new Set([...done.keys(), ...pictures]), pictures: pictures.size }
}

export type ThemeChoice = { name: string; dir: string }
/** 노트의 theme 속성, 설정의 기본 테마 순서로 고름. 찾지 못하면 dir이 빈 글자 */
export async function chooseTheme(plugin: OpenWithSlidev, file: TFile, setup: Setup): Promise<ThemeChoice> {
  const name = frontmatterTheme(await plugin.app.vault.read(file)) || plugin.settings.defaultTheme
  return { name, dir: name === 'none' ? name : findTheme(name, fullPath(plugin.app, file.parent?.path ?? ''), setup.slidev) }
}

export type State =
  | { kind: 'starting' } | { kind: 'live' }
  | { kind: 'setup'; found: Found & { ok: false } }
  | { kind: 'theme'; name: string }
  | { kind: 'error'; message: string; log: string }

export class Deck {
  state: State = { kind: 'starting' }
  notices: Notice[] = []
  theme: ThemeChoice = { name: '', dir: '' }
  onChange = new Set<() => void>()
  private used = new Set<string>()
  private server: Server | null = null
  private stopped = false
  private queue: Promise<void> = Promise.resolve()
  private readonly dir: string

  constructor(private plugin: OpenWithSlidev, readonly file: TFile) { this.dir = workFolder(plugin.app, file, 'p') }

  get url() { return this.server?.url ?? '' }
  get port() { return this.server?.port ?? 0 }
  uses(p: string) { return this.used.has(p) || p === this.file.path || p.startsWith(publicFolder(this.file)) }
  get hasMissing() { return this.notices.some(n => n.issue.kind === 'missing') }

  /** 노트를 다시 변환함. 서버가 없거나 테마가 바뀌었으면 서버도 다시 띄움. 겹쳐 부르면 차례로 함 */
  update(restart = false): Promise<void> {
    this.queue = this.queue.then(() => (this.stopped ? undefined : this.work(restart))).catch(async (e: unknown) => {
      if (this.stopped) return
      await this.halt()
      this.set({ kind: 'error', message: e instanceof Error ? e.message : String(e), log: e instanceof SlidevError ? e.log : '' })
    })
    return this.queue
  }
  async stop(): Promise<void> {
    this.stopped = true
    await this.server?.stop()
    await this.queue
    await fs.promises.rm(this.dir, { recursive: true, force: true }).catch(() => { /* 다음 실행 때 지움 */ })
  }

  private set(state: State) { this.state = state; for (const f of this.onChange) f() }
  private async halt() { const s = this.server; this.server = null; await s?.stop() }
  private async work(restart: boolean): Promise<void> {
    if (!this.server) this.set({ kind: 'starting' })
    const found = await this.plugin.setup()
    if (!found.ok) { await this.halt(); return this.set({ kind: 'setup', found }) }
    const before = this.theme.dir
    this.theme = await chooseTheme(this.plugin, this.file, found.setup)
    if (!this.theme.dir) { await this.halt(); return this.set({ kind: 'theme', name: this.theme.name }) }
    const built = await build(this.plugin.app, this.file, this.dir)
    // Slidev는 서버를 띄울 때 setup 폴더를 찾으므로 그 전에 둠
    const setup = path.join(this.dir, 'setup', 'main.js')
    if (!fs.existsSync(setup)) { fs.mkdirSync(path.dirname(setup), { recursive: true }); fs.writeFileSync(setup, PAGE_SETUP) }
    this.notices = built.notices
    this.used = built.used
    if (this.server && !restart && before === this.theme.dir) return this.set({ kind: 'live' })

    const port = this.port
    if (this.server) this.set({ kind: 'starting' })
    await this.halt()
    if (this.stopped) return
    const server = this.server = new Server({ setup: found.setup, data: DATA, dir: this.dir, theme: this.theme.dir }, () => {
      if (this.server !== server) return
      this.server = null
      this.set({ kind: 'error', message: '', log: server.log })
    })
    await server.start(this.plugin.settings.startPort, port)
    if (!this.stopped) this.set({ kind: 'live' })
  }
}
