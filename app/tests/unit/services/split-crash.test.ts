/** 나누어 저장한 백업의 이름을 바꾸다 꺼진 때를 모두 흉내 낸다 */
import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyBackup } from '../../../src/main/services/data/mirror'
import { findParts, splitFile } from '../../../src/main/services/data/split'
import { openCore, service, tempDir } from './helpers'

/** 이름을 이만큼 바꾼 뒤에 꺼지거나 실패한다 */
const crash = vi.hoisted(() => ({ left: Number.POSITIVE_INFINITY, how: 'stop' as 'stop' | 'fail', reached: (): void => {} }))
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>()
  const gate = async (run: () => Promise<void>): Promise<void> => {
    if (crash.left-- > 0) return run()
    if (crash.how === 'fail') throw Object.assign(new Error('디스크 오류'), { code: 'EIO' })
    crash.reached()
    return new Promise(() => {})
  }
  return {
    ...real,
    rename: (a: string, b: string) => gate(() => real.rename(a, b)),
    writeFile: (p: string, d: string) => (String(p).endsWith('.manifest') ? gate(() => real.writeFile(p, d)) : real.writeFile(p, d))
  }
})
afterEach(() => { crash.left = Number.POSITIVE_INFINITY })

const SIZE = 4000
const NAME = 'SNotion_Backup_20261224_040000.zip'
/** n번 뒤에 꺼질 때까지 한다. 끝까지 갔으면 true */
const until = (n: number, run: () => Promise<unknown>): Promise<boolean> => new Promise((done, fail) => {
  Object.assign(crash, { left: n, how: 'stop', reached: () => done(false) })
  run().then(() => done(true), fail)
})

describe('나누어 저장한 백업', () => {
  for (const [what, make] of [
    ['저장', (source: string, dir: string) => splitFile(source, join(dir, NAME), 1000)],
    ['두 번째 위치에 복사', (source: string, dir: string) => copyBackup(`${source}.part001`, dir)]
  ] as const) it(`${what}하다 어느 순간에 꺼져도 덜 된 것이 보통 백업으로 보이지 않는다`, async () => {
    const from = tempDir()
    const source = join(from, NAME)
    writeFileSync(source, randomBytes(SIZE))
    await splitFile(source, source, 1000)
    const c = await openCore()
    const s = service(c)
    let partial = 0
    for (let n = 0; ; n++) {
      const dir = join(tempDir(), 'to')
      mkdirSync(dir)
      const finished = await until(n, () => make(source, dir))
      crash.left = Number.POSITIVE_INFINITY
      c.settings.setMany({ backup_default_path: dir })
      const shown = (await s.list()).filter((b) => b.path.startsWith(dir))
      const whole = readdirSync(dir).filter((f) => /\.part\d+$/.test(f)).length === SIZE / 1000
      if (!whole && shown.length) partial++
      for (const b of shown) expect({ n, broken: !!b.broken }).toEqual({ n, broken: !whole })
      // 덜 된 것도 목록에서 지울 수 있다
      if (shown.length && !whole) {
        await s.remove(shown[0]!.path)
        expect(readdirSync(dir).filter((f) => /\.(part\d+|manifest)$/.test(f))).toEqual([])
      }
      if (finished) {
        expect(await findParts(join(dir, `${NAME}.part001`))).toMatchObject({ size: SIZE })
        break
      }
    }
    expect(partial).toBeGreaterThan(0)
  })

  it('이름을 바꾸다 실패하면 덜 된 조각을 남기지 않는다', async () => {
    for (let n = 0; n < 5; n++) {
      const dir = tempDir()
      const source = join(tempDir(), 'x')
      writeFileSync(source, randomBytes(SIZE))
      Object.assign(crash, { left: n, how: 'fail' })
      await expect(splitFile(source, join(dir, NAME), 1000)).rejects.toThrow('디스크 오류')
      expect(readdirSync(dir)).toEqual([])
    }
  })
})
