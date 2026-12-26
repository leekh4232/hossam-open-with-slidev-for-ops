// 맨 먼저 불러, 시험이 이 컴퓨터의 ~/.open-with-slidev를 쓰지 않게 홈 폴더를 임시 폴더로 바꿈
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'ows-home-'))
process.env.HOME = process.env.USERPROFILE = home
process.on('exit', () => fs.rmSync(home, { recursive: true, force: true }))
