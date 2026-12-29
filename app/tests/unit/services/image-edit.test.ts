/** 기록 안의 그림을 같은 자리에서 바꾸기. 원래 그림이 남지 않는지, 바꾸면 안 될 때 그대로 두는지 본다 */
import { mkdirSync, readdirSync, readFileSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { isKin, isMoving, readImage, replaceImage, rootOf } from '../../../src/main/services/image-edit'
import { settle, team } from '../sync/team'
import { openCore, tempDir } from './helpers'

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const png = (...rest: number[]): Uint8Array => new Uint8Array([...PNG, ...rest])
async function setup(core?: Core): Promise<{ core: Core; entry: string; ref: string; id: string; file: string }> {
  const c = core ?? (await openCore())
  const e = c.entries.create({ title: '화면', content: '' })
  const a = c.attachments.addBytes(e.id, png(1, 2, 3), '그림.png', 'image/png')
  c.entries.update(e.id, { content: `![그림](<${a.ref}>)` })
  return { core: c, entry: e.id, ref: a.ref, id: a.id, file: c.attachments.resolvePath(a.filePath, e.id)! }
}
const all = (dir: string): Buffer[] => readdirSync(dir, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => readFileSync(join(x.parentPath, x.name)))

describe('그림 바꿔 저장하기', () => {
  it('같은 파일에 덮어쓰고, 원래 그림은 첨부와 휴지통에 없다', async () => {
    const { core, entry, ref, file } = await setup()
    const x = await readImage(core, ref, entry)
    expect([...x.bytes]).toEqual([...png(1, 2, 3)])
    expect(x).toMatchObject({ fileName: '그림.png', shared: false, same: [] })
    await replaceImage(core, ref, entry, png(9, 9), x.stamp)
    expect([...readFileSync(file)]).toEqual([...png(9, 9)])
    expect(all(core.paths.attachments)).toHaveLength(1)
    expect(core.attachments.trash()).toEqual([])
    expect(core.entries.get(entry)!.content).toContain(ref)
  })
  it('주소가 달라져 화면이 다시 읽고, 그 주소로 같은 파일을 연다', async () => {
    const { core, entry, ref, file } = await setup()
    const before = core.attachments.resolveMany([ref], entry)[ref]!
    await replaceImage(core, ref, entry, png(9), (await readImage(core, ref, entry)).stamp)
    const after = core.attachments.resolveMany([ref], entry)[ref]!
    expect(after).not.toBe(before)
    expect(core.attachments.fromUrl(after)).toBe(file)
  })
  it('데이터 폴더가 링크여도 주소가 달라지고, 함께 쓰는 기록을 알아본다', async () => {
    const real = tempDir()
    const link = join(tempDir(), 'link')
    symlinkSync(real, link)
    const { core, entry, ref } = await setup(await openCore(link))
    const other = core.entries.create({ title: '다른 기록', content: `![그림](<${ref}>)` })
    expect(other.id).not.toBe(entry)
    const x = await readImage(core, ref, entry)
    expect(x.shared).toBe(true)
    await replaceImage(core, ref, entry, png(9), x.stamp)
    expect(core.attachments.resolveMany([ref], entry)[ref]).toMatch(/\?v=1$/)
  })
  it('화살표만 달기 전의 그림이 첨부에 남아 있으면 알린다', async () => {
    const { core, entry } = await setup()
    const marked = core.attachments.addBytes(entry, png(1, 2, 3, 4), '그림_주석.png', 'image/png')
    core.attachments.addBytes(entry, png(7), '다른 그림.png', 'image/png')
    expect((await readImage(core, marked.ref, entry)).same).toEqual([{ fileName: '그림.png', entryTitle: '화면', trashed: false }])
    expect(['그림_주석.png', '그림_주석_1.PNG', '그림_주석_주석.png', '그림.png'].map(rootOf)).toEqual(Array(4).fill('그림.png'))
    expect(rootOf('그림_1.png')).toBe('그림_1.png')
    // 그림 편집으로 고친 것. JPEG가 PNG가 되어도 같은 그림이지만, 이름만 같은 남남은 아니다
    expect([['사진_편집.png', '사진.jpg'], ['사진_주석_편집_2.png', '사진.png'], ['사진.png', '사진.jpg'], ['사진_편집.png', '사진 2.png']].map(([a, b]) => isKin(a!, b!))).toEqual([true, true, false, false])
  })
  it('지웠다가 다시 넣은 그림과 다른 기록에 넣은 같은 그림도 알린다', async () => {
    const { core, entry, id } = await setup()
    core.attachments.remove(id)
    const again = core.attachments.addBytes(entry, png(1, 2, 3), '새 이름.png', 'image/png')
    const other = core.entries.create({ title: '다른 기록', content: '' })
    core.attachments.addBytes(other.id, png(1, 2, 3), '화면.png', 'image/png')
    core.attachments.addBytes(other.id, png(3, 2, 1), '크기만 같음.png', 'image/png')
    const { same, shared } = await readImage(core, again.ref, entry)
    expect(shared).toBe(false)
    expect(same).toEqual([{ fileName: '화면.png', entryTitle: '다른 기록', trashed: false }, { fileName: '그림.png', entryTitle: '화면', trashed: true }])
  })
  it('복제한 기록에서 열어도 원래 기록에 남은 가리지 않은 그림을 알린다. 고쳐 저장해 크기가 달라진 그림도 찾는다', async () => {
    const { core, entry } = await setup()
    const marked = core.attachments.addBytes(entry, png(1, 2, 3, 4), '그림_주석.png', 'image/png')
    core.entries.update(entry, { content: `![](${marked.ref})` })
    const copy = core.entries.duplicate(entry).id
    expect((await readImage(core, marked.ref, copy)).same).toEqual([{ fileName: '그림.png', entryTitle: '화면', trashed: false }])
    const other = core.entries.create({ title: '다른 기록', content: '' })
    const far = core.attachments.addBytes(other.id, png(5), '화면.png', 'image/png')
    await replaceImage(core, far.ref, other.id, png(1, 2, 3, 4), (await readImage(core, far.ref, other.id)).stamp)
    expect((await readImage(core, marked.ref, copy)).same).toContainEqual({ fileName: '화면.png', entryTitle: '다른 기록', trashed: false })
  })
  it('움직이는 그림은 열지 않는다', async () => {
    const chunk = (type: string, size: number): Buffer => Buffer.concat([Buffer.from([0, 0, 0, size]), Buffer.from(type), Buffer.alloc(size + 4)])
    const [head, still, moving] = [chunk('IHDR', 13), chunk('IDAT', 9), chunk('acTL', 8)]
    expect(isMoving(png(...head, ...moving, ...still))).toBe(true)
    expect(isMoving(png(...head, ...still, ...moving))).toBe(false)
    const webp = (kind: string, flags: number): Uint8Array => new Uint8Array(Buffer.concat([Buffer.from('RIFF0000WEBP'), Buffer.from(kind), Buffer.alloc(4), Buffer.from([flags, 0, 0, 0])]))
    expect([webp('VP8X', 0x12), webp('VP8X', 0x10), webp('VP8 ', 2)].map(isMoving)).toEqual([true, false, false])
    expect([png(), new Uint8Array([0xff, 0xd8])].map(isMoving)).toEqual([false, false])
    const { core, entry } = await setup()
    const a = core.attachments.addBytes(entry, png(...head, ...moving, ...still), '움직임.png', 'image/png')
    await expect(readImage(core, a.ref, entry)).rejects.toThrow('움직이는 그림')
  })
  it('읽은 뒤에 파일이 바뀌었으면 덮어쓰지 않는다', async () => {
    const { core, entry, ref, file } = await setup()
    const { stamp } = await readImage(core, ref, entry)
    writeFileSync(file, png(5, 5, 5, 5))
    await expect(replaceImage(core, ref, entry, png(9), stamp)).rejects.toThrow('그사이 그림 파일이 바뀌었습니다')
    expect([...readFileSync(file)]).toEqual([...png(5, 5, 5, 5)])
  })
  it('형식이 다르거나, 편집을 막은 기록이거나, 첨부 폴더 밖이면 쓰지 않는다', async () => {
    const { core, entry, ref, file } = await setup()
    const { stamp } = await readImage(core, ref, entry)
    await expect(replaceImage(core, ref, entry, new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), stamp)).rejects.toThrow('이 형식의 그림')
    core.entries.update(entry, { isLocked: true })
    await expect(replaceImage(core, ref, entry, png(9), stamp)).rejects.toThrow('편집을 막아 둔')
    expect([...readFileSync(file)]).toEqual([...png(1, 2, 3)])
    const out = join(tempDir(), 'x')
    mkdirSync(out)
    writeFileSync(join(out, 'a.png'), png(1))
    await expect(readImage(core, join(out, 'a.png'), entry)).rejects.toThrow('찾지 못했습니다')
    expect(all(core.paths.attachments)).toHaveLength(1)
  })
  it('맞추면 다른 컴퓨터의 그림도 바뀌고, 원래 그림은 그쪽 첨부 휴지통에만 남는다', async () => {
    const [a, b] = await team(['가', '나'])
    const { entry, ref, file } = await setup(a!.core)
    await settle(a!, b!)
    const shown = b!.core.attachments.resolveMany([ref], entry)[ref]
    await replaceImage(a!.core, ref, entry, png(9, 9, 9, 9), (await readImage(a!.core, ref, entry)).stamp)
    // 방금 저장한 파일은 쓰는 도중일 수 있어 맞추기가 잠시 기다린다
    const past = new Date(Date.now() - 60_000)
    utimesSync(file, past, past)
    await settle(a!, b!)
    const there = b!.core.attachments.list(entry)
    expect(there).toHaveLength(1)
    expect([...readFileSync(b!.core.attachments.resolvePath(there[0]!.filePath, entry)!)]).toEqual([...png(9, 9, 9, 9)])
    // 그쪽 화면이 가리기 전의 그림을 계속 보이지 않도록 주소도 달라진다
    expect(b!.core.attachments.resolveMany([ref], entry)[ref]).not.toBe(shown)
    const was = Buffer.from(png(1, 2, 3))
    expect(all(b!.core.paths.attachments).some((x) => x.equals(was))).toBe(false)
    expect(all(a!.core.paths.attachments).some((x) => x.equals(was))).toBe(false)
    expect(a!.core.attachments.trash()).toEqual([])
    expect(b!.core.attachments.trash()).toHaveLength(1)
  })
})
