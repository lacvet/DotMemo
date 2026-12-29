/** 목록 창의 계산: 날짜 묶음, 처음 고를 줄, 글쇠 */
import { describe, expect, it } from 'vitest'
import { current, groups, type Key, keyAct, numbers } from '../../../../src/renderer/src/features/tools/clips/list/model'
import type { ClipRow } from '../../../../src/shared/tools/clips'

const NOON = new Date(2026, 11, 26, 12).getTime()
const DAY = 86_400_000
const row = (id: string, more: Partial<ClipRow> = {}): ClipRow => ({ id, at: NOON, kind: 'text', head: id, length: 1, ...more })
const rows = [
  row('pin', { pinned: true, at: NOON - 3 * DAY }), row('a'), row('h', { kind: 'hidden' }), row('b', { at: NOON - DAY }), row('c', { at: NOON - 2 * DAY })
]

describe('목록 창의 계산', () => {
  it('고정, 오늘, 어제, 날짜로 묶는다', () => {
    expect(groups(rows, NOON).map((g) => [g.label, g.rows.map((r) => r.id)])).toEqual([
      ['고정', ['pin']], ['오늘', ['a', 'h']], ['어제', ['b']], ['12월 24일 (목)', ['c']]
    ])
  })
  it('번호는 숨긴 줄을 빼고 아홉까지다', () => {
    expect([...numbers(rows)]).toEqual([['pin', 1], ['a', 2], ['b', 3], ['c', 4]])
    expect(numbers(Array.from({ length: 12 }, (_, i) => row(String(i)))).size).toBe(9)
  })
  it('처음 고른 줄은 방금 복사한 것이고, 없어지면 그 자리의 줄이다', () => {
    expect(current(rows, null, 0)!.id).toBe('a')
    expect(current([rows[0]!], null, 0)!.id).toBe('pin')
    expect(current(rows, 'b', 0)!.id).toBe('b')
    expect(current(rows, 'gone', 2)!.id).toBe('h')
    expect(current(rows, 'gone', 99)!.id).toBe('c')
    expect(current([], 'gone', 1)).toBeUndefined()
  })
  it('찾기 칸에서 띄어쓰기와 글자는 그대로 적고, 목록에서는 고르거나 찾기 칸으로 간다', () => {
    const key = (k: string, more: Partial<Key> = {}): Key => ({ key: k, code: '', mod: false, alt: false, composing: false, ...more })
    const o = { index: 2, query: '' }
    expect(keyAct(key(' '), 'find', o)).toBeNull()
    expect(keyAct(key(' '), 'list', o)).toEqual({ do: 'select' })
    expect(keyAct(key('ㅎ'), 'list', o)).toEqual({ do: 'type' })
    expect(keyAct(key('Process', { composing: true }), 'list', o)).toEqual({ do: 'type' })
    expect(keyAct(key('Enter', { composing: true }), 'find', o)).toBeNull()
    expect(keyAct(key('ArrowUp'), 'find', o)).toBeNull()
    expect(keyAct(key('ArrowUp'), 'list', { index: 0, query: '' })).toEqual({ do: 'find' })
    expect(keyAct(key('Delete'), 'find', { index: 0, query: '단가' })).toBeNull()
    expect(keyAct(key('Delete'), 'find', o)).toEqual({ do: 'delete' })
    expect(keyAct(key('Enter', { mod: true }), 'find', o)).toEqual({ do: 'copy', plain: true })
    expect(keyAct(key('ㄷ', { mod: true, code: 'KeyP' }), 'list', o)).toEqual({ do: 'pin' })
    expect(keyAct(key('3', { mod: true, code: 'Digit3' }), 'find', o)).toEqual({ do: 'copy', plain: false, nth: 3 })
    expect(keyAct(key('a', { mod: true, code: 'KeyA' }), 'find', o)).toBeNull()
  })
})
