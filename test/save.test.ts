// 내보낸 파일을 보관함에 넣는 규칙. 옵시디언 대신 임시 폴더를 보관함으로 씀
import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import type { App, TFile } from 'obsidian'
import { isTaken, placeProblem, save, type Place } from '../src/save'
import { Cancelled } from '../src/slidev'

/** 파일과 폴더가 든 보관함. 끝이 /면 폴더. hidden은 디스크에만 있고 옵시디언의 색인에는 없는 것 */
function vault(t: TestContext, files: string[], hidden: string[] = []) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), '보관함 ')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const at = (p: string) => path.join(root, p)
  const index = new Set<string>()
  const add = (p: string) => { for (let d = p; d !== '.'; d = path.posix.dirname(d)) index.add(d) }
  for (const p of [...files, ...hidden]) {
    fs.mkdirSync(p.endsWith('/') ? at(p) : path.dirname(at(p)), { recursive: true })
    if (!p.endsWith('/')) fs.writeFileSync(at(p), `원래 ${p}`)
    if (!hidden.includes(p)) add(p.replace(/\/$/, ''))
  }
  const isFolder = (p: string) => fs.statSync(at(p)).isDirectory()
  const get = (p: string, folder: boolean) => (index.has(p) && isFolder(p) === folder ? { path: p } : null)
  const write = (p: string, b: ArrayBuffer) => fs.writeFileSync(at(p), Buffer.from(b))
  const create = (p: string) => { if (fs.existsSync(at(p))) throw new Error('File already exists.'); add(p) }   // 옵시디언과 같음
  const app = { vault: {
    adapter: { stat: async (p: string) => (fs.existsSync(at(p)) ? { type: isFolder(p) ? 'folder' : 'file' } : null), writeBinary: async (p: string, b: ArrayBuffer) => write(p, b) },
    getAbstractFileByPath: (p: string) => (index.has(p) ? { path: p } : null),
    getFileByPath: (p: string) => get(p, false), getFolderByPath: (p: string) => get(p, true),
    getAllLoadedFiles: () => [...index].map(p => ({ path: p })),
    createFolder: async (p: string) => { create(p); fs.mkdirSync(at(p)) },
    createBinary: async (p: string, b: ArrayBuffer) => { create(p); write(p, b) },
    modifyBinary: async (f: { path: string }, b: ArrayBuffer) => write(f.path, b),
  } } as unknown as App
  const read = (p: string) => fs.readFileSync(at(p), 'utf8')
  const tree = () => fs.readdirSync(root, { recursive: true }).map(n => String(n).replaceAll('\\', '/')).filter(n => !isFolder(n)).sort()
  return { app, read, tree }
}
const note = (p: string) => ({ path: p }) as TFile
const html = (folder: string, name: string): Place => ({ format: 'html', folder, name, mdName: '' })
const md = (folder: string, name: string, mdName: string): Place => ({ format: 'md', folder, name, mdName })
function made(t: TestContext) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '결과 '))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  for (const n of ['slides.md', '1.png']) fs.writeFileSync(path.join(dir, n), `새 ${n}`)
  return dir
}
/** 대소문자만 다른 이름을 같은 파일로 보는 디스크인가 */
const loose = fs.existsSync(os.tmpdir().toUpperCase())

test('Markdown 결과가 원본 노트와 같은 자리이면 막고, 원본은 그대로임', async t => {
  const v = vault(t, ['강의/노트.md', '강의/그림.png'])
  for (const c of [md('', '강의', '노트.md'), md('/', '강의', '노트.md'.normalize('NFD')), md('', '강의', '노트.MD')]) {
    assert.match(await placeProblem(v.app, note('강의/노트.md'), c), /원본 노트/)
    await assert.rejects(save(v.app, note('강의/노트.md'), made(t), c, () => false), /원본 노트/)
  }
  assert.equal(v.read('강의/노트.md'), '원래 강의/노트.md')
  assert.deepEqual(v.tree(), ['강의/그림.png', '강의/노트.md'])
})

test('중단하면 노트와 이전 결과가 그대로임', async t => {
  const v = vault(t, ['a.md', 'a.html', 'a-slides/a-slides.md'])
  await assert.rejects(save(v.app, note('a.md'), path.join(made(t), '1.png'), html('', 'a.html'), () => true), Cancelled)
  await assert.rejects(save(v.app, note('a.md'), made(t), md('', 'a-slides', 'a-slides.md'), () => true), Cancelled)
  await assert.rejects(save(v.app, note('a.md'), path.join(made(t), '없는 결과'), html('', 'a.html'), () => false), /ENOENT/)
  assert.deepEqual(v.tree().map(p => v.read(p)), ['원래 a-slides/a-slides.md', '원래 a.html', '원래 a.md'])
})

test('새 결과와 다시 내보낸 결과', async t => {
  const v = vault(t, ['a.md'])
  for (let i = 0; i < 2; i++) {
    assert.equal(await save(v.app, note('a.md'), path.join(made(t), '1.png'), html('새 폴더/안', 'a #1.html'), () => false), '새 폴더/안/a #1.html')
    assert.equal(await save(v.app, note('a.md'), made(t), md('', 'a-slides', 'b.md'), () => false), 'a-slides/b.md')
  }
  assert.deepEqual(v.tree(), ['a-slides/1.png', 'a-slides/b.md', 'a.md', '새 폴더/안/a #1.html'])
  assert.equal(v.read('a-slides/b.md'), '새 slides.md')
})

test('옵시디언의 색인에 없는 결과도 덮어씀', async t => {
  const v = vault(t, ['a.md'], ['a.html', '숨음/x'])
  assert.ok(await isTaken(v.app, html('', 'a.html')))
  assert.ok(!await isTaken(v.app, html('', 'b.html')))
  for (const c of [html('', 'a.html'), html('숨음', 'a.html')]) await save(v.app, note('a.md'), path.join(made(t), '1.png'), c, () => false)
  assert.equal(v.read('a.html'), '새 1.png')
})

test('대소문자만 다른 결과와 폴더는 있던 이름으로 덮어씀', { skip: !loose && '대소문자를 가리는 디스크임' }, async t => {
  const v = vault(t, ['a.md', 'Out/A.html'])
  assert.ok(await isTaken(v.app, html('out', 'a.html')))
  assert.equal(await save(v.app, note('a.md'), path.join(made(t), '1.png'), html('out', 'a.html'), () => false), 'Out/A.html')
  assert.equal(v.read('Out/A.html'), '새 1.png')
  assert.equal(await save(v.app, note('a.md'), path.join(made(t), '1.png'), html('out', 'b.html'), () => false), 'Out/b.html')
})

test('내보낼 수 없는 자리', async t => {
  const odd = process.platform === 'win32' ? [] : ['이상한 이름?./']   // 윈도우에는 만들 수 없음
  const v = vault(t, ['a.md', '파일', '폴더.html/', ...odd])
  const problem = (c: Place) => placeProblem(v.app, note('a.md'), c)
  for (const folder of ['..', '../밖', 'a/../..', 'a/.', 'a ', 'a|b', 'C:\\밖', '끝점.']) assert.match(await problem(html(folder, 'a.html')), /저장 위치/, folder)
  for (const name of ['..', '.', 'a/b', 'a:b', '끝점.']) assert.match(await problem(md('', name, 'b.md')), /이름은/, name)
  assert.match(await problem(md('', '', 'b.md')), /입력하세요/)
  assert.match(await problem(html('파일/안', 'a.html')), /파일이 있습니다/)
  assert.match(await problem(html('', '폴더.html')), /폴더가 있습니다/)
  assert.match(await problem(md('', '파일', 'b.md')), /파일이 있습니다/)
  for (const c of [html('', 'a.html'), html('/', 'a.html'), html('새/폴더', 'a.html'), ...odd.map(p => html(p.slice(0, -1), 'a.html')), md('', 'a-slides', 'a.md')]) assert.equal(await problem(c), '', c.folder)
})
