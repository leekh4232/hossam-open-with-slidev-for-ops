// CI에서 화면에 보여 주는 명령을 그대로 실행해 보려고 출력함: node .test/commands.cjs install | theme <id> | chromium | setup
import { chromiumCommand, findPlaywright, findSetup, installCommand, themeCommand, themeEntry } from '../src/env'

const [what, id] = process.argv.slice(2)
if (what === 'install') console.log(installCommand())
else if (what === 'theme') console.log(themeCommand(themeEntry(id!)!))
else void findSetup('', '').then(found => {
  if (what === 'chromium' && found.ok) return console.log(chromiumCommand(findPlaywright(found.setup.slidev)))
  console.log(found)
  if (!(found.ok ? found.setup.nodeVersion : found.nodeVersion)) process.exitCode = 1   // Node.js를 하나도 찾지 못함
})
