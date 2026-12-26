# 변경 기록

버전별로 바뀐 것을 적음. 0.2.1까지는 [릴리스 목록](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/releases)에 있음

## [미배포]

### English

- Fixed: slides stayed blank when Slidev was installed with administrator rights (`sudo npm install -g`).
- Fixed: a Markdown export with the same name as the note replaced the note. The export window now stops it.
- Fixed: an export failed when a file whose name differs only in upper and lower case, or one Obsidian had not listed yet, was already there. The warning about replacing a file now covers these too.
- Fixed: **Stop** was ignored when pressed in the last step. The note and the earlier result now stay as they were.
- Fixed: **Open** did not open a Markdown result with `#` in its name.
- The export window now checks **Save to**: folders outside the vault and names Windows does not accept are refused, and a file or folder in the way is named.
- `theme` is now read the way Slidev reads it: an empty `theme:` counts as not set, and the paths `themes/x` and `@/themes/x` work. An export limit written under `config:` is used too.
- Fixed: a theme whose download was interrupted was shown as installed. Copying the command again removes the leftover folder.
- Fixed: slides stayed blank and exports hung when a theme path had `%` or `#` in it.
- Feedback text is limited to the 60,000 characters GitHub accepts.

### 한국어

- 관리자 권한(`sudo npm install -g`)으로 설치한 Slidev에서 슬라이드가 빈 화면으로 나오던 문제를 고쳤습니다.
- Markdown 결과의 이름을 원본 노트와 같게 적으면 노트를 덮어쓰던 문제를 고쳤습니다. 이제 내보내기 창에서 막습니다.
- 대소문자만 다른 파일이나 옵시디언 목록에 아직 없는 파일이 그 자리에 있으면 내보내기가 실패하던 문제를 고쳤습니다. 덮어쓴다는 안내도 이런 파일까지 보고 띄웁니다.
- 마지막 단계에서 누른 **중단**이 무시되던 문제를 고쳤습니다. 중단하면 노트와 이전 결과가 그대로 있습니다.
- 이름에 `#`이 든 Markdown 결과가 **열기**로 열리지 않던 문제를 고쳤습니다.
- 내보내기 창이 **저장 위치**를 확인합니다. 보관함 밖의 폴더와 윈도우가 받지 않는 이름을 막고, 자리를 막고 있는 파일이나 폴더가 있으면 이름을 알려 줍니다.
- `theme`를 Slidev와 같게 읽습니다. 값이 빈 `theme:`은 없는 것으로 보고, 경로 `themes/x`와 `@/themes/x`도 씁니다. `config:` 아래에 적은 내보내기 시간 제한도 따릅니다.
- 받다가 끊긴 테마가 받은 것으로 보이던 문제를 고쳤습니다. 명령을 다시 복사하면 남은 폴더를 지웁니다.
- 테마 경로에 `%`나 `#`이 있으면 슬라이드가 비고 내보내기가 멈추던 문제를 고쳤습니다.
- 「불편한 점 보내기」의 내용은 GitHub가 받는 60,000자까지만 적힙니다.

## 0.5.4

### English

- Fixed: the export limit fell back to 30 seconds when the first properties had a `timeout` that Slidev does not read, such as `export.timeout: 5000` on one line or the `timeout` of another property. Only a number set as `timeout` directly under `export:` now replaces the 120-second limit.

### 한국어

- 첫 속성에 `export.timeout: 5000`처럼 Slidev가 읽지 않는 표기나 다른 속성의 `timeout`이 있으면 내보내기 제한이 30초로 돌아가던 문제를 고쳤습니다. 이제 `export:` 바로 아래에 숫자로 적은 `timeout`만 120초 대신 씁니다.

## 0.5.3

### English

- Fixed: exporting a slow deck to PDF or Markdown failed after 30 seconds. The limit is now 120 seconds, for opening the slides and for every wait after that. If the note sets `export.timeout` in its first properties, that value is used instead.

### 한국어

- 느린 덱을 PDF나 Markdown으로 내보낼 때 30초 제한으로 실패하던 문제를 고쳤습니다. 이제 슬라이드를 열 때와 그 뒤에 기다릴 때 모두 120초까지 기다립니다. 노트의 첫 속성에 `export.timeout`을 적었으면 그 값을 씁니다.

## 0.5.2

### English

- **Help** now opens the guide at its new address, `https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html`.

### 한국어

- **도움말**이 새 주소 `https://hossam.kr/apps/hossam-open-with-slidev-for-ops/manual.html`의 사용법을 엽니다.

## 0.5.1

### English

- Fixed: the "Starting the slides" tooltip could stay on the screen after the slides had opened.

### 한국어

- 슬라이드가 뜬 뒤에도 「슬라이드를 띄우고 있습니다」 말풍선이 화면에 남던 문제를 고쳤습니다.

## 0.5.0

### English

- New **Help** command, also a button near the bottom of the settings. It opens the illustrated guide (in Korean) in your default browser.

### 한국어

- **도움말** 명령을 넣었습니다. 설정 아래쪽의 **사용법 보기** 단추로도 열 수 있습니다. 그림으로 따라 하는 사용법이 기본 브라우저에서 열립니다.

## 0.4.0

### English

- The `public` folder next to a note now works. An image in it, used by a path starting with `/` such as `/art/a.svg`, appears in the preview and in the HTML, PDF and Markdown exports.
- HTML export puts these images into the single file. If the file is missing, or the path leaves the `public` folder, the export now stops and names the path. Some themes used to leave the image out instead.
- The whole `public` folder is copied to the working folder. The vault itself is only read.

### 한국어

- 노트 옆의 `public` 폴더를 지원합니다. 이 폴더의 그림을 `/art/a.svg`처럼 `/`로 시작하는 경로로 쓰면 미리보기와 HTML, PDF, Markdown 내보내기에 모두 나옵니다.
- HTML로 내보낼 때 이런 그림을 한 파일에 넣습니다. 파일이 없거나 `public` 폴더 밖을 가리키면 이제 그 경로를 알리고 멈춥니다. 전에는 일부 테마에서 그림만 빠졌습니다.
- `public` 폴더 전체를 작업 폴더로 복사합니다. 보관함은 읽기만 합니다.

## 0.3.0

### English

- New **Send feedback** command, also a button at the bottom of the settings. It creates a public GitHub issue in the repository of this plugin.
- You sign in to GitHub in your browser with a one-time code. The sign-in is kept in Obsidian's SecretStorage, not in the vault folder or `data.json`.
- Besides your text, only the app name and version and the name and version of your operating system are sent.

### 한국어

- **불편한 점 보내기** 명령을 넣었습니다. 설정 맨 아래의 단추로도 열 수 있습니다. 적은 글은 이 플러그인의 GitHub 저장소에 공개 이슈로 등록됩니다.
- 로그인은 브라우저에서 한 번 쓰는 코드를 입력해 합니다. 로그인 정보는 보관함 폴더나 `data.json`이 아니라 옵시디언의 SecretStorage에 보관합니다.
- 적은 글과 함께 보내는 정보는 앱 이름과 버전, 운영체제 이름과 버전뿐입니다.
