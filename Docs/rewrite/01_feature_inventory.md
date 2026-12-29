# S-Notion 기능 명세 (재작성용)

대상: 기존 Windows 전용 C# WPF 앱 `S-Notion v4.7.5` → Electron + TypeScript + React (macOS / Windows) 재작성.
목적: **C# 코드를 열지 않고도** 같은 기능을 다시 만들 수 있게 하는 것.

## 0. 읽는 법

- 근거는 모두 소스 코드 정독이다. 앱은 Windows 전용이라 **실행해서 확인하지는 않았다.** 사용자 가이드(`Assets/SNotion_UserGuide.html`)나 변경 이력과 코드가 다르면 코드를 따랐고, 차이는 5.2에 모았다.
- 파일 경로는 `src/SNotion/` 기준. 자주 나오는 이름은 줄여 쓴다: `MainVM` = `ViewModels/MainViewModel.cs`, `MainWindow` = `Views/MainWindow.xaml(.cs)`.
- 에디터 본체(`MarkdownEditorControl`, `MarkdownRenderer`, 슬래시 명령, 붙여넣기)는 **별도 문서 담당**이다. 여기서는 에디터와 맞닿는 지점만 적는다.
- DB 테이블 상세도 별도 문서 담당이지만, 동작을 이해하는 데 필요한 규칙은 적었다.
- 우선순위: **P0** 매일 쓰는 핵심 / **P1** 있으면 확실히 좋은 것 / **P2** 거의 안 쓰거나 재고가 필요한 것. 판단은 필자의 것이다.
- ⚠ = 기존 버그 또는 함정. 그대로 옮기지 말 것. 5.1에 정리.

용어: 기록(entry), 프로젝트(project), 스냅샷(snapshot, DB에 저장되는 버전), 편집 이력(undo history, 메모리에만 있는 10초 단위 사본), 보관(archive), 초안(draft, 비정상 종료 대비 사본).

## 1. 화면 구성

### 1.1 메인 창

| 항목 | 값 |
|---|---|
| 기본 크기 / 최소 크기 | 1280×800 / 900×600, 화면 중앙에서 시작 |
| 창 크기·위치 기억 | 없음 (항상 기본값) |
| 프레임 | 테두리 없는 커스텀 창, 모서리 반경 10px, 그림자 여백 10px (최대화 시 0) |
| 행 구성 | 타이틀바 48px / 본문 / 상태바 28px |
| 열 구성 | 왼쪽 사이드바 / 기록 목록 / 에디터 / 오른쪽 패널 |

```
┌──────────────────────── 타이틀바 48 ────────────────────────────┐
│ S  S-Notion      [ 검색... ]            📖 가이드  테마  설정  ─ □ ✕ │
├───────────┬────────────┬───────────────────────┬────────────────┤
│ 사이드바   │ 기록 목록   │ 탭 바                  │ 속성            │
│ 240       │ 260        │ 액션 바                │ 첨부파일 (≤180)  │
│ 새 기록    │ 정렬/필터   │ (초안 복구 바)          │ 스냅샷 (나머지)   │
│ 최근 기록  │ 활성/보관/  │ 브레드크럼              │ 백링크 180       │
│ 프로젝트   │  전체 탭    │ 제목                   │ 관련 기록 160    │
│ 스마트폴더 │ (일괄 바)   │ (집중 타이머 바)         │                │
│ 달력       │ 리스트/표   │ [목차│에디터│분할│이력]  │                │
├───────────┴────────────┴───────────────────────┴────────────────┤
│ 상태바 28 : 왼쪽 상태 문구 / 오른쪽 항목 약 18개                      │
└──────────────────────────────────────────────────────────────────┘
```

### 1.2 열 너비와 접기

| 영역 | 기본 | 범위 | 접기 | 저장 키 |
|---|---|---|---|---|
| 왼쪽 사이드바 | 240 | 180–400 | `Ctrl+Shift+B`, 목록 헤더 버튼. 180/200ms 페이드 | `layout_sidebar_width`, `sidebar_left_collapsed` |
| 기록 목록 | 260 | 200–380 | VM에 `ToggleEntryList`가 있으나 연결된 버튼이 없음(죽은 기능) | `layout_entrylist_width`, `sidebar_entrylist_collapsed` |
| 에디터 | 나머지 | — | — | — |
| 오른쪽 패널 | 220 | 0–320 | 스플리터를 0까지 끌기 | `layout_rightpanel_width` |
| 백링크 높이 | 180 | 60–400 | — | `layout_backlink_height` |
| 관련 기록 높이 | 160 | 60–400 | — | `layout_related_height` |

- 스플리터 두께 4px. **스플리터 우클릭 = 기본값 복원.**
- ⚠ 너비·높이는 `SaveAndExit`에서만 저장된다. 즉 "수정 중 상태로 종료 + 저장 선택"일 때만 기억된다. 재작성본은 드래그가 끝날 때마다 저장할 것.

### 1.3 왼쪽 사이드바 (위 → 아래)

1. `+ 새 기록` 버튼, 옆에 34px `템플릿으로 새 기록` 버튼, `＋ 새 프로젝트` 버튼 (고정 영역)
2. 최근 기록: 제목 + `MM/dd`. 기본 5개, `··· 더보기` / `··· 접기`
3. 프로젝트 트리: 행 높이 34px, 들여쓰기 `depth × 16px`, 색 점, 이름, 기록 수
4. 스마트 폴더: 헤더에 `+`, 항목은 📁 이름 + 필터 요약
5. 날짜별 보기: 달력

### 1.4 기록 목록 패널

- 헤더 48px: 사이드바 토글, 현재 프로젝트명 또는 날짜, 다중 선택 토글
- 정렬 바: 정렬 드롭다운, 방향 `↓`, 프로젝트별 그룹 `▤`, 즐겨찾기만 `☆`, 뷰 모드 전환기(5개)
- 필터 탭: `📋 활성` / `🗄 보관` / `📁 전체`
- 일괄 바(다중 선택 시): `N개 선택` / 삭제 / 태그 / 해제
- 항목: 아이콘, 제목, ⭐, 📌, 상태 배지(진행이 아닐 때만), 우선순위 배지(보통이 아닐 때만), `yyyy-MM-dd · N단어`, 한 줄 미리보기. 툴팁에 제목·날짜·단어 수·미리보기 200자

### 1.5 에디터 영역 (위 → 아래)

1. 탭 바 (최대 10개)
2. 액션 바: 저장 상태, 단어 배지, 워드랩, 내보내기, 메일 본문 복사, 단락 포커스, 목차, 분할 보기, 즐겨찾기, 삭제. 집중 모드에서는 `집중 모드 종료` 표시
3. 초안 복구 바 (초안이 있을 때만): `⚠ 비정상 종료로 미저장 초안 N개 발견` [복원] [삭제]
4. 브레드크럼: `프로젝트 › 제목`. 프로젝트가 없으면 `프로젝트 없음 (클릭하여 이동)`
5. 제목 입력 (placeholder `제목 없음`)
6. 집중 타이머 바 (토글)
7. 편집 영역 4열: 목차(0/220) │ 에디터 │ 분할 참조(0/같은 비율) │ 편집 이력(0/240)

### 1.6 오른쪽 패널 (위 → 아래)

속성 → 첨부파일(최대 180px) → 스냅샷(남는 공간) → ↕ → 백링크 → ↕ → 관련 기록

### 1.7 상태바

왼쪽: 상태 문구. 오른쪽(표시 조건에 따라): 읽기 모드 표시, `📊 통계`, `🔔`(+대기 수 배지), `⏱ 집중`, `Aa 빈도`, `🕸 그래프`, `🎯` 일일 목표, `📝` 문서 목표, 일일 진행 막대 48px, 백업 경고, 자동 백업 상태, 기록 통계, 자동 저장 상태, 마지막 저장, `줄 N, 열 N`, 선택 통계, `N단어 · 읽기 시간`, 상세 통계, `UTF-8`, `기록 N개 · SQLite · S-Notion v4.7.5`

### 1.8 오버레이와 별도 창

| 종류 | 항목 |
|---|---|
| 메인 창 위 전체 오버레이 | 휴지통, 통계, 그래프, 마인드맵, 보드, 타임라인, 갤러리, PDF 뷰어 |
| 중앙 팝업 오버레이 | 검색(640px), 명령 팔레트, 빠른 전환, 단축키 가이드(F1), 온보딩 |
| 띠/토스트 | 중복 경고 바(최대 600px), 토스트 컨테이너(오른쪽 아래) |
| 모달 창 | 설정, 프로젝트 편집, 템플릿 선택(560×520), 내보내기(640×440), 일괄 형식 선택(360×380), 일괄 PDF(420×400), 보고서(700×520), 리마인더(560), 스마트 폴더(460), 문서 목표(360×260), 스니펫 관리(650×480), 백업 및 복원(550×450), 암호 설정(440), 변경 비교(700×500), 인쇄 미리보기(800×680), 새로운 기능(520×560), 단축키 모음, 메시지 상자 |
| 독립 창 | 분리된 기록 창(800×600, 최소 480×360), 빠른 메모(420×300), 사용자 가이드(900×720), 개발 정보(420), 잠금 화면(420×360), 스플래시(360×240) |

공통 규칙: Esc로 닫힘. 열림 200ms(opacity 0→1, scale 0.95→1, ease-out), 닫힘 150ms.

### 1.9 Esc 우선순위 (메인 창)

수동 닫기 토스트(`toast_auto_close_seconds=0`일 때) → 보드 → 타임라인 → 통계 → 그래프 → 휴지통 → 집중 모드.
⚠ 갤러리와 마인드맵은 이 사슬에 없어 Esc로 안 닫힌다.

## 2. 기능표

### 2.1 앱 수명주기

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 단일 인스턴스 | Mutex로 중복 실행 방지. 두 번째 실행은 기존 창을 복원·활성화하고 종료 → Electron `requestSingleInstanceLock` | `App.xaml.cs` | P0 |
| 시작 순서 | 스플래시 → 테마 → DB 초기화·마이그레이션 → 설정·단축키 로드 → **안전 백업** → 잠금 화면(암호 설정 시) → 메인 창 → 트레이, 전역 단축키, 자동 백업, 용량 점검 | `App.xaml.cs`, `Views/SplashScreen` | P0 |
| 시작 시 데이터 작업 | 30일 지난 휴지통 영구 삭제 → 반복 템플릿 실행 → 초안 확인 → 프로젝트·달력·시작 기록·최근 기록·검색 이력·목표·스마트 폴더·백업 상태 로드 | `MainVM.InitializeAsync` | P0 |
| 시작 기록 동작 | 설정 `startup_entry_behavior`. **today(기본)**: 오늘 날짜 목록을 열고, 기록이 없으면 제목 `yyyy년 MM월 dd일`, 본문 `# yyyy년 MM월 dd일\n\n`로 새로 만든다. 있으면 오늘 기록 중 가장 최근에 수정된 것을 연다. **last_modified**: 보관되지 않은 전체 기록 중 최근 수정 기록. **none**: 오늘 목록만 표시 | `MainVM` (약 2075행) | P0 |
| 트레이 | 왼쪽 클릭 = 창 열기. 오른쪽 클릭 메뉴: 헤더(버전), S-Notion 열기, 빠른 메모, 환경 설정, 사용자 가이드, 개발 정보, 종료 | `App.xaml.cs` | P1 |
| 닫기 버튼 | `minimize_to_tray`(기본 켜짐)이면 숨기고 풍선 알림 1.5초, 꺼져 있으면 종료. ⚠ 숨긴 동안 리마인더·자동 저장·초안 타이머가 모두 멈춘다 | `App.xaml.cs`, `MainWindow` | P0 |
| 종료 확인 | 수정 중이면 "저장하고 종료하시겠습니까?" 예/아니오. ⚠ 아니오를 골라도 이어지는 `CleanupDraftsOnExitAsync`가 저장한다. 종료 취소 선택지도 없다 | `App.xaml.cs` 560행대, `MainVM` 319행 | P0 |
| 전역 단축키 | **Win+Shift+N** 고정(변경 불가) → 빠른 메모 창. 저장하면 메인 창을 띄우고 해당 기록으로 이동 | `Helpers/GlobalHotkey.cs` | P1 |
| 용량 경고 | 데이터 폴더가 500MB를 넘으면 시작 2초 뒤 대화상자 | `App.xaml.cs` | P2 |
| 오류 로그 | 초기화 실패 → `crash.log`, 미처리 예외 → `error.log` + 대화상자 | `App.xaml.cs`, `Helpers/LogFileHelper.cs` | P1 |

### 2.2 프로젝트

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 프로젝트 트리 | 정렬: 핀 먼저 → `sort_order` → 이름. 하위 프로젝트를 재귀로 표시하고 기록 수를 보여 준다. ⚠ 부모가 보관되어 숨겨지면 자식도 트리에서 사라진다 | `ViewModels/ProjectListViewModel.cs`, `Services/ProjectRepository.cs` | P0 |
| 선택 | 해당 프로젝트의 **직속 기록만**(하위 프로젝트 제외) 모든 날짜에 걸쳐 표시. 날짜 선택은 해제된다 | `MainVM.OnProjectSelected` | P0 |
| 추가/편집 | 이름(필수, 비면 빨간 테두리), 색상 10종(`#6C63FF`(기본) `#A78BFA` `#EC4899` `#F43F5E` `#F59E0B` `#10B981` `#3B82F6` `#06B6D4` `#8B5CF6` `#64748B`), 상태. Enter 저장, Esc 취소. ⚠ **상위 프로젝트를 고르는 UI가 없다** (데이터 모델은 `parent_id` 지원) | `Views/ProjectEditDialog` | P0 |
| 상태 | `active` 진행 중 / `hold` 보류 / `done` 완료 / `archive`. 칸반 열의 기준이 된다 | `Models/Project.cs` | P1 |
| 핀 / 보관 | 우클릭 메뉴. 보관된 프로젝트는 숨기고, 명령 팔레트 `아카이브 보기/숨기기`로만 표시(상태 저장 안 됨). ⚠ 편집·핀·보관 시 `sort_order`가 0으로 초기화된다 | `ProjectListViewModel.cs` | P1 |
| 삭제 | 확인 후 삭제. 소속 기록의 `project_id`와 자식의 `parent_id`는 NULL이 된다(기록은 지워지지 않음) | `ProjectRepository.cs` | P0 |
| 끌어서 정렬 | 같은 부모 안에서만. 아니면 스낵바 `같은 계층 내에서만 정렬할 수 있습니다` | `MainWindow` | P1 |
| 기록 끌어 놓기 | 목록의 기록을 프로젝트에 놓으면 이동 | `MainWindow` | P0 |
| 기본 템플릿 | `default_template_id`. 그 프로젝트에서 새 기록을 만들면 변수 치환 후 본문으로 넣는다. 설정은 명령 팔레트에서만 가능 | `MainVM`, `MainWindow` | P1 |

### 2.3 기록 목록

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 목록의 문맥 | 셋 중 하나: 날짜(기본) / 프로젝트 / 스마트 폴더. 날짜와 프로젝트는 **서로 배타적**이다 | `MainVM` | P0 |
| 새 기록 | 날짜 = 현재 선택 날짜, 프로젝트 = 현재 프로젝트, 제목은 빈 값. DB에 바로 INSERT하고 목록 맨 위에 넣는다 | `MainVM` 584행 | P0 |
| 정렬 | 날짜순(`created_at`) / 수정일순 / 제목순 / 단어수순. 기본은 날짜순 내림차순, 제목순은 A→Z가 기본. **핀은 항상 맨 위.** `sort_mode`, `sort_ascending`에 저장 | `MainVM` | P0 |
| 그룹 | 프로젝트 이름순으로 묶고 없는 것은 `미분류`. 그룹 중에는 핀 우선이 적용되지 않는다. `group_by_project`에 저장 | `MainVM` | P1 |
| 즐겨찾기 필터 | 현재 목록에서 ⭐만. 저장 안 됨 | `MainVM` | P1 |
| 활성/보관/전체 탭 | 0 활성(기본), 1 보관, 2 전체. "보관"은 날짜와 무관하게 **전체** 보관 기록을 불러오고, "전체"는 현재 문맥 안에서만 합친다(동작이 비대칭). 저장 안 됨 | `MainVM` | P1 |
| 핀 | `Ctrl+Shift+G`. 토글 직후 핀 → 수정일순으로 정렬해 버려 선택한 정렬을 무시한다 | `MainVM` | P0 |
| 즐겨찾기 | `Ctrl+Shift+M`, 액션 바, 속성 패널 | `MainVM` | P0 |
| 보관 | 우클릭, 속성 패널, 명령 팔레트. 검색과 빠른 전환에서 기본 제외된다 | `EntryRepository.cs` 335행 | P0 |
| 다중 선택 | 체크박스 모드. 일괄 삭제(확인 없이 휴지통), 일괄 태그(**기존 태그 중** 이름순 30개만), 일괄 내보내기는 선택분을 대상으로 함. `BatchMoveToProject`는 VM에만 있고 UI가 없다 | `MainVM`, `MainWindow` | P0 |
| 삭제 | 소프트 삭제(`deleted_at`). 최근 기록과 탭에서 제거 후 첫 항목 선택. 편집기 버튼·목록 Delete 키: 백링크가 있으면 경고 → 삭제 → 스낵바 `복원`. 우클릭 삭제: 확인 대화상자. 팔레트 `기록 삭제`: 확인 없음 | `MainVM`, `MainWindow` | P0 |
| 복제 | `Ctrl+D`. 제목 + ` (사본)`, 본문·날짜·프로젝트만 복사. 태그·아이콘·상태는 복사하지 않는다 | `EntryRepository.cs` 363행 | P1 |
| 우클릭 메뉴 | 핀, 즐겨찾기, 보관, 아이콘 설정(고정 30개), 복제, 프로젝트 이동(최상위 + 1단계 자식만, `프로젝트 없음`), 내보내기, 삭제, 분할 보기로 열기, 새 창에서 열기 | `Controls/CustomContextMenu`, `MainWindow` | P0 |
| 최근 기록 | 접근 순서. 클릭하면 그 기록으로 이동. 저장 최대 15개(`recent_entries_max_count`), 표시 5개(`recent_entries_display_count`). 저장된 것이 없으면 최근 7일 기록 | `MainVM` | P0 |
| 빠른 접근 팝업 | `Ctrl+Shift+R`. 최근 기록 목록 300×360. 사이드바와 내용이 겹친다 | `MainWindow` 712행 | P2 |
| 기록으로 이동 | 검색·백링크·그래프 등에서 기록을 열면 **그 기록의 날짜 목록으로 문맥이 바뀐다**(프로젝트 선택 해제). 5.3 참고 | `MainVM.NavigateToEntryAsync` | P0 |

### 2.4 휴지통

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 휴지통 화면 | `Ctrl+Shift+T` 전체 오버레이. 항목: 제목, 날짜, 단어 수, [복원] [영구 삭제]. 상단 [휴지통 비우기] | `MainWindow`, `MainVM` | P0 |
| 자동 정리 | 삭제 후 **30일**이 지나면 앱 시작 시 영구 삭제. ⚠ 영구 삭제는 DB 행만 지우고 `attachments/{entryId}/` 파일은 디스크에 남는다 | `EntryRepository.cs` 321행 | P0 |
| ⚠ 확인 없음 | `영구 삭제`, `휴지통 비우기` 모두 확인 없이 즉시 실행된다. 재작성본은 반드시 확인할 것 | `MainWindow` 1705행 | P0 |

### 2.5 뷰 모드

`Ctrl+Shift+V`로 순환: List → Table → Board → Timeline → Gallery. 가이드와 달리 마지막 모드는 **저장되지 않는다.**

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 리스트 | 기본 | `MainWindow` | P0 |
| 표 | 목록 폭(260px) 안에 DataGrid. 열: 날짜 90, 제목 *, 단어 60, 프로젝트 100. 머리글 정렬. 읽기 전용이며 상태·우선순위·태그 열은 없다 | `MainWindow` | P1 |
| 보드(칸반) | **프로젝트 상태** 기준 3열: 진행 중 `#4CAF50`, 보류 `#FF9800`, 완료 `#2196F3`. 최근 60일 기록, 열당 30개. 프로젝트 없는 기록은 최대 20개를 진행 중 열에. 카드를 누르면 기록을 열고 보드를 닫는다. ⚠ 끌어 놓기 없음, 기록의 상태(`status`)와 무관 | `Controls/KanbanBoardPanel` | P1 (기록 상태 기준으로 재설계) |
| 타임라인 | 최근 200일, 최신순, 좌우 교차 카드, 월 구분선, 50개씩 `더 보기 (N개 남음)`, 본문 80자. 프로젝트 색이 로드되지 않아 항상 기본색 | `Controls/TimelinePanel` | P2 |
| 갤러리 | 현재 목록을 카드로. 썸네일 = 본문의 첫 로컬 이미지 → 첨부 이미지(최대 20건 조회) → 아이콘 또는 📝. 누르면 리스트로 돌아가 연다 | `Controls/GalleryPanel` | P2 |
| 그래프 | `Ctrl+G`. 최근 **365일** 기록, `[[제목]]` 링크. 노드 반경 `clamp(8 + 링크수×2, 8, 24)`, 라벨 14자. 힘 배치 80회(반발 8000, 인력 0.05, 감쇠 0.85, 700×500 안). 클릭 = 연결 강조, 더블클릭 = 열기, 끌기 = 이동, 휠 = 확대 0.3–3.0. ⚠ `titleMap`이 `ToDictionary`라 **제목이 같은 기록이 둘 이상이면 예외**가 난다(빈 제목 포함) | `ViewModels/GraphViewModel.cs`, `Controls/GraphView` | P2 |
| 마인드맵 | `Ctrl+M`. 현재 기록 중심 1단계 방사형: 나가는 링크 녹색 `#10B981`, 들어오는 링크 주황 `#F59E0B`. 클릭 = 열기, 확대 0.3–3.0 | `Controls/MindMapPanel` | P2 (그래프의 "현재 기록 중심" 모드로 통합) |

### 2.6 달력

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 월 보기 | 일요일 시작 6×7 = 42칸. 앱을 열면 오늘이 선택된다. 날짜 클릭 = 그 날짜의 기록 목록. 표시: 기록 수, 프로젝트 색 점 최대 4개, `📋N` 미완료 할 일 수, 툴팁에 제목 5개 + `... 외 N개` | `ViewModels/CalendarViewModel.cs`, `Controls/CustomCalendar` | P0 |
| 주 보기 | `W` 버튼으로 1행 전환. 이전/다음은 ±7일. 저장 안 됨. ⚠ 다른 달에 속한 날짜 칸에는 표시가 없다(월 경계 주에서 문제) | 위와 같음 | P1 |
| 연/월 드릴다운 | 머리글 클릭: 일 → 월(12칸) → 연도(12칸, 10년 단위의 −1..+10). `오늘` 버튼 | 위와 같음 | P1 |

### 2.7 탭 · 분할 · 분리 창

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 탭 | 최대 **10개**. 11번째를 열면 비활성·미수정 탭부터, 없으면 첫 비활성 탭을 닫는다. 가운데 클릭 또는 × 로 닫기. 활성 탭을 닫으면 마지막 탭이 활성화된다. 재시작하면 사라진다 | `MainVM` 700·818행, `Models/EditorTab.cs` | P0 |
| ⚠ 탭 닫기 | 수정 중인 내용을 **묻지도 저장하지도 않고 버린다**. 자동 저장은 활성 탭만 대상이다 | `MainVM.CloseTab` | P0 |
| 탭 전환 | `Ctrl+Tab`/`Ctrl+Shift+Tab`, `Ctrl+PageDown`/`PageUp`. 순환 | `MainVM` 840행 | P0 |
| 분할 보기 | `Ctrl+\`(⚠ 키 매핑 의심, 3장) 또는 우클릭 `분할 보기로 열기`. 오른쪽에 다른 기록을 **읽기 전용 렌더링**으로 1:1 표시 | `MainWindow` | P1 |
| 새 창에서 열기 | 기록당 창 1개, 개수 제한 없음. 멈춘 뒤 **2초** 자동 저장, `Ctrl+S`, Esc 닫기(저장 후). 메인 창과 양방향 동기화(본문 300ms 디바운스, 제목 즉시). 메인 창을 닫으면 함께 닫힌다. 이 창의 저장은 스냅샷을 만들지 않는다 | `Views/DetachedEntryWindow`, `Services/EntryEditSyncService.cs` | P1 |

### 2.8 저장 · 버전 · 복구

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 저장 | `Ctrl+S`. 순서: 이전 본문 스냅샷 → 제어 문자·BOM·NULL 제거 → UPDATE(잠금이면 500ms 뒤 재시도, FTS 손상이면 재빌드) → 스냅샷·최근 기록·일일 집계·프로젝트 수 갱신 → 블록 참조 색인 → 할 일 동기화 → 제목이 바뀌었으면 중복 검사 → 백링크·관련 기록 갱신 | `MainVM` 1040행대 | P0 |
| 자동 저장 | `auto_save_interval`초(기본 30, 10–120)마다 활성 기록이 수정됐으면 저장. 상태바 `자동 저장됨 (HH:mm)` 5초 | `MainVM` | P0 (재작성본은 입력 멈춤 후 0.5~1초 저장 권장) |
| 초안 복구 | 수정 중이면 **10초**마다 `drafts` 테이블에 저장. 정상 저장·정상 종료 시 삭제. 시작 시 남아 있으면 복구 바: 전체 복원 또는 전체 삭제(개별 선택 없음) | `Services/DraftService.cs` | P0 |
| 스냅샷(버전) | 저장할 때마다 **이전** 본문을 보관. 기록당 **최대 30개**, 넘으면 오래된 것부터 삭제. 목록 `MM/dd HH:mm:ss` + 글자 수, 미리보기, `이 시점으로 복원`(에디터에 넣고 수정 상태로 둠). 제목은 저장되지 않는다. ⚠ 30초 자동 저장마다 하나씩 쌓이므로 **계속 쓰면 약 15분치만 남는다** | `ViewModels/SnapshotViewModel.cs`, `Controls/SnapshotPanel`, `EntryRepository.cs` 379행 | P0 (시간 간격 기반 보존으로 개선) |
| 스냅샷 비교 | 선택한 것과 **바로 이전** 것의 줄 단위 LCS diff + 글자 단위 강조(500자 넘는 줄은 통째로). 변경 줄 앞뒤 3줄만 표시하고 나머지는 `··· N줄 생략 ···`. 요약 `+N / -N 줄 변경`, diff 복사 | `SnapshotViewModel.cs` | P1 |
| 편집 이력 | 메모리 전용. **10초**마다 본문이 바뀌었으면 사본, 최대 **50개**. 요약 예 `+12자 추가 (+1줄)`. 클릭 = 복원, 우클릭 = 현재와 비교 창. ⚠ 기록을 바꿔도 비워지지 않아 **다른 기록의 내용이 섞이고**, 복원하면 엉뚱한 본문이 들어간다 | `Services/UndoHistoryService.cs`, `Controls/UndoHistoryPanel`, `Views/DiffViewDialog` | P2 (스냅샷과 통합) |

### 2.9 검색 · 이동

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 전체 검색 | `Ctrl+Shift+F`, 타이틀바 검색창. 폭 640. 입력 후 300ms, 최대 100건. 범위: 전체 / 현재 프로젝트 / 즐겨찾기만. ↑↓ 순환, Enter 열기(선택이 없으면 첫 결과), Esc 닫기. 프로젝트·태그 필터 칩과 초기화 | `ViewModels/SearchViewModel.cs`, `Controls/SearchPopup` | P0 |
| 검색 방식 | FTS5 `"단어"*` AND 결합, bm25 순 → 수정일 역순. 보관은 기본 제외, 삭제는 항상 제외. 주변 ±50자(최대 120자) 미리보기. ⚠ `unicode61` 토크나이저라 **한국어 단어 중간 글자로는 못 찾는다**(`업무보고`를 `보고`로 검색 불가) → 재작성본은 `trigram` 또는 LIKE 보완 | `Services/SearchRepository.cs` | P0 |
| 검색 연산자 | 아래 표 | `SearchRepository.cs` | P1 |
| 검색 이력 | 최근 20개(`search_history`) | `SearchViewModel.cs` | P1 |
| 저장된 검색 | 최대 10개(`saved_searches_v2`). 스마트 폴더와 역할이 겹친다 | `SearchViewModel.cs` | P2 |
| 빠른 전환 | `Ctrl+O`. 보관되지 않은 기록, 최대 15개. 빈 입력이면 최근 12개. 점수: 완전 일치 120, 접두 100, 포함 85, **한글 초성 70**, 부분 순서 50. 프로젝트명 일치 −10, 미리보기 −20, 상태·우선순위 −8, 핀 +2, 즐겨찾기 +3. ↑↓(순환 안 함), Enter, Esc | `Controls/QuickSwitcher` | P0 |
| 명령 팔레트 | `Ctrl+Shift+P`. 128개 명령(부록 A). 이름·분류·단축키 부분 일치, 접두 일치 우선. 최근 5개가 위에(메모리만). 표시되는 단축키는 고정 문자열이라 사용자 설정이 반영되지 않는다 | `Controls/CommandPalette`, `Services/CommandRegistry.cs` | P0 |

검색 연산자(대소문자 무시, 여러 개 조합 = AND):

| 연산자 | 뜻 |
|---|---|
| `project:"이름"` 또는 `project:id` | 프로젝트 |
| `tag:이름` | 태그 |
| `title:단어` / `body:단어`(= `content:`) | 제목 / 본문만. ⚠ 이것을 쓰면 나머지 일반 단어는 무시된다 |
| `after:` / `before:` `yyyy-MM-dd` | 기록 날짜(양 끝 포함) |
| `updated-after:` / `updated-before:` | 수정일 |
| `due:yyyy-MM-dd` | 체크리스트 마감일 |
| `status:` | active·진행 / waiting·대기 / done·complete·completed·완료 / hold·paused·보류 |
| `priority:` | low·낮음 / normal·medium·보통 / high·높음 / critical·urgent·긴급 |
| `is:` | `favorite`, `archived`, `active`, `all` |
| `has:attachment` | 첨부가 있는 기록 |

### 2.10 속성 · 태그 · 링크

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 속성 패널 | 아이콘, 날짜(직접 입력 `yyyy-MM-dd`, 달력, 오늘), 프로젝트, 상태, 우선순위, 핀·즐겨찾기·보관·문서 목표 버튼, 리마인더, 상태 요약, 태그. 값은 바꾸는 즉시 저장. ⚠ 드롭다운에 `Active`, `Normal` 같은 영문 enum 이름이 그대로 보인다 | `Controls/EntryPropertiesPanel` | P0 |
| 상태 / 우선순위 | 상태: `Active` 진행(기본), `Waiting` 대기, `Done` 완료, `Hold` 보류. 우선순위: `Low` 낮음, `Normal` 보통(기본), `High` 높음, `Critical` 긴급. DB에 영문 문자열로 저장 | `Models/Entry.cs` | P0 |
| 아이콘 | 이모지 1개. 선택기 5개 분류(자주 사용, 업무, 감정, 기호, 자연) × 20개, 직접 입력 가능. 기본 표시는 📝. ⚠ 우클릭 메뉴로 고른 아이콘은 그 기록이 수정 중일 때만 저장된다 | `EntryPropertiesPanel.xaml.cs`, `MainWindow` | P1 |
| 태그 입력 | Enter/Tab/쉼표로 추가, 앞의 `#` 제거, 소문자로 저장, 중복 무시. 자동완성 8개(접두 우선), `부모/`까지 치면 하위 10개. 색상 기본 `#94A3B8` | `Controls/TagEditor`, `Services/TagRepository.cs` | P0 |
| 계층 태그 | `업무/회의`처럼 `/`로 계층(`parent_id`). ⚠ **태그 목록·이름 변경·병합·삭제·색 변경 UI가 전혀 없다** | `TagRepository.cs` | P1 |
| WikiLink | `[[제목]]`. 클릭하면 제목이 정확히 같은 기록으로 이동. ⚠ 제목을 바꿔도 다른 기록의 링크가 갱신되지 않아 끊어진다 | `MainWindow`, `Helpers/MarkdownRenderer.cs` | P0 |
| 백링크 패널 | 세 묶음: 이 기록을 참조하는 기록(최대 50, 앞뒤 30자), 이 기록이 참조하는 기록, 미연결 언급(제목 2자 이상, 최대 20, 앞뒤 20자) | `Services/BacklinkService.cs`, `Controls/BacklinkPanel` | P0 |
| 관련 기록 | 활성 기록 전체의 TF-IDF 코사인 유사도, 0.1 초과 중 상위 **5개**, 백분율 표시. 2자 이상 토큰, 한/영 불용어 제외. 매번 전체를 다시 계산하므로 기록이 많으면 느리다 | `Services/RelatedEntryService.cs`, `Controls/RelatedEntriesPanel` | P2 |
| 중복 경고 | 제목이 바뀐 채 저장할 때 검사. 제목 3자 이상, 제목 앞 10자를 포함하는 후보 20개 중 유사도 0.5 초과 상위 3개. `유사한 기록 N개 발견` [보기] [닫기]. 이름과 달리 글자가 아니라 **단어** 단위 Jaccard이고 본문은 보지 않는다 | `Services/DuplicateDetectionService.cs` | P2 |

### 2.11 첨부파일 · PDF

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 첨부 추가 | 파일 선택(다중), 패널에 끌어 놓기, 에디터에 붙여넣기. 개당 **100MB** 제한. `{데이터}/attachments/{entryId}/`에 복사, 이름이 겹치면 `이름_1.ext`. 붙여넣은 이미지 `paste_yyyyMMdd_HHmmss.png` | `Services/AttachmentService.cs`, `Controls/AttachmentPanel` | P0 |
| ⚠ 경로 저장 방식 | `attachments.file_path`와 본문의 `![이름](경로)`에 **Windows 절대 경로**가 들어간다. Mac에서는 그대로 쓸 수 없고, 데이터 폴더를 옮겨도 옛 경로를 가리킨다. 재작성본은 읽을 때 `attachments/{entryId}/{file}`로 해석하는 규칙이 필수 | `AttachmentService.cs` | P0 |
| 목록 | 종류별 아이콘(🖼📄📝📊📎), 이미지 썸네일 64px, 크기. 더블클릭 = 열기(PDF는 앱 안, 나머지는 기본 앱). 우클릭 = PDF 미리보기 / 외부 앱 | `AttachmentPanel` | P0 |
| 삭제 | 확인 후 파일과 행 삭제(파일 잠김이면 80ms 간격 3회 시도). 본문의 링크도 함께 정리 | `AttachmentPanel`, `MainWindow` | P0 |
| 원격 이미지 | URL 이미지를 내려받아 첨부. 12초 제한, `image/*`만, 이미지 검색 링크의 `imgurl`·`mediaurl` 해석 | `AttachmentService.cs` | P1 |
| PDF 뷰어 | 전체 오버레이. 실제 렌더링이 아니라 **텍스트만 추출**해 보여 준다. 한글 PDF는 대부분 실패할 구조다. Electron은 pdf.js 또는 내장 뷰어로 대체 | `Controls/PdfViewerPanel` | P1 |

### 2.12 할 일 · 리마인더 · 반복

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 마감일 있는 할 일 | 본문 `- [ ] 내용 >2026-12-31`. 정규식 `^- \[( \|x)\]\s+(.+?)\s+>(\d{4}-\d{2}-\d{2})\s*$`. 저장할 때마다 `scheduled_tasks`를 다시 만든다. 쓰이는 곳은 달력의 `📋N`과 `due:` 검색뿐이고 **할 일 목록 화면이 없다** | `Services/ScheduledTaskService.cs` | P0 (할 일 화면을 새로 만들 것) |
| 리마인더 추가 | 상태바 🔔, 속성 패널, 팔레트. 제목(필수), 날짜(기본 오늘), 시각(기본 09:00), 빠른 설정 1·2·3시간, 1·3·7일 후. 현재 기록과 연결. 과거 시각도 막지 않는다 | `Controls/ReminderDialog` | P0 |
| 알림 | 30초마다 확인. 시각이 지난 미완료 항목을 앱 안 토스트로 표시([완료 처리] / [닫기]). 닫기만 하면 완료되지 않아 앱을 다시 켜거나 새 리마인더를 만들 때 다시 뜬다. OS 알림은 쓰지 않는다. ⚠ **트레이로 숨기면 울리지 않는다** | `Services/ReminderService.cs`, `Controls/ReminderToast` | P0 (OS 알림으로) |
| ⚠ 관리 화면 없음 | 리마인더 목록을 보거나 고치거나 지우는 UI가 없다. 속성 패널에 `다음 yyyy-MM-dd HH:mm 외 N개`만 나온다 | `ReminderRepository.cs` | P0 |
| 반복 템플릿 | `daily` / `weekly`(0=일..6) / `monthly`(일자 목록). 앱 **시작 시에만** 하루 1회 실행, 놓친 날은 건너뜀. 제목 `{템플릿명} — yyyy-MM-dd`. ⚠ **만들거나 관리하는 UI가 전혀 없다**(서비스 코드만 존재) | `Services/RecurringTemplateService.cs` | P1 |

### 2.13 스마트 폴더 · 템플릿 · 스니펫

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 스마트 폴더 | 이름(필수), 프로젝트, 상태, 우선순위, 태그(쉼표, OR), 날짜 범위, 검색어(제목·본문 포함). 조건끼리는 AND, 보관 기록 제외. 우클릭으로 편집·삭제. ⚠ 프로젝트를 **이름으로** 저장해 이름을 바꾸면 깨진다 | `Controls/SmartFolderDialog`, `Services/SmartFolderRepository.cs`, `MainVM` | P1 |
| 템플릿 | 선택하면 변수 치환 후 새 기록. 추가·편집·삭제(확인 없음), `.sntemplate`(JSON 배열 `{name, content, exportedAt}`) 가져오기·내보내기. 기본 17종. ⚠ 기본 템플릿은 시작할 때마다 `INSERT OR IGNORE`되어 **지워도 되살아난다** | `Controls/TemplatePickerDialog`, `Services/TemplateRepository.cs` | P0 |
| 템플릿 변수 | 부록 C | `Services/TemplateVariableService.cs` | P0 |
| 스니펫 | 약어 + Tab으로 확장. 기본 10종 + 사용자 정의(`{데이터}/snippets.json`, `{약어: 내용}`). 변수 `{date}` `{time}` `{datetime}`. ⚠ 기본 스니펫도 지워도 재시작하면 되살아난다 | `Services/SnippetService.cs`, `Views/SnippetManagerDialog` | P1 |

### 2.14 빠른 메모

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 빠른 메모 창 | 전역 단축키, `Ctrl+Shift+N`, 트레이, 팔레트. 420×300, 화면 중앙, 글자 수 표시, Esc 닫기(내용 버림) | `Views/QuickCaptureWindow` | P0 |
| 오늘 일지에 추가 | `Ctrl+Enter`. 오늘 기록 중 첫 번째에 `\n\n> ⚡ HH:mm\n\n{내용}`을 덧붙인다. 없으면 제목 `yyyy-MM-dd 메모`로 새로 만든다. ⚠ 시작 시 만드는 오늘 메모의 제목(`yyyy년 MM월 dd일`)과 형식이 다르다 | 위와 같음 | P0 |
| 새 기록으로 저장 | `Ctrl+Shift+Enter`. 제목 = 앞 40자(넘으면 `...`), 본문 `> ⚡ HH:mm\n\n{내용}` | 위와 같음 | P0 |

### 2.15 집중 · 목표 · 통계

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 집중 모드 | `F11`. 사이드바·목록·오른쪽 패널·타이틀바·상태바 숨김 + 최대화. Esc 또는 다시 F11로 이전 상태 복원 | `MainWindow` | P0 |
| 읽기 모드 | `Ctrl+Alt+R`. 렌더링된 읽기 전용 | `MainWindow` | P1 |
| 집중 타이머 | 집중 25분 → 짧은 휴식 5분, 4회마다 긴 휴식 15분. 집중이 끝나면 휴식은 자동 시작, 휴식이 끝나면 멈춤. 시간 변경 UI 없음, 세션 수는 메모리에만. ⚠ 완료 토스트를 화면에 붙이지 않아 **알림이 보이지 않는다** | `Services/FocusTimerService.cs`, `Controls/FocusTimerPanel` | P2 |
| 일일 단어 목표 | `daily_word_goal` 기본 0(끔), 0–5000. 상태바 클릭 시 200→500→1000→2000→5000 순환. ⚠ 서로 다른 두 지표가 나란히 나온다: 오늘 기록들의 단어 합계, 오늘 **늘어난** 단어 수(`words_written_yyyyMMdd`) | `MainVM` | P2 |
| 문서 목표 | 기록별 `word_goal`. 프리셋 300/500/1000/2000, 해제. 달성 시 `목표 달성!` | `Controls/WordGoalDialog` | P2 |
| 통계 대시보드 | `Ctrl+Shift+D`. 최근 364일: 총 기록, 총 단어, 활동 일수, 연속 활동(오늘 기록이 없으면 0), 이번 주(일요일 시작), 이번 달, 평균 단어, 최다 요일, 최다 활동일, 프로젝트별 상위 8개 | `ViewModels/StatsViewModel.cs`, `Controls/StatsDashboardPanel` | P1 |
| 히트맵 | 52주 × 7일, 칸 13px, 간격 2px. 단계: 0 / 1 / 2–3 / 4–6 / 7개 이상. 테마별 `HeatmapL0–L4`. 칸을 눌러도 이동하지 않는다 | `Controls/ActivityHeatmapControl` | P1 |
| 단어 빈도 | 현재 기록에서 2자 이상·2회 이상 단어 상위 30개, 막대 | `Controls/WordFrequencyPanel` | P2 |
| 읽기 시간·상세 통계 | 한국어 500자/분 + 영어 200단어/분, 올림, 최소 1분. 글자·단어·줄·제목·링크·이미지·코드·체크 완료/전체 | `MainVM` | P1 (한 곳에만 표시) |
| 목차 패널 | `Ctrl+Shift+H`, 폭 220. 제목(#) 트리, 클릭 이동, 모두 접기/펼치기, 갱신 지연 400–500ms | `Controls/TocPanel`, `Helpers/TableOfContents.cs` | P0 |

### 2.16 내보내기 · 가져오기 · 인쇄 · 보고서

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 단일 내보내기 | Markdown(기본)·HTML·PDF·Word·PNG. 저장 위치를 고르기 전에는 버튼이 꺼져 있다. 파일명은 제목 60자, 기본 폴더 바탕화면, 미리보기 600자. 미리보기에는 front matter가 보이지만 실제 `.md`에는 없다 | `Views/ExportDialog`, `Services/ExportService.cs` | P0 |
| Markdown | `# 제목\n\n본문`, UTF-8 | `ExportService.cs` | P0 |
| YAML front matter | title, date, created, updated, wordcount, project, tags, pinned, favorite. 팔레트에서만 가능 | `ExportService.cs` 663행 | P1 |
| HTML | 스타일 4종: `default` 기본(라이트), `dark`, `minimal`, `technical` 기술 문서. `export_style_id`에 기억. `custom_preview_css` 파일이 있으면 추가. `![alt\|300](…)`은 width 속성으로 변환 | `Services/ExportStyleService.cs` | P1 |
| PDF | A4, 여백 상하 2.5cm·좌우 3cm, 본문 11pt, 제목 22pt | `ExportService.cs` | P0 (Electron `printToPDF`로) |
| Word | 실제로는 **HTML을 담은 `.doc`** 파일이다(가이드는 `.docx`라고 설명) | `ExportService.cs` 603행 | P1 (진짜 docx로) |
| PNG | 폭 800px. 렌더러를 쓰지 않고 제목·인용 정도만 처리한다 | `ExportService.cs` 155행 | P2 |
| 일괄 내보내기 | `Ctrl+Shift+E`. 현재 목록 또는 선택분, 형식 선택(MD/HTML/PDF/Word). 파일명 `yyyy-MM-dd_제목40자`. 폴더 구조판은 `SNotion_Export_yyyyMMdd_HHmmss/프로젝트/`(없으면 `_미분류`) | `Controls/BatchExportFormatDialog` | P1 |
| 일괄 PDF | 날짜 범위(기본 최근 30일) + 프로젝트 필터 + 대상 수 표시 + 진행률 | `Controls/BatchPdfExportDialog` | P2 (위와 통합) |
| 가져오기 | `Ctrl+Shift+I`. md/markdown/txt/html/htm 다중 선택. 제목 = 첫 줄 `# ` 또는 파일명, 날짜 = 파일명 앞 10자가 날짜면 그것, 아니면 오늘. 같은 날짜에 같은 제목이 있으면 건너뜀. 현재 프로젝트에 넣음. ⚠ front matter를 해석하지 않고 본문에 그대로 넣는다 | `Services/ExportService.cs`의 `ImportService` | P1 |
| 메일 본문 복사 | 인라인 스타일 HTML + 일반 텍스트를 클립보드에. 업무 메일용으로 유용하다 | `Helpers/MarkdownToEmailConverter.cs` | P0 |
| 인쇄 | `Ctrl+P`(에디터 밖). 미리보기 확대 50–200%, 여백 48, 흰 배경·검정 글자 | `Views/PrintPreviewDialog` | P1 |
| 보고서 | 주간(월요일 시작)·월간. 요약(기록 수, 단어 수, 활발한 날 / 활동 일수, 일평균), 주차별·프로젝트별 표, 날짜별 제목 목록. 미리보기 → 기록으로 생성(`주간 보고서 yyyy-MM-dd` / `월간 보고서 yyyy년 MM월`). 제목 나열과 집계뿐, 본문 요약은 없다 | `Services/ReportService.cs`, `Controls/ReportDialog` | P1 |

### 2.17 백업 · 데이터 · 보안

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 데이터 위치 | `%AppData%\SNotion\`: `snotion.db`(WAL), `attachments/`, `snippets.json`, `encryption.dat`, `AutoBackups/`, `backups/`. 사용자 지정 경로는 기본 폴더의 `datapath.config`(JSON `{"CustomDataDir": "..."}`) | `Services/DataPathService.cs` | P0 |
| 위치 변경 | 쓰기 시험 → 전체 **복사**(원본 유지) → 재시작 필요. 개별 파일 복사 실패는 무시되고 성공으로 표시된다 | `DataPathService.cs` | P1 |
| 시작 안전 백업 | 시작할 때마다 `AutoBackups/Safety/Safety_yyyyMMdd_HHmmss.zip`, 최근 3개 유지. 첨부까지 압축하므로 데이터가 크면 시작이 느려진다 | `Services/AutoBackupService.cs` | P0 |
| 자동 백업 | 기본 **꺼짐**. 주기 24시간(1–168), 최대 7개, 보관 기간 무제한. `AutoBackup_*.zip`. 타이머가 앱 시작부터 새로 재므로 매일 앱을 껐다 켜면 24시간 주기는 실행되지 않는다. 보관 기간 정리는 그 폴더의 **모든** zip을 대상으로 한다 | `AutoBackupService.cs` | P0 |
| 백업 zip 형식 (v2) | `projects/{프로젝트 또는 _미분류}/{yyyy-MM-dd}_{제목50자}.md`(front matter: id, title, date, project, tags, word_count), `attachments/{entryId}/*`, `metadata.json`(projects, tags). 최근 3650일 기록 | `Services/BackupService.cs` | P0 (가져오기 호환) |
| ⚠ zip의 한계 | 태그가 실제로는 기록되지 않는다(5.1). 상태·우선순위·핀·즐겨찾기·보관·아이콘·생성일·스냅샷·리마인더·템플릿·설정도 빠진다. 복원은 **id, 제목, 날짜, 본문만** 읽고 프로젝트·태그를 버리며, 첨부는 파일만 풀고 DB 행을 만들지 않는다 | `BackupService.cs` | P0 |
| 분할 백업 | 기본 500MB(100–2000) 초과 시 `.part001…` + `.manifest`. 가져오기는 조각 하나만 골라도 합친다 | `BackupService.cs` | P2 |
| 지금 백업 / DB 복원 | DB 파일 복사(`snotion_quick_*`, `snotion_manual_*`). 복원 전 `snotion_prerestore_*` 생성, 재시작 안내. ⚠ WAL 모드인데 연결을 연 채 `.db`만 복사·덮어쓴다. 최근 변경이 빠지거나 복원 후 이전 WAL과 섞일 수 있다 → `VACUUM INTO` 또는 backup API 사용 | `Views/BackupRestoreDialog`, `MainWindow` | P0 |
| 백업 경고 | 최신 백업이 없거나 3일을 넘으면 상태바에 `⚠ 백업 없음` / `⚠ 백업 N일 경과` | `MainVM` | P1 |
| 유지보수 | 무결성 검사, FTS 재빌드, WAL 체크포인트, VACUUM, 전체 실행, 용량 표시, 오래된 백업 정리(최신 3개 유지) | `Services/DatabaseMaintenanceService.cs` | P1 |
| ⚠ "암호화" | **데이터를 암호화하지 않는다.** 비밀번호(4자 이상)는 PBKDF2-SHA256 10만 회 해시로 `encryption.dat`(솔트 16바이트 + 해시 32바이트)에 저장되고 잠금 화면만 띄운다. `DbPassword`는 어디에도 쓰이지 않으며, `encryption.dat`를 지우면 잠금이 풀린다. 호환에는 유리하지만 화면 문구는 사실과 다르다 | `Services/EncryptionService.cs`, `Views/LockScreen`, `Views/EncryptionSetupDialog` | P1 (이름을 "앱 잠금"으로, 또는 SQLCipher 도입) |

### 2.18 테마 · 도움말

| 이름 | 동작 설명 | 관련 C# 파일 | 순위 |
|---|---|---|---|
| 테마 | 8종 + SystemAuto(기본). SystemAuto는 Windows 밝은/어두운 설정에 따라 Light 또는 Dark. 전환 시 0.85→1 페이드 180ms. 타이틀바 버튼은 Dark→Light→Colorful→NotionWhite→GitHub→Dracula→Nord→SolarizedDark→SystemAuto 순환 | `Helpers/ThemeManager.cs` | P0 (4종 정도로 축소 가능) |
| 사용자 테마 | 외부 XAML 파일(`custom_theme_path`). Electron에서는 JSON 색상표로 대체 | `ThemeManager.cs` | P2 |
| 온보딩 | 첫 실행에만 3단계 카드, 건너뛰기 가능(`onboarding_completed`). ⚠ 안내 문구가 실제와 다른 `Ctrl+K 검색`을 알려 준다 | `Controls/OnboardingOverlay` | P2 |
| 새로운 기능 | `last_seen_version`이 현재 버전과 다르면 시작 0.5초 뒤 모달. "다시 표시하지 않기"와 무관하게 한 번 보면 기록된다 | `Views/WhatsNewDialog` | P2 |
| 가이드 / 단축키 | 가이드 창, F1 오버레이(검색·접기), `Ctrl+Shift+/` 단축키 모음. 뒤의 둘은 거의 같은 기능 | `Views/GuideWindow`, `Controls/ShortcutGuide`, `Views/ShortcutCheatsheet` | P1 (하나로) |
| 마크다운 린트 | 10개 규칙(MD001, 004, 009, 010, 012, 013, 018, 022, 034, 036), 물결 밑줄, 토글 | `Services/MarkdownLintService.cs` | P2 |

### 2.19 설정 (전체 목록)

저장소는 `app_settings(key TEXT, value TEXT)`. 모든 값은 문자열이고 bool은 `"true"`/`"false"`. 바꾸면 바로 저장된다. 대화상자 탭: 일반 / 백업 / 유지보수 / 보안 / 정보 / 단축키.

**사용자가 바꾸는 값**

| 키 | 형 | 기본 | 선택지·범위 | 비고 |
|---|---|---|---|---|
| `theme` | string | `SystemAuto` | SystemAuto, Dark, Light, Colorful, NotionWhite, GitHub, Dracula, Nord, SolarizedDark, (Custom) | |
| `font_size` | int | 14 | 12–20, 1 단위 | ⚠ 읽는 곳이 없음(효과 없음) |
| `editor_font` | string | `Segoe UI` | Segoe UI, Malgun Gothic, 맑은 고딕, Consolas, Cascadia Code | ⚠ 효과 없음 |
| `editor_font_size` | int | 14 | 12, 13, 14, 15, 16, 18 | 실제로 쓰이는 글꼴 크기 |
| `editor_tab_size` | int | 4 | 2, 4, 8 | |
| `editor_word_wrap` | bool | true | | `Ctrl+Alt+W`와 연동 |
| `show_word_count` | bool | true | | ⚠ 효과 없음 |
| `auto_save_interval` | int(초) | 30 | 10–120, 10 단위 | |
| `daily_word_goal` | int | 0 | 0–5000, 100 단위 | 0 = 끔 |
| `show_writing_goal` | bool | true | | 설정 UI 없음 |
| `startup_entry_behavior` | string | `today` | none, last_modified, today | 옛 키 `auto_open_today_memo_on_startup`(true→today, false→last_modified)도 함께 기록 |
| `toast_auto_close_seconds` | int | 10 | 0(수동), 5, 10, 20 | 다른 값은 10으로 |
| `recent_entries_display_count` | int | 5 | 3–20 (허용 1–50) | |
| `recent_entries_max_count` | int | 15 | 5–50, 5 단위 (허용 5–100) | |
| `minimize_to_tray` | bool | true | | |
| `custom_preview_css` | 경로 | 빈 값 | | HTML 내보내기에만 적용 |
| `custom_theme_path` | 경로 | 빈 값 | | |
| `export_style_id` | string | `default` | default, dark, minimal, technical | 내보내기 창에서 변경 |
| `export_custom_css` | string | 빈 값 | | UI 없음 |
| `backup_split_enabled` | bool | true | | |
| `backup_split_size_mb` | int | 500 | 100, 200, 300, 500, 1000, 2000 | |
| `backup_default_path` | 경로 | 빈 값 | | 비면 매번 물음 |
| `auto_backup_enabled` | bool | false | | |
| `auto_backup_interval_hours` | int | 24 | 1, 2, 4, 6, 12, 24, 48, 72, 168 | |
| `auto_backup_max_count` | int | 7 | 3, 5, 7, 10, 14, 30 | |
| `auto_backup_path` | 경로 | 빈 값 | | 비면 `AutoBackups/` |
| `backup_retention_days` | int | 0 | 0(무제한), 7, 14, 30, 60 | |
| `shortcut_{commandId}` | string | 3장 참고 | 예 `Ctrl+Shift+F` | |

⚠ `기본값으로 초기화` 버튼은 탭 크기, 에디터 글꼴 크기, 트레이, CSS, 보관 기간, 최근 기록 개수를 되돌리지 않는다.

**앱이 스스로 기억하는 값**

| 키 | 기본 | 형식 |
|---|---|---|
| `sort_mode` / `sort_ascending` / `group_by_project` | `날짜순` / false / false | 정렬 이름을 한글 그대로 저장 |
| `sidebar_left_collapsed` / `sidebar_entrylist_collapsed` | false / false | |
| `layout_*` 5개 | 1.2 참고 | 정수 문자열 |
| `recent_entry_ids` | 빈 값 | 쉼표로 이은 id |
| `quick_switcher_recent` | 빈 값 | `\x1F` 구분, 최대 12 |
| `search_history` | 빈 값 | `\x1F` 구분, 최대 20 |
| `saved_searches_v2` | 빈 값 | 항목 `\x1F`, 항목 안 `표시이름\x1E텍스트\|projectId\|tag\|after\|before`, 최대 10. 옛 키 `saved_searches` |
| `words_written_yyyyMMdd` | 0 | 날짜마다 키가 하나씩 쌓인다 |
| `onboarding_completed` / `last_seen_version` | false / 빈 값 | |

**버튼으로만 있는 설정 항목**: 백업 내보내기·가져오기(백업 탭), 유지보수 실행(유지보수 탭), 암호 설정·변경·해제와 데이터 경로 열기·변경·복원(보안 탭), 버전·통계·라이선스·새로운 기능(정보 탭).

## 3. 전체 단축키

기존 앱은 Ctrl 기준. 재작성본은 `CmdOrCtrl`로 옮기되 아래 충돌을 먼저 정리해야 한다.

### 3.1 설정에서 바꿀 수 있는 단축키 (38개)

저장 키 `shortcut_{command id}`. 설정 > 단축키 탭에서 클릭 후 새 조합 입력, 충돌 감지, 개별/전체 초기화.
"적용" 열이 ✗인 것은 **설정 화면에는 있지만 바꿔도 효과가 없다**(`RebuildKeyBindings`가 등록하지 않음).

| 기본 키 | command id | 동작 | 적용 |
|---|---|---|---|
| Ctrl+N | `new_entry` | 새 기록 | ✓ |
| Ctrl+S | `save` | 저장 | ✓ |
| Ctrl+F | `find` | 문서 안 찾기 | ✓ |
| Ctrl+Shift+F | `global_search` | 전체 검색 | ✓ |
| Ctrl+O | `quick_switcher` | 빠른 전환 | ✓ |
| Ctrl+Shift+P | `command_palette` | 명령 팔레트 | ✓ |
| Ctrl+Shift+N | `quick_capture` | 빠른 메모 | ✓ |
| Ctrl+Shift+R | `recent_access` | 빠른 접근(최근 기록) | ✓ |
| Ctrl+D | `duplicate` | 기록 복제 | ✓ (에디터 밖) |
| Ctrl+Shift+G | `pin_toggle` | 핀 | ✓ |
| Ctrl+Shift+M | `favorite_toggle` | 즐겨찾기 | ✓ |
| Ctrl+Shift+T | `trash` | 휴지통 | ✓ |
| Ctrl+P | `print` | 인쇄 | ✓ (에디터 밖) |
| Ctrl+Shift+E | `export` | 일괄 내보내기 | ✓ (에디터 밖) |
| Ctrl+Shift+I | `import_md` | 파일 가져오기 | ✓ |
| F11 | `focus_mode` | 집중 모드 | ✓ |
| Ctrl+Alt+R | `reading_mode` | 읽기 모드 | ✓ |
| Ctrl+Alt+F | `paragraph_focus` | 단락 포커스 | ✓ |
| Ctrl+Alt+T | `typewriter_mode` | 타자기 모드 | ✓ |
| Ctrl+Alt+W | `word_wrap` | 자동 줄바꿈 | ✓ |
| Ctrl+Shift+H | `toc_panel` | 목차 패널 | ✓ |
| Ctrl+Shift+B | `sidebar_toggle` | 사이드바 | ✓ |
| Ctrl+\ | `split_view` | 분할 보기 | ⚠ `\`를 `OemBackslash`로 해석해 일반 US/한국 키보드에서 안 먹을 가능성이 높다(실행 확인은 못 함) |
| Ctrl+Shift+V | `view_cycle` | 뷰 모드 순환 | ✓ (에디터에서는 HTML 붙여넣기 우선) |
| Ctrl+Shift+D | `stats_dashboard` | 통계 | ✓ (에디터 밖) |
| Ctrl+G | `graph_view` | 그래프 | ✓ |
| Ctrl+M | `mind_map` | 마인드맵 | ✓ (에디터 밖) |
| F1 | `shortcut_guide` | 단축키 가이드 | ✓ |
| Ctrl+Shift+/ | `cheatsheet` | 단축키 모음 | ✓ |
| Ctrl+B | `bold` | 굵게 | ✗ (에디터에 고정) |
| Ctrl+I | `italic` | 기울임 | ✗ (에디터에 고정) |
| Ctrl+Shift+X | `strikethrough` | 취소선 | ✗ (처리기 없음, 실제는 Ctrl+D) |
| `` Ctrl+` `` | `code` | 인라인 코드 | ✗ (에디터에 고정) |
| Ctrl+K | `link` | 링크 | ✗ (처리기 없음. 화면 곳곳에는 "검색"으로 표시) |
| Ctrl+Z | `undo` | 실행 취소 | ✗ (기본 동작) |
| Ctrl+Y | `redo` | 다시 실행 | ✗ (기본 동작) |
| Ctrl+Tab | `next_tab` | 다음 탭 | ✗ (고정) |
| Ctrl+Shift+Tab | `prev_tab` | 이전 탭 | ✗ (고정) |


### 3.2 메인 창 고정 단축키

| 키 | 동작 |
|---|---|
| Win+Shift+N | 전역 빠른 메모 (앱이 실행 중일 때) |
| Ctrl+PageDown / Ctrl+PageUp | 다음 / 이전 탭 |
| Delete | 선택한 기록 삭제 (포커스가 입력란이 아닐 때) |
| Esc | 1.9의 우선순위로 닫기 |

### 3.3 에디터 고정 단축키 (에디터에 포커스가 있으면 우선)

| 키 | 동작 | 키 | 동작 |
|---|---|---|---|
| Ctrl+F / Ctrl+H | 찾기 / 바꾸기 | F3 / Shift+F3 | 다음 / 이전 일치 |
| Alt+C / Alt+W / Alt+R | 찾기: 대소문자 / 단어 / 정규식 | Ctrl+1 / 2 / 3 | 제목 1 / 2 / 3 |
| Ctrl+B / Ctrl+I | 굵게 / 기울임 | Ctrl+D | 취소선 |
| `` Ctrl+` `` | 인라인 코드 | `` Ctrl+Shift+` ``, Ctrl+Shift+C | 코드 블록 |
| Ctrl+Shift+Q | 인용 | Ctrl+T | 표 삽입 |
| Ctrl+Shift+O / U | 순서 있는 / 없는 목록 | Ctrl+L | 체크리스트 |
| Ctrl+E | 편집 모드 | Ctrl+Shift+E | 편집+미리보기 분할 |
| Ctrl+P | 미리보기 모드 | Ctrl+M | 미니맵 |
| Ctrl+Shift+D | 줄 복제 | Alt+↑ / ↓ | 줄 이동 |
| Ctrl+Shift+↑ / ↓ | 문단 이동 | Ctrl+Shift+[ | 접기 |
| Ctrl+/ | HTML 주석 | Ctrl+Space | 단어 자동완성 |
| Ctrl+F2 | 북마크 토글 | F2 / Shift+F2 | 다음 / 이전 북마크 |
| Ctrl+Alt+C | 서식 있는 복사 | Ctrl+Shift+V | HTML → 마크다운 붙여넣기 |
| Tab / Shift+Tab | 스니펫 확장 → 표 칸 → 목록 들여쓰기 → 들여쓰기 | Ctrl+클릭 | 멀티 커서 (Esc 해제) |

### 3.4 창·팝업 안 단축키

| 위치 | 키 |
|---|---|
| 검색, 빠른 전환, 명령 팔레트 | ↑↓, Enter, Esc |
| 빠른 메모 | Ctrl+Enter 오늘 일지, Ctrl+Shift+Enter 새 기록, Esc |
| 분리 창 | Ctrl+S, Esc(저장 후 닫기) |
| 태그 입력 | Enter / Tab / 쉼표 추가, ↓ 제안 목록, Esc |
| 대화상자 | Enter 확인, Esc 취소 |

### 3.5 충돌과 재작성 권장안

같은 키가 포커스에 따라 다르게 동작하는 것 6쌍:

| 키 | 에디터 안 | 에디터 밖 | 권장 |
|---|---|---|---|
| Ctrl+D | 취소선 | 기록 복제 | 취소선 = Ctrl+Shift+X, 복제는 메뉴 |
| Ctrl+P | 미리보기 모드 | 인쇄 | 인쇄로 통일 |
| Ctrl+M | 미니맵 | 마인드맵 | 둘 다 제거 (macOS는 창 최소화) |
| Ctrl+Shift+D | 줄 복제 | 통계 | 줄 복제만, 통계는 메뉴 |
| Ctrl+Shift+E | 분할 편집 | 일괄 내보내기 | 단일 내보내기로 통일 |
| Ctrl+Shift+V | HTML 붙여넣기 | 뷰 순환 | 서식 없이 붙여넣기 (OS 관례) |

- `Ctrl+K`: 문서마다 뜻이 다르다. 권장: 텍스트를 선택했으면 링크, 아니면 검색/빠른 이동(Notion 방식)으로 통합하고 Ctrl+O, Ctrl+Shift+F는 별칭으로.
- macOS에서 `Cmd`로 바꾸면 시스템과 겹치는 것: Cmd+M(최소화), Cmd+H(가리기), Cmd+Tab, Cmd+Space, `` Cmd+` ``(창 전환), F11(바탕화면 보기). 탭 전환은 macOS에서도 Ctrl+Tab을 유지한다.
- 전역 단축키 `Win+Shift+N`은 바꿀 수 있어야 하고, macOS 기본값은 별도로 정한다(예: `Cmd+Shift+Space`는 다른 앱과 겹치기 쉬우므로 등록 실패를 화면에 알릴 것).
- 기존 사용자가 바꾼 `shortcut_*` 값은 `Ctrl+Shift+F` 형식 문자열이다. 가져올 때 `Ctrl` → `CmdOrCtrl`로 변환한다.

## 4. 테마

8개 파일의 리소스 키는 각각 77개로 완전히 같다. 구성: `*Color` 36개, 그중 `HeatmapL0–L4`를 뺀 31개에 같은 이름의 `*Brush`, 찾기 강조 브러시 6개, 그라데이션 4개.
아래 표는 `Themes/*.xaml`에서 **스크립트로 추출**했다(손으로 옮기지 않음).

- 밝은 테마: Light, NotionWhite, GitHub / 어두운 테마: Dark, Colorful, Dracula, Nord, SolarizedDark.
- 재작성본 권장: 키를 CSS 변수로 1:1 대응(`BgPrimary` → `--bg-primary`).
- 테마를 무시하고 색을 고정한 곳: 그래프, 마인드맵, 칸반 열 색, 변경 비교 창. 그래프 라벨은 `#F1F5F9`라 밝은 배경에서 거의 안 보일 수 있다.

### 4.1 기본 색 (`*Color` / `*Brush`)

| 키 (`*Color`) | Dark | Light | Colorful | NotionWhite | GitHub | Dracula | Nord | SolarizedDark |
|---|---|---|---|---|---|---|---|---|
| `BgPrimary` | #1A1A2E | #FFFFFF | #13111C | #FFFFFF | #FFFFFF | #282A36 | #2E3440 | #002B36 |
| `BgSecondary` | #16213E | #F8FAFC | #1A1528 | #FBFBFA | #F6F8FA | #21222C | #3B4252 | #073642 |
| `BgTertiary` | #0F3460 | #F1F5F9 | #231D35 | #F7F6F3 | #F0F3F6 | #343746 | #434C5E | #0A3F4E |
| `BgElevated` | #1E2A45 | #FFFFFF | #1E1830 | #FFFFFF | #FFFFFF | #2E303E | #3B4252 | #073642 |
| `BgHover` | #243356 | #EFF6FF | #2A2240 | #EFEFEF | #F3F4F6 | #44475A | #4C566A | #0D4A5A |
| `BgSelected` | #2A3F6B | #DBEAFE | #332B50 | #E8E7E4 | #DDEFFF | #44475A | #4C566A | #1A5C6D |
| `AccentPrimary` | #6C63FF | #1E40AF | #FF6B9D | #2383E2 | #0969DA | #BD93F9 | #88C0D0 | #268BD2 |
| `AccentSecondary` | #A78BFA | #3B82F6 | #C84B97 | #5B9BD5 | #218BFF | #FF79C6 | #81A1C1 | #2AA198 |
| `AccentHover` | #7C73FF | #1D4ED8 | #FF85AD | #1A73D2 | #0860CA | #CAA6FF | #8FBCCD | #2E9BE2 |
| `AccentPressed` | #5C53EF | #1E3A8A | #E05585 | #1563C0 | #0550AE | #A87AE0 | #7EB3C3 | #1E7BC2 |
| `TextPrimary` | #F1F5F9 | #0F172A | #FAF5FF | #37352F | #1F2328 | #F8F8F2 | #ECEFF4 | #FDF6E3 |
| `TextSecondary` | #94A3B8 | #475569 | #C4B5FD | #787774 | #656D76 | #A9AAB6 | #D8DEE9 | #93A1A1 |
| `TextDisabled` | #6B7B8D | #8C99A8 | #8878A8 | #B4B4B0 | #8C959F | #6272A4 | #7B88A1 | #657B83 |
| `TextAccent` | #A78BFA | #1E40AF | #FF6B9D | #2383E2 | #0969DA | #BD93F9 | #88C0D0 | #268BD2 |
| `BorderPrimary` | #2D3748 | #E2E8F0 | #3D2F5A | #E9E9E7 | #D0D7DE | #44475A | #4C566A | #0D4A5A |
| `BorderSecondary` | #1E2D3D | #CBD5E1 | #2D2245 | #DFDFDC | #D8DEE4 | #343746 | #434C5E | #073642 |
| `BorderFocus` | #6C63FF | #3B82F6 | #FF6B9D | #2383E2 | #0969DA | #BD93F9 | #88C0D0 | #268BD2 |
| `Success` | #10B981 | #059669 | #34D399 | #4DAB9A | #1A7F37 | #50FA7B | #A3BE8C | #859900 |
| `Warning` | #F59E0B | #D97706 | #FBBF24 | #CB912F | #9A6700 | #F1FA8C | #EBCB8B | #B58900 |
| `Error` | #EF4444 | #DC2626 | #FB7185 | #E03E3E | #CF222E | #FF5555 | #BF616A | #DC322F |
| `Info` | #3B82F6 | #2563EB | #60A5FA | #2383E2 | #0969DA | #8BE9FD | #81A1C1 | #268BD2 |
| `TitleBarBg` | #12172B | #F8FAFC | #0F0D1A | #FFFFFF | #F6F8FA | #1E1F29 | #272C36 | #001E27 |
| `TitleBarBorder` | #1E2D3D | #E2E8F0 | #2D2245 | #E9E9E7 | #D0D7DE | #343746 | #3B4252 | #073642 |
| `ScrollThumb` | #2D3748 | #CBD5E1 | #3D2F5A | #D3D1CB | #C8CDD3 | #44475A | #4C566A | #0D4A5A |
| `ScrollThumbHover` | #4A5568 | #94A3B8 | #5B4580 | #AEACA6 | #8C959F | #6272A4 | #616E88 | #1A5C6D |
| `SyntaxKeyword` | #C792EA | #7C3AED | #FF79C6 | #9065B0 | #CF222E | #FF79C6 | #81A1C1 | #859900 |
| `SyntaxString` | #C3E88D | #059669 | #50FA7B | #448C27 | #0550AE | #F1FA8C | #A3BE8C | #2AA198 |
| `SyntaxComment` | #708FA0 | #6B7280 | #7C90C3 | #9B9A97 | #6E7781 | #6272A4 | #616E88 | #586E75 |
| `SyntaxNumber` | #F78C6C | #D97706 | #BD93F9 | #D44C47 | #0550AE | #BD93F9 | #B48EAD | #D33682 |
| `SyntaxType` | #FFCB6B | #B45309 | #FFB86C | #CB912F | #953800 | #8BE9FD | #8FBCBB | #B58900 |
| `SyntaxFunction` | #82AAFF | #2563EB | #8BE9FD | #2383E2 | #8250DF | #50FA7B | #88C0D0 | #268BD2 |
| `HeatmapL0` | #2D333B | #EBEDF0 | #2A2240 | #EBEDF0 | #EBEDF0 | #343746 | #3B4252 | #073642 |
| `HeatmapL1` | #0E4B29 | #9BE9A8 | #6B3A7D | #9BE9A8 | #9BE9A8 | #2D5A3D | #4C6A56 | #2A5A00 |
| `HeatmapL2` | #006D32 | #40C463 | #C05299 | #40C463 | #40C463 | #3B8A56 | #6B8F6B | #4A7A00 |
| `HeatmapL3` | #26A641 | #30A14E | #FF6B9D | #30A14E | #30A14E | #50FA7B | #8FB88C | #6A9A00 |
| `HeatmapL4` | #39D353 | #216E39 | #FF9EC6 | #216E39 | #216E39 | #69FF94 | #A3BE8C | #859900 |

### 4.2 찾기 강조 브러시 (색 @불투명도)

| 키 | Dark | Light | Colorful | NotionWhite | GitHub | Dracula | Nord | SolarizedDark |
|---|---|---|---|---|---|---|---|---|
| `FindMatchBrush` | #FBBF24 @0.16 | #FBBF24 @0.18 | #FBBF24 @0.16 | #FBBF24 @0.18 | #FBBF24 @0.18 | #F1FA8C @0.14 | #EBCB8B @0.14 | #B58900 @0.16 |
| `FindCurrentMatchBrush` | #F59E0B @0.82 | #F97316 @0.78 | #F97316 @0.82 | #F97316 @0.78 | #F97316 @0.74 | #FFB86C @0.8 | #EBCB8B @0.78 | #B58900 @0.8 |
| `FindSelectionBrush` | #1D4ED8 | #93C5FD | #93C5FD | #93C5FD | #93C5FD | #2563EB | #4C78A8 | #1F7FC4 |
| `FindInactiveSelectionBrush` | #93C5FD | #DBEAFE | #BFDBFE | #DBEAFE | #DBEAFE | #93C5FD | #A7BED3 | #7FC3E8 |
| `FindSelectionTextBrush` | #F8FAFC | #0F172A | #1F2340 | #37352F | #1F2328 | #F8F8F2 | #ECEFF4 | #FDF6E3 |
| `FindCurrentMatchBorderBrush` | #FB923C | #EA580C | #FB923C | #EA580C | #C2410C | #FFB86C | #D08770 | #CB4B16 |

### 4.3 그라데이션 (시작점→끝점, 위치)

| 키 (방향) | Dark | Light | Colorful | NotionWhite | GitHub | Dracula | Nord | SolarizedDark |
|---|---|---|---|---|---|---|---|---|
| `AccentGradientBrush` (0,0→1,1) | #6C63FF 0%<br>#A78BFA 100% | #1E40AF 0%<br>#3B82F6 100% | #FF6B9D 0%<br>#C084FC 50%<br>#60A5FA 100% | #2383E2 0%<br>#5B9BD5 100% | #0969DA 0%<br>#218BFF 100% | #BD93F9 0%<br>#FF79C6 100% | #88C0D0 0%<br>#81A1C1 100% | #268BD2 0%<br>#2AA198 100% |
| `DiamondPixelBrush` (0,0→1,1) | #6C63FF 0%<br>#A78BFA 100% | #1E40AF 0%<br>#3B82F6 100% | #FF6B9D 0%<br>#A78BFA 50%<br>#38BDF8 100% | #2383E2 0%<br>#5B9BD5 100% | #0969DA 0%<br>#218BFF 100% | #BD93F9 0%<br>#FF79C6 100% | #88C0D0 0%<br>#81A1C1 100% | #268BD2 0%<br>#2AA198 100% |
| `SidebarGradientBrush` (0,0→0,1) | #12172B 0%<br>#16213E 100% | #F8FAFC 0%<br>#F1F5F9 100% | #1A0F2E 0%<br>#15162B 30%<br>#0F1A28 70%<br>#1A1528 100% | #FBFBFA 0%<br>#F7F6F3 100% | #F6F8FA 0%<br>#F0F3F6 100% | #1E1F29 0%<br>#21222C 100% | #272C36 0%<br>#2E3440 100% | #001E27 0%<br>#002B36 100% |
| `SidebarAccentBrush` (0,0→1,0) | #6C63FF 0%<br>#A78BFA 100% | #1E40AF 0%<br>#3B82F6 100% | #FF6B9D 0%<br>#C084FC 33%<br>#60A5FA 66%<br>#34D399 100% | #2383E2 0%<br>#5B9BD5 100% | #0969DA 0%<br>#218BFF 100% | #BD93F9 0%<br>#FF79C6 100% | #88C0D0 0%<br>#81A1C1 100% | #268BD2 0%<br>#2AA198 100% |

## 5. 기존 UX의 문제점 / 개선 기회

### 5.1 데이터 손실·오동작 (재작성본에 옮기면 안 되는 것)

코드로 확인한 결함이며, 심각한 순서다. 실행 재현은 하지 않았다.

| # | 문제 | 원인 | 재작성본 규칙 |
|---|---|---|---|
| 1 | **기록을 저장하면 태그가 지워진다** | 목록 조회(`ReadEntriesAsync`)는 `Entry.Tags`를 채우지 않는데 `UpdateAsync`(`EntryRepository.cs` 263행)는 항상 `SetEntryTagsAsync`로 덮어쓴다. 태그 편집기는 DB만 고친다. 목록에서 연 기록은 저장·속성 변경·분리 창 저장·빠른 메모 추가 때마다 태그가 빈 목록으로 바뀐다 | 기록 저장과 태그 저장을 분리. 기존 DB의 태그는 이미 유실됐을 수 있으므로 zip 백업으로는 되살릴 수 없다(2번) |
| 2 | 백업 zip에 태그가 없고 복원이 불완전 | 같은 이유로 `entry.Tags`가 비어 있다. 복원은 프로젝트·태그·상태·첨부 행을 만들지 않는다 | 백업의 기준은 DB 파일 자체로 한다. md zip은 내보내기로 구분 |
| 3 | 탭을 닫으면 수정 내용이 사라진다 | `CloseTab`에 저장·확인 없음 | 닫기 전 자동 저장 |
| 4 | 현재 목록에 없는 기록의 탭을 저장하면 속성이 초기화된다 | 탭에서 `Entry`를 재구성할 때 핀·즐겨찾기·보관·상태·우선순위·아이콘·목표가 기본값. `ProjectId`가 `""`이면 외래 키 오류로 저장 자체가 실패할 수 있다 | 편집은 항상 id로 DB에서 읽고, **바뀐 필드만** UPDATE |
| 5 | 편집 이력이 기록 사이에 섞인다 | `UndoHistoryService.Clear()`를 호출하는 곳이 없다 | 기록별로 관리 |
| 6 | DB 파일 복사 백업·복원이 WAL을 고려하지 않는다 | `.db`만 `File.Copy` | backup API 또는 `VACUUM INTO`, 복원 전 연결 종료와 `-wal`/`-shm` 삭제 |
| 7 | 휴지통 비우기·영구 삭제에 확인이 없다 | 버튼이 명령에 바로 연결됨 | 확인 대화상자 |
| 8 | 제목이 같은 기록이 있으면 그래프가 열리지 않는다 | `ToDictionary` 중복 키 예외 | id 기반, 제목 중복 허용 |
| 9 | 트레이에 숨기면 리마인더가 울리지 않는다 | 숨길 때 타이머 정지 | 메인 프로세스에서 예약 + OS 알림 |
| 10 | 종료 확인에서 "아니오"를 골라도 저장된다 | `CleanupDraftsOnExitAsync`가 다시 저장 | 자동 저장이 기본이면 질문 자체를 없앤다 |
| 11 | 버전 기록 30개가 약 15분 만에 소진된다 | 자동 저장(30초)마다 스냅샷 1개 | 예: 10분 간격 + 최근 24시간은 시간별, 이후 날짜별 보존 |
| 12 | 프로젝트를 편집하면 순서가 0으로 돌아간다 | `ToModel()`에 `SortOrder` 없음 | 바뀐 필드만 UPDATE |
| 13 | 지운 기본 템플릿·스니펫이 되살아난다 | 시작 시마다 다시 삽입 | 최초 1회만 삽입 |
| 14 | 데이터 폴더를 옮기면 첨부가 옛 경로를 가리킨다 | 절대 경로 저장 | 상대 경로로 저장, 옛 절대 경로는 읽을 때 변환 |

**호환 측면에서 다행인 점**: DB는 암호화되지 않은 표준 SQLite 파일이라 `better-sqlite3`로 바로 열 수 있다. 옮길 때는 `snotion.db`, `-wal`, `attachments/`, `snippets.json`, 사용자 지정 경로를 가리키는 `datapath.config`를 함께 본다.

### 5.2 가이드·화면 문구와 실제가 다른 것

| 안내 | 실제 |
|---|---|
| Ctrl+K = 검색 (타이틀바, 온보딩, 가이드, 팔레트) | 검색은 Ctrl+Shift+F. Ctrl+K는 아무 동작 없음 |
| "모든 단축키를 자유롭게 변경" | 38개 중 9개는 바꿔도 효과 없음 |
| 뷰 모드를 기억한다 | 저장하지 않음 |
| 칸반에서 끌어서 상태 변경 | 끌어 놓기 없음, 프로젝트 상태 기준이라 카드를 옮길 수도 없음 |
| 프로젝트 3단계 계층 | 하위 프로젝트를 만드는 UI 없음 |
| 반복 템플릿 일정 | 만드는 UI 없음 |
| Word `.docx` | HTML을 담은 `.doc` |
| 데이터 암호화 | 잠금 화면만 있음 |
| 글꼴·글꼴 크기(`font_size`)·단어 수 표시 설정 | 읽는 코드 없음 |
| 팔레트 명령 128개 | 8개는 눌러도 반응 없음(부록 A 취소선) |
| 오른쪽 "UTF-8", "SQLite" 표시 | 정보로서 가치가 없음 |

### 5.3 구조적 UX 문제

1. **화면이 빽빽하다.** 기본 1280px 창에서 옆 패널 세 개가 720px을 차지해 에디터는 약 530px만 남는다. 오른쪽 패널에는 다섯 구역이 220px 폭에 세로로 쌓여 스냅샷·첨부가 몇 줄밖에 안 보인다.
2. **같은 정보가 반복된다.** 단어 수가 액션 바·목록·상태바 여러 곳에 나오고, 상태바 오른쪽에만 약 18개 항목이 있다.
3. **대화상자가 너무 많다.** 모달 약 18종. 문서 목표처럼 숫자 하나를 받는 창, 형식만 고르는 창도 따로 있다. 내보내기 관련 창이 4개, 단축키 안내가 2개다.
4. **전체 오버레이가 문맥을 끊는다.** 보드·타임라인·갤러리·통계·그래프가 "보기"가 아니라 화면을 덮는 창이고, 닫는 방법도 제각각이다(Esc가 되는 것과 안 되는 것).
5. **문맥이 날짜 중심으로 고정된다.** 프로젝트를 보다가 검색이나 백링크로 기록을 열면 그 기록의 날짜 목록으로 바뀌어 프로젝트로 돌아가야 한다. 즐겨찾기·보관 필터 때문에 목록에 없으면 기록이 아예 열리지 않는다.
6. **프로젝트 화면이 하위 내용을 안 보여 준다.** 상위 프로젝트를 골라도 직속 기록만 나온다.
7. **포커스에 따라 단축키 뜻이 바뀐다**(3.5의 6쌍). 사용자는 이유를 알 수 없다.
8. **기능 이름이 겹친다.** 스냅샷 / 편집 이력 / 초안, 핀 / 즐겨찾기, 스마트 폴더 / 저장된 검색, 빠른 전환 / 빠른 접근 / 최근 기록 / 검색.
9. **흐름이 중간에 끊긴 기능.** 할 일은 마감일을 써도 모아 볼 곳이 없고, 리마인더는 만들 수만 있으며, 태그는 붙일 수만 있다.
10. **삭제 절차가 네 가지다.** 버튼·Delete 키(경고 후 실행 취소), 우클릭(확인 창), 팔레트(바로 삭제), 다중 선택(바로 삭제).
11. **설정 상태가 유지되지 않는다.** 열린 탭, 창 크기, 패널 너비, 뷰 모드, 필터, 주 보기.
12. **주의 시작 요일이 다르다.** 달력·통계는 일요일, 보고서는 월요일.

### 5.4 Notion과 비교해 없는 상호작용

| 없는 것 | 제안 | 순위 |
|---|---|---|
| 블록 단위 편집(블록 선택·이동·종류 변경 핸들) | 에디터 담당 문서와 맞출 것. 저장 형식은 Markdown 유지가 호환의 전제 | P0 |
| 인라인 속성 편집 | 제목 아래에 상태·우선순위·날짜·프로젝트·태그 칩. 오른쪽 패널은 접을 수 있는 탭(정보 / 링크 / 버전)으로 | P0 |
| 통합 검색 이동 | `CmdOrCtrl+K` 하나로 기록·명령·프로젝트·태그. 빈 입력이면 최근 기록 | P0 |
| 데이터베이스식 보기 | 같은 기록 집합을 리스트 / 표 / 보드 / 달력으로 전환. 필터·정렬·표시 속성을 저장(= 스마트 폴더를 "저장된 보기"로 통합) | P0 |
| 상태 보드 | 기록의 `status` 4열 + 끌어서 변경. 프로젝트 기준은 묶는 기준 선택지로 | P1 |
| 할 일 화면 | 모든 기록의 체크리스트를 오늘 / 지연 / 예정으로 모으고 거기서 완료 처리하면 본문에 반영 | P0 |
| 옆에서 미리 보기(peek) | 목록이나 링크에서 오른쪽에 열기. 분할 보기와 분리 창의 용도를 대신함 | P1 |
| 제목 변경 시 링크 유지 | 이름을 바꿀 때 다른 기록의 `[[옛 제목]]`을 함께 고치고 실행 취소 제공 | P1 |
| 하위 프로젝트·끌어서 계층 변경 | 트리에서 프로젝트 위에 놓으면 하위로 | P0 |
| 어디서나 실행 취소 | 삭제·이동·보관·일괄 작업 모두 토스트 `실행 취소` | P0 |
| 뒤로 / 앞으로 | 기록 이동 이력, `CmdOrCtrl+[` / `]` | P1 |

### 5.5 재작성 순서 제안

1. **1차 (P0)**: DB 열기·호환, 프로젝트 트리(계층 포함), 목록·정렬·필터, 달력, 탭, 자동 저장·버전, 통합 검색(한국어 부분 검색), 속성·태그, 백링크, 첨부(경로 변환), 템플릿, 빠른 메모, 할 일 화면, 리마인더(OS 알림), 휴지통, 백업·복원, 내보내기(MD/PDF), 메일 복사, 테마 4종.
2. **2차 (P1)**: 저장된 보기(스마트 폴더), 상태 보드, 표, 통계, 보고서, 반복 템플릿(관리 UI 포함), 스니펫, 분리 창, HTML·Word 내보내기, 가져오기, 스냅샷 비교, 단축키 변경, 나머지 테마.
3. **재고 대상 (P2)**: 마인드맵(그래프에 통합), 타임라인, 갤러리, 집중 타이머, 단어 빈도, 일일·문서 목표, 린트, 편집 이력(버전에 통합), 사용자 XAML 테마, 분할 백업, 빠른 접근 팝업.

## 부록 A. 명령 팔레트 전체 (128개)

`CommandRegistry.cs`에서 추출. ~~취소선~~ 8개는 등록만 되고 처리기가 없어 아무 동작도 하지 않는다. 대괄호는 화면에 표시되는 단축키(고정 문자열).

| 분류 | 명령 (표시 단축키) |
|---|---|
| 파일 (20) | 새 기록 [Ctrl+N] · 저장 [Ctrl+S] · 기록 삭제 · 인쇄 [Ctrl+P] · 핀 고정/해제 · 즐겨찾기 토글 [Ctrl+Shift+M] · 일괄 내보내기 [Ctrl+Shift+E] · 일괄 내보내기 (폴더 구조) · 일괄 PDF 내보내기 · Word(.doc) 내보내기 · 파일 가져오기 (MD/HTML) [Ctrl+Shift+I] · YAML Front Matter 내보내기 · 빠른 메모 [Ctrl+Shift+N] · 기록 복제 [Ctrl+D] · 기록 보관 · 기록 보관 해제 · 휴지통 비우기 · 백업 및 복원 · 지금 백업 · PNG 이미지 내보내기 |
| 편집 (54) | 굵게 [Ctrl+B] · 기울임 [Ctrl+I] · 취소선 [Ctrl+D] · 인라인 코드 [`` Ctrl+` ``] · 인용 블록 [Ctrl+Shift+Q] · 코드 블록 [Ctrl+Shift+C] · 순서 없는 리스트 [Ctrl+Shift+U] · 순서 리스트 [Ctrl+Shift+O] · 체크리스트 [Ctrl+L] · 표 삽입 [Ctrl+T] · ~~표 다음 셀 [Tab (표 안)]~~ · ~~표 이전 셀 [Shift+Tab (표 안)]~~ · 줄 위로 이동 [Alt+↑] · 줄 아래로 이동 [Alt+↓] · 줄 복제 [Ctrl+Shift+D] · 문단 위로 이동 [Ctrl+Shift+↑] · 문단 아래로 이동 [Ctrl+Shift+↓] · 빈 줄 정리 · 후행 공백 제거 · 줄 북마크 토글 [Ctrl+F2] · 모든 북마크 제거 · 이모지 삽입 · 마크다운 린트 토글 · 단어 자동완성 토글 [Ctrl+Space] · ~~빠른 날짜 삽입 [/ → 날짜]~~ · 서식 복사 (Rich Text) [Ctrl+Alt+C] · ~~블록 참조 삽입 [(( → 검색]~~ · 블록 ID 복사 [우클릭 → 블록 ID 복사] · 대문자 변환 · 소문자 변환 · 제목 대소문자 · 대소문자 순환 · 헤딩 레벨 올리기 · 헤딩 레벨 내리기 · 목록 번호 재정렬 · 스니펫 확장 [Tab] · 스니펫 관리 · 토글 블록 삽입 · 콜아웃 삽입 (메모) · 콜아웃 삽입 (팁) · 콜아웃 삽입 (경고) · 콜아웃 삽입 (위험) · 콜아웃 삽입 (정보) · 콜아웃 삽입 (성공) · 표 열 추가 · 표 열 삭제 · 표 행 추가 · 표 정렬 변경 · 표로 붙여넣기 [Ctrl+V (CSV/TSV)] · 각주 삽입 · 목차(TOC) 삽입 · 주석 토글 [Ctrl+/] · ~~URL 링크 붙여넣기 [Ctrl+V (URL)]~~ · ~~클립보드 이미지 붙여넣기 [Ctrl+V (이미지)]~~ |
| 탐색 (11) | 검색 [Ctrl+K] · 통계 대시보드 [Ctrl+Shift+D] · 그래프 뷰 [Ctrl+G] · 마인드맵 [Ctrl+M] · ~~명령 팔레트 [Ctrl+Shift+P]~~ · 단축키 가이드 [F1] · 단축키 모음 [Ctrl+Shift+/] · 다음 북마크 [F2] · 이전 북마크 [Shift+F2] · 스마트 폴더 추가 · 각주 정의로 이동 |
| 검색·탐색 (1) | 빠른 전환 [Ctrl+O] |
| 프로젝트 (3) | 프로젝트 아카이브 · 아카이브 보기/숨기기 · 프로젝트 기본 템플릿 설정 |
| 보기 (22) | 집중 모드 [F11] · 휴지통 [Ctrl+Shift+T] · 사이드바 토글 [Ctrl+Shift+B] · 읽기 모드 [Ctrl+Alt+R] · 단락 포커스 모드 [Ctrl+Alt+F] · 타자기 모드 [Ctrl+Alt+T] · 빠른 접근 [Ctrl+Shift+R] · 워드랩 토글 [Ctrl+Alt+W] · 테이블 뷰 토글 · 분할 보기 [Ctrl+\] · 보드 뷰 · 타임라인 뷰 · 뷰 모드 전환 [Ctrl+Shift+V] · 활성 기록 보기 · 보관 기록 보기 · 목차 패널 [Ctrl+Shift+H] · 미니맵 토글 [Ctrl+M] · PDF 뷰어 · 편집 이력 · 변경 비교 · ~~관련 기록~~ · 새 창에서 열기 |
| 설정 (11) | 환경 설정 · 테마: Dark · 테마: Light · 테마: Colorful · 테마: NotionWhite · 테마: GitHub · 테마: Dracula · 테마: Nord · 테마: SolarizedDark · 커스텀 테마 불러오기 · 리마인더 추가 |
| 도구 (6) | 포커스 타이머 · 단어 빈도 분석 · 글쓰기 목표 설정 · 중복 검사 · 보고서 생성 · 문서 목표 설정 |

## 부록 B. 시간·개수 상수 모음

| 항목 | 값 | 항목 | 값 |
|---|---|---|---|
| 자동 저장 | 30초 (10–120) | 분리 창 자동 저장 | 입력 멈춤 2초 |
| 초안 저장 | 10초 | 창 사이 동기화 | 300ms |
| 편집 이력 간격 / 최대 | 10초 / 50개 | 스냅샷 최대 | 기록당 30개 |
| 검색 지연 / 결과 | 300ms / 100건 | 빠른 전환 결과 / 최근 | 15 / 12 |
| 검색 이력 / 저장된 검색 | 20 / 10 | 최근 기록 저장 / 표시 | 15 / 5 |
| 탭 최대 | 10 | 선택 통계 지연 | 200ms |
| 리마인더 확인 | 30초 | 토스트 닫힘 | 10초 (0/5/10/20) |
| 첨부 최대 | 100MB | 첨부 목록 갱신 지연 | 350ms |
| 휴지통 보관 | 30일 | 용량 경고 | 500MB |
| 안전 백업 유지 | 3개 | 자동 백업 | 24시간, 7개, 기본 꺼짐 |
| 백업 경고 | 3일 초과 | 백업 대상 기간 | 최근 3650일 |
| 보드 | 60일, 열당 30 | 타임라인 | 200일, 50개씩 |
| 그래프 / 마인드맵 | 365일 | 통계 | 364일 |
| 백링크 / 미연결 언급 | 50 / 20 | 관련 기록 | 상위 5, 유사도 > 0.1 |

## 부록 C. 템플릿·스니펫 기본값

**템플릿 변수** (`TemplateVariableService`): `{{날짜}}` yyyy-MM-dd · `{{날짜_한글}}` yyyy년 MM월 dd일 · `{{요일}}` 월요일 · `{{시간}}` HH:mm · `{{연도}}` · `{{월}}` · `{{일}}` · `{{프로젝트}}`(없으면 `없음`) · `{{주차}}` 예 `14주차`(월요일 시작, 첫 4일 주) · `{{사용자}}` OS 사용자 이름 · 옛 형식 `{날짜}` `{요일}`.
⚠ 반복 템플릿은 별도 구현을 써서 `{{프로젝트}}`·`{{사용자}}`가 치환되지 않고, `{{요일}}`은 짧은 형식(`월`), `{{주차}}`는 숫자만 나온다. 하나로 합칠 것.

**기본 템플릿 17종**: 📅일일 업무 일지, 📋회의록, 🔍회고록, 📄기술 문서, 🐛버그 리포트, 📊주간 보고, 👥1:1 면담, 💡아이디어 노트, 📖학습 노트, ⚖️의사결정 기록, 🎯프로젝트 계획, 📋변경 이력, 🧠브레인스토밍, 🚨장애 보고서, 🔎코드 리뷰, 📦인수인계, ✅체크리스트. 본문은 `Services/Schema.sql`의 INSERT 문에 있다.

**기본 스니펫 10종**: `mtg` 회의록, `daily` 일일 업무 보고, `week` 주간 보고, `todo` 체크 3줄, `tbl2`·`tbl3` 표, `code` 코드 블록, `link` 링크, `img` 이미지, `hr` 구분선. 본문은 `Services/SnippetService.cs`의 `LoadSnippets`.

## 부록 D. 버전별 기능 추가 (기능이 쌓인 순서)

| 버전 | 주요 추가 |
|---|---|
| 2.5–2.7 | 미니맵, 집중 타이머, 단어 빈도, 북마크 / WikiLink 미리보기, 자동완성, 서식 복사 / 탭, 표 보기, 접기, 일괄 PDF |
| 2.8–3.0 | 칸반, 분할 보기, 사용자 테마, YAML / 타임라인, 목차 패널, 읽기 모드 / 블록 참조, PDF 뷰어, 분리 창 |
| 3.1–3.4 | 테마 5종, CSV 표 변환 / URL 링크, 서식 바 / 스니펫, 콜아웃 / 각주, 이모지 |
| 3.5–3.8 | 목표, 집중 모드, 보관 / 린트, Word, 일괄 내보내기 / 편집 이력, 빠른 메모, 백업 / 전역 단축키, 빠른 전환, 단일 인스턴스 |
| 4.2–4.6 | 관련 기록, 창 동기화 / 스마트 폴더 / 단축키 변경 / PNG, 보고서, 문서 목표 / 템플릿 공유, 중복 감지 |
| 4.7.x | 타자기 모드, 아이콘, 반복 템플릿, 할 일 마감일, 갤러리, 마인드맵 / 블록 끌기, 멀티 커서 / 데이터 경로 변경 / 달력 드릴다운 / 리마인더 빠른 설정 / 탭 전환 키 |
