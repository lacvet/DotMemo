/** 클립보드 모음의 파일. 모은 것은 지어낸 것이다 */
import { mkdtempSync, readdirSync, readFileSync, rmSync, truncateSync, appendFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClipStore } from '../../../../src/main/tools/clips/store'
import type { KeyGuard } from '../../../../src/main/tools/clips/vault'
import { CLIP_LIMITS, type NewClip, type Picture } from '../../../../src/shared/tools/clips'

/** full: 덧붙이기가 중간까지만 쓰고 실패한다. unread: 모은 것의 파일을 읽지 못한다. noWrite: 새 파일을 쓰지 못한다 */
const disk = vi.hoisted(() => ({ full: false, unread: false, noWrite: false }))
const fail = vi.hoisted(() => (code: string): never => { throw Object.assign(new Error(code), { code }) })
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const appendFile = async (file: string, data: Buffer, o?: object): Promise<void> => {
    if (!disk.full) return real.appendFile(file, data, o)
    await real.appendFile(file, data.subarray(0, 7), o)
    fail('ENOSPC')
  }
  const readFile = async (file: string, o?: object): Promise<unknown> => (disk.unread && String(file).endsWith('.clips') ? fail('EIO') : real.readFile(file, o as never))
  const writeFile = async (file: string, data: Buffer, o?: object): Promise<void> => (disk.noWrite ? fail('ENOSPC') : real.writeFile(file, data, o))
  return { ...real, appendFile, readFile, writeFile }
})

/** 운영체제의 암호 대신. 감싼 것이 원래 글과 달라 보이게 뒤집는다 */
const guard = (over: Partial<KeyGuard> = {}): KeyGuard => ({
  available: async () => true,
  wrap: async (plain) => Buffer.from([...Buffer.from(plain)].reverse()),
  unwrap: async (data) => ({ value: Buffer.from([...data].reverse()).toString(), rewrap: false }),
  ...over
})
let dir: string
let clock: number
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'clips-')), 'Clips')
  clock = new Date(2026, 11, 26, 9, 0).getTime()
})
afterEach(() => rmSync(join(dir, '..'), { recursive: true, force: true }))

const DAY = 86_400_000
const store = async (period: 'quit' | '1' | '7' | '30' = '7', over: Partial<KeyGuard> = {}): Promise<{ s: ClipStore; problem?: string }> => {
  const s = new ClipStore({ dir: () => dir, guard: guard(over), now: () => clock })
  const { problem } = await s.open(period)
  return { s, problem }
}
const text = (t: string): NewClip => ({ kind: 'text', text: t })
const picture = (seed: number, bytes = 16): Picture => ({ png: new Uint8Array(bytes).fill(seed), thumb: new Uint8Array([seed]), width: 4, height: 4 })
const texts = (s: ClipStore): string[] => s.list().map((c) => c.text)
const all = (): Buffer => Buffer.concat((existsSync(dir) ? readdirSync(dir) : []).map((f) => readFileSync(join(dir, f))))

describe('적고 읽기', () => {
  it('새것부터 읽고, 다시 열어도 같다. 파일에는 글이 그대로 보이지 않는다', async () => {
    const { s } = await store()
    await s.add(text('첫 번째 회의 글'))
    clock += 1000
    await s.add({ kind: 'table', text: 'a\tb', html: '<table><tr><td>a</td></tr></table>' })
    expect(texts(s)).toEqual(['a\tb', '첫 번째 회의 글'])
    const again = (await store()).s
    expect(again.list()).toEqual(s.list())
    for (const plain of ['회의 글', '<table>', 'a\tb']) expect(all().includes(Buffer.from(plain))).toBe(false)
    expect(readdirSync(dir).sort()).toEqual(['2026-12-26.clips', 'key'])
  })
  it('바로 앞의 것과 같으면 더하지 않고 시각만 새로 고친다', async () => {
    const { s } = await store()
    await s.add(text('가'))
    clock += DAY
    await s.add(text('가'))
    expect([s.list().length, s.list()[0]!.at]).toEqual([1, clock])
    expect(readdirSync(dir).sort()).toEqual(['2026-12-27.clips', 'key'])
    await s.add(text('나'))
    await s.add(text('가'))
    expect(texts(s)).toEqual(['가', '나', '가'])
  })
  it('그림은 따로 암호로 두고 읽는다. 같은 그림은 한 번만', async () => {
    const { s } = await store()
    const clip = await s.add({ kind: 'image', text: '' }, picture(7, 64))
    await s.add({ kind: 'image', text: '' }, picture(7, 64))
    expect(s.list()).toHaveLength(1)
    expect(readdirSync(dir)).toContain(`${clip!.id}.pic`)
    expect(all().includes(Buffer.alloc(32, 7))).toBe(false)
    const again = (await store()).s
    expect(await again.picture(clip!.id)).toMatchObject({ width: 4, height: 4, png: new Uint8Array(64).fill(7) })
  })
})

describe('망가진 파일과 열쇠', () => {
  it('쓰다가 꺼져 끝이 잘려도 앞의 것은 읽고, 그 뒤에 적은 것도 읽는다', async () => {
    const { s } = await store()
    await s.add(text('하나'))
    await s.add(text('둘'))
    const file = join(dir, '2026-12-26.clips')
    truncateSync(file, readFileSync(file).length - 5)
    const again = (await store()).s
    expect(texts(again)).toEqual(['하나'])
    await again.add(text('셋'))
    expect(texts((await store()).s)).toEqual(['셋', '하나'])
  })
  it('덧붙이다 실패한 파일은 다음에 통째로 다시 적어, 그 뒤의 것을 잃지 않는다', async () => {
    const { s } = await store()
    await s.add(text('하나'))
    disk.full = true
    await expect(s.add(text('둘'))).rejects.toThrow('ENOSPC')
    disk.full = false
    await s.add(text('셋'))
    await s.add(text('넷'))
    expect(texts((await store()).s)).toEqual(['넷', '셋', '둘', '하나'])
  })
  it('잠그면 읽은 것과 열쇠를 버려 그사이 적지 않고, 다시 열면 그대로 있다', async () => {
    const { s } = await store()
    await s.add(text('하나'))
    const key = readFileSync(join(dir, 'key'))
    expect(await s.close()).toBe(true)
    expect([s.list().length, await s.add(text('잠긴 동안'))]).toEqual([0, undefined])
    expect(readFileSync(join(dir, 'key'))).toEqual(key)
    await s.open('7')
    expect(texts(s)).toEqual(['하나'])
  })
  it('파일 없이 메모리에만 있는 것은 잠가도 버리지 않는다', async () => {
    const { s } = await store('quit')
    await s.add(text('하나'))
    expect([await s.close(), texts(s)]).toEqual([false, ['하나']])
  })
  it('깨진 파일은 건너뛴다', async () => {
    const { s } = await store()
    await s.add(text('하나'))
    writeFileSync(join(dir, '2026-12-25.clips'), '아무 글')
    appendFileSync(join(dir, '2026-12-26.clips'), Buffer.from([255, 255, 255, 255, 1]))
    expect(texts((await store()).s)).toEqual(['하나'])
    expect(existsSync(join(dir, '2026-12-25.clips'))).toBe(false)
  })
  it('열쇠를 못 쓰면 파일을 만들지 않고 메모리에만 둔다', async () => {
    const { s, problem } = await store('7', { available: async () => false })
    expect(problem).toBe('unavailable')
    await s.add(text('가'))
    await s.add({ kind: 'image', text: '' }, picture(1))
    expect([s.list().length, s.files, existsSync(dir)]).toEqual([2, false, false])
    expect(await s.picture(s.list()[0]!.id)).toBeDefined()
  })
  it('암호가 된다고 해 놓고 감싸지 못해도 파일을 만들지 않는다', async () => {
    const { s, problem } = await store('7', { wrap: async () => { throw new Error('denied') } })
    await s.add(text('가'))
    expect([problem, s.files, s.list().length, existsSync(dir)]).toEqual(['unavailable', false, 1, false])
  })
  it('옮기다가 꺼져 두 파일에 있는 것은 하나만 남긴다', async () => {
    const { s } = await store()
    const c = await s.add(text('가'))
    const day = join(dir, '2026-12-26.clips')
    const before = readFileSync(day)
    await s.pin(c!.id, true)
    writeFileSync(day, before)
    const again = (await store()).s
    expect(again.list()).toMatchObject([{ text: '가', pinned: true }])
    expect(readdirSync(dir).sort()).toEqual(['key', 'pins.clips'])
  })
  it('열쇠 파일이 없으면 남은 파일은 풀 수 없어 비우고 알린다', async () => {
    const { s } = await store()
    await s.add(text('옛것'))
    rmSync(join(dir, 'key'))
    const { s: next, problem } = await store()
    expect([problem, next.list(), next.files, readdirSync(dir)]).toEqual(['lost', [], true, ['key']])
  })
})

describe('열쇠를 풀지 못할 때', () => {
  /** 켜면 열쇠를 풀지 못한다 */
  let deny = false
  const flaky: Partial<KeyGuard> = {
    unwrap: async (data) => {
      if (deny) throw new Error('denied')
      return guard().unwrap(data)
    }
  }
  const snapshot = (): Record<string, string> => Object.fromEntries(readdirSync(dir).map((f) => [f, readFileSync(join(dir, f), 'base64')]))
  /** 고정한 글, 옛 글, 옛 그림을 적어 둔 폴더 */
  async function written(): Promise<Record<string, string>> {
    deny = false
    const { s } = await store('7', flaky)
    const pinned = await s.add(text('고정'))
    await s.pin(pinned!.id, true)
    clock += 1
    await s.add(text('옛 글'))
    clock += 1
    await s.add({ kind: 'image', text: '' }, picture(9))
    clock += 1
    return snapshot()
  }

  it('지우지 않고 이번에는 메모리에만 모은다. 기간이 지나도 있던 파일은 건드리지 않는다', async () => {
    const files = await written()
    deny = true
    const { s, problem } = await store('7', flaky)
    expect([problem, s.shut, s.files, texts(s)]).toEqual(['shut', true, false, []])
    await s.add(text('새 글'))
    await s.add({ kind: 'image', text: '' }, picture(2))
    expect(await s.picture(s.list()[0]!.id)).toBeDefined()
    clock += 40 * DAY
    await s.expire()
    expect([s.list(), snapshot()]).toEqual([[], files])
  })
  it('다시 시도해 열리면 그사이 메모리에 모은 것을 합친다', async () => {
    await written()
    deny = true
    const { s } = await store('7', flaky)
    await s.add(text('새 글'))
    clock += 1
    const image = await s.add({ kind: 'image', text: '' }, picture(2))
    expect([await s.retry(), s.shut]).toEqual([false, true])
    deny = false
    expect([await s.retry(), s.shut, s.files]).toEqual([true, false, true])
    expect(s.list().map((c) => c.text || c.kind)).toEqual(['image', '새 글', 'image', '옛 글', '고정'])
    expect((await s.picture(image!.id))?.png).toEqual(picture(2).png)
    const again = (await store('7', flaky)).s
    expect(again.list()).toEqual(s.list())
    expect((await again.picture(image!.id))?.png).toEqual(picture(2).png)
  })
  it('비우고 새로 시작은 있던 파일을 지우고, 그사이 모은 것은 새 열쇠로 적는다', async () => {
    const files = await written()
    deny = true
    const { s } = await store('7', flaky)
    await s.add(text('새 글'))
    await s.reset()
    expect([s.shut, s.files, texts(s)]).toEqual([false, true, ['새 글']])
    expect(snapshot()['key']).not.toBe(files['key'])
    expect(readdirSync(dir).sort()).toEqual(['2026-12-26.clips', 'key'])
    deny = false
    expect(texts((await store('7', flaky)).s)).toEqual(['새 글'])
  })
  it('길이가 틀린 열쇠와, 암호를 못 쓴다는 답도 지우지 않는다', async () => {
    const files = await written()
    for (const over of [{ unwrap: async () => ({ value: 'c2hvcnQ=', rewrap: false }) }, { available: async () => false }]) {
      const { s, problem } = await store('7', over)
      expect([problem, s.shut, snapshot()]).toEqual(['shut', true, files])
    }
  })
  /** 열지 못한 채 글 하나와 그림 하나를 모았다 */
  async function holding(): Promise<{ s: ClipStore; image: string; files: Record<string, string> }> {
    const files = await written()
    deny = true
    const { s } = await store('7', flaky)
    await s.add(text('새 글'))
    clock += 1
    const image = (await s.add({ kind: 'image', text: '' }, picture(2)))!.id
    deny = false
    return { s, image, files }
  }
  const names = (s: ClipStore): string[] => s.list().map((c) => c.text || c.kind)

  it('다시 시도가 읽다가 실패하면 모은 것을 그대로 두고, 다시 할 수 있다', async () => {
    const { s, image, files } = await holding()
    disk.unread = true
    // 읽지 못하면 열지 못한 것으로 둔다. 아무것도 적지 않는다
    expect(await s.retry()).toBe(false)
    disk.unread = false
    expect([s.shut, s.files, names(s), snapshot()]).toEqual([true, false, ['image', '새 글'], files])
    expect((await s.picture(image))?.png).toEqual(picture(2).png)
    expect([await s.retry(), names(s)]).toEqual([true, ['image', '새 글', 'image', '옛 글', '고정']])
  })
  it.each(['full', 'noWrite'] as const)('다시 시도가 적다가 실패해도(%s) 모은 것과 그림이 목록에 남고, 디스크가 나아지면 적는다', async (how) => {
    const { s, image } = await holding()
    disk[how] = true
    await expect(s.retry()).rejects.toThrow('ENOSPC')
    disk[how] = false
    expect(names(s)).toEqual(['image', '새 글', 'image', '옛 글', '고정'])
    expect((await s.picture(image))?.png).toEqual(picture(2).png)
    clock += 1
    await s.add(text('나은 뒤'))
    const again = (await store('7', flaky)).s
    expect(names(again)).toEqual(['나은 뒤', 'image', '새 글', 'image', '옛 글', '고정'])
    expect((await again.picture(image))?.png).toEqual(picture(2).png)
  })
  it('비우고 새로 시작이 적다가 실패해도 모은 것이 남는다', async () => {
    const { s, image } = await holding()
    disk.full = true
    await expect(s.reset()).rejects.toThrow('ENOSPC')
    disk.full = false
    expect(names(s)).toEqual(['image', '새 글'])
    expect((await s.picture(image))?.png).toEqual(picture(2).png)
  })
  it('열지 못한 채 기간을 앱을 끌 때까지로 바꾸면 파일을 지우고 열지 못했다는 표시도 지운다', async () => {
    await written()
    deny = true
    const { s } = await store('7', flaky)
    await s.add(text('새 글'))
    await s.setPeriod('quit')
    expect([s.shut, s.files, texts(s), readdirSync(dir)]).toEqual([false, false, ['새 글'], []])
  })
  it('다시 감싸기에 실패해도 읽는다', async () => {
    await written()
    const { s, problem } = await store('7', {
      unwrap: async (data) => ({ ...(await guard().unwrap(data)), rewrap: true }),
      wrap: async () => { throw new Error('denied') }
    })
    expect([problem, s.shut, texts(s).filter(Boolean)]).toEqual([undefined, false, ['옛 글', '고정']])
  })
})

describe('기간과 한도', () => {
  it('복사한 지 N일(N×24시간)이 지난 것은 열 때, 새로 적을 때, 시킬 때 지운다. 고정한 것은 남는다', async () => {
    const { s } = await store('1')
    const pinned = await s.add(text('고정'))
    await s.pin(pinned!.id, true, '인사')
    await s.add(text('아침'))
    clock += DAY - 3600_000
    await s.add(text('다음 날 아침 전'))
    expect(texts(s)).toEqual(['다음 날 아침 전', '아침', '고정'])
    clock += 3600_000
    await s.expire()
    expect(texts(s)).toHaveLength(3)
    clock += 1
    await s.expire()
    expect(texts(s)).toEqual(['다음 날 아침 전', '고정'])
    expect(readdirSync(dir).sort()).toEqual(['2026-12-27.clips', 'key', 'pins.clips'])
    clock += 30 * DAY
    expect(texts((await store('7')).s)).toEqual(['고정'])
  })
  it('기간을 줄이면 지날 것의 수를 알고, 줄이면 바로 지운다', async () => {
    const { s } = await store('30')
    await s.add(text('스물다섯 시간 전'))
    clock += DAY + 3600_000
    await s.add(text('지금'))
    expect([s.expiring('1'), s.expiring('7'), s.expiring('quit')]).toEqual([1, 0, 0])
    await s.setPeriod('1')
    expect(texts(s)).toEqual(['지금'])
  })
  it('앱을 끌 때까지면 파일을 만들지 않고, 있던 파일도 지운다', async () => {
    const { s } = await store('7')
    const a = await s.add(text('가'))
    await s.pin(a!.id, true)
    await s.add({ kind: 'image', text: '' }, picture(3))
    await s.setPeriod('quit')
    expect([readdirSync(dir), s.list().length, s.files]).toEqual([[], 2, false])
    expect(await s.picture(s.list().find((c) => c.kind === 'image')!.id)).toBeDefined()
    await s.add(text('나'))
    expect(readdirSync(dir)).toEqual([])
    expect((await store('quit')).s.list()).toEqual([])
  })
  it('300개를 넘으면 고정하지 않은 오래된 것부터 지운다', async () => {
    const { s } = await store('30')
    const first = await s.add(text('고정'))
    await s.pin(first!.id, true)
    for (let i = 0; i <= CLIP_LIMITS.items; i++) { clock += 1; await s.add(text(`n${i}`)) }
    expect(s.list().filter((c) => !c.pinned)).toHaveLength(CLIP_LIMITS.items)
    expect([texts(s).includes('n0'), texts(s).includes('n1'), texts(s).includes('고정')]).toEqual([false, true, true])
    expect((await store('30')).s.list()).toEqual(s.list())
  }, 30_000)
  it('그림의 합계를 넘으면 오래된 그림부터 지우고 그 파일도 지운다', async () => {
    const s = new ClipStore({ dir: () => dir, guard: guard(), now: () => clock, imageBytes: 250 })
    await s.open('7')
    const a = await s.add({ kind: 'image', text: '' }, picture(1, 100))
    await s.add(text('글'))
    clock += 1
    await s.add({ kind: 'image', text: '' }, picture(2, 100))
    clock += 1
    await s.add({ kind: 'image', text: '' }, picture(3, 100))
    expect(s.list().map((c) => c.kind)).toEqual(['image', 'image', 'text'])
    expect(readdirSync(dir)).not.toContain(`${a!.id}.pic`)
  })
  it('남은 그림 파일은 열 때 지운다', async () => {
    const { s } = await store()
    await s.add(text('가'))
    writeFileSync(join(dir, '00000000-0000-4000-8000-000000000000.pic'), 'x')
    writeFileSync(join(dir, '2026-12-26.clips.tmp'), 'x')
    await store()
    expect(readdirSync(dir).sort()).toEqual(['2026-12-26.clips', 'key'])
  })
})

describe('지우기와 고정', () => {
  it('하나 지우기, 최근 것 지우기(고정은 둔다), 모두 지우기', async () => {
    const { s } = await store()
    const a = await s.add(text('한 시간 전'))
    const p = await s.add(text('고정'))
    await s.pin(p!.id, true)
    clock += 3600_000
    await s.add(text('방금 1'))
    const b = await s.add({ kind: 'image', text: '' }, picture(5))
    await s.remove([a!.id])
    expect(texts(s)).toEqual(['', '방금 1', '고정'])
    await s.removeSince(clock - 600_000)
    expect(texts(s)).toEqual(['고정'])
    expect(readdirSync(dir)).not.toContain(`${b!.id}.pic`)
    await s.clear()
    expect([s.list(), readdirSync(dir)]).toEqual([[], []])
    await s.add(text('새것'))
    expect(texts((await store()).s)).toEqual(['새것'])
  })
  it('고정은 50개까지다. 풀면 그 날짜의 파일로 돌아간다', async () => {
    const { s } = await store()
    for (let i = 0; i <= CLIP_LIMITS.pins; i++) {
      const c = await s.add(text(`p${i}`))
      expect(await s.pin(c!.id, true, `이름${i}`)).toBe(i < CLIP_LIMITS.pins)
    }
    const one = s.list().find((c) => c.text === 'p0')!
    expect(one).toMatchObject({ pinned: true, name: '이름0' })
    await s.pin(one.id, false)
    const back = (await store()).s.list().find((c) => c.text === 'p0')!
    expect([back.pinned, back.name]).toEqual([undefined, undefined])
  })
})
