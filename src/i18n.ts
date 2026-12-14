// 화면에 나오는 글. 옵시디언이 한국어면 한국어, 그 밖에는 영어
import { getLanguage } from 'obsidian'

const ko = {
  view: '슬라이드',
  viewOf: (n: string) => `슬라이드: ${n}`,
  // 명령과 메뉴
  open: '슬라이드로 열기', openMenu: 'Slidev로 열기', openBrowser: '브라우저에서 열기', exportCommand: '내보내기', exportMenu: '슬라이드 내보내기...',
  pickTheme: '테마 고르기', stopAll: '미리보기 모두 끄기', refresh: '새로 고침',
  // 공통 버튼
  copyCommand: '명령 복사', copied: '복사했습니다', findAgain: '다시 찾기', cancel: '취소', closeWindow: '창 닫기', confirm: '확인',
  // 미리보기
  noNote: '슬라이드로 볼 노트가 없습니다', noNoteText: '마크다운 노트를 열고 다시 누르거나, 아래에서 노트를 고르세요.', pickNote: '노트 고르기',
  starting: '슬라이드를 띄우고 있습니다',
  theme: '테마', change: '바꾸기', address: '주소', seeNote: '노트에서 보기',
  missing: '찾지 못함', unsupported: '지원 안 함', page: (n: number) => ` (${n}쪽)`,
  // 준비 안내
  needSlidev: 'Slidev를 설치해야 합니다',
  needSlidevText: '아래 명령을 복사해 터미널에서 실행하세요. 처음 한 번만 하면 됩니다. 다 되면 다시 찾기를 누르세요.',
  willGet: '받는 것', willGetText: 'Slidev, 기본 테마, PDF 도구', nodeFound: (v: string) => `${v} 찾음`,
  slidevElsewhere: '이미 다른 곳에 설치했다면 설정에서 Slidev 경로를 넣으세요.', openSettings: '설정 열기',
  noNode: 'Node.js를 찾지 못했습니다', oldNode: (v: string) => `Node.js 버전이 낮습니다 (${v})`,
  needNodeText: (v: string) => `Slidev를 실행하려면 Node.js ${v} 이상이 필요합니다. 설치한 뒤 다시 찾기를 누르세요.`,
  getNode: 'Node.js 받는 곳 열기',
  nodeElsewhere: (c: string) => `이미 설치했다면 터미널에서 ${c} 명령을 실행해 나온 경로를 넣으세요.`, nodeExample: (p: string) => `예: ${p}`,
  // 오류
  failed: '슬라이드를 띄우지 못했습니다', serverEnded: 'Slidev가 꺼졌습니다', restart: '다시 시작', copyLog: '기록 복사',
  unknownTheme: (n: string) => `${n} 테마를 찾지 못했습니다. 내장 테마에 없는 이름입니다.`, otherTheme: '다른 테마 고르기', openNote: '노트 열기',
  // 테마
  searchTheme: '테마 이름이나 설명으로 찾기', official: '공식', community: '갤러리', recommended: '추천', installed: '받음', getCommand: '받는 명령',
  themeCommandText: (n: string) => `${n} 테마를 받는 명령입니다. 터미널에서 실행한 뒤 다시 찾기를 누르세요.`, needTheme: (n: string) => `${n} 테마를 받아야 합니다`,
  themeCount: (n: number, all: number) => `내장 테마 ${all}개 가운데 ${n}개 표시`, themeFirst: '받아야 쓸 수 있음', asDefault: '기본 테마로 쓰기', forNote: '이 노트에 쓰기', noTheme: '찾는 테마가 없습니다',
  // 내보내기
  exportTitle: '슬라이드 내보내기', htmlText: '한 파일, 서버 없이 열림', pdfText: '인쇄와 제출용', mdText: '쪽 그림과 md 파일',
  folder: '저장 위치', folderText: '보관함 안 폴더. 비우면 보관함 맨 위', fileName: '파일 이름', exists: '같은 이름의 파일이 있음. 내보내면 바뀜',
  mdFolder: '폴더 이름', mdFolderText: '쪽 그림과 md 파일이 들어감', mdName: 'md 파일 이름', mdNameText: '원본 노트와 겹치지 않게 다른 이름을 씀',
  usePassword: '비밀번호 걸기', usePasswordText: '열 때 비밀번호를 묻는 AES-256 암호화', password: '비밀번호', passwordText: '잊으면 파일을 열 수 없음', passwordAgain: '비밀번호 다시 입력', showPassword: '비밀번호 보기',
  passwordEmpty: '비밀번호를 입력하세요', passwordDiffers: '두 비밀번호가 다릅니다', nameEmpty: '이름을 입력하세요', badName: '이름에 쓸 수 없는 글자가 있습니다: \\ / : * ? " < > |',
  htmlFoot: '더블 클릭하면 브라우저에서 열림', mdFoot: '슬라이드가 그림으로 들어감', doExport: '내보내기',
  exporting: (f: string) => `${f} 내보내는 중`, stepConvert: '노트 변환', stepMake: (f: string) => `${f} 만들기`, stepEncrypt: '비밀번호 걸기', stepSave: '보관함에 저장', stop: '중단', seconds: (n: number) => `${n}초 지남`,
  converted: (pictures: number, issues: number) => `그림 ${pictures}개${issues ? `, 알림 ${issues}개` : ''}`,
  done: (f: string) => `${f} 파일을 만들었습니다`, locked: '비밀번호 걸림, ', openFile: '열기', showInFolder: '폴더에서 보기', cancelled: '내보내기를 중단했습니다',
  exportFailed: (f: string) => `${f} 파일을 만들지 못했습니다`, made: '만든 파일', madeNone: '없음. 노트는 그대로임',
  noBrowser: '슬라이드를 찍을 브라우저를 찾지 못했습니다. Chrome이나 Edge를 설치하거나, 아래 명령을 터미널에서 실행해 Chromium을 받으세요.',
  noPlaywright: '슬라이드를 찍는 도구가 없습니다. 아래 명령을 터미널에서 실행한 뒤 다시 내보내세요.',
  browserPath: '브라우저 경로 지정', asHtml: 'HTML로 내보내기',
  // 설정
  defaultTheme: '기본 테마', defaultThemeText: '노트에 theme 속성이 없을 때 씀', autoRefresh: '저장하면 바로 반영', autoRefreshText: '끄면 새로 고침을 눌렀을 때만 슬라이드를 바꿈',
  stopOnClose: '미리보기를 닫으면 서버 끄기', stopOnCloseText: '끄면 브라우저로 발표하는 동안 미리보기를 닫아도 됨', startPort: '시작 포트', startPortText: '노트마다 이 번호부터 빈 포트를 씀',
  exportFolderText: '보관함 안 폴더. 비우면 노트가 있는 폴더', noteFolder: '노트가 있는 폴더', browser: 'PDF를 만들 브라우저', auto: '자동',
  autoNow: (n: string) => `비우면 자동으로 찾음. 지금 쓰는 것: ${n}`, autoNone: '비우면 자동으로 찾음. 지금은 찾지 못함', now: (n: string) => `지금 쓰는 것: ${n}`, badPath: '이 경로에서 찾지 못함. 비우면 자동으로 찾음', finding: '찾는 중',
  nodeAndSlidev: 'Node.js와 Slidev', nodePath: 'Node.js 경로', slidevPath: 'Slidev 경로', dataFolder: '작업 폴더', dataFolderText: '받은 테마와 작업용 사본이 들어 있음', openFolder: '폴더 열기',
}

const en: typeof ko = {
  view: 'Slides',
  viewOf: n => `Slides: ${n}`,
  open: 'Open as slides', openMenu: 'Open with Slidev', openBrowser: 'Open in browser', exportCommand: 'Export', exportMenu: 'Export slides...',
  pickTheme: 'Choose theme', stopAll: 'Stop all previews', refresh: 'Refresh',
  copyCommand: 'Copy command', copied: 'Copied', findAgain: 'Look again', cancel: 'Cancel', closeWindow: 'Close window', confirm: 'Use',
  noNote: 'No note to show as slides', noNoteText: 'Open a Markdown note and try again, or pick one below.', pickNote: 'Pick a note',
  starting: 'Starting the slides',
  theme: 'Theme', change: 'Change', address: 'Address', seeNote: 'Show in note',
  missing: 'Not found', unsupported: 'Not supported', page: n => ` (slide ${n})`,
  needSlidev: 'Slidev is not installed',
  needSlidevText: 'Copy the command below and run it in a terminal. You only need to do this once. Then press Look again.',
  willGet: 'Installs', willGetText: 'Slidev, the default theme, the PDF tool', nodeFound: v => `${v} found`,
  slidevElsewhere: 'If Slidev is installed somewhere else, enter its path in the settings.', openSettings: 'Open settings',
  noNode: 'Node.js was not found', oldNode: v => `Node.js ${v} is too old`,
  needNodeText: v => `Slidev needs Node.js ${v} or later. Install it, then press Look again.`,
  getNode: 'Open the Node.js download page',
  nodeElsewhere: c => `If it is already installed, run ${c} in a terminal and enter the path it prints.`, nodeExample: p => `Example: ${p}`,
  failed: 'The slides could not be started', serverEnded: 'Slidev has stopped', restart: 'Restart', copyLog: 'Copy log',
  unknownTheme: n => `The theme ${n} was not found. It is not one of the built-in names.`, otherTheme: 'Choose another theme', openNote: 'Open note',
  searchTheme: 'Search themes by name or description', official: 'Official', community: 'Gallery', recommended: 'Recommended', installed: 'Installed', getCommand: 'Install command',
  themeCommandText: n => `This command installs the ${n} theme. Run it in a terminal, then press Look again.`, needTheme: n => `The ${n} theme is not installed`,
  themeCount: (n, all) => `Showing ${n} of ${all} built-in themes`, themeFirst: 'Install it first', asDefault: 'Use as default', forNote: 'Use for this note', noTheme: 'No matching themes',
  exportTitle: 'Export slides', htmlText: 'One file, opens without a server', pdfText: 'For printing and handing in', mdText: 'Slide images and an md file',
  folder: 'Save to', folderText: 'Folder in the vault. Empty means the top level', fileName: 'File name', exists: 'A file with this name exists and will be replaced',
  mdFolder: 'Folder name', mdFolderText: 'Holds the slide images and the md file', mdName: 'md file name', mdNameText: 'Different from the note, so links stay clear',
  usePassword: 'Set a password', usePasswordText: 'AES-256 encryption, asks for the password when opened', password: 'Password', passwordText: 'If you forget it, the file cannot be opened', passwordAgain: 'Password again', showPassword: 'Show password',
  passwordEmpty: 'Enter a password', passwordDiffers: 'The two passwords differ', nameEmpty: 'Enter a name', badName: 'The name has a character that is not allowed: \\ / : * ? " < > |',
  htmlFoot: 'Double-click to open in a browser', mdFoot: 'Slides are saved as images', doExport: 'Export',
  exporting: f => `Exporting to ${f}`, stepConvert: 'Convert the note', stepMake: f => `Create the ${f}`, stepEncrypt: 'Set the password', stepSave: 'Save to the vault', stop: 'Stop', seconds: n => `${n}s elapsed`,
  converted: (pictures, issues) => `${pictures} images${issues ? `, ${issues} notices` : ''}`,
  done: f => `${f} created`, locked: 'Password set, ', openFile: 'Open', showInFolder: 'Show in folder', cancelled: 'Export stopped',
  exportFailed: f => `The ${f} could not be created`, made: 'Files created', madeNone: 'None. The note is unchanged',
  noBrowser: 'No browser was found to capture the slides. Install Chrome or Edge, or run the command below in a terminal to get Chromium.',
  noPlaywright: 'The tool that captures the slides is missing. Run the command below in a terminal, then export again.',
  browserPath: 'Set browser path', asHtml: 'Export to HTML',
  defaultTheme: 'Default theme', defaultThemeText: 'Used when a note has no theme property', autoRefresh: 'Update on save', autoRefreshText: 'When off, slides change only when you press Refresh',
  stopOnClose: 'Stop the server when the preview closes', stopOnCloseText: 'Turn off to close the preview while presenting in a browser', startPort: 'First port', startPortText: 'Each note uses the next free port from this number',
  exportFolderText: 'Folder in the vault. Empty means the folder of the note', noteFolder: 'Folder of the note', browser: 'Browser for PDF', auto: 'Automatic',
  autoNow: n => `Found automatically when empty. Now using ${n}`, autoNone: 'Found automatically when empty. Nothing found yet', now: n => `Now using ${n}`, badPath: 'Nothing found at this path. Leave it empty to search automatically', finding: 'Searching',
  nodeAndSlidev: 'Node.js and Slidev', nodePath: 'Node.js path', slidevPath: 'Slidev path', dataFolder: 'Working folder', dataFolderText: 'Holds installed themes and working copies', openFolder: 'Open folder',
}

export const korean = getLanguage() === 'ko'
export const t = korean ? ko : en
