import obsidianmd from 'eslint-plugin-obsidianmd'
import globals from 'globals'
import { globalIgnores, defineConfig } from 'eslint/config'

export default defineConfig(
  // src/helpers는 Node.js에서 따로 실행하는 파일임
  globalIgnores(['node_modules', '.test', 'main.js', 'mockup', 'docs', 'src/helpers', 'esbuild.config.mjs', 'package.json', 'package-lock.json', 'versions.json', 'tsconfig.json']),
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.mts', 'manifest.json'] },
        tsconfigRootDir: import.meta.dirname,
        extraFileExtensions: ['.json'],
      },
    },
  },
  ...obsidianmd.configs.recommended,
  // 옵시디언 밖(Node.js)에서도 시험하는 파일이라 window가 없음
  { files: ['src/slidev.ts', 'src/feedback.ts'], rules: { 'obsidianmd/prefer-window-timers': 'off' } },
  { files: ['test/**'], rules: { '@typescript-eslint/no-floating-promises': 'off', 'no-restricted-globals': 'off' } },
)
