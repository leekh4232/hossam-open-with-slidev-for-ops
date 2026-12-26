import './home'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { convert, frontmatterTheme } from '../src/convert'
import { clearBroken, findTheme, installCommand, isDeck, nodePlaces, themeCommand, themeEntry, THEMES_DIR, versionAtLeast } from '../src/env'
import { helperFolder } from '../src/helpers'
import { causeOf, cleanUp } from '../src/slidev'

const FILES: Record<string, string> = {
  '상추 6주차.png': '첨부/상추 6주차.png', 'img/a b.jpg': '텃밭/img/a b.jpg', 'bg.png': '첨부/bg.png', '둘째.md': '텃밭/둘째.md', './둘째.md': '텃밭/둘째.md', './bg.png': '첨부/bg.png',
}
const ext = (p: string) => p.slice(p.lastIndexOf('.'))
const run = (text: string, main = false) => convert(text, { main, resolve: n => FILES[n] ?? null, assetName: p => `f${Object.values(FILES).indexOf(p)}${ext(p)}` })
const out = (text: string) => run(text).text

test('그림 끼우기', () => {
  assert.equal(out('![[상추 6주차.png]]'), '![](./assets/f0.png)')
  assert.equal(out('![[상추 6주차.png|300]]'), '<img src="./assets/f0.png" alt="" width="300">')
  assert.equal(out('![[상추 6주차.png|상추|300x200]]'), '<img src="./assets/f0.png" alt="상추" width="300" height="200">')
  assert.equal(out('| ![[상추 6주차.png\\|300]] |'), '| <img src="./assets/f0.png" alt="" width="300"> |')
  assert.equal(out('![설명|300](img/a%20b.jpg)'), '<img src="./assets/f1.jpg" alt="설명" width="300">')
  assert.equal(out('![설명](<img/a b.jpg> "제목")'), '![설명](./assets/f1.jpg)')
  assert.equal(out('![원격|300](https://example.com/a.png)'), '<img src="https://example.com/a.png" alt="원격" width="300">')
  assert.equal(out('![원격](https://example.com/a.png)'), '![원격](https://example.com/a.png)')
  assert.equal(out('<img class="x" src="img/a b.jpg">'), '<img class="x" src="./assets/f1.jpg">')
})

test('링크', () => {
  assert.equal(out('[[상추 기르기|상추 일지]]와 [[토마토]]'), '상추 일지와 토마토')
  assert.equal(out('[[노트#제목]]'), '노트 > 제목')
  assert.equal(out('| [[노트\\|별칭]] |'), '| 별칭 |')
  assert.equal(out('[글자](다른%20노트.md) [쪽](3) [웹](https://a.com/x_(y)) [메일](mailto:a@b.c)'), '글자 [쪽](3) [웹](https://a.com/x_(y)) [메일](mailto:a@b.c)')
})

test('같은 노트의 제목 링크는 쪽 번호로 바꿈', () => {
  assert.equal(out('[[#심은 작물]]\n\n---\n\n# 둘\n\n---\nlayout: two-cols\n---\n\n## 심은 작물').split('\n')[0], '<Link to="3">심은 작물</Link>')
  assert.equal(out('[[#끝|여기]]\n\n---\nhide: true\n---\n\n# 숨김\n\n---\n\n# 끝').split('\n')[0], '<Link to="2">여기</Link>')
  assert.equal(out('[[#끝]]\n\n---\nsrc: ./둘째.md\n---\n\n---\n\n# 끝').split('\n')[0], '끝', '끼운 노트 뒤로는 쪽을 알 수 없음')
  assert.equal(out('[[#없음]]'), '없음')
})

test('콜아웃', () => {
  assert.equal(out('> [!note]\n> 본문'), '> [!NOTE]\n> 본문')
  assert.equal(out('> [!tip]- 물 주기\n> 아침'), '> [!TIP] 물 주기\n> 아침')
  assert.equal(out('> [!example]'), '> [!NOTE] Example')
  assert.equal(out('> [!bug] [[이름]]'), '> [!CAUTION] 이름')
  assert.equal(out('> [!처음보는]'), '> [!NOTE] 처음보는')
  assert.equal(out('> ![[상추 6주차.png]]'), '> ![](./assets/f0.png)')
})

test('형광펜, 주석, 블록 표시', () => {
  assert.equal(out('==중요== 그리고 ==[[노트]]=='), '<mark>중요</mark> 그리고 <mark>노트</mark>')
  assert.equal(out('a == b 그리고 c == d'), 'a == b 그리고 c == d')
  assert.equal(out('https://a.com/?x==1&y==2'), 'https://a.com/?x==1&y==2')
  assert.equal(out('앞 %%숨김%% 뒤'), '앞  뒤')
  assert.equal(out('앞 %%숨김\n---\n아직%% 뒤'), '앞 \n\n 뒤')
  assert.equal(out('문장 ^abc-1'), '문장')
  assert.equal(out('2^10'), '2^10')
})

test('코드와 수식은 바꾸지 않음', () => {
  for (const s of ['```md\n![[a.png]]\n%%x%%\n---\n```', '~~~\n[[a]]\n~~~', '> ```\n> [[a]]\n> ```', '`![[a.png]]`', '``a ` [[b]]``', '$x==y==z$', '$$\na %% b [[c]]\n$$', '`%%` 그리고 `%%`',
    '<script setup>\nif (a==b && c==d) x[[0]]\n</script>', '<!-- 발표자 노트 [[a]] -->', '<!--\n[[a]]\n-->', '- [ ] 할 일 #태그']) assert.equal(out(s), s)
  assert.equal(out('````md\n```\n[[a]]\n```\n````\n[[b]]'), '````md\n```\n[[a]]\n```\n````\nb')
})

test('알림에 줄과 쪽을 담음', () => {
  const r = run('---\ntheme: a\n---\n# 하나\n\n---\n\n![[물뿌리개.png]]\n![[다른 노트]] ![[영상.mp4]]')
  assert.deepEqual(r.issues, [
    { kind: 'missing', name: '물뿌리개.png', line: 7, page: 2 },
    { kind: 'unsupported', name: '다른 노트', line: 8, page: 2 },
    { kind: 'unsupported', name: '영상.mp4', line: 8, page: 2 },
  ])
  assert.ok(r.text.endsWith('물뿌리개.png\n다른 노트 영상.mp4'))
})

test('쪽 속성', () => {
  const r = run('---\nbackground: ./bg.png\nclass: text-center\n---\n\n---\nsrc: ./둘째.md#2,3\n---\n\n---\nimage: "[[bg.png]]"\n---\n\n---\nbackground: https://a.com/a.png\n---')
  assert.equal(r.text, '---\nbackground: ows-data-f2.png\nclass: text-center\n---\n\n---\nsrc: ./f3.md#2,3\n---\n\n---\nimage: ows-data-f2.png\n---\n\n---\nbackground: https://a.com/a.png\n---')
  assert.deepEqual([...r.notes], [['텃밭/둘째.md', 'f3.md']])
})

test('Slidev 설정을 첫 속성에 넣음', () => {
  assert.equal(run('# 글', true).text, '---\nmcp: false\neditor: false\n---\n# 글')
  assert.equal(run('---\ntheme: a\neditor: true\n---\n# 글', true).text, '---\nmcp: false\neditor: false\ntheme: a\n---\n# 글')
  assert.equal(run('---\n\n# 글', true).text, '---\nmcp: false\neditor: false\n---\n\n# 글')
  assert.equal(run('---\r\ntitle: x\r\n---\r\n# 글', true).text, '---\nmcp: false\neditor: false\ntitle: x\n---\n# 글')
})

test('노트의 테마', () => {
  assert.equal(frontmatterTheme('---\ntitle: x\ntheme: "seriph" # 설명\n---\n'), 'seriph')
  assert.equal(frontmatterTheme('# theme: a'), '')
  for (const front of ['theme:\ntitle: x', 'theme: # 설명\ntitle: x', 'theme: ""', 'theme: ~', 'theme: null', 'themeConfig:\n  theme: x']) assert.equal(frontmatterTheme(`---\n${front}\n---\n`), '', front)
  assert.equal(frontmatterTheme('---  \r\n"theme": "./a #1"\r\n---\r\n'), './a #1')
})

test('폴더로 적은 테마와 받다가 끊긴 테마', () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), '테마 시험-'))
  fs.mkdirSync(path.join(base, 'themes/x'), { recursive: true })
  for (const name of ['./themes/x', 'themes/x', '@/themes/x']) assert.equal(findTheme(name, base, ''), path.join(base, 'themes/x'), name)
  assert.equal(findTheme('themes/y', base, ''), '')
  assert.ok(THEMES_DIR.includes('ows-home-'), THEMES_DIR)
  const theme = themeEntry('bricks')!, dir = path.join(THEMES_DIR, 'node_modules', theme.pkg)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'package.json'), '{}')
  assert.equal(findTheme('bricks', '', ''), '')
  fs.writeFileSync(path.join(THEMES_DIR, 'package.json'), JSON.stringify({ dependencies: { [theme.pkg]: '1' } }))
  clearBroken(theme)
  assert.equal(findTheme('bricks', '', ''), dir)
  fs.writeFileSync(path.join(THEMES_DIR, 'package.json'), '{}')
  clearBroken(theme)
  assert.ok(!fs.existsSync(dir))
  fs.rmSync(base, { recursive: true })
})

const places = (platform: string, env: Record<string, string>, dirs: Record<string, string[]>, setting = '', shell = '') =>
  nodePlaces(setting, shell, { platform, env, home: platform === 'win32' ? 'C:\\Users\\홍 길동' : '/Users/홍 길동', list: d => dirs[d] ?? [] })

test('Node.js를 찾는 순서', () => {
  const mac = places('darwin', { PATH: '/usr/bin:/bin' }, { '/Users/홍 길동/.nvm/versions/node': ['v9.1.0', 'v24.4.0', 'v22.22.0'] }, '/my/node', '/shell/node')
  assert.deepEqual(mac.slice(0, 9), ['/my/node', '/usr/bin/node', '/bin/node', '/shell/node', '/opt/homebrew/bin/node', '/usr/local/bin/node',
    '/Users/홍 길동/.nvm/versions/node/v24.4.0/bin/node', '/Users/홍 길동/.nvm/versions/node/v22.22.0/bin/node', '/Users/홍 길동/.nvm/versions/node/v9.1.0/bin/node'])
  const win = places('win32', { Path: 'C:\\Windows;D:\\도구 모음\\node', ProgramFiles: 'C:\\Program Files', APPDATA: 'C:\\Users\\홍 길동\\AppData\\Roaming' }, { 'C:\\Users\\홍 길동\\AppData\\Roaming\\nvm': ['v24.4.0'] })
  assert.deepEqual(win.slice(0, 4), ['C:\\Windows\\node.exe', 'D:\\도구 모음\\node\\node.exe', 'C:\\Program Files\\nodejs\\node.exe', 'C:\\Users\\홍 길동\\AppData\\Roaming\\nvm\\v24.4.0\\node.exe'])
})

test('버전 비교', () => {
  assert.ok(versionAtLeast('v22.22.0', '22.22.0'))
  assert.ok(versionAtLeast('v23.0.0', '22.22.0'))
  assert.ok(!versionAtLeast('v22.9.9', '22.12.0'))
})

test('설치 명령', () => {
  assert.equal(installCommand('darwin'), 'npm install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium')
  assert.ok(installCommand('win32').startsWith('npm.cmd install -g '))
  assert.equal(themeCommand(themeEntry('bricks')!, '/a b/themes', 'darwin'), 'npm install --prefix "/a b/themes" --ignore-scripts --legacy-peer-deps "@slidev/theme-bricks@0.25.0" "vite@8.4.2"')
})

test('작업 폴더 정리', async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), '정리 시험-'))
  const dead = 2 ** 30   // 있을 수 없는 pid
  const make = (p: string, text = '') => { fs.mkdirSync(path.dirname(path.join(data, p)), { recursive: true }); fs.writeFileSync(path.join(data, p), text) }
  make(`obsidian/abc-${dead}/slides.md`); make(`obsidian/abc-${process.pid}/slides.md`); make('helpers/old/a.cjs')
  make('claims/port-1.json', JSON.stringify({ pid: dead, owner: dead, port: 1 }))
  make('claims/port-2.json', JSON.stringify({ pid: process.pid, owner: process.pid, port: 2 }))
  make('claims/port-3.json', JSON.stringify({ pid: dead, port: 3 }))
  make('claims/port-4.json', JSON.stringify({ pid: process.pid, owner: dead, port: 4 }))   // pid를 다른 프로그램이 이어받음
  make('themes/package.json')
  await cleanUp(data)
  assert.deepEqual(fs.readdirSync(path.join(data, 'obsidian')), [`abc-${process.pid}`])
  assert.deepEqual(fs.readdirSync(path.join(data, 'claims')).sort(), ['port-2.json', 'port-3.json'], '살아 있는 창과 원본 플러그인의 기록은 남김')
  assert.deepEqual(fs.readdirSync(path.join(data, 'helpers')), [path.basename(helperFolder(data))])
  assert.ok(fs.existsSync(path.join(data, 'themes/package.json')))

  const file = path.join(helperFolder(data), 'guard.cjs')
  const body = fs.readFileSync(file, 'utf8')
  fs.writeFileSync(file, '바뀜')
  helperFolder(data)
  assert.equal(fs.readFileSync(file, 'utf8'), body, '바뀐 보조 파일은 다시 씀')
  fs.rmSync(data, { recursive: true })
})

test('오류 원인 한 줄', () => {
  assert.equal(causeOf('시작\nError: theme not found\n    at a (b.js:1)\n[x] Failed to patch FloatingVue'), 'Error: theme not found')
})

test('읽기 모드에서 슬라이드로 볼 노트', () => {
  assert.equal(isDeck({ theme: '../_slidev-themes/jussam' }), true)
  assert.equal(isDeck({ slidev: true }), true)
  for (const fm of [undefined, {}, { theme: '' }, { theme: '  ' }, { slidev: false }, { slidev: 'true' }, { tags: ['여행'] }]) assert.equal(isDeck(fm), false, JSON.stringify(fm))
})
