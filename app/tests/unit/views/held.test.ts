/** 끝낸 할 일을 잠깐 제자리에 두는 계산 */
import { describe, expect, it } from 'vitest'
import { keepPlace } from '../../../src/renderer/src/features/views/model/held'
import type { ListTask } from '../../../src/renderer/src/features/views/model/task-order'

const t = (id: string, more: Partial<ListTask> = {}): ListTask => ({ id, entryId: 'e', line: 0, text: id, dueDate: null, entryTitle: '', projectId: null, isDone: false, doneOn: null, saved: null, ...more })
const names = (list: readonly ListTask[]): string => list.map((x) => (x.ending ? `(${x.id})` : x.id)).join(' ')
const held = (...ids: string[]): Map<string, ListTask> => new Map(ids.map((id) => [id, t(id, { ending: true })]))
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((x) => t(x)) as [ListTask, ListTask, ListTask, ListTask]

describe('끝낸 할 일의 자리', () => {
  it('붙들어 둔 것이 없으면 받은 목록을 그대로 준다', () => {
    const next = [a, b]
    expect(keepPlace([a, b, c], next, new Map())).toBe(next)
  })
  it('목록에서 빠진 줄을 앞에 있던 줄 뒤에 둔다', () => {
    expect(names(keepPlace([a, b, c], [a, c], held('b')))).toBe('a (b) c')
    expect(names(keepPlace([a, b, c], [b, c], held('a')))).toBe('(a) b c')
    expect(names(keepPlace([a, b, c], [], held('a', 'b', 'c')))).toBe('(a) (b) (c)')
  })
  it('이어 붙은 줄을 함께 끝내도 차례를 지킨다', () => {
    expect(names(keepPlace([a, b, c, d], [a, d], held('b', 'c')))).toBe('a (b) (c) d')
  })
  it('목록에 남아 있으면 끝난 것으로 바뀐 줄을 그 자리에서 바꿔 놓는다', () => {
    expect(names(keepPlace([a, b, c], [a, t('b', { isDone: true }), c], held('b')))).toBe('a (b) c')
  })
  it('그 사이 새로 생긴 줄은 그대로 둔다', () => {
    expect(names(keepPlace([a, b], [a, d], held('b')))).toBe('a (b) d')
  })
})
