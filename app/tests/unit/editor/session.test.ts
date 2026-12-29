// @vitest-environment happy-dom
import { calls, on } from './harness'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { flushAll, IDLE_MS, MAX_MS, openSession, type Session, type Surface } from '../../../src/renderer/src/features/editor/session'
import type { Entry } from '../../../src/shared/types'

let db: string | null
let versions: string[]
let drafts: string | null
let fail: Error | null
let delay = 0
let seq = 0
let id = ''
const open: Session[] = []
const wait = (): Promise<void> => (delay ? new Promise((f) => setTimeout(f, delay)) : Promise.resolve())
const entry = (): Entry | null => (db === null ? null : ({ id, title: '제목', content: db, tags: [] } as unknown as Entry))

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-22T09:00:00Z') })
  id = `s${++seq}`
  db = '처음'
  versions = []
  drafts = null
  fail = null
  delay = 0
  on('entries', 'get', async () => entry())
  on('entries', 'saveContent', async (_id: never, base: string, content: string) => {
    await wait()
    if (fail) throw fail
    if (db === null) return { state: 'gone' }
    if (db !== base && db !== content) return { state: 'conflict', content: db }
    db = content
    return { state: 'saved', entry: entry() }
  })
  on('entries', 'create', async (d: { title: string; content: string }) => ({ ...entry(), ...d, id: 'made' }))
  on('snapshots', 'keep', async (_id: never, content: string) => void versions.push(content))
  on('drafts', 'save', async (_id: never, _t: never, c: never) => void (drafts = c))
  on('drafts', 'clear', async () => void (drafts = null))
})
afterEach(async () => {
  // 등록부는 모듈 전역이라 남은 세션을 비운다
  fail = null
  for (const s of open.splice(0)) {
    if (s.store.getState().status === 'conflict') await s.resolve('mine')
    s.detach()
  }
  await vi.runAllTimersAsync()
  vi.useRealTimers()
})
function start(): { s: Session; edit: (t: string) => void; text: () => string; composing: (on: boolean) => void } {
  const s = openSession(id, db!)
  let text = s.content
  let comp = false
  const surface: Surface = { read: () => text, write: (t) => void (text = t), composing: () => comp }
  s.attach(surface)
  open.push(s)
  return {
    s,
    edit: (t) => {
      text = t
      s.changed()
    },
    text: () => text,
    composing: (v) => {
      comp = v
      if (!v) s.composed()
    }
  }
}
const updates = (): number => calls['entries']!['saveContent']!.mock.calls.length

describe('저장', () => {
  test('초안도 남기지 못하면 그렇다고 알리고, 다시 남기면 거둔다', async () => {
    const { edit, s } = start()
    fail = new Error('디스크가 가득 찼습니다')
    let full = true
    on('drafts', 'save', async (_id: never, _t: never, c: never) => { if (full) throw fail; drafts = c })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    edit('내 글')
    await vi.advanceTimersByTimeAsync(1000)
    expect(s.store.getState()).toMatchObject({ status: 'error', draftFailed: true })
    full = false
    edit('내 글 더')
    await vi.advanceTimersByTimeAsync(3000)
    expect(drafts).toBe('내 글 더')
    expect(s.store.getState()).toMatchObject({ status: 'error', draftFailed: false })
    vi.mocked(console.error).mockRestore()
  })
  test('입력이 멈추면 한 번 저장하고, 메인을 한 번만 부른다', async () => {
    const { edit, s } = start()
    edit('가')
    await vi.advanceTimersByTimeAsync(IDLE_MS - 100)
    edit('가나')
    await vi.advanceTimersByTimeAsync(IDLE_MS - 100)
    expect(updates()).toBe(0)
    await vi.advanceTimersByTimeAsync(200)
    expect(calls['entries']!['saveContent']!.mock.calls).toEqual([[id, '처음', '가나']])
    expect(calls['entries']!['get']!.mock.calls).toEqual([])
    expect(s.store.getState().status).toBe('saved')
  })
  test('쉬지 않고 써도 최대 간격마다 저장한다', async () => {
    const { edit } = start()
    for (let t = 0; t < MAX_MS + 500; t += 200) {
      edit(`글 ${t}`)
      await vi.advanceTimersByTimeAsync(200)
    }
    expect(updates()).toBeGreaterThanOrEqual(1)
  })
  test('불러온 것과 같으면 저장하지 않는다', async () => {
    const { edit } = start()
    edit('가')
    edit('처음')
    await vi.advanceTimersByTimeAsync(5000)
    await flushAll()
    expect(updates()).toBe(0)
    expect(versions).toEqual([])
  })
  test('저장하는 동안 더 쓴 글도 저장된다', async () => {
    const { edit, s } = start()
    delay = 300
    edit('하나')
    const first = s.save()
    await vi.advanceTimersByTimeAsync(100)
    edit('하나 둘')
    await vi.advanceTimersByTimeAsync(300)
    await first
    expect(db).toBe('하나')
    expect(s.store.getState().status).toBe('dirty')
    await vi.advanceTimersByTimeAsync(2000)
    expect(db).toBe('하나 둘')
    expect(s.store.getState().status).toBe('saved')
  })
  test('flushAll은 지금까지 쓴 글을 모두 저장한다', async () => {
    const { edit, s } = start()
    delay = 300
    edit('하나')
    void s.save()
    await vi.advanceTimersByTimeAsync(100)
    edit('하나 둘')
    const done = flushAll()
    await vi.advanceTimersByTimeAsync(1000)
    await done
    expect(db).toBe('하나 둘')
  })
  test('화면을 닫으면 바로 저장한다. 곧바로 다시 열면 이어받는다', async () => {
    const a = start()
    delay = 300
    a.edit('닫기 직전')
    a.s.detach()
    const b = start()
    expect(b.text()).toBe('닫기 직전')
    await vi.advanceTimersByTimeAsync(400)
    expect(db).toBe('닫기 직전')
    b.edit('다시 연 뒤')
    await vi.advanceTimersByTimeAsync(IDLE_MS + 400)
    expect(db).toBe('다시 연 뒤')
  })
})

describe('실패', () => {
  test('알리고, 초안을 남기고, flushAll은 거절한다. 다시 저장하면 초안을 지운다', async () => {
    const { edit, s, text } = start()
    fail = new Error('디스크 오류')
    edit('잃으면 안 되는 글')
    await vi.advanceTimersByTimeAsync(IDLE_MS + 50)
    expect(s.store.getState()).toMatchObject({ status: 'error', error: '디스크 오류' })
    expect(drafts).toBe('잃으면 안 되는 글')
    await expect(flushAll()).rejects.toThrow('디스크 오류')
    expect(text()).toBe('잃으면 안 되는 글')
    fail = null
    await s.save()
    expect(db).toBe('잃으면 안 되는 글')
    expect(drafts).toBeNull()
    expect(s.store.getState().status).toBe('saved')
  })
  test('잠시 뒤 스스로 다시 시도한다', async () => {
    const { edit } = start()
    fail = new Error('잠금')
    edit('글')
    await vi.advanceTimersByTimeAsync(IDLE_MS + 50)
    fail = null
    await vi.advanceTimersByTimeAsync(10_500)
    expect(db).toBe('글')
  })
  test('닫을 때 실패한 본문은 다시 열면 나타난다', async () => {
    const a = start()
    fail = new Error('오류')
    a.edit('살아남을 글')
    a.s.detach()
    await vi.advanceTimersByTimeAsync(10)
    const b = start()
    expect(b.text()).toBe('살아남을 글')
    expect(b.s.isDirty).toBe(true)
    fail = null
    await b.s.save()
    expect(db).toBe('살아남을 글')
  })
  test('저장하는 동안 더 쓰고 바로 닫아도 더 쓴 글이 남는다', async () => {
    const { edit, s } = start()
    delay = 300
    edit('하나')
    void s.save()
    await vi.advanceTimersByTimeAsync(100)
    edit('하나 둘')
    s.detach()
    await vi.advanceTimersByTimeAsync(1000)
    expect(db).toBe('하나 둘')
  })
  test('초안은 입력 중에도 남는다', async () => {
    const { edit } = start()
    delay = 60_000
    edit('가')
    await vi.advanceTimersByTimeAsync(2100)
    expect(drafts).toBe('가')
    delay = 0
    await vi.advanceTimersByTimeAsync(60_000)
  })
})

describe('밖에서 바뀐 본문', () => {
  test('편집이 없으면 반영하고, 저장하지 않는다', async () => {
    const { s, text } = start()
    db = '복원됨'
    s.incoming(db)
    expect(text()).toBe('복원됨')
    await flushAll()
    expect(updates()).toBe(0)
  })
  test('내가 저장한 본문이 되돌아와도 화면을 바꾸지 않는다', async () => {
    const { edit, s, text } = start()
    delay = 200
    edit('하나')
    const p = s.save()
    await vi.advanceTimersByTimeAsync(50)
    edit('하나 둘')
    s.incoming('하나')
    expect(text()).toBe('하나 둘')
    expect(s.store.getState().status).not.toBe('conflict')
    await vi.advanceTimersByTimeAsync(2000)
    await p
    expect(db).toBe('하나 둘')
  })
  test('편집이 있으면 충돌을 알리고 덮어쓰지 않는다', async () => {
    const { edit, s } = start()
    edit('내 글')
    db = '남의 글'
    await expect(s.save()).rejects.toThrow('충돌')
    expect(s.store.getState()).toMatchObject({ status: 'conflict', theirs: '남의 글' })
    expect(db).toBe('남의 글')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(db).toBe('남의 글')
    expect(drafts).toBe('내 글')
    await expect(flushAll()).rejects.toThrow('충돌')
  })
  test('내 편집 저장: 남의 글은 버전으로', async () => {
    const { edit, s } = start()
    edit('내 글')
    db = '남의 글'
    s.incoming(db)
    expect(s.store.getState().status).toBe('conflict')
    await s.resolve('mine')
    expect(db).toBe('내 글')
    expect(versions).toContain('남의 글')
    expect(s.store.getState().status).toBe('saved')
  })
  test('바뀐 본문 불러오기: 내 글은 버전으로', async () => {
    const { edit, s, text } = start()
    edit('내 글')
    db = '남의 글'
    s.incoming(db)
    await s.resolve('theirs')
    expect(db).toBe('남의 글')
    expect(text()).toBe('남의 글')
    expect(versions).toContain('내 글')
    expect(drafts).toBeNull()
    await flushAll()
  })
  test('조합 중에는 반영을 미룬다', () => {
    const { s, text, composing } = start()
    composing(true)
    db = '밖'
    s.incoming(db)
    expect(text()).toBe('처음')
    composing(false)
    expect(text()).toBe('밖')
  })
})
