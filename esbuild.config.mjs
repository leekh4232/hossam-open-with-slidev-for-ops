// 보통: main.js 하나를 만듦. --test: test/*.test.ts를 .test/에 묶음. --watch: 고칠 때마다 다시 만듦
import esbuild from 'esbuild'

const test = process.argv.includes('--test')
const options = {
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'es2022',
  logLevel: 'info',
  charset: 'utf8',
  // 보조 파일은 글자로 묶고 실행할 때 풀어 씀 (src/helpers.ts)
  loader: { '.cjs': 'text', '.wasm': 'base64' },
  // qpdf.js도 실행하지 않고 글자로 묶음
  plugins: [{
    name: 'qpdf-text',
    setup(b) {
      b.onLoad({ filter: /qpdf-wasm[\\/]dist[\\/]qpdf\.js$/ }, async a => ({ contents: await (await import('node:fs/promises')).readFile(a.path, 'utf8'), loader: 'text' }))
    },
  }],
  ...(test
    ? { entryPoints: ['test/unit.test.ts', 'test/real.test.ts', 'test/commands.ts'], outdir: '.test', outExtension: { '.js': '.cjs' } }
    : { entryPoints: ['src/main.ts'], outfile: 'main.js', external: ['obsidian', 'electron'] }),
}
if (process.argv.includes('--watch')) await (await esbuild.context(options)).watch()
else await esbuild.build(options)
