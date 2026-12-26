// 옵시디언 노트를 Slidev가 읽는 글로 바꿈. 파일을 읽거나 쓰지 않음.
// 쪽 구분 규칙은 @slidev/parser와 같음: `---`로 시작하는 줄에서 나누고, 바로 다음 줄이 비어 있지 않으면 그 쪽의 속성으로 봄

export interface Issue { kind: 'missing' | 'unsupported'; name: string; line: number; page: number | null }
export interface Converted {
  text: string
  issues: Issue[]
  /** 복사할 그림. 보관함 경로 → 작업 폴더 안 이름 */
  assets: Map<string, string>
  /** `src:`로 끼운 다른 노트. 보관함 경로 → 작업 폴더 안 이름 */
  notes: Map<string, string>
}
export interface Options {
  /** 노트에 적힌 파일 이름을 보관함 경로로 바꿈. 없으면 null */
  resolve(target: string): string | null
  /** 보관함 경로로 작업 폴더에서 쓸 짧은 영문 이름을 만듦 */
  assetName(path: string): string
  /** 첫 노트인가. `src:`로 끼운 노트에는 Slidev 설정을 넣지 않음 */
  main: boolean
}

const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif|bmp)$/i
/** 쪽 속성의 그림은 상대 경로로 쓸 수 없어 나중에 data URI로 바꿔 넣을 자리를 남김 */
export const dataSlot = (name: string) => `ows-data-${name}`

type Kind = 'front' | 'code' | 'raw' | 'separator' | 'text'
interface Line { kind: Kind; text: string; page: number | null }

/** 줄마다 종류와 쪽 번호를 붙임. `%%주석%%`은 여기서 지움 */
function scan(lines: string[]): Line[] {
  const out: Line[] = []
  let page: number | null = 1
  let fence = ''
  let comment = false
  let html = false
  let raw = ''
  let math = false

  const readFront = (i: number): number => {
    const from = out.length
    out.push({ kind: 'front', text: lines[i]!, page })
    for (i++; i < lines.length; i++) {
      out.push({ kind: 'front', text: lines[i]!, page })
      if (lines[i]!.trimEnd() === '---') break
    }
    const body = out.slice(from).map(l => l.text)
    // 숨긴 쪽은 번호를 세지 않음. 다른 파일을 끼우면 몇 쪽이 늘어나는지 알 수 없어 그 뒤로는 번호를 쓰지 않음
    if (page !== null && body.some(l => /^(hide|disabled)\s*:\s*true\s*$/.test(l))) page--
    if (body.some(l => /^src\s*:/.test(l))) page = null
    return i
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!
    const bare = line.replace(/^[\s>]*/, '')
    if (fence) {
      out.push({ kind: 'code', text: line, page })
      if (bare.startsWith(fence) && !bare.replace(/^(`+|~+)/, '').trim()) fence = ''
      continue
    }
    if (html) { out.push({ kind: 'raw', text: line, page }); if (line.includes('-->')) html = false; continue }
    if (raw) { out.push({ kind: 'raw', text: line, page }); if (line.includes(`</${raw}>`)) raw = ''; continue }
    if (comment) {
      const end = line.indexOf('%%')
      if (end < 0) { out.push({ kind: 'text', text: '', page }); continue }
      comment = false
      out.push({ kind: 'text', text: line.slice(end + 2), page })
      continue
    }
    if (math) { out.push({ kind: 'raw', text: line, page }); if (line.includes('$$')) math = false; continue }

    if (line.startsWith('---')) {
      const front = line[3] !== '-' && Boolean(lines[i + 1]?.trim())
      if (i > 0 && page !== null) page++
      if (front) i = readFront(i)
      else out.push({ kind: 'separator', text: line, page })
      continue
    }

    const open = /^(`{3,}|~{3,})/.exec(bare)
    if (open && !bare.slice(open[0].length).includes('`')) { fence = open[0]; out.push({ kind: 'code', text: line, page }); continue }
    if (bare.startsWith('$$')) { math = !bare.slice(2).includes('$$'); out.push({ kind: 'raw', text: line, page }); continue }
    const tag = /^\s*<(script|style)\b/.exec(line)
    if (tag) { raw = line.includes(`</${tag[1]}>`) ? '' : tag[1]!; out.push({ kind: 'raw', text: line, page }); continue }

    let text = line.replace(/(`+)(?!`).*?[^`]\1(?!`)|%%.*?%%/g, m => (m.startsWith('%%') ? '' : m))
    const start = text.replace(/(`+)(?!`).*?[^`]\1(?!`)/g, m => ' '.repeat(m.length)).indexOf('%%')
    if (start >= 0) { text = text.slice(0, start); comment = true }
    if (text.lastIndexOf('<!--') > text.lastIndexOf('-->')) html = true
    out.push({ kind: 'text', text, page })
  }
  return out
}

const CALLOUTS: Record<string, string> = {
  note: 'NOTE', abstract: 'NOTE', summary: 'NOTE', tldr: 'NOTE', info: 'NOTE', todo: 'NOTE', example: 'NOTE', quote: 'NOTE', cite: 'NOTE',
  tip: 'TIP', hint: 'TIP', success: 'TIP', check: 'TIP', done: 'TIP',
  important: 'IMPORTANT', question: 'IMPORTANT', help: 'IMPORTANT', faq: 'IMPORTANT',
  warning: 'WARNING', attention: 'WARNING',
  caution: 'CAUTION', failure: 'CAUTION', fail: 'CAUTION', missing: 'CAUTION', danger: 'CAUTION', error: 'CAUTION', bug: 'CAUTION',
}
const headingKey = (s: string) => s.replace(/[\s#^|:%*_`=[\]\\]+/g, '').toLowerCase()
const attr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
const unescapePath = (s: string) => { s = s.replace(/^<|>$/g, ''); try { return decodeURIComponent(s) } catch { return s } }
/** 주소가 아니라 노트 옆 파일을 가리키는가. 숫자만 적은 링크는 Slidev의 쪽 링크임 */
const isLocal = (s: string) => !/^([a-z][a-z\d+.-]*:|\/|#|\d+$|\{)/i.test(s)

const CODE = String.raw`(\`+)(?!\`).*?[^\`]\1(?!\`)`
const MATH = String.raw`\$[^$\s](?:[^$]*[^$\s])?\$(?!\d)`
const COMMENT = String.raw`<!--.*?(?:-->|$)`
const EMBED = String.raw`!\[\[([^\]]+)\]\]`
const WIKI = String.raw`\[\[([^\]]+)\]\]`
const URL = String.raw`(<[^>]*>|[^()\s]*(?:\([^()\s]*\)[^()\s]*)*)(?:\s+(?:"[^"]*"|'[^']*'))?`
const PICTURE = String.raw`!\[([^\]]*)\]\(${URL}\)`
const LINK = String.raw`\[((?:[^[\]]|!?\[\[[^\]]*\]\]|!\[[^\]]*\]\([^)]*\))*)\]\(${URL}\)`
const IMG = String.raw`(<img\b[^>]*?\ssrc=)(["'])(.*?)\2`
const MARK = String.raw`==(?![\s=])(.*?[^\s=])==(?!=)`
/** 형광펜을 찾을 때 건너뛸 곳: 링크 주소, 주소 글자, HTML 태그 */
const SKIP = String.raw`\]\([^)]*\)|https?:\/\/\S+|<[^>]+>`
// 묶음 번호: 1 코드, 2 끼우기, 3 노트 링크, 4·5 그림과 주소, 6·7 링크와 주소
const TOKENS = [CODE, MATH, COMMENT, EMBED, WIKI, PICTURE, LINK].join('|')

export function convert(source: string, o: Options): Converted {
  const lines = scan(source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n'))
  const issues: Issue[] = []
  const assets = new Map<string, string>()
  const notes = new Map<string, string>()

  const headings = new Map<string, number | null>()
  for (const l of lines) {
    const m = l.kind === 'text' && /^#{1,6}\s+(.*?)\s*#*$/.exec(l.text)
    if (m && !headings.has(headingKey(m[1]!))) headings.set(headingKey(m[1]!), l.page)
  }

  const asset = (path: string) => {
    if (!assets.has(path)) assets.set(path, o.assetName(path))
    return assets.get(path)!
  }

  const inline = (text: string, line: number, page: number | null): string => {
    const report = (kind: Issue['kind'], name: string) => { issues.push({ kind, name, line, page }); return name }
    const picture = (src: string, alt: string, size: string | undefined) => {
      const m = /^(\d+)(?:x(\d+))?$/.exec(size ?? '')
      if (!m) return `![${alt}](${src})`
      return `<img src="${attr(src)}" alt="${attr(alt)}" width="${m[1]}"${m[2] ? ` height="${m[2]}"` : ''}>`
    }
    const splitPipe = (s: string) => s.split(/\\?\|/).map(p => p.trim())

    const embed = (body: string): string => {
      const [target = '', ...rest] = splitPipe(body)
      const file = target.split('#')[0]!
      if (!IMAGE.test(file)) return report('unsupported', rest[0] || target)
      const path = o.resolve(file)
      if (!path) return report('missing', file)
      const size = rest.find(r => /^\d+(x\d+)?$/.test(r))
      return picture(`./assets/${asset(path)}`, rest.find(r => r && r !== size) ?? '', size)
    }
    const wiki = (body: string): string => {
      const [target = '', alias] = splitPipe(body)
      if (!target.startsWith('#')) return alias || target.replace(/#\^?/g, ' > ')
      const heading = target.split('#').pop()!
      const to = headings.get(headingKey(heading))
      const label = alias || heading.replace(/^\^/, '')
      return to ? `<Link to="${to}">${label}</Link>` : label
    }
    const image = (whole: string, label: string, url: string): string => {
      const parts = splitPipe(label)
      const size = parts.length > 1 && /^\d+(x\d+)?$/.test(parts[parts.length - 1]!) ? parts.pop() : undefined
      const alt = parts.join('|')
      if (!isLocal(url) || !url) return size ? picture(url, alt, size) : whole
      const name = unescapePath(url)
      const path = o.resolve(name)
      if (!path) return report('missing', name)
      if (!IMAGE.test(path)) return report('unsupported', name)
      return picture(`./assets/${asset(path)}`, alt, size)
    }

    let s = text.replace(new RegExp(TOKENS, 'g'), (whole: string, ...g: (string | undefined)[]) => {
      if (whole.startsWith('![[')) return embed(g[1]!)
      if (whole.startsWith('[[')) return wiki(g[2]!)
      if (whole.startsWith('![')) return image(whole, g[3]!, g[4]!)
      if (whole.startsWith('[')) {
        const label = inline(g[5]!, line, page)
        return isLocal(g[6]!) && g[6] ? label : `[${label}]${whole.slice(g[5]!.length + 2)}`
      }
      return whole
    })
    s = s.replace(new RegExp(`${CODE}|${MATH}|${COMMENT}|${SKIP}|${MARK}`, 'g'), (whole: string, _c, mark?: string) => (mark ? `<mark>${mark}</mark>` : whole))
    return s.replace(new RegExp(IMG, 'gi'), (whole: string, head: string, q: string, url: string) => {
      if (!isLocal(url) || !IMAGE.test(url) || url.startsWith('./assets/')) return whole
      const path = o.resolve(unescapePath(url))
      if (path) return `${head}${q}./assets/${asset(path)}${q}`
      report('missing', url)
      return whole
    })
  }

  /** 쪽 속성에서 노트 옆 파일을 가리키는 값만 바꿈 */
  const front = (text: string, line: number, page: number | null): string => {
    const m = /^(src|image|background|cover)(\s*:\s*)(.+?)\s*$/.exec(text)
    if (!m) return text
    const value = m[3]!.replace(/^(['"])(.*)\1$/, '$2').replace(/^!?\[\[([^\]|]+).*\]\]$/, '$1')
    if (!isLocal(value)) return text
    const [file = '', range] = value.split('#')
    if (m[1] !== 'src' && !IMAGE.test(file)) return text   // 색 이름 같은 값
    const path = o.resolve(unescapePath(file))
    if (!path) { issues.push({ kind: 'missing', name: file, line, page }); return text }
    if (m[1] !== 'src') return `${m[1]}: ${dataSlot(asset(path))}`
    if (!notes.has(path)) notes.set(path, o.assetName(path))
    return `src: ./${notes.get(path)!}${range ? `#${range}` : ''}`
  }

  const out = lines.map((l, i) => {
    if (l.kind === 'front') return front(l.text, i, l.page)
    if (l.kind !== 'text') return l.text
    const callout = /^(\s*(?:>\s*)+)\[!([^\]|]+)(?:\|[^\]]*)?\][+-]?[ \t]*(.*)$/.exec(l.text)
    if (callout) {
      const type = callout[2]!.toLowerCase()
      const to = CALLOUTS[type] ?? 'NOTE'
      const title = callout[3]!.trim() || (to.toLowerCase() === type ? '' : type[0]!.toUpperCase() + type.slice(1))
      return `${callout[1]}[!${to}]${title ? ` ${inline(title, i, l.page)}` : ''}`
    }
    return inline(l.text.replace(/(^|\s)\^[A-Za-z0-9-]+\s*$/, ''), i, l.page)
  })

  if (o.main) {
    // 노트가 아니라 사본이 고쳐지는 Slidev 편집 화면과, 개발 서버의 MCP 주소를 끔
    const off = ['mcp: false', 'editor: false']
    if (lines[0]?.kind === 'front') {
      const end = lines.findIndex((l, i) => i > 0 && (l.kind !== 'front' || l.text.trimEnd() === '---'))
      const kept = out.filter((t, i) => !(i > 0 && i < end && /^(mcp|editor)\s*:/.test(t)))
      out.splice(0, out.length, kept[0]!, ...off, ...kept.slice(1))
    } else {
      if (lines[0]?.kind === 'separator') out.shift()
      out.unshift('---', ...off, '---')
    }
  }
  return { text: out.join('\n'), issues, assets, notes }
}

const frontmatter = (source: string) => /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---/.exec(source)?.[1] ?? ''
/** 첫 속성에 Slidev가 읽는 내보내기 시간 제한을 숫자로 적었는가. export: 바로 아래의 timeout만 봄 (들여쓴 꼴과 { } 꼴) */
export function hasTimeout(source: string): boolean {
  const entry = frontmatter(source).split(/^(?=[^\s#])/m).find(e => /^(['"]?)export\1\s*:\s/.test(e))
  if (!entry) return false
  const value = entry.slice(entry.indexOf(':') + 1).replace(/(^|\s)#.*$/gm, '')
  const flow = /^\s*\{/.test(value)
  const indent = /^\s*\n( +)/.exec(value)?.[1]
  if (!flow && !indent) return false
  const own = flow ? value.replace('{', '').replace(/\{[^{}]*\}/g, '') : value   // 안쪽 { }는 다른 속성의 값
  return new RegExp(`${flow ? '(?:^|,)\\s*' : `^${indent}`}(?:timeout\\s*:\\s|(['"])timeout\\1\\s*:)\\s*\\+?\\d[\\d.e]*\\s*(?:[,}]|$)`, 'm').test(own)
}
/** 첫 속성의 theme 값. 없으면 빈 글자 */
export function frontmatterTheme(source: string): string {
  const t = /^theme\s*:\s*(.+?)\s*$/m.exec(frontmatter(source))
  return t ? t[1]!.replace(/\s+#.*$/, '').replace(/^['"]|['"]$/g, '') : ''
}
