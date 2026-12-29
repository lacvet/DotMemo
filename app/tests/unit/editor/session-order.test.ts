// @vitest-environment happy-dom
/** 저장하는 짧은 순간에 다른 곳의 글이 끼어드는 차례를 하나씩 만들어 본다. 시간에 기대지 않고 호출의 차례만 정한다. */
import { on } from './harness'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { flushAll, openSession, type Session, type Surface } from '../../../src/renderer/src/features/editor/session'
import { queryClient } from '../../../src/renderer/src/lib/queries'
import type { Entry } from '../../../src/shared/types'

/** 메인 흉내. 호출 하나는 끼어들 수 없고, 호출과 호출 사이에는 무엇이든 끼어들 수 있다 */
interface Row { id: string; title: string; content: string }
let rows: Map<string, Row>
let versions: string[]
let count: number
/** n번째 호출을 처리한 직후, 답이 화면에 닿기 전에 부른다 */
let between: (n: number) => void
let seq = 0
let id = ''
const open: Session[] = []

const db = (): string | null => rows.get(id)?.content ?? null
const entry = (x: string): Entry | null => (rows.has(x) ? ({ ...rows.get(x)!, tags: [], projectId: null, entryDate: '2026-12-23' } as unknown as Entry) : null)
const main = <A extends unknown[], R>(fn: (...a: A) => R) => async (...a: A): Promise<R> => {
  await Promise.resolve()
  let r: R
  try {
    r = fn(...a)
  } finally {
    between(++count)
  }
  return r
}
const external = (line = '남의 줄'): void => void (rows.get(id)!.content += `\n${line}`)

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-23T09:00:00Z') })
  id = `o${++seq}`
  rows = new Map([[id, { id, title: '회의', content: '처음' }]])
  versions = []
  count = 0
  between = () => {}
  on('entries', 'get', main((x: string) => entry(x)))
  on('entries', 'update', main((x: string, p: { content: string }) => {
    if (!rows.has(x)) throw new Error('기록을 찾을 수 없습니다.')
    rows.get(x)!.content = p.content
    return entry(x)
  }))
  on('entries', 'saveContent', main((x: string, base: string, content: string) => {
    const r = rows.get(x)
    if (!r) return { state: 'gone' }
    if (r.content !== base && r.content !== content) return { state: 'conflict', content: r.content }
    if (r.content !== content) versions.push(r.content)
    r.content = content
    return { state: 'saved', entry: entry(x) }
  }))
  on('entries', 'create', main((d: { title: string; content: string }) => {
    const made = { id: `new${rows.size}`, title: d.title, content: d.content }
    rows.set(made.id, made)
    return entry(made.id)
  }))
  on('projects', 'list', main(() => []))
  on('snapshots', 'lastAt', main(() => null))
  on('snapshots', 'create', main((x: string) => void versions.push(rows.get(x)!.content)))
  on('snapshots', 'keep', main((_x: string, content: string) => void versions.push(content)))
  on('drafts', 'save', main(() => {}))
  on('drafts', 'clear', main(() => {}))
})
afterEach(async () => {
  between = () => {}
  for (const s of open.splice(0)) {
    if (s.store.getState().status === 'conflict') await s.resolve('mine').catch(() => {})
    s.detach()
  }
  await vi.runAllTimersAsync()
  queryClient.clear()
  vi.useRealTimers()
})
function start(): { s: Session; add: (line: string) => void; text: () => string } {
  queryClient.setQueryData(['entry', id], entry(id))
  const s = openSession(id, db()!)
  let text = s.content
  const surface: Surface = { read: () => text, write: (t) => void (text = t), composing: () => false }
  s.attach(surface)
  open.push(s)
  return { s, text: () => text, add: (line) => { text += `\n${line}`; s.changed() } }
}
/** 두 글이 어디에도 없으면 잃은 것이다 */
function nothingLost(s: Session, text: string, lines: string[]): void {
  const { status, theirs } = s.store.getState()
  const seen = [db() ?? '', ...versions, ...(status === 'conflict' ? [text, theirs ?? ''] : [])]
  for (const l of lines) expect(seen.some((x) => x.split('\n').includes(l)), `‘${l}’이 사라졌다: ${JSON.stringify({ status, seen })}`).toBe(true)
  if (status !== 'conflict') {
    expect(text).toBe(db())
    // 충돌이 없었다면 두 글이 모두 본문에 있어야 한다
    for (const l of lines) expect(db()!.split('\n')).toContain(l)
  }
}

describe('저장하는 동안 끼어든 글', () => {
  test.each([0, 1, 2, 3, 4])('%i번째 호출 뒤에 다른 곳에서 고쳐도 두 글이 모두 남는다', async (at) => {
    const { s, add, text } = start()
    add('내 줄')
    let done = false
    const cut = (): void => { if (!done) { done = true; external() } }
    if (at === 0) cut()
    between = (n) => { if (n === at) cut() }
    await s.save().catch(() => {})
    between = () => {}
    if (!done) cut()
    s.incoming(db()!)
    await vi.advanceTimersByTimeAsync(0)
    nothingLost(s, text(), ['내 줄', '남의 줄'])
  })
  test('저장을 시작한 직후에 바깥 글이 화면에 닿아도 충돌로 본다', async () => {
    const { s, add, text } = start()
    external()
    add('내 줄')
    const saving = s.save().catch(() => {})
    s.incoming(db()!)
    await saving
    await vi.advanceTimersByTimeAsync(0)
    expect(s.store.getState()).toMatchObject({ status: 'conflict', theirs: '처음\n남의 줄' })
    nothingLost(s, text(), ['내 줄', '남의 줄'])
    // 이어서 고친 글이 바깥 글을 덮지 않는다
    add('더 쓴 줄')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(db()).toBe('처음\n남의 줄')
  })
  test('늦게 닿은 예전 본문이 더 새로운 글을 되돌리지 않는다', async () => {
    const { s, add, text } = start()
    add('하나')
    await s.save()
    const old = db()!
    add('둘')
    await s.save()
    // 첫 저장 뒤에 읽은 본문이 둘째 저장보다 늦게 화면에 닿았다
    s.incoming(old)
    await vi.advanceTimersByTimeAsync(0)
    expect(text()).toBe('처음\n하나\n둘')
    expect(db()).toBe(text())
  })
})

describe('편집하던 기록이 없어졌을 때', () => {
  const revived = (): Row[] => [...rows.values()].filter((r) => r.title === '회의 (되살린 글)')
  test('쓴 글을 새 기록으로 남긴다. 이어서 쓴 글도 그 기록에 남는다', async () => {
    const { s, add } = start()
    add('잃으면 안 되는 줄')
    rows.delete(id)
    await s.save()
    expect(revived().map((r) => r.content)).toEqual(['처음\n잃으면 안 되는 줄'])
    add('이어 쓴 줄')
    await flushAll()
    expect(revived().map((r) => r.content)).toEqual(['처음\n잃으면 안 되는 줄\n이어 쓴 줄'])
  })
  test('화면이 먼저 닫혀도 남는다', async () => {
    const { s, add } = start()
    add('닫기 직전')
    rows.delete(id)
    queryClient.setQueryData(['entry', id], null)
    s.detach()
    await vi.runAllTimersAsync()
    expect(revived().map((r) => r.content)).toEqual(['처음\n닫기 직전'])
    await flushAll()
  })
  test('충돌을 고르기 전에 없어져도 남는다', async () => {
    const { s, add } = start()
    add('내 줄')
    external()
    await s.save().catch(() => {})
    expect(s.store.getState().status).toBe('conflict')
    rows.delete(id)
    s.detach()
    await vi.runAllTimersAsync()
    expect(revived().map((r) => r.content)).toEqual(['처음\n내 줄'])
    await flushAll()
  })
  test('저장하는 동안 더 쓰고 바로 닫아도 더 쓴 글이 남는다', async () => {
    const { s, add } = start()
    add('하나')
    between = (n) => { if (n === 1) { add('둘'); s.detach() } }
    void s.save()
    await vi.runAllTimersAsync()
    expect(db()).toBe('처음\n하나\n둘')
  })
  test('고친 것이 없으면 조용히 닫는다', async () => {
    const { s } = start()
    rows.delete(id)
    s.detach()
    await flushAll()
    expect(rows.size).toBe(0)
  })
})

describe('고르지 않은 글', () => {
  test('다른 쪽을 고를 때 내 글을 본문에 잠깐이라도 쓰지 않는다', async () => {
    const { s, add, text } = start()
    add('내 줄')
    external()
    await s.save().catch(() => {})
    const theirs = db()
    const seen: (string | null)[] = []
    between = () => void seen.push(db())
    await s.resolve('theirs')
    expect(new Set(seen)).toEqual(new Set([theirs]))
    expect(versions).toContain('처음\n내 줄')
    expect(text()).toBe(theirs)
  })
  test('고르는 동안 더 쓴 글도 버전에 남는다', async () => {
    const { s, add } = start()
    add('내 줄')
    external()
    await s.save().catch(() => {})
    let once = true
    between = () => { if (once) { once = false; add('고르는 동안 쓴 줄') } }
    await s.resolve('theirs')
    expect(versions.some((v) => v.includes('고르는 동안 쓴 줄'))).toBe(true)
  })
  test('내 글을 고르는 동안 또 바뀌면 다시 묻는다', async () => {
    const { s, add, text } = start()
    add('내 줄')
    external('남의 줄 1')
    await s.save().catch(() => {})
    external('남의 줄 2')
    await s.resolve('mine').catch(() => {})
    nothingLost(s, text(), ['내 줄', '남의 줄 1', '남의 줄 2'])
  })
})

/** 정해진 씨앗으로 쓰기, 바깥 수정, 알림, 저장을 마구 섞는다. 어떤 차례로도 줄이 사라지지 않고, 끝나면 화면과 본문이 같다 */
test.each(Array.from({ length: 200 }, (_, i) => i + 1))('마구 섞은 차례 %i', async (seed) => {
  let x = seed * 2654435761
  const rnd = (n: number): number => {
    x = (Math.imul(x ^ (x >>> 15), 2246822519) + 0x9e3779b9) >>> 0
    return x % n
  }
  const { s, add, text } = start()
  const lines: string[] = []
  const late: string[] = []
  const line = (who: string): string => { const l = `${who} ${lines.length}`; lines.push(l); return l }
  let cuts = 6
  between = () => { if (cuts > 0 && !rnd(4)) { cuts--; external(line('남')); late.push(db()!) } }
  for (let i = 0; i < 40; i++) {
    const k = rnd(7)
    if (k < 2) add(line('나'))
    else if (k === 2) void s.save().catch(() => {})
    else if (k === 3) { external(line('남')); late.push(db()!) }
    else if (k === 4 && late.length) s.incoming(late.shift()!)
    else if (k === 5) await Promise.resolve()
    else await vi.advanceTimersByTimeAsync(rnd(900))
    if (s.store.getState().status === 'conflict' && !rnd(3)) await s.resolve(rnd(2) ? 'mine' : 'theirs').catch(() => {})
  }
  between = () => {}
  for (const l of late) s.incoming(l)
  await vi.advanceTimersByTimeAsync(0)
  s.incoming(db()!)
  for (let i = 0; i < 5 && s.store.getState().status !== 'saved'; i++) {
    if (s.store.getState().status === 'conflict') await s.resolve('mine').catch(() => {})
    await vi.advanceTimersByTimeAsync(20_000)
  }
  expect(s.store.getState().status).toBe('saved')
  expect(text()).toBe(db())
  const all = [db()!, ...versions].join('\n').split('\n')
  for (const l of lines) expect(all, `‘${l}’이 사라졌다`).toContain(l)
})
