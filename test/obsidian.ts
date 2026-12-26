// 시험에서 obsidian 대신 묶는 것 (esbuild.config.mjs의 alias). 실제 패키지에는 형만 있고 실행할 코드가 없음
export const normalizePath = (p: string) => p.replace(/[\\/]+/g, '/').replace(/^\/|\/$/g, '') || '/'
export const getLinkpath = (link: string) => link.split('#')[0]!
export const getLanguage = () => 'ko'
