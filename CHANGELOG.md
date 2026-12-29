# Changelog

All notable changes to DotMemo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **Major** (2.0.0): data that older versions cannot open, or a big change in how the app is used
- **Minor** (1.1.0): new features
- **Patch** (1.0.1): fixes
- **Pre-release** (1.1.0-beta.1): something to try before the real release

## [1.1.0]

### Added

- Dates, times and repeats written in English, Japanese, Chinese or Vietnamese, as in “Quote by Friday”. Before, only Korean was understood.
- Public holidays of Japan, China, Vietnam and the United States, chosen in Settings. Existing data keeps South Korea.

### Fixed

- English recordings were transcribed and then discarded as made-up text.
- Japanese and Chinese recordings came out as one long line, so you could not jump to the moment something was said.
- The up arrow did not move to the first line of a note when that line was empty, so text went into the line below.

## [1.0.0]

The first public release. Before this, the app was called S-Notion and used the numbers 5.0 to 5.34. **1.0.0 comes after 5.34.1**; install it over the old app and your notes and settings carry over.

### Added

- Everything described in the [README](README.md): notes, tasks, calendar, screen capture and recording, voice transcription, sync through a folder, and optional AI on a server you choose.

### Changed

- Sub-projects are shown as a tree wherever you choose a project: the icon moves in with the name and a line joins it to its parent.
- The app identifier is now `io.github.lacvet.dotmemo`. On macOS you may be asked once more for screen recording and microphone access, and “Start at login” may have to be turned on again.

### Fixed

- Long menus, such as “…” on a note, use the full height of the window instead of scrolling at 480 pixels.
- In English, Japanese, Chinese and Vietnamese, the buttons that stop an AI answer and change the AI server had labels with the wrong meaning.

---

## 한국어

### 1.1.0

- **더한 것:** 영어, 일본어, 중국어, 베트남어로 적은 날짜, 시각, 반복을 알아듣습니다. 전에는 한국어만 됐습니다.
- **더한 것:** 설정에서 일본, 중국, 베트남, 미국의 공휴일을 고를 수 있습니다. 쓰던 데이터는 대한민국 그대로입니다.
- **고친 것:** 영어 녹음을 받아쓰고도 지어낸 글로 보고 버리던 것을 바로잡았습니다.
- **고친 것:** 일본어와 중국어 녹음이 한 줄로 이어져 그 말로 바로 갈 수 없던 것을 바로잡았습니다.
- **고친 것:** 기록의 첫 줄이 비어 있으면 ↑로 올라가지 못해 글이 아랫줄에 적히던 것을 바로잡았습니다.

### 1.0.0

첫 공개 버전입니다. 그 전에는 S-Notion이라는 이름으로 5.0부터 5.34까지의 번호를 썼습니다. **1.0.0은 5.34.1의 다음 버전**이고, 예전 앱 위에 설치하면 기록과 설정이 이어집니다.

- **바뀐 것:** 프로젝트를 고르는 곳마다 하위 프로젝트가 가지 모양으로 보입니다. 아이콘까지 들어가고 선으로 상위와 이어집니다.
- **바뀐 것:** 앱 식별자가 `io.github.lacvet.dotmemo`로 바뀌었습니다. macOS에서는 화면 기록과 마이크 권한을 한 번 다시 물을 수 있고, ‘로그인할 때 시작’은 다시 켜야 할 수 있습니다.
- **고친 것:** 기록의 ‘…’처럼 긴 메뉴가 480픽셀에서 잘리지 않고 창 높이만큼 펼쳐집니다.
- **고친 것:** 영어, 일본어, 중국어, 베트남어에서 AI 답을 멈추는 단추와 AI 서버를 바꾸는 단추의 뜻이 틀리던 것을 바로잡았습니다.
