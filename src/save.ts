// 내보낸 파일을 둘 자리를 확인하고 보관함에 넣음. 다 만든 뒤에만 쓰므로 실패하거나 중단하면 노트와 이전 결과가 그대로 있음
import * as fs from 'node:fs'
import * as path from 'node:path'
import { normalizePath, type App, type TAbstractFile, type TFile } from 'obsidian'
import { t } from './i18n'
import { Cancelled, type Format } from './slidev'

export interface Place { format: Format; folder: string; /** html, pdf의 파일 이름. md면 폴더 이름 */ name: string; mdName: string }

const join = (folder: string, name: string) => normalizePath(`${folder}/${name}`)
/** 맥과 윈도우는 대소문자와 한글 자모의 차이를 가리지 않고 같은 파일로 봄 */
const same = (a: string, b: string) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase()

/** p에 이미 있는 것. path는 실제 이름이고, 없으면 null. 보관함의 색인에 없는 파일도 찾음 */
async function existing(app: App, p: string): Promise<{ path: string; folder: boolean; indexed: TAbstractFile | null } | null> {
  const { vault } = app
  const stat = await vault.adapter.stat(p)
  if (!stat) return null
  const indexed = vault.getAbstractFileByPath(p) ?? vault.getAllLoadedFiles().find(f => same(f.path, p)) ?? null
  return { path: indexed?.path ?? p, folder: stat.type === 'folder', indexed }
}
export const targetOf = (c: Place) => join(c.folder, c.name)
export const isTaken = async (app: App, c: Place) => Boolean(await existing(app, targetOf(c)))

/** 이 자리에 내보낼 수 없는 까닭. 없으면 빈 글자 */
export async function placeProblem(app: App, note: TFile, c: Place): Promise<string> {
  const md = c.format === 'md'
  const names = md ? [c.name, c.mdName] : [c.name]
  if (names.some(n => !n)) return t.nameEmpty
  if (names.some(n => /[\\/:*?"<>|]|[. ]$/.test(n))) return t.badName
  const folder = normalizePath(c.folder)
  // 이미 있는 폴더는 이름을 따지지 않음. 맥에서 만든 폴더에는 윈도우가 받지 않는 글자가 있을 수 있음
  if (folder !== '/' && !app.vault.getFolderByPath(folder) && folder.split('/').some(n => /[:*?"<>|]|[. ]$/.test(n))) return t.badFolder
  for (let i = 1, parts = folder === '/' ? [] : folder.split('/'); i <= parts.length; i++) {
    const p = parts.slice(0, i).join('/')
    if (await existing(app, p).then(x => x && !x.folder)) return t.fileThere(p)
  }
  const target = targetOf(c)
  const there = await existing(app, target)
  if (there && there.folder !== md) return md ? t.fileThere(target) : t.folderThere(target)
  if (!md) return ''
  if (same(join(target, c.mdName), note.path)) return t.sameNote
  return await existing(app, join(target, c.mdName)).then(x => x?.folder) ? t.folderThere(join(target, c.mdName)) : ''
}

/** 다 만든 파일을 보관함에 넣음. 열어 볼 파일의 보관함 경로를 돌려줌 */
export async function save(app: App, note: TFile, made: string, c: Place, cancelled: () => boolean): Promise<string> {
  const { vault } = app
  const problem = await placeProblem(app, note, c)   // 만드는 동안 보관함이 바뀌었을 수 있음
  if (problem) throw new Error(problem)
  if (cancelled()) throw new Cancelled()
  const folder = async (p: string) => {
    let at = ''
    for (const name of p.split('/').filter(Boolean)) {
      const next = join(at, name)
      const there = await existing(app, next)
      if (!there) await vault.createFolder(next)
      at = there?.path ?? next
    }
    return at
  }
  const put = async (p: string, from: string) => {
    const b = await fs.promises.readFile(from)
    const data = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
    const there = await existing(app, p)
    const file = there && vault.getFileByPath(there.path)
    if (file) await vault.modifyBinary(file, data)
    else if (there) await vault.adapter.writeBinary(p, data)
    else await vault.createBinary(p, data)
    return there?.path ?? p
  }
  if (c.format !== 'md') return put(join(await folder(normalizePath(c.folder)), c.name), made)
  const target = await folder(targetOf(c))
  let saved = ''
  for (const n of await fs.promises.readdir(made)) {
    const at = await put(join(target, n === 'slides.md' ? c.mdName : n), path.join(made, n))
    if (n === 'slides.md') saved = at
  }
  return saved
}
