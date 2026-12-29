/** 미리 보기에만 쓰는 파일: 한도를 넘기지 않고, 쓰고 있는 것과 남의 것은 지우지 않는다 */
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Lights } from '../../../../src/main/tools/video/lights'

let dir: string
let now: number
beforeEach(() => {
  dir = join(mkdtempSync(join(tmpdir(), 'snotion-light-')), 'VideoPreview')
  now = 1_700_000_000_000
})
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(join(dir, '..'), { recursive: true, force: true })
})
const print = (n: number): string => n.toString(16).padStart(64, '0')
const left = (): string[] => (existsSync(dir) ? readdirSync(dir).sort() : [])
async function make(l: Lights, n: number, bytes = 100): Promise<void> {
  const spot = await l.begin(print(n))
  writeFileSync(spot!.part, Buffer.alloc(bytes, n))
  now += 1000
  await spot!.done()
  await l.find(print(n))
}
const has = async (l: Lights): Promise<number[]> => {
  const all: number[] = []
  for (let n = 0; n < 9; n++) if (left().includes(`1-${print(n)}.mp4`)) all.push(n)
  return all
}

it('한도를 넘으면 오래 쓰지 않은 것부터 지운다. 다시 쓴 것은 늦게 지워진다', async () => {
  const l = new Lights(dir, 300, 0, () => now)
  for (const n of [1, 2, 3]) await make(l, n)
  expect(await has(l)).toEqual([1, 2, 3])
  now += 1000
  expect(await l.find(print(1))).toMatchObject({ bytes: 100 })
  await make(l, 4)
  expect(await has(l)).toEqual([1, 3, 4])
})
it('읽고 있는 것은 한도를 넘어도 지우지 않는다. 놓으면 지운다', async () => {
  const l = new Lights(dir, 150, 0, () => now)
  await make(l, 1)
  expect([...(await l.read(`light-${print(1)}`, 0, 2))]).toEqual([1, 1])
  await make(l, 2)
  expect(await has(l)).toContain(1)
  await l.sweep(new Set([print(1)]))
  expect(await has(l)).toEqual([1])
  await l.release()
  await l.sweep(new Set())
  expect(await has(l)).toEqual([])
})
it('쓰지 않는 것과 만들다 만 것만 치우고, 우리가 만들지 않은 파일은 건드리지 않는다', async () => {
  const l = new Lights(dir, 1e9, 0, () => now)
  await make(l, 1)
  await make(l, 2)
  writeFileSync(join(dir, `1-${print(3)}.mp4.part`), 'x')
  writeFileSync(join(dir, `0-${print(1)}.mp4`), '옛 방법')
  writeFileSync(join(dir, '회의.mp4'), '남의 것')
  await l.sweep(new Set([print(1)]))
  expect(left()).toEqual([`1-${print(1)}.mp4`, '회의.mp4'])
})
it('디스크에 자리가 모자라거나 폴더를 만들 수 없으면 만들지 않는다', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  expect(await new Lights(dir, 1e9, Number.MAX_SAFE_INTEGER).begin(print(1))).toBeNull()
  rmSync(dir, { recursive: true, force: true })
  writeFileSync(dir, '파일')
  expect(await new Lights(dir, 1e9, 0).begin(print(1))).toBeNull()
  expect(statSync(dir).isFile()).toBe(true)
})
