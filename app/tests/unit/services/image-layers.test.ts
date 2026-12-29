/** 레이어 자료가 그림을 따라다니는지, 그림이 사라지면 남지 않는지 본다 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Core } from '../../../src/main/core'
import { readImage, replaceImage } from '../../../src/main/services/image-edit'
import { openCore } from './helpers'

const png = (...rest: number[]): Uint8Array => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...rest])
const DATA = new Uint8Array([7, 7, 7])
const kept = (c: Core): string[] => (existsSync(c.paths.imageLayers) ? readdirSync(c.paths.imageLayers) : [])
async function setup(): Promise<{ c: Core; entry: string; id: string; ref: string; open(ref?: string): Promise<number[] | null> }> {
  const c = await openCore()
  const entry = c.entries.create({ title: '화면' }).id
  const a = c.attachments.addBytes(entry, png(1), '그림.png', 'image/png', DATA)
  return { c, entry, id: a.id, ref: a.ref, open: async (ref = a.ref) => { const x = (await readImage(c, ref, entry)).layers; return x && [...x] } }
}

describe('레이어 자료', () => {
  it('첨부 폴더 밖에 두고, 같은 그림을 열면 함께 준다', async () => {
    const { c, open } = await setup()
    expect(await open()).toEqual([...DATA])
    expect(readdirSync(c.paths.attachments, { recursive: true }).filter((f) => String(f).includes('.'))).toHaveLength(1)
    expect(kept(c)).toHaveLength(1)
  })
  it('깨졌거나 없으면 합친 그림만 연다', async () => {
    const { c, open } = await setup()
    const file = join(c.paths.imageLayers, kept(c)[0]!)
    const bytes = readFileSync(file)
    bytes[bytes.length - 1]! ^= 1
    writeFileSync(file, bytes)
    expect(await open()).toBeNull()
    writeFileSync(file, 'SN')
    expect(await open()).toBeNull()
    rmSync(file)
    expect(await open()).toBeNull()
  })
  it('휴지통에 있는 동안 남고, 되돌리거나 꺼내면 함께 돌아온다', async () => {
    const { c, id, open } = await setup()
    const undo = c.attachments.remove(id)!
    await c.attachments.sweepLayers()
    expect(kept(c)).toHaveLength(1)
    c.attachments.undoRemove(undo)
    expect(await open()).toEqual([...DATA])
    const again = c.attachments.remove(id)!
    expect(await open(c.attachments.restoreTrash(again.stored!).ref)).toEqual([...DATA])
  })
  it('휴지통에서 지우거나 기록을 영구 삭제하면 함께 사라진다', async () => {
    const { c, id } = await setup()
    c.attachments.removeTrash([c.attachments.remove(id)!.stored!])
    await c.attachments.sweepLayers()
    expect(kept(c)).toEqual([])
    const e = c.entries.create({ title: '둘째' }).id
    c.attachments.addBytes(e, png(2), '그림.png', 'image/png', DATA)
    c.entries.remove([e])
    c.purge([e])
    await c.attachments.sweepLayers()
    expect(kept(c)).toEqual([])
  })
  it('30일이 지나 휴지통에서 지워지면 함께 사라지고, 앱 밖에서 지운 그림의 자료도 치운다', async () => {
    const { c, id, entry } = await setup()
    c.attachments.remove(id)
    c.attachments.expireTrash(new Date(Date.now() + 31 * 86_400_000))
    const a = c.attachments.addBytes(entry, png(2), '둘째.png', 'image/png', DATA)
    rmSync(join(c.paths.attachments, ...a.ref.split('/')))
    await c.attachments.sweepLayers()
    expect(kept(c)).toEqual([])
  })
  it('같은 그림이 다른 기록에 남아 있으면 두고, 크기만 같은 다른 그림은 짝으로 보지 않는다', async () => {
    const { c, id } = await setup()
    const other = c.entries.create({ title: '다른 기록' }).id
    const b = c.attachments.addBytes(other, png(1), '사본.png', 'image/png')
    c.attachments.addBytes(other, png(9), '크기만 같음.png', 'image/png')
    c.attachments.removeTrash([c.attachments.remove(id)!.stored!])
    await c.attachments.sweepLayers()
    expect(kept(c)).toHaveLength(1)
    c.attachments.removeTrash([c.attachments.remove(b.id)!.stored!])
    await c.attachments.sweepLayers()
    expect(kept(c)).toEqual([])
  })
  it('첨부 폴더를 읽지 못하면 아무것도 지우지 않는다', async () => {
    const { c, ref } = await setup()
    rmSync(join(c.paths.attachments, ref.split('/')[0]!), { recursive: true })
    // 폴더가 있을 자리에 파일이 있다
    rmSync(c.paths.attachments, { recursive: true })
    writeFileSync(c.paths.attachments, '')
    await expect(c.attachments.sweepLayers()).rejects.toThrow()
    expect(kept(c)).toHaveLength(1)
    rmSync(c.paths.attachments)
    mkdirSync(c.paths.attachments)
  })
})

describe('그림을 바꿀 때', () => {
  it('예전 자료는 끝나기 전에 사라진다. 가리기 전의 그림이 들어 있다', async () => {
    const { c, entry, ref, open } = await setup()
    const next = new Uint8Array([8, 8])
    await replaceImage(c, ref, entry, png(5), (await readImage(c, ref, entry)).stamp, next)
    expect(await open()).toEqual([8, 8])
    expect(kept(c)).toHaveLength(1)
    await replaceImage(c, ref, entry, png(6), (await readImage(c, ref, entry)).stamp, null)
    expect([await open(), kept(c)]).toEqual([null, []])
  })
  it('합친 그림이 전과 똑같아도 새 자료를 쓰고, 레이어를 모두 없앴으면 지운다', async () => {
    const { c, entry, ref, open } = await setup()
    await replaceImage(c, ref, entry, png(1), (await readImage(c, ref, entry)).stamp, new Uint8Array([3]))
    expect(await open()).toEqual([3])
    await replaceImage(c, ref, entry, png(1), (await readImage(c, ref, entry)).stamp, null)
    expect([await open(), kept(c)]).toEqual([null, []])
  })
  it('첨부 폴더가 보이지 않으면 아무것도 지우지 않는다. 떼어 낸 드라이브에 있을 수 있다', async () => {
    const { c, open } = await setup()
    const away = `${c.paths.attachments}-away`
    renameSync(c.paths.attachments, away)
    await expect(c.attachments.sweepLayers()).rejects.toThrow()
    renameSync(away, c.paths.attachments)
    await c.attachments.sweepLayers()
    expect(await open()).toEqual([...DATA])
  })
})
