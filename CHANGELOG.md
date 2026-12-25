# 변경 기록

버전별로 바뀐 것을 적음. 0.2.1까지는 [릴리스 목록](https://github.com/leekh4232/hossam-open-with-slidev-for-ops/releases)에 있음

## 다음 버전

### English

- The HTML export helper now puts images from the `public` folder of the working folder into the single file when a slide loads them by a path starting with `/`, such as `/art/a.svg`. A missing file, or a path that leaves `public`, stops the export and names the path.
- The `public` folder next to a note is still not copied to the working folder, so it remains unsupported. A note that uses such a path now fails to export to HTML, where some themes used to leave the image out.

### 한국어

- HTML 내보내기의 보조 파일이 작업 폴더의 `public` 그림을 `/art/a.svg`처럼 `/`로 시작하는 경로로 쓴 덱도 한 파일에 넣습니다. 파일이 없거나 `public` 폴더 밖을 가리키면 그 경로를 알리고 멈춥니다.
- 노트 옆의 `public` 폴더는 아직 작업 폴더로 복사하지 않아 여전히 지원하지 않습니다. 이런 경로를 쓴 노트는 일부 테마에서 그림만 빠지던 것과 달리 이제 HTML 내보내기가 실패합니다.

## 0.3.0

### English

- New **Send feedback** command, also a button at the bottom of the settings. It creates a public GitHub issue in the repository of this plugin.
- You sign in to GitHub in your browser with a one-time code. The sign-in is kept in Obsidian's SecretStorage, not in the vault folder or `data.json`.
- Besides your text, only the app name and version and the name and version of your operating system are sent.

### 한국어

- **불편한 점 보내기** 명령을 넣었습니다. 설정 맨 아래의 단추로도 열 수 있습니다. 적은 글은 이 플러그인의 GitHub 저장소에 공개 이슈로 등록됩니다.
- 로그인은 브라우저에서 한 번 쓰는 코드를 입력해 합니다. 로그인 정보는 보관함 폴더나 `data.json`이 아니라 옵시디언의 SecretStorage에 보관합니다.
- 적은 글과 함께 보내는 정보는 앱 이름과 버전, 운영체제 이름과 버전뿐입니다.
