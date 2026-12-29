import { describe, expect, it, vi } from 'vitest'
import { Quitting } from '../../../src/main/platform/quitting'

const turn = (): Promise<void> => new Promise((r) => setImmediate(r))
function make() {
  const save = Promise.withResolvers<boolean>()
  const done = Promise.withResolvers<void>()
  const seen: string[] = []
  const q: Quitting<string> = new Quitting<string>({
    save: vi.fn(() => save.promise), finish: vi.fn(() => done.promise),
    quit: () => void seen.push(`quit ${q.begin()}`), late: (x, over) => void seen.push(`late ${x} ${over}`), stayed: () => void seen.push('stayed'),
    failed: (e) => void seen.push(`failed ${(e as Error).message}`)
  })
  return { q, save, done, seen }
}
describe('끝내는 차례', () => {
  it('저장하고 마무리한 뒤에 끝난다. 그 전에는 여러 번 눌러도 한 번만 한다', async () => {
    const { q, save, done, seen } = make()
    expect([q.on, q.begin(), q.begin(), q.on]).toEqual([false, false, false, true])
    save.resolve(true)
    await turn()
    expect(seen).toEqual([])
    done.resolve()
    await turn()
    await turn()
    expect(seen).toEqual(['quit true'])
  })
  it('기다릴 것이 없어도 before-quit에서 나간 뒤에 끝낸다', async () => {
    const { q, save, done, seen } = make()
    save.resolve(true)
    done.resolve()
    q.begin()
    // Electron은 before-quit에서 나가기 전에 밀린 약속(microtask)을 모두 처리한다
    for (let i = 0; i < 50; i++) await Promise.resolve()
    expect([q.on, seen]).toEqual([true, []])
    await turn()
    expect(seen).toEqual(['quit true'])
  })
  it('끝내는 동안 온 것은 마지막 것을 다시 켜서 한다', async () => {
    const { q, save, done, seen } = make()
    expect(q.hold('먼저')).toBe(false)
    q.begin()
    expect(q.hold('저장하는 동안')).toBe(true)
    save.resolve(true)
    await turn()
    expect(q.hold('마무리하는 동안')).toBe(true)
    done.resolve()
    await turn()
    await turn()
    expect(seen).toEqual(['late 마무리하는 동안 true', 'quit true'])
  })
  it('묻는 사이에 데이터 폴더를 옮겼으면 돌아가기를 골라도 끝난다', async () => {
    const { q, save, done, seen } = make()
    q.begin()
    void q.finish()
    save.resolve(false)
    await turn()
    expect([q.on, seen]).toEqual([true, []])
    done.resolve()
    await turn()
    await turn()
    expect(seen).toEqual(['quit true'])
  })
  it('돌아가기를 고르면 그사이에 온 것을 그대로 켜고, 다시 끝낼 수 있다', async () => {
    const { q, save, seen } = make()
    q.begin()
    q.hold('캡처')
    save.resolve(false)
    await turn()
    expect(seen).toEqual(['late 캡처 false', 'stayed'])
    expect([q.on, q.begin(), q.on]).toEqual([false, false, true])
  })
  it('저장하다가 예외가 나면 알리고 돌아가며, 다시 끄면 끝난다', async () => {
    const save = vi.fn<() => Promise<boolean>>().mockRejectedValueOnce(new Error('창이 사라졌다')).mockResolvedValue(true)
    const seen: string[] = []
    const q: Quitting<string> = new Quitting<string>({
      save, finish: async () => {}, quit: () => void seen.push(`quit ${q.begin()}`), late: (x, over) => void seen.push(`late ${x} ${over}`),
      stayed: () => void seen.push('stayed'), failed: (e) => void seen.push(`failed ${(e as Error).message}`)
    })
    q.begin()
    q.hold('캡처')
    await turn()
    expect([q.on, seen]).toEqual([false, ['failed 창이 사라졌다', 'late 캡처 false', 'stayed']])
    expect(q.begin()).toBe(false)
    await turn()
    await turn()
    expect([save.mock.calls.length, seen.at(-1)]).toEqual([2, 'quit true'])
  })
})
