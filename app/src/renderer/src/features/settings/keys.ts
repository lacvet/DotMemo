/** 단축키 검사 규칙 (화면 없이 시험할 수 있게 분리) */
import { COMMANDS, shortcutKey, shortcutOf, type CommandDef } from '../../../../shared/commands'
import { normalizeShortcut } from '../../lib/shortcuts'
import { type Msg, tr, trLater } from '../../../../shared/i18n'

/** 글자 편집에 꼭 필요하거나 편집기가 먼저 처리하는 조합 (editor/input.ts) */
const RESERVED: Record<string, Msg> = {
  'ctrl|C': trLater('복사'), 'ctrl|V': trLater('붙여넣기'), 'ctrl|X': trLater('잘라내기'), 'ctrl|A': trLater('모두 선택'), 'ctrl|Q': trLater('종료'),
  'ctrl|L': trLater('할 일 체크'), 'ctrl|U': trLater('밑줄'), 'ctrl|ENTER': trLater('아래에 새 문단'), 'ctrl+shift|Z': trLater('다시 실행')
}

export type KeyCheck = { ok: true } | { ok: false; reason: string; /** 서로 바꿀 수 있는 명령 */ swapWith?: CommandDef }

export function checkShortcut(id: string, next: string, settings: Record<string, string>): KeyCheck {
  const parts = next.split('+')
  if (!/^F\d{1,2}$/.test(parts.at(-1)!) && !parts.includes('Ctrl') && !parts.includes('Alt')) return { ok: false, reason: tr('Ctrl(⌘)이나 Alt(⌥)를 함께 누르세요.') }
  const norm = normalizeShortcut(next)
  if (RESERVED[norm] && !(id === 'redo' && norm === 'ctrl+shift|Z')) return { ok: false, reason: tr('‘{RESERVED}’에 쓰는 단축키입니다.', { RESERVED: tr(RESERVED[norm]) }) }
  const other = COMMANDS.find((c) => c.id !== id && normalizeShortcut(shortcutOf(c.id, settings)) === norm)
  if (!other) return { ok: true }
  // 비워 둘 수 없으므로(빈 값은 기본값) 지금 단축키가 있을 때만 맞바꾼다
  return { ok: false, reason: tr('‘{name}’에서 쓰는 단축키입니다.', { name: tr(other.name) }), swapWith: shortcutOf(id, settings) ? other : undefined }
}

export const swapValues = (id: string, other: string, next: string, settings: Record<string, string>): Record<string, string> => ({
  [shortcutKey(id)]: next,
  [shortcutKey(other)]: shortcutOf(id, settings)
})

/** 같은 조합을 쓰는 명령 id. 구버전에서 가져온 값이 새 기본값과 겹칠 수 있다 */
export function conflicts(settings: Record<string, string>): Map<string, string[]> {
  const by = new Map<string, string[]>()
  for (const c of COMMANDS) {
    const k = shortcutOf(c.id, settings)
    if (k) by.set(normalizeShortcut(k), [...(by.get(normalizeShortcut(k)) ?? []), c.id])
  }
  return new Map([...by.values()].filter((v) => v.length > 1).flatMap((ids) => ids.map((id) => [id, ids.filter((x) => x !== id)] as const)))
}
export const customized = (settings: Record<string, string>): CommandDef[] => COMMANDS.filter((c) => settings[shortcutKey(c.id)] && normalizeShortcut(settings[shortcutKey(c.id)]!) !== normalizeShortcut(c.shortcut))

/** 단축키 모음에만 보여 주는 바꿀 수 없는 키 */
export const FIXED_KEYS: { title: Msg; items: { name: Msg; keys: string }[] }[] = [
  {
    title: trLater('본문'), items: [
      { name: trLater('할 일 체크'), keys: 'Ctrl+L' }, { name: trLater('밑줄'), keys: 'Ctrl+U' }, { name: trLater('아래에 새 문단'), keys: 'Ctrl+Enter' },
      { name: trLater('블록을 위로'), keys: 'Alt+↑' }, { name: trLater('블록을 아래로'), keys: 'Alt+↓' },
      { name: trLater('들여쓰기, 스니펫 넣기'), keys: 'Tab' }, { name: trLater('내어쓰기'), keys: 'Shift+Tab' }
    ]
  },
  { title: trLater('목록과 표'), items: [{ name: trLater('새 탭에서 열기'), keys: 'Ctrl+Enter' }, { name: trLater('선택'), keys: 'Space' }, { name: trLater('칸 편집'), keys: 'F2' }, { name: trLater('휴지통으로 이동'), keys: 'Delete' }] }
]
