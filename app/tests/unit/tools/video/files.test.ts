/** 프로젝트와 원본의 파일: 도중에 꺼지거나 상해도 잃지 않고, 원본은 건드리지 않는다 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, truncateSync, utimesSync, writeFileSync } from 'node:fs'
import type { FileHandle } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Projects, type Stored } from '../../../../src/main/tools/video/projects'
import { textOf } from '../../../../src/shared/tools/captions'
import { Sources } from '../../../../src/main/tools/video/sources'
import type { MediaClip, Project } from '../../../../src/shared/tools/video-project'
import { film } from './kit'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-video-')) })
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(dir, { recursive: true, force: true })
})
const MIN = 60_000
const stored = (name: string): Stored => ({ project: JSON.stringify({ ...film(3), name }), long: 270_000, places: {} })
const nameOf = (s: Stored): string => (JSON.parse(s.project) as { name: string }).name
const hush = (): void => void vi.spyOn(console, 'error').mockImplementation(() => {})

describe('프로젝트 파일', () => {
  const box = (): { p: Projects; id: string; at: { now: number }; file: string; names(): string[] } => {
    const at = { now: 1_000_000_000_000 }
    const p = new Projects(() => join(dir, 'video'), () => at.now)
    const id = p.begin()
    return { p, id, at, file: join(dir, 'video', id, 'project.json'), names: () => readdirSync(join(dir, 'video', id)).sort() }
  }
  it('저장한 차례대로 남고, 임시 파일이 남지 않는다', async () => {
    const { p, id, names } = box()
    expect(existsSync(join(dir, 'video'))).toBe(false)
    await Promise.all(['하나', '둘', '셋'].map((n) => p.save(id, stored(n))))
    expect(nameOf((await p.open(id)).stored)).toBe('셋')
    expect(names()).toEqual(['project.json'])
    expect((await p.list()).map((x) => [x.id, nameOf(x.stored!)])).toEqual([[id, '셋']])
  })
  it('쓰다가 꺼져 임시 파일만 상했으면 앞서 저장한 것이 그대로 열린다', async () => {
    const { p, id, file } = box()
    await p.save(id, stored('온전함'))
    writeFileSync(`${file}.part`, readFileSync(file, 'utf8').slice(0, 40))
    expect(await p.open(id)).toMatchObject({ at: null })
    await p.save(id, stored('다음'))
    expect(nameOf((await p.open(id)).stored)).toBe('다음')
  })
  it('5분마다 한 벌씩 열 벌까지 남기고, 파일이 상하면 가장 가까운 것으로 연다. 상한 것도 지우지 않는다', async () => {
    const { p, id, at, file, names } = box()
    for (let i = 0; i < 14; i++) {
      await p.save(id, stored(`${i}`))
      at.now += 5 * MIN
    }
    expect(names().filter((n) => n.startsWith('copy-'))).toHaveLength(10)
    truncateSync(file, statSync(file).size - 5)
    const got = await p.open(id)
    expect(nameOf(got.stored)).toBe('12')
    expect(got.at).toBe(1_000_000_000_000 + 13 * 5 * MIN)
    expect(names().some((n) => n.startsWith('broken-'))).toBe(true)
    // 되살린 뒤에도 이어서 저장된다
    await p.save(id, stored('이어서'))
    expect(nameOf((await p.open(id)).stored)).toBe('이어서')
  })
  it('5분이 지나지 않았으면 따로 남기지 않고, 상한 것은 한 벌로 남기지 않는다', async () => {
    const { p, id, at, file, names } = box()
    await p.save(id, stored('가'))
    at.now += 6 * MIN
    await p.save(id, stored('나'))
    at.now += MIN
    await p.save(id, stored('다'))
    expect(names().filter((n) => n.startsWith('copy-'))).toHaveLength(1)
    writeFileSync(file, '{')
    at.now += 20 * MIN
    await p.save(id, stored('라'))
    const copies = names().filter((n) => n.startsWith('copy-'))
    expect(copies).toHaveLength(1)
    expect(nameOf(JSON.parse(readFileSync(join(file, '..', copies[0]!), 'utf8')) as Stored)).toBe('가')
  })
  it('읽을 수 없는 것으로는 덮어쓰지 않는다', async () => {
    const { p, id } = box()
    await p.save(id, stored('좋음'))
    expect(() => p.save(id, { ...stored('나쁨'), project: '{"v":1}' })).toThrow('상했습니다')
    expect(nameOf((await p.open(id)).stored)).toBe('좋음')
  })
  it('새 판의 앱이 만든 것은 예전 것으로 되돌려 열지 않는다', async () => {
    const { p, id, at, file } = box()
    await p.save(id, stored('가'))
    at.now += 6 * MIN
    await p.save(id, stored('나'))
    writeFileSync(file, JSON.stringify({ ...stored('다'), project: JSON.stringify({ ...film(3), v: 99 }) }))
    await expect(p.open(id)).rejects.toThrow('더 새로운 버전')
    expect(existsSync(file)).toBe(true)
  })
  it('판을 올리지 않고 더한 칸, 조각, 전환도 버리거나 상한 것으로 보지 않고 새 앱의 것이라고 알린다. 목록에는 이름이 보인다', async () => {
    const { p, id, at, file, names } = box()
    await p.save(id, stored('가'))
    at.now += 6 * MIN
    await p.save(id, stored('나'))
    const v1 = JSON.parse(readFileSync(join(import.meta.dirname, 'project-v1.json'), 'utf8')) as Project
    const main = v1.tracks.findIndex((t) => t.kind === 'main')
    const [first, ...rest] = v1.tracks[main]!.clips as MediaClip[]
    const having = (clip: object): object => ({ ...v1, tracks: v1.tracks.map((t, i) => (i === main ? { ...t, clips: [clip, ...rest] } : t)) })
    for (const later of [{ ...v1, glow: 1 }, having({ ...first, corner: 8 }), having({ ...first, kind: 'effect' }), having({ ...first, enter: { kind: 'ripple', long: 9000 } })]) {
      writeFileSync(file, JSON.stringify({ ...stored(''), project: JSON.stringify(later) }))
      await expect(p.open(id)).rejects.toThrow('더 새로운 버전')
      expect(await p.list()).toMatchObject([{ id, state: 'newer' }])
      expect(names().some((n) => n.startsWith('broken-'))).toBe(false)
    }
    // 모르는 것이 아니라 어긋난 값이면 상한 것이다
    writeFileSync(file, JSON.stringify({ ...stored(''), project: JSON.stringify(having({ ...first, long: -1 })) }))
    expect(nameOf((await p.open(id)).stored)).toBe('가')
  })
  it('지우면 그 폴더만 휴지통으로 보내고, 뒤늦은 작은 그림이 폴더를 다시 만들지 않는다', async () => {
    const { p, id } = box()
    await p.save(id, stored('가'))
    const gone: string[] = []
    const tossed = p.toss(id, async (path) => { gone.push(path); rmSync(path, { recursive: true }) })
    const drawn = p.draw(id, new Uint8Array([1]))
    await Promise.all([tossed, drawn])
    expect(gone).toEqual([join(dir, 'video', id)])
    expect(existsSync(join(dir, 'video', id))).toBe(false)
    await expect(p.open(id)).rejects.toThrow('찾지 못했습니다')
    expect(() => p.folder('../..')).toThrow('번호')
  })
  it('잠깐 읽지 못하는 것은 상한 것이 아니다. 앞의 것으로 열지 않고, 풀리면 연다', async () => {
    const { p, id, at, file, names } = box()
    await p.save(id, stored('가'))
    at.now += 6 * MIN
    await p.save(id, stored('나'))
    chmodSync(file, 0)
    await expect(p.open(id)).rejects.toMatchObject({ code: 'EACCES' })
    expect(names().some((n) => n.startsWith('broken-'))).toBe(false)
    const opening = p.open(id)
    setTimeout(() => chmodSync(file, 0o600), 250)
    const got = await opening
    expect([nameOf(got.stored), got.at]).toEqual(['나', null])
  })
  it('저장하는 순간 다른 프로그램이 파일을 쥐고 있어도, 놓으면 이어서 저장한다', async () => {
    const { p, id, file, names } = box()
    await p.save(id, stored('가'))
    // 윈도우에서 백신이 쥐고 있을 때처럼 이름을 바꿀 수 없게 한다
    const folder = join(file, '..')
    writeFileSync(`${file}.part`, '')
    chmodSync(folder, 0o500)
    const saving = p.save(id, stored('나'))
    setTimeout(() => chmodSync(folder, 0o700), 250)
    await saving
    expect(nameOf((await p.open(id)).stored)).toBe('나')
    expect(names()).toEqual(['project.json'])
  })
  it('원본의 자리가 상한 것도 상한 것으로 보고, 가장 새 벌까지 상했으면 그 앞의 것을 쓴다', async () => {
    const { p, id, at, file, names } = box()
    for (const n of ['가', '나', '다']) {
      await p.save(id, stored(n))
      at.now += 6 * MIN
    }
    writeFileSync(file, JSON.stringify({ ...stored('라'), places: { s1: null } }))
    const last = names().filter((n) => n.startsWith('copy-')).at(-1)!
    writeFileSync(join(file, '..', last), '{')
    expect((await p.list()).map((x) => nameOf(x.stored!))).toEqual(['가'])
    expect(nameOf((await p.open(id)).stored)).toBe('가')
  })
  it('상한 프로젝트가 섞여 있어도 나머지는 목록에 보인다', async () => {
    hush()
    const { p, id, file } = box()
    await p.save(id, stored('가'))
    const other = p.begin()
    await p.save(other, stored('나'))
    writeFileSync(file, 'x')
    const got = await p.list()
    expect(got.map((x) => [x.id, x.stored && nameOf(x.stored)])).toEqual(expect.arrayContaining([[other, '나'], [id, null]]))
    // 찾아서 치울 수 있다
    await p.toss(id, async (path) => rmSync(path, { recursive: true }))
    expect((await p.list()).map((x) => x.id)).toEqual([other])
  })
})

describe('원본', () => {
  const put = (name: string, size: number, fill = 1): string => {
    const path = join(dir, name)
    writeFileSync(path, new Uint8Array(size).fill(fill))
    return path
  }
  it('읽다가 실패하면 열어 둔 파일을 닫는다', async () => {
    const s = new Sources(() => dir)
    // 폴더는 열리지만 읽을 수 없다
    await s.restore('s1', { path: dir, bytes: 1, at: 1, print: 'x' })
    const fds = (): number => readdirSync('/dev/fd').length
    const before = fds()
    for (let i = 0; i < 10; i++) await expect(s.read('s1', 0, 10)).rejects.toThrow('읽지 못했습니다')
    await vi.waitFor(() => expect(fds()).toBeLessThanOrEqual(before))
  })
  it('놓은 원본의 파일이 늦게 닫혀도, 그사이 같은 번호로 다시 연 것은 남는다', async () => {
    const s = new Sources(() => dir)
    const path = put('가.mp4', 100)
    const { source } = await s.take(path)
    const spot = s.spot(source)!
    await s.read(source, 0, 1)
    let free = (): void => {}
    const gate = new Promise<void>((r) => { free = r })
    const file = await (s as unknown as { all: Map<string, { file: Promise<FileHandle> }> }).all.get(source)!.file
    const close = file.close.bind(file)
    file.close = () => gate.then(close)
    const clearing = s.clear()
    await new Promise((r) => setTimeout(r, 10))
    expect(await s.restore(source, spot)).toBe('ok')
    free()
    await clearing
    expect(s.spot(source)).toEqual(spot)
    expect((await s.read(source, 0, 5)).byteLength).toBe(5)
    await s.clear()
  })
  it('번호로만 읽고, 같은 파일은 같은 번호다', async () => {
    const s = new Sources(() => dir)
    const path = put('가.mp4', 100)
    const a = await s.take(path)
    expect(a).toMatchObject({ name: '가.mp4', kind: 'video', bytes: 100, ours: false })
    symlinkSync(path, join(dir, '나.mp4'))
    expect((await s.take(join(dir, '나.mp4'))).source).toBe(a.source)
    expect((await s.read(a.source, 90, 200)).byteLength).toBe(10)
    await expect(s.read(a.source, 0, 1e9)).rejects.toThrow('자리')
    await expect(s.read('없음', 0, 1)).rejects.toThrow('열려 있지 않은')
    await expect(s.take(put('글.txt', 3))).rejects.toThrow('아닙니다')
    await expect(s.take(put('빔.mp4', 0))).rejects.toThrow('빈 파일')
    await expect(s.take(join(dir, '없음.mp4'))).rejects.toThrow('파일이 없습니다')
    await s.clear()
    await expect(s.read(a.source, 0, 1)).rejects.toThrow('열려 있지 않은')
  })
  it('옮겨졌거나 바뀐 원본을 알아채고, 때만 바뀐 것은 같은 것으로 본다', async () => {
    const s = new Sources(() => dir)
    const path = put('가.mp4', 3_000_000)
    const { source } = await s.take(path)
    const spot = s.spot(source)!
    expect(await s.restore(source, spot)).toBe('ok')
    utimesSync(path, new Date(1), new Date(1))
    expect(await s.restore(source, spot)).toBe('ok')
    put('가.mp4', 3_000_000, 2)
    expect(await s.restore(source, spot)).toBe('changed')
    // 그대로 저장해도 바뀌었다는 것을 잊지 않는다
    expect(s.spot(source)!.print).toBe(spot.print)
    // 바뀐 것을 쓰기로 하면 새 번호로 연다
    const now = await s.renew(source)
    expect(now.source).not.toBe(source)
    expect(s.spot(now.source)!.print).not.toBe(spot.print)
    rmSync(path)
    expect(await s.restore(source, spot)).toBe('lost')
    expect(s.given(source).name).toBe('가.mp4')
  })
  it('다시 이으면 함께 옮겨진 것도 찾는다', async () => {
    const s = new Sources(() => dir)
    const [a, b, c] = await Promise.all([s.take(put('가.mp4', 50, 1)), s.take(put('나.mp4', 60, 2)), s.take(put('다.mp4', 70, 3))])
    mkdirSync(join(dir, '새'))
    for (const n of ['가.mp4', '나.mp4', '다.mp4']) renameSync(join(dir, n), join(dir, '새', n))
    // 이름은 같지만 내용이 다르다
    writeFileSync(join(dir, '새', '다.mp4'), 'x')
    const got = await s.relink(a.source, join(dir, '새', '가.mp4'))
    expect(got.same).toBe(true)
    const also = await s.nearby(s.folderOf(a.source), [b.source, c.source])
    expect(also.map((x) => x.source)).toEqual([b.source])
    expect((await s.read(b.source, 0, 1))[0]).toBe(2)
    // 다른 파일은 번호가 새것이다. 화면이 열지 못하면 앞의 자리가 그대로 남아야 한다
    const spot = s.spot(c.source)
    const other = await s.relink(c.source, join(dir, '새', '다.mp4'))
    expect(other).toMatchObject({ same: false, given: { name: '다.mp4' } })
    expect(other.given.source).not.toBe(c.source)
    expect(s.spot(c.source)).toEqual(spot)
    await expect(s.relink(c.source, put('소리.mp3', 5))).rejects.toThrow('갈래')
  })
  it('이름을 달리 적어도 원본과 같은 파일인지 안다', async () => {
    const s = new Sources(() => dir)
    const path = put('가.mp4', 10)
    await s.take(path)
    symlinkSync(path, join(dir, '바로가기.mp4'))
    expect(await s.isSource(join(dir, '바로가기.mp4'))).toBe(true)
    expect(await s.isSource(put('나.mp4', 10))).toBe(false)
    expect(await s.isSource(join(dir, '없음.mp4'))).toBe(false)
  })
})
it('자막 파일은 UTF-8이 아니어도 읽는다', () => {
  expect(textOf(new TextEncoder().encode('자막'))).toBe('자막')
  expect(textOf(Uint8Array.from([0xc0, 0xda, 0xb8, 0xb7]))).toBe('자막')
  expect(textOf(Uint8Array.from([0xff, 0xfe, 0x90, 0xc7]))).toBe('자')
})
