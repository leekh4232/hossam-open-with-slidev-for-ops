# Hossam Open with Slidev for Ops (옵시디언 플러그인)

Hossam Open with Slidev for Ops shows an Obsidian note as [Slidev](https://sli.dev) slides next to the editor and exports it to HTML, PDF and Markdown. It runs in Obsidian on macOS and Windows. It needs Node.js, so it does not work on phones and tablets. Full English documentation: [README.en.md](README.en.md)

![Obsidian ≥ 1.13.0](https://img.shields.io/badge/Obsidian-%E2%89%A5%201.13.0-7c3aed)
![Node.js ≥ 22.22](https://img.shields.io/badge/Node.js-%E2%89%A5%2022.22-339933)
[![Slidev themes 32](https://img.shields.io/badge/Slidev-themes%2032-2b90b6)](https://sli.dev)
[![License MIT](https://img.shields.io/badge/license-MIT-2ea44f)](LICENSE)

옵시디언 노트를 [Slidev](https://sli.dev) 슬라이드로 바꿔 노트 옆에 띄우고, HTML · PDF · Markdown으로 내보내는 플러그인입니다. `![[그림]]`, `[[링크]]`, 콜아웃 같은 옵시디언 문법은 자동으로 바꿔 보여 주며, 원본 노트는 고치지 않습니다. macOS와 Windows의 옵시디언에서 씁니다. Node.js를 실행해야 해서 휴대폰과 태블릿에서는 쓸 수 없습니다. VS Code 확장 [Hossam Open with Slidev for VSCode](https://github.com/leekh4232/hossam-open-with-slidev-for-vscode)와는 다른, 옵시디언용 플러그인입니다.

소개 페이지: https://hossam.kr/apps/hossam-open-with-slidev-for-ops/

그림으로 따라 하는 사용법: https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html

![노트 옆에 띄운 슬라이드](docs/preview.png)

## 할 수 있는 것

- **노트 옆 미리보기**: 노트를 저장하면 보고 있던 쪽 그대로 슬라이드가 바뀝니다. 찾지 못한 그림이나 지원하지 않는 문법은 쪽 번호와 함께 미리보기 아래에 알려 줍니다.
- **여러 노트를 동시에**: 노트마다 포트를 하나씩 써서(3030, 3031, 3032 …) 함께 띄웁니다. 다른 프로그램이 쓰는 포트는 건너뜁니다.
- **HTML · PDF · Markdown으로 내보내기**: HTML은 서버 없이 열리는 파일 하나로 만듭니다. PDF에는 비밀번호를 걸 수 있습니다.
- **내장 테마 32종**: 목록에서 골라 노트의 `theme` 속성에 적거나 기본 테마로 정합니다.
- **불편한 점 보내기**: 쓰다가 불편한 점을 옵시디언 안에서 적어 이 저장소의 GitHub 이슈로 보냅니다.
- **자동 정리**: 미리보기를 닫거나 옵시디언을 끝내면 Slidev 서버도 꺼집니다. 옵시디언이 갑자기 꺼져도 서버가 스스로 끝납니다.

## 준비물

| 필요한 것 | 쓰는 곳 |
|:--|:--|
| [Node.js](https://nodejs.org) 22.22 이상 | Slidev 실행. 필요한 버전은 설치한 Slidev에 따라 다름 |
| Slidev | 슬라이드 만들기 |
| Chrome 또는 Edge | PDF와 Markdown 내보내기. 미리보기와 HTML에는 필요 없음 |

Node.js를 설치한 뒤 터미널에서 아래 명령을 한 번 실행하세요. Slidev, 기본 테마, 슬라이드를 찍는 도구를 함께 설치합니다.

macOS:

```sh
npm install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium
```

Windows (PowerShell):

```powershell
npm.cmd install -g --ignore-scripts "@slidev/cli" "@slidev/theme-default" playwright-chromium
```

- 플러그인은 아무것도 설치하거나 내려받지 않습니다. 필요한 것이 없으면 실행할 명령을 보여 주고, 사용자가 실행한 뒤 **다시 찾기**를 누르면 이어집니다.
- 권한 오류(`EACCES`, `EPERM`)가 나면 macOS는 명령 앞에 `sudo`를 붙이고, Windows는 관리자 권한으로 연 터미널에서 실행합니다.
- Node.js는 설정에 적은 경로, PATH, 로그인 셸, 흔한 설치 폴더(Homebrew · nvm · fnm · Volta) 순으로 찾습니다. 찾지 못하면 설정에 경로를 직접 적습니다.

## 플러그인 설치

옵시디언 1.13.0 이상이 필요합니다.

### 커뮤니티 목록에서 설치

1. 옵시디언 커뮤니티 목록의 [Hossam Open with Slidev for Ops 페이지](https://community.obsidian.md/plugins/open-with-slidev)에서 **Add to Obsidian**을 누릅니다.
2. 옵시디언이 열리고 플러그인 화면이 나오면 설치한 뒤 켭니다.

### 릴리스 파일로 설치

1. [최신 릴리스](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/releases/latest)에서 `main.js`, `manifest.json`, `styles.css`를 받습니다.
2. 보관함의 `.obsidian/plugins/open-with-slidev/` 폴더에 세 파일을 넣습니다. 폴더가 없으면 만듭니다.
3. 옵시디언 설정의 **커뮤니티 플러그인**에서 **Hossam Open with Slidev for Ops**를 켭니다.

직접 빌드하려면 [개발](#개발) 절의 `npm ci`와 `npm run build`로 `main.js`를 만듭니다.

## 사용법

1. 노트를 열고 왼쪽 리본의 슬라이드 아이콘을 누릅니다. 노트를 우클릭해 **Hossam Open with Slidev**를 누르거나 명령 팔레트에서 실행해도 됩니다. 새 보관함에서는 리본이 꺼져 있을 수 있습니다. 왼쪽에 리본이 없으면 옵시디언 설정의 **인터페이스**에서 **리본 표시하기**를 켭니다.
2. 노트에서 `---` 한 줄로 쪽을 나눕니다. 앞뒤에 빈 줄을 둡니다.
3. 저장하면 슬라이드가 바뀝니다. 발표할 때는 **브라우저에서 열기**로 전체 화면을 씁니다.

```md
---
theme: seriph
title: 텃밭 발표
---
# 우리 동네 텃밭

3월부터 6월까지 키운 기록

---

# 상추가 자란 모습

![[상추 6주차.png|300]]
```

발표하는 동안 미리보기를 닫으려면 설정에서 **미리보기를 닫으면 서버 끄기**를 먼저 끄세요. 켜져 있으면 브라우저의 슬라이드도 함께 멈춥니다.

### 읽기 모드

머리말에 `theme`이나 `slidev: true`가 있는 노트는 읽기 모드로 열면 원고 대신 슬라이드가 보입니다. 편집 모드로 바꾸면 원고 편집기로 돌아갑니다.

- 오른쪽 위 **원고 보기**를 누르면 원래 읽기 화면이 보이고, **슬라이드 보기**로 다시 돌아옴
- 서버는 최근에 읽기 모드로 본 노트 2개까지 켜 둠. 같은 노트로 돌아오면 다시 띄우지 않음
- 처음 열 때 몇 초 걸리고, 서버 하나가 메모리를 수백 MB 씀
- 편집 모드에 갔다 돌아오면 보던 쪽부터 보여 줌. 서버가 꺼졌다 다시 떠도 같음. 옵시디언을 닫으면 잊음
- 설정의 **읽기 모드에서 슬라이드로 보기**를 끄면 쓰지 않음
- 파일 트리에서 슬라이드 노트 항목(`.nav-file-title`)에 `data-slidev-deck` 속성을 붙임. 아이콘은 CSS 스니펫으로 그림. 예: `.nav-file-title[data-slidev-deck]::before { content: "▶ "; }`

### 내보내기

미리보기 위쪽의 내보내기 아이콘이나 노트 우클릭의 **슬라이드 내보내기**를 누릅니다.

![내보내기 창](docs/export.png)

| 형식 | 결과 |
|:--|:--|
| HTML | 파일 하나. 더블 클릭하면 브라우저에서 열림 |
| PDF | 파일 하나. 비밀번호를 걸면 AES-256으로 암호화함 |
| Markdown | `노트-slides` 폴더. 쪽마다 그림 한 장과, 그 그림을 잇는 md 파일 |

- Markdown은 슬라이드를 글이 아니라 **그림**으로 담습니다.
- 파일은 노트가 있는 폴더에 만듭니다. 같은 이름의 파일이 있으면 창에서 먼저 알리고, 그대로 내보내면 덮어씁니다. 원본 노트는 덮어쓰지 못하게 막습니다. 중단하거나 실패하면 이전 파일이 그대로 있습니다.
- PDF 비밀번호는 저장하지 않습니다. 잊으면 파일을 열 수 없습니다.

### 테마

![테마 고르기 창](docs/themes.png)

**테마 고르기**에서 받아 둔 테마를 고르고 **이 노트에 쓰기**나 **기본 테마로 쓰기**를 누릅니다. 받지 않은 테마를 고르면 받는 명령을 보여 줍니다. **이 노트에 쓰기**는 노트의 `theme` 속성을 바꾸며, 플러그인이 노트를 고치는 것은 이때뿐입니다.

보관함 안의 테마 폴더는 `theme: ./내 테마`처럼 노트 기준 경로로 적습니다.

### 설정

| 설정 | 기본값 | 설명 |
|:--|:--|:--|
| 기본 테마 | Default | 노트에 `theme` 속성이 없을 때 씀 |
| 저장하면 바로 반영 | 켬 | 끄면 새로 고침을 눌렀을 때만 바뀜 |
| 미리보기를 닫으면 서버 끄기 | 켬 | 끄면 미리보기를 닫아도 브라우저에서 계속 볼 수 있음 |
| 읽기 모드에서 슬라이드로 보기 | 켬 | 머리말에 `theme`이나 `slidev: true`가 있는 노트를 읽기 모드에서 슬라이드로 보여 줌 |
| 시작 포트 | 3030 | 이 번호부터 빈 포트를 씀 |
| 저장 위치 | 노트가 있는 폴더 | 내보낸 파일을 둘 보관함 안 폴더 |
| 브라우저 · Node.js · Slidev 경로 | 자동 | 이 컴퓨터에만 저장하고 동기화하지 않음 |

### 도움말

명령 팔레트의 **도움말**이나 설정 아래쪽 **도움말** 줄의 **사용법 보기**를 누르면 [그림으로 따라 하는 사용법](https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html)이 기본 브라우저에서 열립니다.

### 불편한 점 보내기

명령 팔레트의 **불편한 점 보내기**나 설정 맨 아래의 단추로 엽니다. 제목과 내용을 적고 **전송**을 누르면 [이 저장소의 이슈](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/issues)로 등록됩니다.

- 누구나 볼 수 있는 공개 이슈이므로 비밀번호나 개인 정보는 적지 마세요.
- GitHub 계정이 필요합니다. 처음 보낼 때 브라우저에서 코드를 입력해 로그인합니다.
- 적은 글과 함께 보내는 정보는 앱 이름과 버전, 운영체제 이름과 버전뿐이고 창에 그대로 보여 줍니다.
- 로그인 정보는 옵시디언의 SecretStorage에 보관합니다. 이 컴퓨터에만 암호화해 두며 보관함 폴더나 `data.json`에는 넣지 않습니다. macOS와 Windows가 아니면 옵시디언을 끌 때까지만 기억합니다.

## 지원하는 문법

| 옵시디언 문법 | 슬라이드에서 |
|:--|:--|
| `![[그림.png]]`, `![설명](그림.png)` | 그림 |
| `![[그림.png\|300]]`, `![[그림.png\|300x200]]` | 크기를 지정한 그림 |
| `[[노트]]`, `[[노트\|별칭]]` | 이름이나 별칭 글자. 링크는 걸리지 않음 |
| `[[#제목]]` | 같은 노트의 그 제목이 있는 쪽으로 가는 링크 |
| `> [!tip] 제목` 콜아웃 | Slidev의 다섯 가지 알림 상자 가운데 가까운 것 |
| `==형광펜==` | 형광펜 |
| `%%주석%%`, `^블록` 표시 | 보이지 않음 |
| 쪽 속성의 `background`, `image`, `cover` | 보관함 안 그림을 넣음 |
| `src: ./다른 노트.md` | 다른 노트의 쪽을 끼움 |
| 할 일 목록, 각주, 수식, Mermaid, 코드 블록 | Slidev가 처리함. 옵시디언과 모양이 다를 수 있음 |
| `![[노트]]`, 영상, 음성, PDF, 캔버스, Bases | 지원하지 않음. 이름만 보이고 미리보기 아래에 알림 |

노트 옆 `public` 폴더의 파일은 `/art/a.svg`처럼 `/`로 시작하는 경로로 씁니다. 미리보기와 모든 내보내기에 나옵니다. HTML로 내보낼 때 그 파일이 없으면 경로를 알리고 멈춥니다. `src:`로 끼운 노트에서도 처음 연 노트 옆의 `public` 폴더를 씁니다.

노트 옆의 `components` · `styles` 폴더와 `<<< @/파일` 가져오기는 지원하지 않습니다.

## 알아 둘 점

### 노트 속 코드 실행

**Slidev는 노트와 테마에 든 코드를 이 컴퓨터에서 실행합니다.** `{{ }}`, `<script>`, HTML 태그가 모두 코드로 처리됩니다. 다른 사람에게 받은 노트와 테마는 믿을 수 있을 때만 여세요.

### 보관함 밖에 쓰는 폴더

| 폴더 | 들어가는 것 |
|:--|:--|
| 홈의 `.open-with-slidev/obsidian` | 바꾼 노트와 노트에 나온 그림, 노트 옆 `public` 폴더 전체의 사본. 미리보기를 닫으면 지움 |
| 홈의 `.open-with-slidev/helpers` | Slidev 실행을 돕는 파일. 원문은 이 저장소의 `src/helpers`에 있음 |
| 홈의 `.open-with-slidev/claims` | 쓰고 있는 포트 기록 |
| 홈의 `.open-with-slidev/themes` | 사용자가 명령으로 받은 테마 |
| 홈의 `.open-with-slidev/feedback` | 「불편한 점 보내기」에 쓰던 글. 보내면 지움 |
| Slidev를 설치한 폴더의 `node_modules/.vite` | Slidev가 만드는 캐시. 관리자 권한으로 설치해 이 폴더에 쓸 수 없으면 홈의 `.open-with-slidev/vite`를 씀 |

`.open-with-slidev`는 플러그인을 지워도 남으므로, 더 쓰지 않을 때 직접 지우세요. VS Code 확장 Hossam Open with Slidev for VSCode도 Slidev를 설치한 폴더에 쓸 수 없으면 이 폴더의 `vite`를 함께 쓰지만, 지워도 다시 만들어집니다.

### 실행하는 프로그램

- **Node.js**: Slidev를 띄우고, npm에 전역 설치 폴더가 어디인지 묻습니다(`npm root -g`).
- **Chrome · Edge**: PDF와 Markdown을 만들 때 화면 없이 실행합니다.
- **로그인 셸**: macOS에서 Node.js의 위치를 묻습니다.
- **`ps` · `powershell` · `taskkill`**: 꺼지지 않고 남은 서버를 확인하고 끝냅니다. `powershell`과 `taskkill`은 Windows에서만 씁니다.

### 네트워크

- 플러그인은 이 컴퓨터 안의 Slidev 서버(`localhost`)에 접속합니다. 사용 기록을 모으거나 보내지 않습니다.
- **불편한 점 보내기**에서 전송을 누를 때만 `github.com`(로그인)과 `api.github.com`(이슈 등록)에 접속합니다.
- 슬라이드는 인터넷에서 글꼴을 받을 수 있습니다. 많은 테마가 Google Fonts를 씁니다. 노트에 인터넷 주소로 넣은 그림도 그 주소에서 받습니다.

## 개발

```sh
npm ci
npm run build      # main.js 만들기
npm run lint       # 옵시디언 공식 규칙 검사
npm test           # 단위 시험
npm run test:real  # 이 컴퓨터의 Slidev와 브라우저로 실제 실행
```

`main.js`에는 `src/helpers`의 보조 파일과 PDF 암호화 도구 qpdf가 글자로 들어 있습니다. 실행할 때 위의 `helpers` 폴더에 풀어 씁니다. 설계는 [DESIGN.md](DESIGN.md)에, 버전별로 바뀐 것은 [CHANGELOG.md](CHANGELOG.md)에 있습니다.

## 라이선스

[MIT](LICENSE). VS Code 확장 [Hossam Open with Slidev for VSCode](https://github.com/leekh4232/hossam-open-with-slidev-for-vscode)의 코드를 고쳐 썼고 qpdf를 함께 담았습니다. 전체 고지는 [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt)에 있습니다. Slidev와 Obsidian의 공식 제품이 아닙니다.
