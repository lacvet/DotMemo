/**
 * 적거나 지우지 못한 파일. 메모리와 어긋난 채 남은 것은 다음 일, 한 시간마다 하는 일, 끝내기 전에 다시 맞춘다.
 * 맞춘 뒤 다시 열면 화면에서 본 것과 같아야 한다. 지운 것이 돌아오지 않는다
 */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClipStore } from '../../../../src/main/tools/clips/store'
import type { ClipPeriod, NewClip, Picture } from '../../../../src/shared/tools/clips'
import { disk, guard, type Op } from './faulty'

vi.mock('node:fs/promises', async (original) => (await import('./faulty')).faulty(await original()))

const DAY = 86_400_000
const DATED = /^\d{4}-\d\d-\d\d\.clips$/
const DATED_TMP = /^\d{4}-\d\d-\d\d\.clips\.tmp$/
let dir: string
let clock: number
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'clips-s-')), 'Clips')
  clock = new Date(2026, 11, 20, 9, 0).getTime()
  disk.deny = null
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  disk.deny = null
  rmSync(join(dir, '..'), { recursive: true, force: true })
})

const make = (): ClipStore => new ClipStore({ dir: () => dir, guard, now: () => clock })
const opened = async (period: ClipPeriod = '7'): Promise<ClipStore> => {
  const s = make()
  await s.open(period)
  return s
}
const text = (t: string): NewClip => ({ kind: 'text', text: t })
const picture: Picture = { png: new Uint8Array(16).fill(7), thumb: new Uint8Array([7]), width: 4, height: 4 }
const seen = (s: ClipStore): string[] => s.list().map((c) => `${c.text}${c.pinned ? '(고정)' : ''}`).sort()
const reopened = async (): Promise<string[]> => seen(await opened())
const files = (): string[] => readdirSync(dir).sort()
const stuck = (op: Op, name: RegExp, times?: number): void => { disk.deny = { code: 'EPERM', op, name, times } }
const heal = (): void => { disk.deny = null }
const id = (s: ClipStore, t: string): string => s.list().find((c) => c.text === t)!.id

describe('고정과 풀기가 실패할 때', () => {
  it('고정하지 못하면 목록도 그대로이고, 그것을 지우면 다시 열어도 없다', async () => {
    const s = await opened()
    await s.add(text('지울 글'))
    stuck('rename', /^pins\.clips\.tmp$/)
    await expect(s.pin(id(s, '지울 글'), true, '이름')).rejects.toThrow('EPERM')
    expect([seen(s), s.list()[0]!.name]).toEqual([['지울 글'], undefined])
    heal()
    await s.remove([id(s, '지울 글')])
    expect(await reopened()).toEqual([])
  })
  it('풀지 못하면 고정한 채이고, 두 파일에 겹친 것은 다음 일에 맞춘다', async () => {
    const s = await opened()
    await s.add(text('고정한 글'))
    await s.pin(id(s, '고정한 글'), true, '이름')
    stuck('rename', DATED_TMP)
    await expect(s.pin(id(s, '고정한 글'), false)).rejects.toThrow('EPERM')
    expect([seen(s), s.list()[0]!.name]).toEqual([['고정한 글(고정)'], '이름'])
    heal()
    await s.expire()
    expect(files()).toEqual(['key', 'pins.clips'])
    expect(await reopened()).toEqual(['고정한 글(고정)'])
  })
  it('옮긴 뒤 옛 파일을 지우지 못하면 되돌리고, 새로 적은 쪽을 다음 일에 지운다', async () => {
    const s = await opened()
    await s.add(text('글'))
    stuck('remove', DATED)
    await expect(s.pin(id(s, '글'), true)).rejects.toThrow('EPERM')
    expect(seen(s)).toEqual(['글'])
    heal()
    await s.expire()
    expect(files()).toEqual(['2026-12-20.clips', 'key'])
    expect(await reopened()).toEqual(['글'])
  })
  it('한 번도 적지 못한 것은 고정하다 실패해도 잃지 않는다', async () => {
    const s = await opened()
    stuck('append', DATED)
    await expect(s.add(text('못 적은 글'))).rejects.toThrow('EPERM')
    stuck('rename', DATED_TMP)
    await expect(s.pin(id(s, '못 적은 글'), true)).rejects.toThrow('EPERM')
    heal()
    await s.expire()
    expect([seen(s), await reopened()]).toEqual([['못 적은 글'], ['못 적은 글']])
  })
})

describe('지우지 못할 때', () => {
  it('목록에서 지운 것은 다음 일에 파일에서도 지운다', async () => {
    const s = await opened()
    await s.add(text('지울 글'))
    stuck('remove', DATED)
    await expect(s.remove([id(s, '지울 글')])).rejects.toThrow('EPERM')
    expect(seen(s)).toEqual([])
    heal()
    await s.expire()
    expect(await reopened()).toEqual([])
  })
  it('한 파일이 막혀도 다른 파일의 것은 바로 지운다', async () => {
    const s = await opened()
    await s.add(text('첫날'))
    clock += DAY
    await s.add(text('둘째 날'))
    stuck('remove', DATED, 1)
    await expect(s.remove(s.list().map((c) => c.id))).rejects.toThrow('EPERM')
    expect(files().filter((f) => DATED.test(f))).toHaveLength(1)
    await s.expire()
    expect(await reopened()).toEqual([])
  })
  it('지운 그림의 파일이 남지 않는다', async () => {
    const s = await opened()
    await s.add({ kind: 'image', text: '그림' }, picture)
    stuck('remove', /\.pic$/)
    await expect(s.remove([id(s, '그림')])).rejects.toThrow('EPERM')
    heal()
    await s.expire()
    expect(files()).toEqual(['key'])
  })
  it('지우지 못한 채 잠갔다 풀어도 돌아오지 않는다', async () => {
    const s = await opened()
    await s.add(text('남길 글'))
    await s.add(text('지울 글'))
    stuck('write', DATED_TMP)
    await expect(s.remove([id(s, '지울 글')])).rejects.toThrow('EPERM')
    await s.close()
    await s.open('7')
    expect(seen(s)).toEqual(['남길 글'])
    heal()
    await s.expire()
    expect(await reopened()).toEqual(['남길 글'])
  })
  it('끝내기 전에 한 번 더 맞춘다', async () => {
    const s = await opened()
    await s.add(text('지울 글'))
    stuck('remove', DATED)
    await expect(s.remove([id(s, '지울 글')])).rejects.toThrow('EPERM')
    // 여전히 막혀 있어도 끝내기를 붙잡지 않는다
    await s.settle()
    heal()
    await s.settle()
    expect(await reopened()).toEqual([])
  })
  it.each([['열쇠', /^key$/], ['날짜 파일', DATED]] as const)('모두 지우다 %s에서 막히면 다음 일에 마저 지우고, 그 뒤에 모은 것은 남는다', async (_what, name) => {
    const s = await opened()
    await s.add(text('지울 글'))
    await s.pin(id(s, '지울 글'), true)
    await s.add(text('지울 글 둘'))
    await s.add({ kind: 'image', text: '지울 그림' }, picture)
    stuck('remove', name)
    await expect(s.clear()).rejects.toThrow('EPERM')
    heal()
    await s.add(text('새 글'))
    expect(await reopened()).toEqual(['새 글'])
    expect(files().filter((f) => f.endsWith('.pic') || f === 'pins.clips')).toEqual([])
  })
  it('같은 것을 다시 복사해 날짜를 옮기다 실패해도 옛것은 남는다', async () => {
    const s = await opened()
    await s.add(text('같은 글'))
    clock += DAY
    stuck('append', DATED)
    await expect(s.add(text('같은 글'))).rejects.toThrow('EPERM')
    expect(s.list()[0]!.at).toBe(clock - DAY)
    heal()
    await s.expire()
    expect([files(), await reopened()]).toEqual([['2026-12-20.clips', 'key'], ['같은 글']])
  })
})

describe('기간을 바꾸다 실패할 때', () => {
  it("'끌 때까지'에서 바꾸지 못하면 그대로이고, 다시 바꾸면 그때까지의 것이 적힌다", async () => {
    const s = await opened('quit')
    await s.add(text('메모리 글'))
    await s.add({ kind: 'image', text: '메모리 그림' }, picture)
    stuck('rename', DATED_TMP)
    await expect(s.setPeriod('30')).rejects.toThrow('EPERM')
    expect(s.files).toBe(false)
    heal()
    await s.setPeriod('7')
    const again = await opened()
    expect(seen(again)).toEqual(['메모리 그림', '메모리 글'])
    expect((await again.picture(id(again, '메모리 그림')))?.png).toEqual(picture.png)
  })
  it("'끌 때까지'로 바꾸지 못하면 파일로 두고, 지워진 것을 다시 적는다", async () => {
    const s = await opened()
    await s.add(text('글'))
    await s.pin(id(s, '글'), true)
    await s.add({ kind: 'image', text: '그림' }, picture)
    // 고정한 파일은 지워지고 날짜 파일에서 막힌다
    stuck('remove', DATED)
    await expect(s.setPeriod('quit')).rejects.toThrow('EPERM')
    expect(s.files).toBe(true)
    heal()
    await s.expire()
    const again = await opened()
    expect(seen(again)).toEqual(['그림', '글(고정)'])
    expect((await again.picture(id(again, '그림')))?.png).toEqual(picture.png)
  })
  it('줄이다 지우지 못하면 줄인 기간을 두고, 다음 일에 마저 지운다', async () => {
    const s = await opened()
    await s.add(text('오래된 글'))
    clock += 2 * DAY
    await s.add(text('새 글'))
    stuck('remove', DATED)
    await s.setPeriod('1')
    expect(seen(s)).toEqual(['새 글'])
    heal()
    await s.expire()
    expect(await reopened()).toEqual(['새 글'])
  })
})
