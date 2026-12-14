// CI에서 화면에 보여 주는 명령을 그대로 실행해 보려고 출력함: node .test/commands.cjs install | theme <id> <폴더>
import { installCommand, themeCommand, themeEntry } from '../src/env'

const [what, id, dir] = process.argv.slice(2)
console.log(what === 'install' ? installCommand() : themeCommand(themeEntry(id!)!, dir))
