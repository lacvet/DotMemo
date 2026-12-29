/** 이어 하기 파일: 어디에서 끊겨도 마지막으로 온전한 때로 돌아오고, 지운 뒤에는 남지 않는다 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, truncateSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PictureDrafts } from '../../../../src/main/repos/picture-drafts'

let root: string
let dir: string
let drafts: PictureDrafts
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'snotion-drafts-'))
  dir = join(root, 'PictureDrafts')
  drafts = new PictureDrafts(() => dir)
})
afterEach(async () => {
  await drafts.letGo()
  rmSync(root, { recursive: true, force: true })
})
const bytes = (n: number, size = 40): Uint8Array => Uint8Array.from({ length: size }, (_, i) => (n * 31 + i) % 251)
const fileOf = (id: string): string => join(dir, `${id}.draft`)
/** 다시 켠 앱 */
const again = async (): Promise<PictureDrafts> => {
  await drafts.letGo()
  drafts = new PictureDrafts(() => dir)
  return drafts
}
/** 타일 두 장과 문서를 세 번 적는다 */
async function made(): Promise<string> {
  const id = await drafts.start('그림 1')
  for (const n of [1, 2, 3]) {
    await drafts.tile(id, n * 2, bytes(n * 2))
    await drafts.tile(id, n * 2 + 1, bytes(n * 2 + 1))
    await drafts.state(id, `문서 ${n}`)
  }
  return id
}

describe('이어 하기 파일', () => {
  it('적은 것을 그대로 읽고, 다시 켜서 이어 적는다', async () => {
    const id = await made()
    expect(await drafts.read(id, 5)).toEqual(bytes(5))
    const next = await again()
    expect((await next.list()).map((x) => [x.id, x.head])).toEqual([[id, '그림 1']])
    expect(await next.open(id)).toEqual({ head: '그림 1', state: '문서 3' })
    expect(await next.read(id, 7)).toEqual(bytes(7))
    await next.tile(id, 9, bytes(9))
    await next.state(id, '문서 4')
    expect((await (await again()).open(id)).state).toBe('문서 4')
    expect(await drafts.read(id, 9)).toEqual(bytes(9))
  })
  it('아무 데서나 끊겨도 마지막으로 온전한 때로 돌아온다', async () => {
    const id = await made()
    await again()
    const whole = readFileSync(fileOf(id))
    const ends = [1, 2, 3].map((n) => whole.indexOf(Buffer.from(`문서 ${n}`)) + Buffer.byteLength(`문서 ${n}`))
    for (let size = 0; size <= whole.length; size++) {
      writeFileSync(fileOf(id), whole.subarray(0, size))
      const last = ends.filter((x) => x <= size).length
      if (last) {
        expect((await drafts.open(id)).state).toBe(`문서 ${last}`)
        for (let n = 2; n <= last * 2 + 1; n++) expect(await drafts.read(id, n)).toEqual(bytes(n))
      } else await expect(drafts.open(id)).rejects.toThrow('이어서 할 수 없습니다')
      await drafts.letGo()
    }
  })
  it('끊긴 뒤에 이어 적은 것도 읽힌다', async () => {
    const id = await made()
    await again()
    truncateSync(fileOf(id), statSync(fileOf(id)).size - 3)
    expect((await drafts.open(id)).state).toBe('문서 2')
    await drafts.state(id, '새')
    expect((await (await again()).open(id)).state).toBe('새')
  })
  it('가운데가 깨졌으면 그 앞까지만 믿는다', async () => {
    const id = await made()
    await again()
    const all = readFileSync(fileOf(id))
    all[all.indexOf(Buffer.from('문서 2')) + 1]! ^= 1
    writeFileSync(fileOf(id), all)
    expect((await drafts.open(id)).state).toBe('문서 1')
  })
  it('쓰지 않는 타일을 빼서 줄이고, 남긴 것과 문서는 그대로다', async () => {
    const id = await drafts.start('긴 그림')
    for (let n = 1; n <= 20; n++) await drafts.tile(id, n, bytes(n, 5000))
    await drafts.state(id, '끝')
    const before = statSync(fileOf(id)).size
    // 줄이는 동안 적은 것도 빠지지 않는다
    await Promise.all([drafts.tidy(id, [3, 20]), drafts.tile(id, 21, bytes(21)), drafts.state(id, '더 끝')])
    expect(statSync(fileOf(id)).size).toBeLessThan(before / 5)
    expect(readdirSync(dir)).toEqual([`${id}.draft`])
    expect((await (await again()).open(id)).state).toBe('더 끝')
    for (const n of [3, 20]) expect(await drafts.read(id, n)).toEqual(bytes(n, 5000))
    expect(await drafts.read(id, 21)).toEqual(bytes(21))
    await expect(drafts.read(id, 4)).rejects.toThrow('읽지 못했습니다')
  })
  it('버리면 파일이 없고, 돌아올 때가 없는 파일은 목록을 볼 때 지운다', async () => {
    const id = await made()
    await drafts.drop(id)
    expect(readdirSync(dir)).toEqual([])
    const empty = await drafts.start('적다 만 것')
    await drafts.tile(empty, 1, bytes(1))
    expect(await drafts.list()).toEqual([])
    expect(readdirSync(dir)).toHaveLength(1)
    expect(await (await again()).list()).toEqual([])
    expect(readdirSync(dir)).toEqual([])
  })
  it('7일이 지난 것과 만들다 만 것, 옮긴 폴더에 남은 것을 치운다. 쓰는 중인 것은 둔다', async () => {
    const [old, fresh] = [await made(), await made()]
    await again()
    const using = await made()
    const now = new Date()
    const long = new Date(now.getTime() - 8 * 86_400_000)
    for (const id of [old, using]) utimesSync(fileOf(id), long, long)
    writeFileSync(join(dir, `${fresh}.draft.tmp`), '')
    const moved = join(root, 'moved', 'PictureDrafts')
    mkdirSync(moved, { recursive: true })
    writeFileSync(join(moved, `${old}.draft`), 'x')
    const both = new PictureDrafts(() => dir, () => moved)
    await both.sweep(new Date(now.getTime() - 5 * 86_400_000))
    expect(readdirSync(dir).toSorted()).toEqual([old, fresh, using].map((x) => `${x}.draft`).toSorted())
    expect(readdirSync(join(root, 'moved'))).toEqual([])
    await drafts.sweep(now)
    expect(readdirSync(dir).toSorted()).toEqual([fresh, using].map((x) => `${x}.draft`).toSorted())
  })
  it('옮긴 폴더에서는 앱이 만든 파일만 지운다. 다른 것이 있으면 폴더도 그대로 둔다', async () => {
    const id = '11111111-1111-4111-8111-111111111111'
    const moved = join(root, 'moved', 'PictureDrafts')
    mkdirSync(join(moved, `${id}.draft.d`), { recursive: true })
    const theirs = ['도면.png', '메모.draft', `${id}.draft.bak`, `${id}.jpg`, `사본 ${id}.png`]
    for (const n of [...theirs, `${id}.draft`, `${id}.png`, `${id}.draft.tmp`]) writeFileSync(join(moved, n), n)
    writeFileSync(join(moved, `${id}.draft.d`, '속.txt'), '속')
    await new PictureDrafts(() => dir, () => moved).sweep(new Date())
    expect(readdirSync(moved).toSorted()).toEqual([...theirs, `${id}.draft.d`].toSorted())
    expect(readFileSync(join(moved, '도면.png'), 'utf8')).toBe('도면.png')
    expect(readdirSync(join(moved, `${id}.draft.d`))).toEqual(['속.txt'])
  })
  it('치우는 일과 여는 일이 겹쳐도, 연 파일이 사라지지 않고 지운 것은 열리지 않는다', async () => {
    const long = new Date(Date.now() - 8 * 86_400_000)
    for (const first of ['치우기', '열기']) {
      const id = await made()
      await again()
      utimesSync(fileOf(id), long, long)
      const sweep = (): Promise<void> => drafts.sweep(new Date())
      if (first === '치우기') {
        const [, got, list] = await Promise.all([sweep(), drafts.open(id).catch((e: Error) => e.message), drafts.list()])
        expect([got, list, readdirSync(dir)]).toEqual(['이어서 할 그림을 찾지 못했습니다.', [], []])
      } else {
        const [got] = await Promise.all([drafts.open(id), sweep()])
        expect([got.state, readdirSync(dir)]).toEqual(['문서 3', [`${id}.draft`]])
      }
    }
  })
  it('만드는 중인 파일은 목록을 보거나 치워도 지우지 않는다', async () => {
    for (let i = 0; i < 30; i++) {
      const [id] = await Promise.all([drafts.start('막 만든 것'), drafts.list(), drafts.sweep(new Date()), drafts.list()])
      expect(readdirSync(dir)).toContain(`${id}.draft`)
    }
  })
  it('작은 그림은 파일과 함께 지우고, 주인이 없으면 치운다', async () => {
    const id = await made()
    await drafts.draw(id, bytes(1))
    expect([...(await drafts.picture(id))!]).toEqual([...bytes(1)])
    // 그리는 일과 버리는 일이 겹쳐도 그림만 남지 않는다
    const late = drafts.draw(id, bytes(2))
    await drafts.drop(id)
    await late
    expect(readdirSync(dir)).toEqual([])
    await expect(drafts.draw(id, bytes(3))).rejects.toThrow()
    expect(await drafts.picture(id)).toBeNull()
    const [lone, kept] = ['11111111-1111-4111-8111-111111111111.png', '남의 그림.png']
    for (const n of [lone, kept]) writeFileSync(join(dir, n!), bytes(4))
    const other = await made()
    await drafts.draw(other, bytes(5))
    await drafts.sweep(new Date())
    expect(readdirSync(dir).toSorted()).toEqual([kept, `${other}.draft`, `${other}.png`].toSorted())
  })
  it('손을 떼면 목록에 다시 나오고 또 열 수 있다', async () => {
    const id = await made()
    await again()
    await drafts.open(id)
    expect(await drafts.list()).toEqual([])
    await drafts.leave(id)
    expect((await drafts.list()).map((x) => x.id)).toEqual([id])
    expect((await drafts.open(id)).state).toBe('문서 3')
  })
  it('옮긴 폴더를 다르게 적었을 뿐 같은 폴더면 치우지 않는다', async () => {
    const id = await made()
    await again()
    symlinkSync(dir, join(root, 'link'))
    for (const other of [`${dir}/`, join(root, 'link')]) await new PictureDrafts(() => dir, () => other).sweep(new Date())
    expect(readdirSync(dir)).toEqual([`${id}.draft`])
  })
  it('번호가 아닌 이름은 받지 않는다', async () => {
    await expect(drafts.open('../../x')).rejects.toThrow('번호가 맞지 않습니다')
    await expect(drafts.drop('..')).rejects.toThrow('번호가 맞지 않습니다')
  })
})
