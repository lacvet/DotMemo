# Changelog

All notable changes to DotMemo are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and version numbers follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

- **Major** (2.0.0): something you rely on breaks. Older versions cannot open the new data, a feature or a supported system is dropped, or a company policy setting changes its meaning
- **Minor** (1.1.0): new features. Your data still opens in older versions
- **Patch** (1.0.1): fixes only
- **Pre-release** (1.1.0-beta.1, 1.1.0-rc.1): something to try before the real release

A released version is never changed. If one has to be withdrawn, it stays in this list marked `[YANKED]`.

## [Unreleased]

## [1.10.0]

### Added

- “Add a summary at the top” for reports: up to three lines, each with the notes it is based on. Lines without a confirmed source, or with a number that is not in the report, are left out and counted. The report below is not changed.
- “Copy prompt for Claude or Codex” in a report’s “⋯” menu, and a “Claude · Codex” choice in “Tidy with AI”. The instructions and the text are copied together, and the answer you paste back is checked in the same way. No AI server is needed.

### Changed

- The new summary replaces “Tidy up as a report”, which had the AI rewrite the whole report.

## [1.9.0]

### Added

- “Project status” in weekly and monthly reports: a table of each project’s status, tasks finished in the period, open tasks, overdue tasks and next due date. A report for a past period counts what was open on its last day. It is on at first when you have projects.

### Fixed

- Short text in narrow table columns broke one character at a time in Word files.

## [1.8.0]

### Added

- “Conclusion or first paragraph only” in reports: each note adds the text under its “Conclusion” or “Summary” heading, or its first paragraph or first three items. No AI is used.
- Monthly reports can include the text of journals and other notes. It is off at first.
- “Pictures, tables and code” in reports, on at first, to leave them out when you only need text.

### Changed

- Note text in a report keeps its headings, nested lists, pictures, tables, code, HTML and diagrams, on the screen and in Word, PDF and HTML.
- Copied reports name the pictures that cannot be pasted.
- Reports are made in the background, so the app keeps responding with many notes.

### Fixed

- A paragraph written over several lines became one report item per line.
- Issues written as sentences instead of a list were missing from reports.
- Styled HTML written straight in a note lost its background and layout in Word files, and words on two lines ran together.

## [1.7.0]

### Added

- The weekly report can include the text of titled notes, not only journals, with “Text from other notes”. It is off at first. When it is on, notes that contain tasks are listed too.

## [1.6.0]

### Added

- A tone setting for AI writing: follow the source, formal, friendly, plain or short report phrases. It applies to summaries, reports, polishing and answers from your AI server, and to the guides installed for Claude Code and Codex.
- Notes added by Claude Code or Codex get tags you already use when none are given, and up to three clearly related notes are linked at the end. This runs on your computer and can be turned off.
- The tag box shows the tags that fit the note first.

### Changed

- Projects and tags written slightly differently are matched to existing ones. A project that does not exist is reported back to the AI tool instead of being created silently.
- Finding a note by title also accepts different spacing and word order.

### Fixed

- Notes added by an AI tool could get a date as their title when the file header was written a little differently or the title was only a date.

## [1.5.0]

### Added

- Claude Code and Codex can find an existing note or event by title, date or words and change it or add to it. The app asks for permission the first time, tells you whenever something is read or changed, keeps the earlier text in the version history, and undoes a change from the message. Notes with one of your “Tags never sent” are never handed over, and nothing can be deleted.
- SVG and styled HTML in a code block show as a picture, on screen and in PDF, Word and HTML exports. Scripts never run and nothing is loaded from outside.
- On a PC where the capture window opens slowly, the window is kept ready so the first capture appears at once. A setting turns this always on or off.

### Fixed

- Boxes in Mermaid diagrams were too small for their text. Wide diagrams now stay readable and scroll sideways.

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

### 1.10.0

- **더한 것:** 보고서의 ‘맨 앞에 요약 넣기’. 세 줄까지 쓰고 줄마다 근거가 된 기록을 답니다. 근거를 확인하지 못했거나 보고서에 없는 숫자가 든 줄은 빼고 몇 줄인지 알립니다. 아래의 보고서는 바꾸지 않습니다.
- **더한 것:** 보고서 ‘⋯’ 메뉴의 ‘Claude·Codex에 시킬 말 복사’와 ‘AI로 정리’의 ‘Claude · Codex’. 지시와 글을 함께 복사하고, 받은 답을 붙여 넣으면 똑같이 검사합니다. AI 서버가 없어도 됩니다.
- **바꾼 것:** AI가 보고서 전체를 다시 쓰던 ‘보고서로 정리’를 이 요약으로 바꿨습니다.

### 1.9.0

- **더한 것:** 주간·월간 보고서의 ‘프로젝트 현황’. 프로젝트마다 상태, 이 기간에 끝낸 일, 남은 일, 지난 일, 다음 마감을 표로 보입니다. 지난 기간의 보고서는 그 기간이 끝난 날에 남아 있던 일을 셉니다. 프로젝트가 있으면 처음부터 켜져 있습니다.
- **고친 것:** Word로 저장한 표에서 좁은 칸의 짧은 글이 한 글자씩 꺾이던 것.

### 1.8.0

- **더한 것:** 보고서에 ‘결론이나 첫 문단만’ 넣을 수 있습니다. 기록마다 ‘결론’이나 ‘요약’ 제목 아래의 글을 넣고, 없으면 첫 문단이나 첫 항목 셋을 넣습니다. AI는 쓰지 않습니다. 월간 보고서에도 일지와 다른 기록의 글을 넣을 수 있습니다(처음에는 꺼짐). 글만 필요하면 ‘그림, 표, 코드’를 끕니다.
- **바뀐 것:** 보고서에 넣은 글이 소제목, 목록의 단계, 그림, 표, 코드, HTML, 구성도를 그대로 지킵니다. 화면과 Word, PDF, HTML이 모두 같습니다. 복사한 글에는 그림의 이름이 들어갑니다. 기록이 많아도 보고서를 만드는 동안 앱이 멈추지 않습니다.
- **고친 것:** 여러 줄로 쓴 문단이 줄마다 다른 항목이 되던 것, 목록이 아니라 문장으로 적은 이슈가 빠지던 것, 본문에 바로 적은 HTML 상자가 Word에서 모양을 잃고 띄어쓰기가 사라지던 것.

### 1.7.0

- **더한 것:** 주간 보고서의 금주 실적에 일지뿐 아니라 제목을 붙인 기록의 글도 넣을 수 있습니다(‘다른 기록에 적은 글’). 처음에는 꺼져 있고, 켜면 할 일이 든 기록도 나옵니다.

### 1.6.0

- **더한 것:** 설정 → AI에서 AI가 쓰는 말투를 고릅니다(원래 글을 따름, 합니다체, 해요체, 한다체, 개조식). AI 서버의 요약, 보고서, 글 다듬기, 답과 Claude Code·Codex의 안내에 모두 씁니다.
- **더한 것:** Claude Code와 Codex가 태그 없이 넣은 기록에는 이미 쓰는 태그를 붙이고, 분명히 연관된 기록을 세 건까지 끝에 잇습니다. 이 컴퓨터 안에서 하며 끌 수 있습니다.
- **더한 것:** 태그 창이 그 글에 맞는 태그를 먼저 보입니다.
- **바뀐 것:** 조금 다르게 적은 프로젝트와 태그를 있는 것에 맞춥니다. 없는 프로젝트는 말없이 만들지 않고 AI 도구에 알립니다.
- **바뀐 것:** 제목으로 찾을 때 띄어쓰기와 낱말의 차례가 달라도 찾습니다.
- **고친 것:** AI 도구가 머리글을 조금 다르게 적거나 제목에 날짜만 적으면 기록의 제목이 날짜가 되던 것.

### 1.5.0

- **더한 것:** Claude Code와 Codex가 이미 있는 기록과 일정을 제목, 날짜, 글로 찾아 고치거나 덧붙입니다. 처음에 앱이 허락을 받고, 읽거나 고칠 때마다 알리며, 고치기 전의 글은 버전 기록에 남기고, 알림에서 되돌립니다. 보내지 않을 태그가 붙은 기록은 넘기지 않고, 지우기는 하지 못합니다.
- **더한 것:** 코드 블록의 SVG와 모양을 정한 HTML이 화면과 내보낸 PDF, Word, HTML에서 그림으로 보입니다. 스크립트는 돌지 않고 바깥 것을 불러오지 않습니다.
- **더한 것:** 캡처 창이 느리게 뜨는 PC에서는 창을 미리 준비해 첫 캡처도 바로 뜹니다. 설정에서 늘 켜거나 끕니다.
- **고친 것:** Mermaid 구성도의 상자가 글보다 작던 것. 넓은 구성도는 읽을 수 있는 크기로 두고 옆으로 밀어 봅니다.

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
