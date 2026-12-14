// esbuild가 글자로 묶는 파일들 (esbuild.config.mjs의 loader)
declare module '*.cjs' { const text: string; export default text }
declare module '*.wasm' { const base64: string; export default base64 }
declare module '@neslinesli93/qpdf-wasm/dist/qpdf.js' { const text: string; export default text }
