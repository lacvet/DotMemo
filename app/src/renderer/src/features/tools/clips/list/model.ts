/** 목록 창의 계산: 날짜 묶음, 처음 고를 줄, 글쇠가 하는 일. 화면과 떼어 둔 순수 함수 */
import { tr } from '../../../../../../shared/i18n'
import { monthDayWeek } from '../../../../../../shared/i18n/dates'
import { addDays, localDate } from '../../../../../../shared/text'
import type { ClipRow } from '../../../../../../shared/tools/clips'

export interface Group { key: string; label: string; rows: ClipRow[] }
/** 고정 → 오늘 → 어제 → 날짜 → 스니펫. 줄은 이미 그 차례로 온다 */
export function groups(rows: readonly ClipRow[], now: number): Group[] {
  const today = localDate(new Date(now))
  const out: Group[] = []
  for (const row of rows) {
    const day = localDate(new Date(row.at))
    const key = row.kind === 'snippet' ? 'snippet' : row.pinned ? 'pin' : day
    let last = out.at(-1)
    if (last?.key !== key) {
      const named = row.kind === 'snippet' ? tr('스니펫') : row.pinned ? tr('고정@@상태') : null
      const label = named ?? (day === today ? tr('오늘') : day === addDays(today, -1) ? tr('어제') : monthDayWeek(day))
      last = { key, label, rows: [] }
      out.push(last)
    }
    last.rows.push(row)
  }
  return out
}

/** Ctrl+1~9가 가리키는 줄의 번호. 숨긴 줄은 뺀다 */
export function numbers(rows: readonly ClipRow[]): Map<string, number> {
  return new Map(rows.filter((r) => r.kind !== 'hidden').slice(0, 9).map((r, i) => [r.id, i + 1]))
}

/** 고른 줄. 없어졌으면 있던 자리의 것, 처음에는 방금 복사한 것(고정하지 않은 첫 줄) */
export function current(rows: readonly ClipRow[], id: string | null, index: number): ClipRow | undefined {
  if (id !== null) return rows.find((r) => r.id === id) ?? rows[Math.min(index, rows.length - 1)]
  return rows.find((r) => !r.pinned) ?? rows[0]
}

/** 줄마다 할 수 없는 것. 단추는 흐리게 두고 글쇠는 듣지 않는다 */
export interface Can { record: boolean; task: boolean; pin: boolean; more: boolean }
export function can(row: ClipRow | undefined, picked: number): Can {
  const one = !picked && !!row && row.kind !== 'hidden'
  return {
    record: picked > 0 || one,
    task: one && !row!.table && !row!.picture,
    pin: one && row!.kind !== 'snippet',
    more: !picked && !!row && row.kind !== 'hidden' && row.kind !== 'snippet'
  }
}

/** 찾기 칸과 목록 */
export type Zone = 'find' | 'list'
export type Act =
  | { do: 'move'; by: number } | { do: 'edge'; to: 'first' | 'last' } | { do: 'copy'; plain: boolean; nth?: number }
  | { do: 'find' } | { do: 'type' } | { do: 'select' } | { do: 'delete' } | { do: 'pin' } | { do: 'record' } | { do: 'task' } | { do: 'back' }

export interface Key { key: string; code: string; mod: boolean; alt: boolean; composing: boolean }

/** 글쇠가 할 일. 조합하는 중이면 듣지 않는다. 한글 자판이어도 e.code로 본다. null이면 브라우저에 맡긴다 */
export function keyAct(k: Key, zone: Zone, o: { index: number; query: string }): Act | null {
  if (k.key === 'Escape') return k.composing ? null : { do: 'back' }
  if (k.alt || k.composing) {
    // 목록에서 한글을 치기 시작하면 찾기 칸으로 옮긴다
    return zone === 'list' && !k.mod && !k.alt && k.key === 'Process' ? { do: 'type' } : null
  }
  if (k.mod) {
    const nth = /^(?:Digit|Numpad)([1-9])$/.exec(k.code)?.[1]
    if (nth) return { do: 'copy', plain: false, nth: Number(nth) }
    if (k.code === 'KeyP') return { do: 'pin' }
    if (k.code === 'KeyN') return { do: 'record' }
    if (k.code === 'KeyT') return { do: 'task' }
    return k.key === 'Enter' ? { do: 'copy', plain: true } : null
  }
  if (k.key === 'Enter') return { do: 'copy', plain: false }
  if (k.key === 'ArrowDown') return { do: 'move', by: 1 }
  if (k.key === 'ArrowUp') return zone === 'find' ? null : o.index <= 0 ? { do: 'find' } : { do: 'move', by: -1 }
  if (k.key === 'Delete') return zone === 'list' || !o.query ? { do: 'delete' } : null
  if (zone === 'find') return null
  if (k.key === 'Home' || k.key === 'End') return { do: 'edge', to: k.key === 'Home' ? 'first' : 'last' }
  if (k.key === ' ') return { do: 'select' }
  return k.key === 'Backspace' || k.key === 'Process' || [...k.key].length === 1 ? { do: 'type' } : null
}
