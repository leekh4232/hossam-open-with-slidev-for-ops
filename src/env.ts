// 이 컴퓨터에서 Node.js, Slidev, 테마, 브라우저를 찾고, 없을 때 보여 줄 설치 명령을 만듦. 아무것도 설치하지 않음
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { execFile } from 'node:child_process'
import catalog from './helpers/themes.json'

/** 받은 테마와 작업용 사본을 두는 폴더 */
export const DATA = path.join(os.homedir(), '.open-with-slidev')
export const THEMES_DIR = path.join(DATA, 'themes')
/** Slidev를 아직 찾지 못했을 때 보여 줄 값. 53.3.1이 요구하는 버전임 */
const NODE_NEEDED = '22.22.0'

export interface Theme { id: string; pkg: string; version: string; name: string; description: string; descriptionEn: string; source: string }
export const THEMES: Theme[] = catalog

export interface Setup { node: string; nodeVersion: string; slidev: string; slidevVersion: string }
export type Found = { ok: true; setup: Setup } | { ok: false; reason: 'node' | 'slidev'; need: string; nodeVersion: string }

const isFile = (p: string) => { try { return fs.statSync(p).isFile() } catch { return false } }
const list = (dir: string) => { try { return fs.readdirSync(dir) } catch { return [] } }
/** 명령의 출력. 실패하면 빈 글자 */
const output = (file: string, args: string[]) => new Promise<string>(resolve => {
  execFile(file, args, { timeout: 15000, windowsHide: true }, (err, stdout) => resolve(err ? '' : stdout))
})

export function versionAtLeast(version: string, need: string): boolean {
  const [a, b] = [version, need].map(v => v.replace(/^v/, '').split(/[.-]/).map(Number))
  for (let i = 0; i < 3; i++) if (a![i] !== b![i]) return (a![i] ?? 0) > (b![i] ?? 0)
  return true
}

interface System { platform: string; env: Record<string, string | undefined>; home: string; list(dir: string): string[] }
const here: System = { platform: process.platform, env: process.env, home: os.homedir(), list }

/** Node.js가 있을 만한 자리. 앞에 있을수록 먼저 씀. shell은 로그인 셸이 알려 준 경로 */
export function nodePlaces(setting: string, shell: string, s: System = here): string[] {
  const win = s.platform === 'win32'
  const join = (...p: string[]) => (win ? path.win32 : path.posix).join(...p)
  const name = win ? 'node.exe' : 'node'
  const each = (dir: string | undefined, ...rest: string[]) => !dir ? [] : s.list(dir)
    .sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).map(v => join(dir, v, ...rest, name))
  const inPath = (s.env.PATH ?? s.env.Path ?? '').split(win ? ';' : ':').filter(Boolean).map(d => join(d, name))
  const { ProgramFiles, APPDATA, LOCALAPPDATA, NVM_SYMLINK } = s.env
  const known = win
    ? [
        ...(ProgramFiles ? [join(ProgramFiles, 'nodejs', name)] : []),
        ...(NVM_SYMLINK ? [join(NVM_SYMLINK, name)] : []),
        ...each(APPDATA && join(APPDATA, 'nvm')),
        ...each(APPDATA && join(APPDATA, 'fnm', 'node-versions'), 'installation'),
        ...(LOCALAPPDATA ? [join(LOCALAPPDATA, 'Volta', 'bin', name)] : []),
        ...(ProgramFiles ? [join(ProgramFiles, 'Volta', name)] : []),
      ]
    : [
        '/opt/homebrew/bin/node', '/usr/local/bin/node',
        ...each(join(s.home, '.nvm/versions/node'), 'bin'),
        ...each(join(s.home, 'Library/Application Support/fnm/node-versions'), 'installation/bin'),
        ...each(join(s.home, '.local/share/fnm/node-versions'), 'installation/bin'),
        join(s.home, '.volta/bin/node'),
      ]
  return [...new Set([setting, ...inPath, shell, ...known].filter(Boolean))]
}

/** 옵시디언이 받은 PATH에는 Homebrew나 nvm이 없는 일이 많아 로그인 셸에 물어봄 */
async function askShell(): Promise<string> {
  if (process.platform === 'win32') return ''
  const out = await output(process.env.SHELL || '/bin/zsh', ['-lic', 'command -v node'])
  return out.split('\n').map(l => l.trim()).filter(l => l.startsWith('/')).pop() ?? ''
}

const isSlidev = (dir: string) => isFile(path.join(dir, 'bin', 'slidev.mjs')) && isFile(path.join(dir, 'dist', 'index.mjs'))
/** @slidev/cli 폴더, 또는 그것을 설치한 프로젝트 폴더 */
export function slidevAt(dir: string): string {
  return !dir ? '' : [dir, path.join(dir, 'node_modules', '@slidev', 'cli'), path.join(dir, '@slidev', 'cli')].find(isSlidev) ?? ''
}
/** npm install -g가 쓰는 폴더. npm을 셸 없이 Node로 직접 실행해 한글이나 공백이 든 경로에서도 안전함 */
async function globalRoot(node: string): Promise<string> {
  const places = [node, fs.realpathSync(node)].flatMap(n => [
    path.join(path.dirname(n), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    path.join(path.dirname(n), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ])
  const cli = places.find(isFile)
  return cli ? (await output(node, [cli, 'root', '-g'])).trim().split(/\r?\n/).pop() ?? '' : ''
}
const readPackage = (dir: string) => JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) as { version: string; engines?: { node?: string } }

export async function findSetup(nodeSetting: string, slidevSetting: string): Promise<Found> {
  let best = ''        // 찾은 Node.js 가운데 가장 높은 버전
  let need = NODE_NEEDED
  for (const node of nodePlaces(nodeSetting, await askShell())) {
    if (!isFile(node)) continue
    const nodeVersion = (await output(node, ['--version'])).trim()
    if (!/^v\d+\.\d+\.\d+/.test(nodeVersion)) continue
    if (!best || versionAtLeast(nodeVersion, best)) best = nodeVersion
    // 설정한 경로에 없으면 자동으로 찾음
    const slidev = (slidevSetting && slidevAt(slidevSetting)) || slidevAt(await globalRoot(node))
    if (!slidev) continue
    const pkg = readPackage(slidev)
    need = /\d+\.\d+\.\d+/.exec(pkg.engines?.node ?? '')?.[0] ?? '0.0.0'
    if (versionAtLeast(nodeVersion, need)) return { ok: true, setup: { node, nodeVersion, slidev, slidevVersion: pkg.version } }
  }
  return { ok: false, reason: best && versionAtLeast(best, need) ? 'slidev' : 'node', need, nodeVersion: best }
}

// ---------- 테마 ----------
const packagesOf = (name: string) => (name.startsWith('@') || name.startsWith('slidev-theme-') ? [name] : [`@slidev/theme-${name}`, `slidev-theme-${name}`])
export const themeEntry = (name: string) => THEMES.find(t => t.id === name || packagesOf(name).includes(t.pkg))
/** 설치된 테마 폴더. 없으면 빈 글자. name이 경로면 base(노트 폴더) 기준으로 봄 */
export function findTheme(name: string, base: string, slidev: string): string {
  if (/^(\.|@[\\/])/.test(name) || (name[0] !== '@' && /[\\/]/.test(name))) {   // Slidev처럼 themes/내테마와 @/themes/내테마도 폴더로 봄
    const dir = path.resolve(base, name.replace(/^@[\\/]/, ''))
    return fs.existsSync(dir) ? dir : ''
  }
  const roots = slidev ? [path.resolve(slidev, '..', '..'), path.join(slidev, 'node_modules')] : []
  const names = themeEntry(name) ? [themeEntry(name)!.pkg] : packagesOf(name)
  return [...names.filter(downloaded).map(themeFolder), ...roots.flatMap(r => names.map(n => path.join(r, n)))].find(d => isFile(path.join(d, 'package.json'))) ?? ''
}
const themeFolder = (pkg: string) => path.join(THEMES_DIR, 'node_modules', pkg)
/** npm은 파일을 다 푼 뒤에 package.json에 적음. 테마 폴더는 받는 중에도, 받다가 끊긴 뒤에도 있음 */
function downloaded(pkg: string): boolean {
  try { return pkg in (JSON.parse(fs.readFileSync(path.join(THEMES_DIR, 'package.json'), 'utf8')) as { dependencies: object }).dependencies } catch { return false }
}
/** 받다가 끊긴 폴더를 지움. 남아 있으면 npm이 이미 받은 것으로 보고 다시 받지 않음 */
export function clearBroken(theme: Theme): void {
  if (!downloaded(theme.pkg)) fs.rmSync(themeFolder(theme.pkg), { recursive: true, force: true })
}

// ---------- 브라우저 ----------
export interface Browser { name: string; path: string }
export function findBrowser(setting: string): Browser | null {
  if (setting) return isFile(setting) ? { name: path.basename(setting), path: setting } : null
  const mac = ['/Applications', path.join(os.homedir(), 'Applications')].flatMap(d => ['Google Chrome', 'Microsoft Edge']
    .map(name => ({ name, path: path.join(d, `${name}.app`, 'Contents', 'MacOS', name) })))
  const { ProgramFiles, 'ProgramFiles(x86)': x86, LOCALAPPDATA } = process.env
  const win = [ProgramFiles, x86, LOCALAPPDATA].flatMap(d => d ? [
    { name: 'Google Chrome', path: path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { name: 'Microsoft Edge', path: path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
  ] : [])
  const found = (process.platform === 'win32' ? win : mac).find(b => isFile(b.path))
  if (found) return found
  // 명령으로 받은 Chromium. 경로를 비우면 Playwright가 알아서 찾음
  const cache = process.platform === 'win32' ? path.join(LOCALAPPDATA ?? '', 'ms-playwright') : path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
  return list(cache).some(n => n.startsWith('chromium')) ? { name: 'Chromium', path: '' } : null
}
/** 슬라이드를 찍는 데 필요한 playwright-chromium 폴더. 없으면 빈 글자 */
export function findPlaywright(slidev: string): string {
  return [path.resolve(slidev, '..', '..'), path.join(slidev, 'node_modules')].map(r => path.join(r, 'playwright-chromium')).find(d => isFile(path.join(d, 'cli.js'))) ?? ''
}

// ---------- 터미널에서 실행할 명령 ----------
// PowerShell은 기본 설정에서 npm.ps1을 막으므로 Windows에서는 npm.cmd를 부름. ignore-scripts: 받은 패키지가 설치 중에 명령을 실행하지 못하게 함
const npm = (platform: string) => (platform === 'win32' ? 'npm.cmd' : 'npm')
export const installCommand = (platform: string = process.platform) =>
  `${npm(platform)} install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium`
// legacy-peer-deps: 테마가 Slidev를 한 벌 더 받지 않게 함. vite: vite.config가 든 테마(neversink 등)에 필요함
export const themeCommand = (t: Theme, dir = THEMES_DIR, platform: string = process.platform) =>
  `${npm(platform)} install --prefix "${dir}" --ignore-scripts --legacy-peer-deps "${t.pkg}@${t.version}" "vite@8.4.2"`
export const chromiumCommand = (playwright: string) => `node "${path.join(playwright, 'cli.js')}" install chromium`

/** 머리말에 theme이나 slidev: true가 있으면 슬라이드 원고로 봄 */
export const isDeck = (fm: Record<string, unknown> | undefined) => Boolean(fm && ((typeof fm.theme === 'string' && fm.theme.trim()) || fm.slidev === true))
