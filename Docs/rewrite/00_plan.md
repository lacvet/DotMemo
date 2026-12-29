# S-Notion 5 전면 고도화 계획

- 작성: 2026-12-22
- 새 앱 위치: `app/` (기존 C# 앱 `src/SNotion`은 비교·회귀 확인용으로 그대로 둔다)
- 근거 문서: [01 기능 명세](01_feature_inventory.md), [02 마크다운 호환 명세](02_markdown_compat_spec.md)

## 1. 목표

1. macOS와 Windows에서 같은 앱이 동작한다.
2. 기존 `snotion.db`, 첨부, 스니펫, 잠금 설정을 변환 작업 없이 연다. v5로 연 뒤에도 구버전 C# 앱에서 다시 열 수 있다.
3. Notion처럼 블록 단위로 편집하고, 같은 기록을 목록·표·보드·달력·갤러리·타임라인으로 본다.
4. 기존 앱의 데이터 손실 문제를 옮기지 않는다.
5. 완전히 오프라인으로 동작한다. 네트워크 요청이 없다.

## 2. 기술 선택

| 항목 | 선택 | 이유 |
|---|---|---|
| 셸 | Electron 45 | Chromium이 고정되어 두 OS의 렌더링과 한글 입력 동작이 같다. Tauri는 WKWebView/WebView2 차이를 따로 맞춰야 하고 Rust 도구가 필요하다 |
| DB | 내장 `node:sqlite` | 네이티브 모듈이 없어 맥에서 윈도우 설치 파일을 만들 수 있다. FTS5와 온라인 백업 지원 |
| UI | React 19, TypeScript 7, CSS Modules | 테마 8종은 CSS 변수로 이식 |
| 편집기 | TipTap 3 + 자체 원문 보존 계층 | 일반 Markdown 왕복 변환은 견본 55개 중 최대 10개만 원문을 유지했다 |
| 배포 | electron-builder | macOS DMG/ZIP, Windows NSIS x64 |

## 3. 데이터 호환 원칙

- 스키마는 **추가만** 한다. 기존 컬럼·키의 이름, 형식, 의미를 바꾸지 않는다. 새 설정 키는 `v5_`로 시작한다.
- 최초로 여는 구버전 DB는 변경 전에 `AutoBackups/Migration/`에 복사한다.
- 본문은 사용자가 편집한 블록만 다시 쓴다. 열기만 한 기록은 저장하지 않는다. CRLF/LF를 정규화하지 않는다.
- 새 첨부 참조는 `{entryId}/{파일명}`이다. 구버전 절대 경로도 계속 해석한다.
- `encryption.dat`은 화면 잠금용이며 DB를 암호화하지 않는다. UI에서 암호화라고 표현하지 않는다.

## 4. 옮기지 않을 기존 문제

저장 시 태그 소실, 탭 닫기 시 편집 내용 소실, ZIP 백업의 태그·프로젝트·상태 누락, WAL을 고려하지 않은 백업/복원, 15분 만에 소진되는 버전 기록, 트레이 상태에서 울리지 않는 알림, 확인 없는 휴지통 비우기, 동작하지 않는 Ctrl+K, 화면이 없는 하위 프로젝트·반복 기록·알림 관리. 상세는 01 문서 5.1절.

## 5. 모듈과 소유권

작업 폴더 하나를 함께 쓴다. **자기 소유 경로만 수정한다.**

| 세션 | 소유 경로 | 결과물 |
|---|---|---|
| editor | `app/src/renderer/src/features/editor/**`, `app/tests/unit/editor/**`, `app/tests/e2e/editor*.spec.ts` | 원문 보존 편집기 |
| shell | `app/src/renderer/src/features/shell/**`, `app/tests/unit/shell/**`, `app/tests/e2e/shell*.spec.ts` | 사이드바, 탭, 기록 페이지, 검색 |
| views | `app/src/renderer/src/features/views/**`, `app/tests/unit/views/**`, `app/tests/e2e/views*.spec.ts` | 모아보기 화면 전부 |
| services | `app/src/main/services/**`, `app/tests/unit/services/**` | 백업, 가져오기, 내보내기, 통계, 잠금 |
| platform | `app/src/main/platform/**`, `app/src/renderer/src/features/settings/**`, `app/electron-builder.yml`, `app/build/**`, `app/tests/unit/platform/**`, `app/tests/e2e/settings*.spec.ts` | 창·메뉴·트레이·알림, 설정과 도구 대화상자, 패키징 |
| 총괄 | 그 밖의 전부 (`app/src/shared`, `src/main/{db,repos,*.ts}`, `renderer/src/{app,lib,ui,styles}`, `package.json`) | 공통 기반과 통합 |

### 공동 작업 규칙

- 공통 파일에 문제가 있으면 직접 고치지 말고 총괄 세션에 메시지로 알린다. 증상, 필요한 변경, 이유를 적는다. 기다리는 동안 자기 폴더 안에서 우회할 수 있으면 우회하고 계속한다.
- 다른 모듈은 각 `features/*/index.tsx`에 공개된 이름으로만 쓴다. **공개 이름과 props는 바꾸지 않는다.** 선택적 props 추가는 된다.
- `git commit`, `push`, `checkout`, `stash`, `reset`, `clean`을 하지 않는다. 의존성을 추가하지 않는다(`package.json`에 필요한 라이브러리가 이미 있다).
- 실행은 항상 격리한다. 실제 `~/Library/Application Support/SNotion`에 접근하지 않는다.
  - 빌드: `SNOTION_OUT=out-<세션> npx electron-vite build`
  - E2E: `SNOTION_OUT=out-<세션> npx playwright test tests/e2e/<세션>` (`tests/e2e/launch.ts`가 임시 데이터 폴더로 실행)
  - 직접 실행한 프로세스만 종료한다. `pkill electron`처럼 이름으로 종료하지 않는다.
- 확인: `npx tsc --noEmit -p tsconfig.json`(자기 경로의 오류만 책임진다), `npx biome lint <자기 경로>`, `npx vitest run <자기 경로>`. 느린 검사는 나누어 동시에 돌린다.
- 화면은 Playwright 스크린샷으로 직접 보고 고친다. 라이트·다크 최소 한 가지씩, 720px 폭까지 확인한다. 스크린샷은 임시 폴더에 저장한다.

### 코드·화면 규칙

- 필요한 만큼만 만든다. 추상화보다 직접적인 코드, 주석은 이유가 필요한 곳에만 한국어로 짧게.
- `lib/queries.ts`의 훅으로 읽고 `api.*`로 쓴다. 쓰기 후 무효화는 `data:changed` 이벤트가 처리한다.
- 명령은 `useCommand(id, fn)`로 등록한다. 한 명령은 한 곳에서만 등록한다(6절).
- `ui/index.tsx`의 컴포넌트를 쓴다. `window.alert/confirm/prompt`를 쓰지 않는다.
- 색은 `styles/themes.css`의 변수만 쓴다. 간격은 4의 배수, 모서리는 `--r-*`, 움직임은 120~200ms.
- Notion처럼 조용한 화면이 기준이다. 본문이 주인공이고 도구는 필요할 때 나타난다. 큰 그림자, 그라데이션, 장식용 카드, 이모지 아이콘을 쓰지 않는다. 아이콘은 lucide 16px.
- 문구는 짧은 한국어. 버튼은 동사로 쓴다. 오류는 무슨 일이 있었고 무엇을 하면 되는지 적는다.
- 되돌릴 수 있는 삭제는 바로 실행하고 `toast(…, { label: '실행 취소' })`를 준다. 되돌릴 수 없는 삭제만 `confirm`한다.
- 키보드만으로 모든 동작이 가능해야 한다. 한글 조합 중(`isComposing`) Enter를 확정으로 처리하지 않는다.
- 1만 건 기록에서 목록은 가상화한다.

## 6. 명령 담당

| 담당 | 명령 id |
|---|---|
| shell | new_entry, new_from_template(인자 없으면 `showDialog('templates')`), today, duplicate, delete_entry, pin_toggle, favorite_toggle, archive_toggle, new_project, quick_switcher, global_search, command_palette, go_home, go_calendar, go_tasks, recent_access, trash, graph_view, stats_dashboard, nav_back, nav_forward, next_tab, prev_tab, close_tab, sidebar_toggle, right_panel_toggle, toc_panel, focus_mode, reading_mode, source_mode, split_view, open_in_window |
| editor | save, find, replace, bold, italic, strikethrough, code, link, undo, redo, typewriter_mode, paragraph_focus, word_wrap |
| views | view_cycle, mind_map |
| platform(DialogHost) | quick_capture, import_md, export, print, snapshots, templates, reminders, focus_timer, backup, settings, lock, cheatsheet, shortcut_guide, whats_new |

모듈 간 약속:

- `EntryEditor`는 제목을 그리지 않는다. 스크롤은 셸의 기록 페이지가 담당하고, 편집기는 내용 높이만큼 늘어난다.
- 셸은 탭·창을 닫거나 복제·내보내기 전에 `flushEditors()`를 기다린다. 플랫폼은 창을 닫을 때 렌더러가 `flushEditors()`를 끝낼 시간을 준다(`beforeunload`).
- 기록 데이터가 밖에서 바뀌면(버전 복원, 할 일 토글, 링크 이름 변경) 편집기는 저장하지 않은 편집이 없을 때 새 본문을 반영하고, 있으면 충돌을 알린다.
- `store.dialog`의 `palette | switcher | search`는 셸이, 나머지는 `DialogHost`가 그린다. `project`는 셸, `mindmap`은 views의 `MindMap`을 `DialogHost`가 띄운다. `smartFolder`는 셸이 그린다.
- 열린 탭과 사이드바 상태는 셸이 `v5_tabs`, `v5_sidebar`에 저장한다.

## 7. 단계

| 단계 | 내용 | 완료 기준 |
|---|---|---|
| 1. 기반 | 데이터 코어, IPC, UI 키트, 테마 | 구버전 데이터 폴더를 실제 앱에서 연다 |
| 2. 병렬 개발 | 5개 모듈 | 각자 타입체크, 린트, 단위·화면 테스트 통과 |
| 3. 통합 | 결함 수정, 전체 흐름 테스트, 데이터 왕복 검증 | 전체 검사 통과, 본문 견본 55개 원문 유지 |
| 4. 배포 파일 | macOS DMG, Windows NSIS | 맥에서 설치본 실행 확인. 윈도우 실행은 사용자 PC에서 확인 필요 |

## 8. 자동으로 확인할 수 없는 것

- 실제 Windows PC에서의 설치·트레이·알림
- 실제 한글 IME 조합 입력(자동 테스트는 이벤트 흉내만 가능)
- 사용자의 실제 DB. 시험 자료는 C# 소스의 스키마로 다시 만든 것이다
- 코드 서명과 공증(인증서 필요)
