import { describe, expect, it } from 'vitest'
import { common, compare, join, mergeFields, mergeText } from '../../../src/main/services/sync/merge'

describe('버전', () => {
  it('앞뒤 관계와 갈라진 지점을 구분한다', () => {
    expect(compare({ a: 1 }, { a: 1 })).toBe('same')
    expect(compare({ a: 1 }, { a: 1, b: 1 })).toBe('older')
    expect(compare({ a: 2, b: 1 }, { a: 1, b: 1 })).toBe('newer')
    expect(compare({ a: 2 }, { a: 1, b: 1 })).toBe('apart')
    expect(join({ a: 2 }, { a: 1, b: 1 })).toEqual({ a: 2, b: 1 })
    expect(common({ a: 2 }, { a: 1, b: 1 })).toEqual({ a: 1 })
  })
})

describe('본문 합치기', () => {
  it('서로 다른 곳의 수정을 모두 담는다', () => {
    expect(mergeText('가\n나\n다\n라', '가1\n나\n다\n라', '가\n나\n다\n라\n마')).toBe('가1\n나\n다\n라\n마')
    expect(mergeText('가\n나\n다', '가\n다', '가\n나\n다\n라')).toBe('가\n다\n라')
    expect(mergeText('가\r\n나\r\n', '가\r\n나2\r\n', '가0\r\n나\r\n')).toBe('가0\r\n나2\r\n')
  })
  it('같은 자리에 각자 쓴 줄을 모두 남긴다', () => {
    expect(mergeText('# 오늘\n\n', '# 오늘\n\n- 맥에서 쓴 일', '# 오늘\n\n- 회사에서 쓴 일')).toBe('# 오늘\n\n- 맥에서 쓴 일\n- 회사에서 쓴 일')
    expect(mergeText('- 가', '- 가\n- 나', '- 가\n- 다')).toBe('- 가\n- 나\n- 다')
  })
  it('같은 줄을 다르게 고치면 합치지 않는다', () => {
    expect(mergeText('가\n나\n다', '가\n나A\n다', '가\n나B\n다')).toBeNull()
    expect(mergeText('가\n나\n다', '가\n다', '가\n나B\n다')).toBeNull()
    expect(mergeText('가\n나', '가\n나A', '가\n나A')).toBe('가\n나A')
  })
  it('무작위 수정에서도 겹치지 않는 변경은 빠짐없이 들어간다', () => {
    let seed = 7
    const rand = (n: number): number => (seed = (seed * 1103515245 + 12345) % 2147483648) % n
    for (let round = 0; round < 3000; round++) {
      const size = 1 + rand(12)
      const base = Array.from({ length: size }, (_, i) => (rand(3) ? `줄${rand(4)}` : `고유${round}-${i}`))
      const edit = (tag: string): { lines: string[]; added: string[] } => {
        const lines = [...base]
        const added: string[] = []
        for (let k = rand(4); k > 0; k--) {
          const at = rand(lines.length + 1)
          const op = rand(3)
          if (op === 0 && lines.length) lines.splice(Math.min(at, lines.length - 1), 1)
          else {
            const x = `${tag}${round}-${k}`
            added.push(x)
            lines.splice(at, op === 1 ? 1 : 0, x)
          }
        }
        return { lines, added: added.filter((x) => lines.includes(x)) }
      }
      const [a, b] = [edit('A'), edit('B')]
      const [bt, at, bbt] = [base.join('\n'), a.lines.join('\n'), b.lines.join('\n')]
      // 한쪽만 고쳤으면 그쪽 그대로다
      expect(mergeText(bt, at, bt)).toBe(at)
      expect(mergeText(bt, bt, bbt)).toBe(bbt)
      const m = mergeText(bt, at, bbt)
      if (m === null) continue
      const out = m.split('\n')
      for (const x of [...a.added, ...b.added]) expect(out, JSON.stringify({ base, a: a.lines, b: b.lines, out })).toContain(x)
      // 양쪽이 모두 남긴 고유한 줄은 사라지지 않고 두 번 나오지도 않는다
      for (const x of base.filter((l) => l.startsWith('고유'))) {
        const kept = a.lines.includes(x) && b.lines.includes(x)
        expect(out.filter((l) => l === x).length, JSON.stringify({ base, a: a.lines, b: b.lines, out })).toBe(kept ? 1 : 0)
      }
    }
  })
  it('긴 문서도 금방 합친다', () => {
    const base = Array.from({ length: 20_000 }, (_, i) => `줄 ${i}`)
    const a = base.map((l, i) => (i % 100 === 0 ? `${l} A` : l))
    const b = base.map((l, i) => (i % 100 === 50 ? `${l} B` : l))
    const t = performance.now()
    const m = mergeText(base.join('\n'), a.join('\n'), b.join('\n'))!
    expect(performance.now() - t).toBeLessThan(1500)
    expect(m.match(/ A$/gm)).toHaveLength(200)
    expect(m.match(/ B$/gm)).toHaveLength(200)
  })
})

describe('속성 합치기', () => {
  it('각자 바꾼 항목을 모두 반영하고 겹치면 나중 것을 쓴다', () => {
    const base = { status: 'Active', title: '회의', tags: ['가', '나'], props: { p1: '1', p2: '2' } }
    expect(mergeFields(base, { status: 'Done', title: '회의', tags: ['가', '나', '다'], props: { p1: '9', p2: '2' } }, { status: 'Active', title: '주간 회의', tags: ['나', '라'], props: { p1: '1' } }))
      .toEqual({ status: 'Done', title: '주간 회의', tags: ['나', '다', '라'], props: { p1: '9' } })
    expect(mergeFields(base, { ...base, status: 'Hold' }, { ...base, status: 'Done' })['status']).toBe('Done')
  })
})
