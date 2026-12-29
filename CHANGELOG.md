# Changelog

All notable changes to DotMemo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **Major** (2.0.0): something you rely on breaks. Older versions cannot open the new data, a feature or a supported system is dropped, or a company policy setting changes its meaning
- **Minor** (1.1.0): new features. Your data still opens in older versions
- **Patch** (1.0.1): fixes only
- **Pre-release** (1.1.0-beta.1, 1.1.0-rc.1): something to try before the real release

A released version is never changed. If one has to be withdrawn, it stays in this list marked `[YANKED]`.

## [Unreleased]

## [1.4.0]

### Added

- Claude Code and Codex can add calendar events (timed, all day or several days), tasks, journal lines, days off and reminders, not only notes. The app writes the result next to the file so the assistant can check it, and the message in the app undoes all of it.
- The guide for those assistants now covers how to write a note that is easy to read, and how to add diagrams (Mermaid or SVG) that show as pictures.
- Settings and the manual list what you can ask for.

### Changed

- The skill is named `dotmemo` instead of `snotion-record`. A guide you added before is replaced the first time you open this version, and the app tells you. A guide you edited yourself is left alone until you click “Add again”.

### Fixed

- Undoing an event of several days left its bar in the calendar.
- A meeting with the same title and text as an earlier one was treated as already added, even on another day.

## [1.3.0]

### Added

- The AI server check also tells whether the model reads images and whether embeddings are available.
- Google Calendar events can be shown in the calendar, the weekly timetable and Today. DotMemo only reads them. You connect with your own Google Cloud OAuth client (type “Desktop app”); company mode or the policy setting `google: off` blocks the connection.

## [1.2.0]

### Added

- Text in images is read in Japanese and Chinese too. Pictures that were already read are read once more in the background.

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

### 1.4.0

- **더한 것:** Claude Code와 Codex가 기록뿐 아니라 일정(시각, 하루 종일, 여러 날), 할 일, 일지, 연차, 알림도 넣습니다. 결과를 파일 옆에 적어 AI가 확인하고, 앱의 알림에서 모두 되돌립니다.
- **더한 것:** AI에게 주는 안내에 읽기 좋게 쓰는 방법과, 본문에 그림으로 보이는 구성도(Mermaid, SVG)를 넣는 방법을 담았습니다.
- **더한 것:** 할 수 있는 말을 설정과 설명서에 적었습니다.
- **바뀐 것:** 스킬 이름이 `snotion-record`에서 `dotmemo`로 바뀌었습니다. 넣어 둔 안내는 이 버전을 처음 켤 때 바꾸고 알려 줍니다. 직접 고쳐 쓴 안내는 ‘다시 넣기’를 누를 때만 바꿉니다.
- **고친 것:** 여러 날 일정을 되돌리면 달력의 띠가 남던 것.
- **고친 것:** 제목과 글이 같은 회의를 다른 날에 넣으면 이미 넣은 것으로 보던 것.

### 1.3.0

- **더한 것:** AI 서버 점검이 그림을 읽는 모델인지, 임베딩이 되는지도 알려 줍니다.
- **더한 것:** 구글 달력의 일정을 달력, 주간 시간표, 오늘 화면에서 함께 봅니다. 읽기만 하며, 직접 만든 구글 클라우드의 ‘데스크톱 앱’ 클라이언트로 잇습니다. 사내 모드를 켜거나 정책에 `google: off`를 적으면 연결하지 않습니다.

### 1.2.0

- **더한 것:** 그림 속 일본어와 중국어도 읽습니다. 이미 읽은 그림은 뒤에서 한 번 다시 읽습니다.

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
