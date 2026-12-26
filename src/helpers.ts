// main.js에 글자로 묶어 둔 보조 파일을 풀어 씀. 옵시디언이 내려받는 파일은 main.js, manifest.json, styles.css뿐이기 때문임
import * as fs from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import buildHtml from './helpers/build-html.cjs'
import encrypt from './helpers/encrypt.cjs'
import exportTimeout from './helpers/export-timeout.cjs'
import globFix from './helpers/glob-fix.cjs'
import guard from './helpers/guard.cjs'
import hashFix from './helpers/hash-fix.cjs'
import percentFix from './helpers/percent-fix.cjs'
import viteCache from './helpers/vite-cache.cjs'
import qpdfJs from '@neslinesli93/qpdf-wasm/dist/qpdf.js'
import qpdfWasm from '@neslinesli93/qpdf-wasm/dist/qpdf.wasm'

const FILES: Record<string, Buffer> = {
  'build-html.cjs': Buffer.from(buildHtml),
  'encrypt.cjs': Buffer.from(encrypt),
  'export-timeout.cjs': Buffer.from(exportTimeout),
  'glob-fix.cjs': Buffer.from(globFix),
  'guard.cjs': Buffer.from(guard),
  'hash-fix.cjs': Buffer.from(hashFix),
  'percent-fix.cjs': Buffer.from(percentFix),
  'vite-cache.cjs': Buffer.from(viteCache),
  'qpdf/dist/qpdf.js': Buffer.from(qpdfJs),
  'qpdf/dist/qpdf.wasm': Buffer.from(qpdfWasm, 'base64'),
  // 홈 폴더의 package.json에 영향을 받아 ES 모듈로 읽히지 않게 함
  'package.json': Buffer.from('{"type":"commonjs"}\n'),
}

/** 보조 파일 폴더. 실행할 때마다 내용을 비교해, 없거나 바뀐 파일은 다시 씀 */
export function helperFolder(data: string): string {
  const hash = createHash('sha256')
  for (const [name, body] of Object.entries(FILES)) hash.update(name).update(body)
  const dir = path.join(data, 'helpers', hash.digest('hex').slice(0, 16))
  for (const [name, body] of Object.entries(FILES)) {
    const file = path.join(dir, name)
    try { if (fs.readFileSync(file).equals(body)) continue } catch { /* 없음 */ }
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, body)
  }
  return dir
}
