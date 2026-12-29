/** 받은 파일과 만든 파일: 덮어쓰기는 앞의 파일을 잃지 않고, 남의 고침을 지우지 않는다 */
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { said } from '../../../../src/main/tools/common/said'
import { Sources } from '../../../../src/main/tools/paint/sources'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-sources-')) })
afterEach(() => {
  chmodSync(dir, 0o700)
  rmSync(dir, { recursive: true, force: true })
})
const bytes = (...x: number[]): Uint8Array<ArrayBuffer> => Uint8Array.from(x)
function file(name: string, ...x: number[]): string {
  const p = join(dir, name)
  writeFileSync(p, bytes(...x))
  return p
}

describe('받은 파일', () => {
  it('화면에는 이름과 번호만 알린다', async () => {
    const s = new Sources()
    const { spot, bytes: got } = await s.read(file('가.png', 1, 2))
    expect(spot).toEqual({ id: spot.id, name: '가.png', made: false, writable: true })
    expect([...got]).toEqual([1, 2])
    expect(JSON.stringify(spot)).not.toContain(dir)
    expect(s.pathOf(spot.id)).toBe(join(dir, '가.png'))
  })
  it('읽기만 하는 형식에는 덮어쓸 수 없고, 없는 파일은 이름과 까닭을 알린다', async () => {
    const s = new Sources()
    expect((await s.read(file('가.bmp', 1))).spot.writable).toBe(false)
    await expect(s.read(join(dir, '없음.png'))).rejects.toThrow('‘없음.png’을 열지 못했습니다. 파일이 없습니다.')
  })
  it('덮어쓰면 내용만 바뀌고 권한은 그대로다. 임시 파일이 남지 않는다', async () => {
    const s = new Sources()
    const p = file('가.png', 1)
    chmodSync(p, 0o640)
    const { spot } = await s.read(p)
    await s.write(spot.id, bytes(7, 8), 'image/png')
    await s.write(spot.id, bytes(9), 'image/png')
    expect([...readFileSync(p)]).toEqual([9])
    if (process.platform !== 'win32') expect(statSync(p).mode & 0o777).toBe(0o640)
    expect(readdirSync(dir)).toEqual(['가.png'])
  })
  it('그사이 바뀌었거나 형식이 다르거나 모르는 번호면 덮어쓰지 않는다', async () => {
    const s = new Sources()
    const p = file('가.jpg', 1)
    const { spot } = await s.read(p)
    await expect(s.write(spot.id, bytes(2), 'image/png')).rejects.toThrow('형식으로는 저장할 수 없습니다')
    await expect(s.write(99, bytes(2), 'image/png')).rejects.toThrow('어느 파일인지')
    writeFileSync(p, bytes(5, 5, 5))
    await expect(s.write(spot.id, bytes(2), 'image/jpeg')).rejects.toThrow('그사이 다른 프로그램이')
    expect([...readFileSync(p)]).toEqual([5, 5, 5])
    unlinkSync(p)
    await expect(s.write(spot.id, bytes(2), 'image/jpeg')).rejects.toThrow('파일이 없습니다')
    expect(readdirSync(dir)).toEqual([])
  })
  it.skipIf(process.platform === 'win32')('바로가기를 파일로 바꿔 놓지 않는다. 쓸 수 없는 폴더면 그대로 둔다', async () => {
    const s = new Sources()
    const real = file('진짜.png', 1)
    const link = join(dir, '바로가기.png')
    symlinkSync(real, link)
    const { spot } = await s.read(link)
    await s.write(spot.id, bytes(3), 'image/png')
    expect([...readFileSync(real)]).toEqual([3])
    expect(readdirSync(dir).toSorted()).toEqual(['바로가기.png', '진짜.png'].toSorted())
    chmodSync(dir, 0o500)
    await expect(s.write(spot.id, bytes(4), 'image/png')).rejects.toThrow('파일을 다룰 권한이 없습니다')
    expect([...readFileSync(real)]).toEqual([3])
  })
  it('쓰는 중에 끝내면 다 쓸 때까지 기다린다. 만든 파일도 다시 쓸 수 있다', async () => {
    const s = new Sources()
    const spot = await s.made(file('만든 것.png', 1))
    expect(spot).toMatchObject({ made: true, writable: true })
    const work = s.write(spot.id, new Uint8Array(1 << 20).fill(6), 'image/png')
    await s.rest()
    expect(readFileSync(join(dir, '만든 것.png'))).toHaveLength(1 << 20)
    await work
    s.clear()
    expect(() => s.pathOf(spot.id)).toThrow()
  })
})
describe('저장한 자리', () => {
  it('연 파일의 자리를 골라 저장하면 그 파일로 본다. 이어서 덮어쓸 수 있다', async () => {
    const s = new Sources()
    const p = file('가.png', 1)
    const { spot } = await s.read(p)
    writeFileSync(p, bytes(5, 6, 7))
    expect(await s.made(p)).toEqual(spot)
    await s.write(spot.id, bytes(8), 'image/png')
    expect([...readFileSync(p)]).toEqual([8])
  })
  it('운영체제의 말에 든 경로를 화면에 보이지 않는다', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    const lost = said(readFile(join(dir, '없음.png')))
    await expect(lost).rejects.toThrow('파일이 없습니다. 옮겼거나 지운 것 같습니다.')
    await expect(said(Promise.reject(new Error('그대로')))).rejects.toThrow('그대로')
    quiet.mockRestore()
  })
})
