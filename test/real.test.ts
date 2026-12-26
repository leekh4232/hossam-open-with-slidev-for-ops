// 이 컴퓨터의 Node.js, Slidev, 브라우저로 실제로 실행해 봄. 옵시디언은 쓰지 않음
// OWS_BROWSER: 쓸 브라우저 경로(비우면 자동). OWS_THEME: 쓸 테마(비우면 default). OWS_CHROMIUM: Markdown을 명령으로 받은 Chromium으로 만듦
import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import * as http from 'node:http'
import { spawn } from 'node:child_process'
import type { App, TFile } from 'obsidian'
import { build } from '../src/deck'
import { findBrowser, findSetup, findTheme, type Setup } from '../src/env'
import { helperFolder } from '../src/helpers'
import { Exporter, PAGE_SETUP, Server, SlidevError, type Job } from '../src/slidev'
import { findPlaywright } from '../src/env'

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64')
const THEME = process.env.OWS_THEME || 'default'
const DECK = '---\nmcp: false\neditor: false\n---\n# 첫 쪽 글자\n\n<img src="./assets/a.png" alt="" width="300">\n\n---\n\n> [!TIP] 물 주기\n> 아침\n'

// 플러그인은 옵시디언 창 안에서 돌아 window 타이머를 씀. Node에서는 전역 객체로 대신함
if (!('window' in globalThis)) Object.assign(globalThis, { window: globalThis })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const get = (url: string) => fetch(url, { signal: AbortSignal.timeout(20000) })
const gone = async (url: string) => { for (let i = 0; i < 50; i++, await sleep(200)) if (await get(url).then(() => false, () => true)) return true; return false }

async function prepare(root: string): Promise<Job> {
  const found = await findSetup('', '')
  assert.ok(found.ok, `준비가 안 됨: ${JSON.stringify(found)}`)
  const theme = findTheme(THEME, root, found.setup.slidev)
  assert.ok(theme, `${THEME} 테마가 없음`)
  const dir = path.join(root, '작업 폴더')
  fs.mkdirSync(path.join(dir, 'assets'), { recursive: true })
  fs.writeFileSync(path.join(dir, 'assets', 'a.png'), PNG)
  fs.writeFileSync(path.join(dir, 'slides.md'), DECK)
  return { setup: found.setup, data: path.join(root, '자료'), dir, theme }
}

if (process.env.OWS_HOST) {
  // 갑자기 죽는 옵시디언 흉내. 아래 시험이 이 프로세스를 강제로 끝냄
  void prepare(process.env.OWS_HOST).then(async job => {
    const server = new Server(job, () => {})
    await server.start(3930)
    console.log(server.url)
    setInterval(() => {}, 1000)
  })
} else {
  const root = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), '한글 공백 '))   // Windows CI의 짧은 이름(RUNNER~1)을 폄
  let job: Job
  let setup: Setup
  test.before(async () => { job = await prepare(root); setup = job.setup; console.log(setup) })
  test.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 5 }))

  test('미리보기 서버: 시작과 종료, 포트 나누기', async () => {
    const server = new Server(job, () => {})
    await server.start(3930)
    const second = new Server(job, () => {})
    await second.start(3930)
    assert.notEqual(second.port, server.port)
    assert.match(await (await get(server.url)).text(), /<div id="app">/)
    await Promise.all([server.stop(), second.stop()])
    assert.ok(await gone(server.url))
    assert.deepEqual(fs.readdirSync(path.join(job.data, 'claims')), [])
  })

  test('부모가 강제로 끝나면 서버도 끝남', async () => {
    const host = spawn(process.execPath, [__filename], { env: { ...process.env, OWS_HOST: path.join(root, '강제 종료') }, stdio: ['ignore', 'pipe', 'inherit'] })
    const url = await new Promise<string>((resolve, reject) => {
      host.stdout.on('data', (d: Buffer) => { const m = /http\S+/.exec(String(d)); if (m) resolve(m[0]) })
      host.on('exit', () => reject(new Error('서버를 띄우지 못함')))
    })
    assert.ok((await get(url)).ok)
    host.kill('SIGKILL')
    assert.ok(await gone(url))
  })

  test('HTML은 한 파일', async () => {
    const file = await new Exporter(job).run('html', null, '', () => {})
    const html = fs.readFileSync(file, 'utf8')
    assert.ok(html.includes('첫 쪽 글자') && html.includes('data:image/png'))
    assert.ok(!/<(script|link)[^>]+(src|href)="\.\//.test(html), '바깥 파일을 부르지 않음')
  })

  test('노트 옆 public 그림을 / 경로로 쓴 노트도 HTML 한 파일로 만듦', async () => {
    const vault = path.join(root, 'public 그림')
    const put = (name: string, text: string) => { const f = path.join(vault, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text) }
    // 테마가 그림을 직접 읽는 경우: / 로 시작하는 경로를 디스크의 절대 경로로 읽음
    put('theme/package.json', '{"name":"slidev-theme-t","version":"1.0.0"}')
    put('theme/vite.config.mjs', `import { readFileSync } from 'node:fs'
export default { plugins: [{ name: 't', apply: 'build', enforce: 'pre', load(id) { if (id.endsWith('.svg')) return 'export default ' + JSON.stringify('data:image/svg+xml;base64,' + readFileSync(id, 'base64')) } }] }`)
    const svg = (name: string) => `<svg xmlns="http://www.w3.org/2000/svg"><title>${name}</title></svg>`
    const names = ['img', 'md', 'css', 'cover', 'icon']
    for (const name of names) put(`발표/public/art/${name}.svg`, svg(name))
    const write = (text: string) => put('발표/노트.md', text)
    write(`---
favicon: /art/icon.svg
background: /art/cover.svg
---

<img src="/art/img.svg" />

![](/art/md.svg)

<style>
h1 { background: url(/art/css.svg) }
</style>
`)
    // 노트를 작업 폴더로 옮기는 데 쓰는 것만 흉내 낸 보관함
    const app = {
      vault: {
        adapter: { getFullPath: (p: string) => path.join(vault, p) },
        read: (f: TFile) => fs.promises.readFile(path.join(vault, f.path), 'utf8'),
        getFiles: () => names.map(name => ({ path: `발표/public/art/${name}.svg` })),
      },
    } as unknown as App
    const note = { path: '발표/노트.md', parent: { path: '발표' } } as unknown as TFile
    const dir = path.join(root, 'public 작업 폴더')
    const make = async () => {
      await build(app, note, dir)
      return new Exporter({ ...job, dir, theme: path.join(vault, 'theme') }).run('html', null, '', () => {})
    }
    const html = fs.readFileSync(await make(), 'utf8')
    for (const name of names) assert.ok(html.includes(Buffer.from(svg(name)).toString('base64')), name)
    fs.writeFileSync(path.join(root, 'secret.svg'), svg('secret'))
    for (const src of ['/art/none.svg', '/../../secret.svg']) {
      write(`# q\n\n<img src="${src}" />\n`)
      await assert.rejects(make(), (e: unknown) => e instanceof SlidevError && e.log.includes(`파일을 찾지 못했습니다: ${src}`))
    }
  })

  const browser = findBrowser(process.env.OWS_BROWSER ?? '')
  test('PDF와 비밀번호', async () => {
    assert.ok(browser, '브라우저가 없음')
    console.log(browser)
    const file = await new Exporter(job).run('pdf', browser, '비밀 번호 1!', () => {})
    const pdf = fs.readFileSync(file)
    assert.ok(pdf.includes('/Encrypt'))
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['slides.pdf'], '암호 없는 PDF를 남기지 않음')
    const dist = path.join(helperFolder(job.data), 'qpdf', 'dist')
    interface Qpdf { FS: { writeFile(p: string, b: Uint8Array): void; readFile(p: string): Uint8Array }; callMain(args: string[]): number }
     
    const create = require(path.join(dist, 'qpdf.js')) as (o: object) => Promise<Qpdf>
    const opens = async (password: string) => {
      const q = await create({ locateFile: () => path.join(dist, 'qpdf.wasm'), noInitialRun: true, print() {}, printErr() {} })
      q.FS.writeFile('/in.pdf', pdf)
      try { q.callMain([`--password=${password}`, '--decrypt', '/in.pdf', '/out.pdf']); return q.FS.readFile('/out.pdf').length > 0 } catch { return false }
    }
    assert.ok(await opens('비밀 번호 1!'))
    assert.ok(!await opens('틀린 번호'))
    assert.ok(!await opens(''))
    process.exitCode = 0   // qpdf가 실패 코드를 남김
  })

  test('Markdown은 쪽마다 그림', async () => {
    const dir = await new Exporter(job).run('md', process.env.OWS_CHROMIUM ? { name: 'Chromium', path: '' } : browser, '', () => {})
    assert.deepEqual(fs.readdirSync(dir).sort(), ['1.png', '2.png', 'slides.md'])
    assert.equal((fs.readFileSync(path.join(dir, 'slides.md'), 'utf8').match(/!\[/g) ?? []).length, 2)
  })

  test('이름에 #이 든 폴더의 테마도 씀', async () => {
    const first = async (name: string) => {
      const theme = path.join(root, name, '테마')
      fs.mkdirSync(path.join(theme, 'layouts'), { recursive: true })
      fs.writeFileSync(path.join(theme, 'package.json'), '{"name":"slidev-theme-t","version":"1.0.0"}')
      fs.writeFileSync(path.join(theme, 'layouts', 'cover.vue'), '<template><div class="theme-cover" style="border: 20px solid blue"><slot /></div></template>')
      const html = await new Exporter({ ...job, theme }).run('html', null, '', () => {})
      assert.ok(fs.readFileSync(html, 'utf8').includes('theme-cover'))
      return fs.readFileSync(path.join(await new Exporter({ ...job, theme }).run('md', browser, '', () => {}), '1.png'))
    }
    assert.ok((await first('C# 수업')).equals(await first('수업')))
  })

  // 덱을 다른 폴더에 복사해 PDF와 Markdown으로 함께 내보냄
  const exportBoth = (name: string, change: (dir: string) => void) => Promise.all((['pdf', 'md'] as const).map(async format => {
    const dir = path.join(root, `${name} ${format}`)
    fs.cpSync(job.dir, dir, { recursive: true })
    change(dir)
    const started = Date.now()
    const made = await new Exporter({ ...job, dir }).run(format, browser, '', () => {})
    const files = format === 'md' ? fs.readdirSync(made).map(n => path.join(made, n)) : [made]
    assert.ok(files.length === (format === 'md' ? 3 : 1) && files.every(f => fs.statSync(f).size > 0))
    return Date.now() - started
  }))
  // 40초 뒤 응답하는 그림이 든 덱. front는 첫 속성에 더할 글
  const slowPicture = async (front: string, use: (change: (dir: string) => void) => Promise<void>) => {
    const server = http.createServer((_, res) => { setTimeout(() => { res.setHeader('content-type', 'image/png'); res.end(PNG) }, 40000) })
    await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
    const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/a.png`
    try {
      await use(dir => fs.writeFileSync(path.join(dir, 'slides.md'), DECK.replace('mcp: false', `mcp: false${front}`).replace('./assets/a.png', url)))
    } finally { server.closeAllConnections(); server.close() }
  }

  // Slidev가 읽지 않는 표기는 기본 제한 120초를 줄이지 않음
  test('40초 걸리는 그림이 있어도 내보냄', () => slowPicture('\nexport.timeout: 5000', async change => {
    for (const ms of await exportBoth('느린 그림', change)) assert.ok(ms > 40000, `그림을 기다리지 않음: ${ms}ms`)
  }))

  test('슬라이드가 34초 늦게 보여도 내보냄', async () => {
    const css = 'body { animation: late 34s step-end } @keyframes late { from { visibility: hidden } to { visibility: visible } }'
    for (const ms of await exportBoth('늦은 화면', dir => fs.writeFileSync(path.join(dir, 'style.css'), css))) assert.ok(ms > 34000, `슬라이드를 기다리지 않음: ${ms}ms`)
  })

  test('노트에 적은 시간 제한을 먼저 씀', async () => {
    for (const front of ['\nexport:\n  timeout: 5000', '\nconfig:\n  export:\n    timeout: 5000']) await slowPicture(front, async change => {
      await assert.rejects(exportBoth('짧은 제한', change), (e: unknown) => e instanceof SlidevError && e.log.includes('Timeout 5000ms exceeded'), front)
    })
  })

  test('보던 쪽을 옵시디언에 알림', async () => {
    assert.ok(browser, '브라우저가 없음')
    const dir = path.join(root, '쪽 알림')
    fs.cpSync(job.dir, dir, { recursive: true })
    fs.mkdirSync(path.join(dir, 'setup'))
    fs.writeFileSync(path.join(dir, 'setup', 'main.js'), PAGE_SETUP)
    const server = new Server({ ...job, dir }, () => {})
    await server.start(3930)
    // 이 시험에 쓰는 것만 적은 playwright의 형
    interface Page { goto(url: string): Promise<unknown>; waitForFunction(f: (k: number) => boolean, arg: number, o: object): Promise<unknown>; evaluate<T>(f: () => T): Promise<T>; frames(): { locator(s: string): { click(): Promise<void> } }[]; keyboard: { press(key: string): Promise<void> } }
    const { chromium } = require(findPlaywright(setup.slidev)) as { chromium: { launch(o: object): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } }
    const chrome = await chromium.launch({ executablePath: browser.path })
    // 브라우저 안에서 실행되므로 바깥 변수를 쓰지 않음
    let parent: http.Server | null = null
    const heard = () => (window as unknown as { pages: string[] }).pages
    try {
      // about:blank 안에서는 Slidev가 localStorage를 읽지 못해 뜨지 않으므로 부모 페이지도 주소로 띄움
      parent = http.createServer((_, res) => { res.setHeader('content-type', 'text/html'); res.end(`<iframe src="${server.url}2" width="800" height="450"></iframe><script>window.pages = []; addEventListener('message', e => pages.push(e.data.owsPage))</script>`) })
      await new Promise<void>(r => parent!.listen(0, '127.0.0.1', r))
      const page = await chrome.newPage()
      await page.goto(`http://127.0.0.1:${(parent.address() as { port: number }).port}/`)
      const pages = async (n: number) => { await page.waitForFunction(k => (window as unknown as { pages: string[] }).pages.length >= k, n, { timeout: 60000 }); return page.evaluate(heard) }
      assert.deepEqual(await pages(1), ['/2'], '주소의 쪽에서 시작함')
      await page.frames()[1]!.locator('body').click()   // 슬라이드에 초점을 둬야 키를 받음
      await page.keyboard.press('ArrowLeft')
      assert.deepEqual(await pages(2), ['/2', '/1'])
    } finally { parent?.close(); await chrome.close(); await server.stop() }
  })

  test('Slidev가 뜨지 않으면 원인을 알려 줌', async () => {
    const broken = { ...job, setup: { ...setup, slidev: root } }
    await assert.rejects(new Server(broken, () => {}).start(3930), (e: unknown) => e instanceof SlidevError && /cannot find module/i.test(e.message))
  })
}
