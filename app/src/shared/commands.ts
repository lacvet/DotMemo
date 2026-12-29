/**
 * 명령 id와 기본 단축키. id와 기본값은 구버전 ShortcutService와 같고,
 * 사용자 지정값은 구버전과 같은 설정 키(shortcut_<id>)에 저장된다.
 * 'Ctrl'은 macOS에서 ⌘로 해석한다.
 */
import { commandsOf, TOOLS } from './tools/registry'
import { type Msg, trLater } from './i18n'

export const CATEGORIES = { entry: trLater('기록'), go: trLater('이동'), view: trLater('보기'), edit: trLater('편집'), tool: trLater('도구') } as const
export type Category = keyof typeof CATEGORIES

export interface CommandDef {
  id: string
  name: Msg
  category: Category
  shortcut: string
  /** 편집기가 직접 처리하는 명령 (전역 키 처리에서 제외) */
  editor?: boolean
}
const c = (id: string, name: Msg, category: Category, shortcut = '', editor = false): CommandDef => ({ id, name, category, shortcut, editor })

export const COMMANDS: readonly CommandDef[] = [
  c('new_entry', trLater('새 기록'), 'entry', 'Ctrl+N'),
  c('new_meeting', trLater('새 회의'), 'entry'),
  c('next_meeting', trLater('다음 회의 쓰기'), 'entry'),
  c('new_from_template', trLater('템플릿으로 새 기록'), 'entry'),
  c('today', trLater('오늘 일지 쓰기'), 'entry', 'Ctrl+T'),
  c('today_entry', trLater('오늘 일지 크게 열기'), 'entry'),
  c('carry_over', trLater('못 끝낸 할 일 가져오기'), 'entry'),
  c('save', trLater('저장'), 'entry', 'Ctrl+S'),
  c('duplicate', trLater('기록 복제'), 'entry', 'Ctrl+D'),
  c('merge_entries', trLater('다른 기록과 합치기'), 'entry'),
  c('delete_entry', trLater('휴지통으로 이동'), 'entry'),
  c('pin_toggle', trLater('핀 고정/해제'), 'entry', 'Ctrl+Shift+G'),
  c('favorite_toggle', trLater('즐겨찾기 토글'), 'entry', 'Ctrl+Shift+M'),
  c('archive_toggle', trLater('보관/보관 해제'), 'entry'),
  c('new_project', trLater('새 프로젝트'), 'entry'),
  c('quick_capture', trLater('빠른 메모'), 'entry', 'Ctrl+Shift+N'),
  c('open_file', trLater('문서 파일 열기'), 'entry'),
  c('import_md', trLater('파일 가져오기'), 'entry', 'Ctrl+Shift+I'),
  c('export', trLater('내보내기'), 'entry', 'Ctrl+Shift+E'),
  c('company_form', trLater('회사 양식에 채우기'), 'entry'),
  c('ai', trLater('AI로 정리'), 'entry'),
  c('ai_ask', trLater('기록에 묻기'), 'go'),
  c('ai_plan', trLater('AI로 일정 만들기'), 'entry'),
  c('print', trLater('인쇄'), 'entry', 'Ctrl+P'),
  c('quick_switcher', trLater('빠른 전환'), 'go', 'Ctrl+O'),
  c('global_search', trLater('전체 검색'), 'go', 'Ctrl+Shift+F'),
  c('command_palette', trLater('명령 팔레트'), 'go', 'Ctrl+Shift+P'),
  c('go_home', trLater('오늘 화면'), 'go', 'Ctrl+Shift+O'),
  c('go_calendar', trLater('달력'), 'go', 'Ctrl+Shift+C'),
  c('go_tasks', trLater('할 일'), 'go'),
  c('go_decisions', trLater('정한 것'), 'go'),
  c('report', trLater('보고서'), 'go'),
  c('recent_access', trLater('최근 기록'), 'go', 'Ctrl+Shift+R'),
  c('trash', trLater('휴지통'), 'go', 'Ctrl+Shift+T'),
  c('nav_back', trLater('뒤로'), 'go', 'Ctrl+['),
  c('nav_forward', trLater('앞으로'), 'go', 'Ctrl+]'),
  c('next_tab', trLater('다음 탭'), 'go', 'Ctrl+Tab'),
  c('prev_tab', trLater('이전 탭'), 'go', 'Ctrl+Shift+Tab'),
  c('close_tab', trLater('탭 닫기'), 'go', 'Ctrl+W'),
  c('sidebar_toggle', trLater('사이드바 토글'), 'view', 'Ctrl+Shift+B'),
  c('right_panel_toggle', trLater('정보 패널 토글'), 'view', 'Ctrl+Shift+J'),
  c('toc_panel', trLater('목차 패널'), 'view', 'Ctrl+Shift+H'),
  c('focus_mode', trLater('집중 모드'), 'view', 'F11'),
  c('reading_mode', trLater('읽기 모드'), 'view', 'Ctrl+Alt+R'),
  c('source_mode', trLater('마크다운 원문 편집'), 'view', 'Ctrl+Alt+E'),
  c('typewriter_mode', trLater('타자기 모드'), 'view', 'Ctrl+Alt+T'),
  c('paragraph_focus', trLater('단락 포커스'), 'view', 'Ctrl+Alt+F'),
  c('word_wrap', trLater('워드랩 토글'), 'view', 'Ctrl+Alt+W'),
  c('split_view', trLater('분할 보기'), 'view', 'Ctrl+\\'),
  c('view_cycle', trLater('뷰 모드 순환'), 'view', 'Ctrl+Shift+V'),
  c('graph_view', trLater('그래프 뷰'), 'view', 'Ctrl+G'),
  c('mind_map', trLater('마인드맵'), 'view', 'Ctrl+M'),
  c('tools_page', trLater('도구와 최근 작업'), 'view', ''),
  c('stats_dashboard', trLater('통계 대시보드'), 'view', 'Ctrl+Shift+D'),
  c('open_in_window', trLater('새 창에서 열기'), 'view'),
  c('find', trLater('기록 내 검색'), 'edit', 'Ctrl+F', true),
  c('replace', trLater('찾아 바꾸기'), 'edit', 'Ctrl+H', true),
  c('replace_all', trLater('여러 기록에서 바꾸기'), 'edit'),
  c('bold', trLater('굵게'), 'edit', 'Ctrl+B', true),
  c('italic', trLater('기울임'), 'edit', 'Ctrl+I', true),
  c('strikethrough', trLater('취소선'), 'edit', 'Ctrl+Shift+X', true),
  c('code', trLater('인라인 코드'), 'edit', 'Ctrl+`', true),
  c('link', trLater('링크'), 'edit', 'Ctrl+K', true),
  c('undo', trLater('실행 취소'), 'edit', 'Ctrl+Z', true),
  c('redo', trLater('다시 실행'), 'edit', 'Ctrl+Y', true),
  c('snapshots', trLater('버전 기록'), 'tool'),
  c('templates', trLater('템플릿 관리'), 'tool'),
  c('reminders', trLater('알림 관리'), 'tool'),
  c('focus_timer', trLater('집중 타이머'), 'tool'),
  c('backup', trLater('백업 및 복원'), 'tool'),
  c('settings', trLater('설정'), 'tool', 'Ctrl+,'),
  c('lock', trLater('지금 잠그기'), 'tool'),
  c('cheatsheet', trLater('단축키 모음'), 'tool', 'Ctrl+Shift+/'),
  c('shortcut_guide', trLater('사용자 가이드'), 'tool', 'F1'),
  c('whats_new', trLater('새로운 기능'), 'tool'),
  ...commandsOf(TOOLS)
]
export const COMMAND_BY_ID: ReadonlyMap<string, CommandDef> = new Map(COMMANDS.map((x) => [x.id, x]))
export const shortcutKey = (id: string): string => `shortcut_${id}`
export function shortcutOf(id: string, settings: Record<string, string>): string {
  return settings[shortcutKey(id)] || COMMAND_BY_ID.get(id)?.shortcut || ''
}
