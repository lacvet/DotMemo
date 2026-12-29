/** app_settings 키. 구버전 키는 이름·값 형식을 그대로 유지한다 (불리언은 'true'/'false'). */
import { type Msg, same, trLater } from './i18n'
import { settingsOf, TOOLS, type ToolSetting } from './tools/registry'

export const DEFAULT_SETTINGS = {
  ...settingsOf(TOOLS),
  // ── 사내 모드 (shared/company.ts) ──
  v5_company_mode: 'false',
  v5_company_hosts: '[]',
  // ── AI (shared/ai.ts). 서버의 주소와 키는 컴퓨터마다 달라 설정이 아니라 따로 둔다 ──
  v5_ai_skip_tags: '',
  v5_ai_prompts: '[]',
  v5_ai_agent_edit: 'false',
  v5_ai_links: 'true',
  v5_ai_tone: 'keep',
  // ── 구버전과 공유 ──
  theme: 'SystemAuto',
  font_size: '14',
  editor_font_size: '14',
  /** 본문 확대(%). 본문 글자 크기에 곱한다 */
  v5_body_zoom: '100',
  editor_font: 'Segoe UI',
  editor_tab_size: '4',
  editor_word_wrap: 'true',
  auto_save_interval: '30',
  show_word_count: 'true',
  daily_word_goal: '0',
  startup_entry_behavior: 'today',
  toast_auto_close_seconds: '10',
  recent_entries_display_count: '5',
  recent_entries_max_count: '15',
  recent_entry_ids: '',
  backup_split_enabled: 'true',
  backup_split_size_mb: '500',
  backup_default_path: '',
  auto_backup_enabled: 'false',
  auto_backup_interval_hours: '24',
  auto_backup_max_count: '7',
  auto_backup_path: '',
  backup_retention_days: '0',
  minimize_to_tray: 'true',
  /** 맥의 메뉴 막대에 아이콘을 둔다. 윈도우의 트레이 아이콘은 늘 있다 */
  v5_menubar: 'true',
  custom_preview_css: '',
  export_style_id: 'default',
  export_custom_css: '',
  search_history: '',
  saved_searches_v2: '',
  sort_mode: '날짜순',
  sort_ascending: 'false',
  last_seen_version: '',
  onboarding_completed: '',
  // ── v5 신규 ──
  /** 화면의 언어: ko, en, ja, zh-Hans, vi, system. 적혀 있지 않으면 한국어, 새로 만든 데이터에는 system을 적는다(shared/i18n/langs) */
  v5_language: 'ko',
  v5_theme_light: 'DiamondLight',
  v5_theme_dark: 'DiamondDark',
  /** 비어 있으면 운영체제 글꼴 */
  v5_ui_font: 'IBM Plex Sans KR',
  /** 오늘 화면의 배치: journal = 일지형, plan = 계획표형 */
  v5_home_layout: 'journal',
  /** 오늘 화면의 날짜 띠 아래에 도구를 둔다 */
  v5_home_tools: 'true',
  /** 화면 안내를 보았거나 보지 않겠다고 한 도구의 id(쉼표로 이음). 여기 있으면 다시 권하지 않는다 */
  v5_tours_done: '',
  v5_content_width: 'normal',
  /** 움직임: normal = 기본, less = 옅어짐만, off = 없음. 운영체제에서 동작을 줄이면 기본도 less로 본다 */
  v5_motion: 'normal',
  /** 첨부 파일 속 글자 찾기: all = 문서와 그림, docs = 문서만, off = 끄기(뽑은 글을 지운다). 컴퓨터마다 다르다 */
  v5_file_search: 'all',
  v5_spellcheck: 'false',
  v5_launch_at_login: 'false',
  v5_global_capture_shortcut: 'Ctrl+Alt+N',
  v5_trash_days: '30',
  /** 백업을 한 곳 더 저장할 폴더. 비어 있으면 끔 */
  v5_backup_second_dir: '',
  /** 첨부가 백업되지 않는다는 알림을 닫았거나, 자동 백업을 쓰지 않겠다고 골랐다 */
  v5_backup_hint_closed: 'false',
  v5_lock_minutes: '0',
  /** 시간을 정한 할 일과 회의를 몇 분 전에 알릴지. '0'은 정각, 'off'는 끔 */
  v5_plan_alert_minutes: '10',
  v5_sidebar: '',
  v5_tabs: '',
  /** 기록마다 보던 자리(shared/places). 이 컴퓨터에서만 쓴다 */
  v5_places: '',
  v5_views_active: '',
  v5_calendar_mode: 'month',
  v5_holidays: 'true',
  /** 공휴일을 따르는 나라: kr, jp, cn, vn, us, none. 새로 만든 데이터에는 화면의 언어에 맞춰 적는다(shared/holidays.ts) */
  v5_holiday_country: 'kr',
  /** 달력에 주차를 보인다. 아래 기준은 꺼져 있어도 템플릿의 {{주차}}가 쓴다(shared/week.ts) */
  v5_week_numbers: 'false',
  /** 달력 줄의 첫 요일: sunday, monday. 이번 주 칸, 주 보기, 보고서는 늘 월요일이다 */
  v5_week_start: 'sunday',
  /** 1주차 기준: iso, jan1, full, company */
  v5_week_basis: 'iso',
  /** 회사 기준의 해마다 1주차 줄의 월요일(쉼표로 이음) */
  v5_week_firsts: '',
  v5_recent_commands: '',
  /** 팔레트 맨 위에 고정한 명령 id(쉼표로 이음) */
  v5_pinned_commands: '',
  /** 새 기록에 채울 템플릿 id. 비어 있거나 지운 템플릿이면 빈 기록 */
  v5_default_template: '',
  /** 새 회의에 채울 템플릿 id. 비어 있거나 지운 템플릿이면 앱의 틀 */
  v5_meeting_template: '',
  /** 바로 연 문서 파일의 내용 해시와 기록 id(해시:id, 쉼표로 이음) */
  v5_opened_files: '',
  v5_files_layout: 'grid',
  /** 파일 링크로 접속해도 된다고 허락한 서버(JSON 배열). 이 컴퓨터에서만 쓴다 */
  v5_link_servers: '',
  v5_update_links_on_rename: 'true',
  /** 할 일을 오늘로 옮긴 뒤 원래 줄: trace = 링크를 남김, remove = 지움 */
  v5_carry_over: 'trace',
  /** 할 일을 끝내면 그 줄에 끝낸 날을 적는다: `- [x] 업체 전화 ✅ 2026-12-23` */
  v5_done_date: 'true',
  /** 보고서에서 뺀 항목과 프로젝트(쉼표로 이음). '-'는 미분류. 5.6부터는 처음 값으로만 읽고 REPORT_VIEW에 적는다 */
  v5_report_weekly_off: 'stats',
  v5_report_monthly_off: '',
  v5_report_projects_off: '',
  v5_report_links: 'true',
  /** 글이 앱 밖으로 나가기 전에 개인정보로 보이는 번호를 찾아 알린다 */
  v5_privacy_check: 'true',
  /** 그 번호만 있을 때는 알리지 않을 종류(쉼표로 나눔). 휴대전화 번호는 업무 기록에 흔하다 */
  v5_privacy_off: 'mobile',
  /** 회사 Word 양식 채우기의 최근 양식과 빈칸마다 정한 것(JSON 배열, 8개까지). 경로가 있어 이 컴퓨터에서만 쓴다 */
  v5_forms: ''
} as const
export type SettingKey = keyof typeof DEFAULT_SETTINGS | ToolSetting
export const defaultOf = (key: SettingKey): string => (DEFAULT_SETTINGS as Record<string, string>)[key] ?? ''

export const THEMES: readonly { value: string; id: string; label: Msg; dark: boolean }[] = [
  { value: 'DiamondLight', id: 'diamond-light', label: trLater('다이아몬드 라이트'), dark: false },
  { value: 'DiamondDark', id: 'diamond-dark', label: trLater('다이아몬드 다크'), dark: true },
  { value: 'Light', id: 'light', label: trLater('라이트'), dark: false },
  { value: 'Dark', id: 'dark', label: trLater('다크'), dark: true },
  { value: 'NotionWhite', id: 'notion-white', label: trLater('노션 화이트'), dark: false },
  { value: 'Colorful', id: 'colorful', label: trLater('컬러풀'), dark: true },
  { value: 'GitHub', id: 'github', label: same('GitHub'), dark: false },
  { value: 'Dracula', id: 'dracula', label: same('Dracula'), dark: true },
  { value: 'Nord', id: 'nord', label: same('Nord'), dark: true },
  { value: 'SolarizedDark', id: 'solarized-dark', label: same('Solarized Dark'), dark: true }
]
/** 설정값 + 시스템 다크 여부 → data-theme id */
export function resolveTheme(s: Record<string, string>, systemDark: boolean): string {
  const v = s['theme'] || 'SystemAuto'
  const pick = v === 'SystemAuto' ? (systemDark ? s['v5_theme_dark'] || 'DiamondDark' : s['v5_theme_light'] || 'DiamondLight') : v
  return THEMES.find((t) => t.value === pick)?.id ?? (systemDark ? 'diamond-dark' : 'diamond-light')
}
/** 5.3에서 바뀐 모양의 기본값. 5.0~5.2를 쓰던 사람에게는 쓰던 값을 적어 두어 모양이 저절로 바뀌지 않게 한다 */
export const OLD_LOOK = { v5_theme_light: 'NotionWhite', v5_theme_dark: 'Dark', v5_ui_font: '' } as const
export const NEW_LOOK = { theme: 'SystemAuto', v5_theme_light: 'DiamondLight', v5_theme_dark: 'DiamondDark', v5_ui_font: 'IBM Plex Sans KR' } as const
export function keepOldLook(s: Record<string, string>): Record<string, string> {
  return /^5\.[0-2]\./.test(s['last_seen_version'] ?? '') ? Object.fromEntries(Object.entries(OLD_LOOK).filter(([k]) => s[k] === undefined)) : {}
}
/** 구버전 NormalizeStartupEntryBehavior와 동일한 해석 */
export function startupBehavior(s: Record<string, string>): 'today' | 'last_modified' | 'none' {
  const v = (s['startup_entry_behavior'] ?? '').toLowerCase()
  if (v === 'today' || v === 'last_modified' || v === 'none') return v
  return (s['auto_open_today_memo_on_startup'] ?? 'true') === 'true' ? 'today' : 'last_modified'
}
