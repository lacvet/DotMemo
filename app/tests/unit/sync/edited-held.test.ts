/** 고친 첨부를 보내지 않고 까닭을 알리는 때를 본다 */
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { attached, files, old, pathOf, type Pc, quiet, rejoin, save, settle, team, trash } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('보내지 않고 알릴 때', () => {
  const PK = Buffer.from('504b0304', 'hex')
  const OLE = Buffer.from('d0cf11e0a1b11ae1', 'hex')
  const put = (f: string, head: Buffer, text: string, seconds = 60): void => { writeFileSync(f, Buffer.concat([head, Buffer.from(text)])); old(f, seconds) }
  const make = async (name: string, bytes: Buffer): Promise<{ a: Pc; b: Pc; entry: string; id: string }> => {
    const [a, b] = (await team(['회사', '집'])) as [Pc, Pc]
    const entry = a.core.entries.create({ title: '회의' }).id
    const { id } = a.core.attachments.addBytes(entry, bytes, name, '')
    await settle(a, b)
    old(pathOf(b, id), 3600)
    return { a, b, entry, id }
  }
  const has = (p: Pc, entry: string, text: string): boolean => p.core.attachments.list(entry).some((x) => readFileSync(pathOf(p, x.id)).includes(text))

  it.each([
    ['표.xlsx', PK, [PK, OLE]], ['글.docx', PK, [PK, OLE]], ['발표.pptx', OLE, [PK, OLE]], ['한글.hwpx', PK, [PK]], ['묶음.zip', PK, [PK]], ['옛 표.xls', OLE, [OLE]], ['옛 한글.hwp', OLE, [OLE]],
    ['문서.PDF', Buffer.from('%PDF-1.7'), [Buffer.from('\ufeff%PDF-1.7')]], ['그림.png', Buffer.from('89504e470d0a', 'hex'), [Buffer.from('89504e470d0a', 'hex')]],
    ['사진.jpg', Buffer.from('ffd8ffe0', 'hex'), [Buffer.from('ffd8ffe1', 'hex')]], ['움직임.gif', Buffer.from('GIF89a'), [Buffer.from('GIF87a')]]
  ])('%s의 앞부분이 확장자와 맞지 않게 바뀌면 보내지 않고 알린다', async (name, first, heads) => {
    const { a, b, entry, id } = await make(name, Buffer.concat([first, Buffer.from('처음')]))
    put(pathOf(a, id), Buffer.from('<DRM>'), '암호화한 내용')
    for (let i = 0; i < 2; i++) {
      expect((await settle(a, b))[0]).toMatchObject({ waiting: false, sent: 0, held: expect.stringContaining(`첨부 ‘${name}’를 보내지 않았습니다. 파일의 형식이 달라졌습니다.`) })
      expect(has(b, entry, '처음')).toBe(true)
    }
    expect(trash(b)).toEqual([])
    // 제대로 다시 저장하면 보낸다
    for (const [i, head] of (heads as Buffer[]).entries()) {
      put(pathOf(a, a.core.attachments.list(entry)[0]!.id), head, `다시 저장 ${i}`, 50 - i)
      expect((await settle(a, b)).map((r) => r.held)).toEqual(Array(8).fill(null))
      expect(has(b, entry, `다시 저장 ${i}`)).toBe(true)
    }
  })
  it('바뀐 파일을 읽지 않고 기억해 두었다가 알린다', async () => {
    const { a, b, id } = await make('표.xlsx', Buffer.concat([PK, Buffer.from('처음')]))
    put(pathOf(a, id), Buffer.from('<DRM>'), '암호화한 내용')
    await settle(a, b)
    const find = vi.spyOn(SyncFolder.prototype, 'findFile')
    reads.length = 0
    expect((await a.sync()).held).toContain('형식이 달라졌습니다')
    expect(reads).toEqual([])
    expect(find).not.toHaveBeenCalled()
  })
  it('처음부터 확장자와 맞지 않던 파일을 두 컴퓨터가 같은 내용으로 고친 뒤에도 다시 고치면 보낸다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(pathOf(a, id), '먼저')
    await a.sync()
    save(pathOf(a, a.core.attachments.list(entry)[0]!.id), '같은 내용', 50)
    await a.sync()
    save(pathOf(b, id), '같은 내용', 40)
    await settle(b)
    expect(files(b, entry)).toEqual({ '표.xlsx': '같은 내용' })
    expect(b.core.attachments.list(entry)[0]!.id).toBe(a.core.attachments.list(entry)[0]!.id)
    // 그 파일을 올린 컴퓨터가 폴더에서 빠졌다. 바뀌기 전의 파일과 견줄 수 없다
    rmSync(join(a.folder.root, 'devices', a.folder.device), { recursive: true })
    rmSync(join(b.folder.root, 'devices', b.folder.device, 'files'), { recursive: true, force: true })
    save(pathOf(b, b.core.attachments.list(entry)[0]!.id), '다시 고침', 30)
    expect(await b.sync()).toMatchObject({ held: null, waiting: false })
    const [c] = await team(['C'], b.folder.root)
    await settle(b, c!)
    expect(files(c!, entry)).toEqual({ '표.xlsx': '다시 고침' })
  })

  it('처음부터 확장자와 맞지 않던 파일은 고쳐도 그대로 보낸다', async () => {
    const { a, b, entry, id } = await make('표.xls', Buffer.from('<html>처음</html>'))
    for (const [i, text] of ['<html>고침</html>', '이름,값'].entries()) {
      put(pathOf(a, i ? a.core.attachments.list(entry)[0]!.id : id), Buffer.from(text), '', 60 - i)
      expect((await settle(a, b)).map((r) => r.held)).toEqual(Array(8).fill(null))
      expect(has(b, entry, text)).toBe(true)
    }
    // 5.12.2에서 막 올려 적어 둔 것이 없으면 폴더에 있는 예전 파일을 본다
    for (const p of [a, b]) p.core.db.run("DELETE FROM sync_meta WHERE key LIKE 'raw/%' OR key LIKE 'file/%'")
    old(pathOf(b, b.core.attachments.list(entry)[0]!.id), 3600)
    put(pathOf(a, a.core.attachments.list(entry)[0]!.id), Buffer.from('<html>올린 뒤</html>'), '', 40)
    await settle(a, b)
    expect(has(b, entry, '올린 뒤')).toBe(true)
  })
  it('형식이 달라진 파일이 있는데 다른 컴퓨터가 고친 파일이 오면, 어느 쪽도 바꾸지 않고 알린다', async () => {
    const { a, b, entry, id } = await make('표.xlsx', Buffer.concat([PK, Buffer.from('처음')]))
    put(pathOf(a, id), Buffer.from('<DRM>'), '암호화한 내용')
    put(pathOf(b, id), PK, '집에서 고침')
    const r = await settle(b, a)
    expect(r.at(-1)!.held).toContain('형식이 달라졌습니다')
    expect(has(b, entry, '집에서 고침')).toBe(true)
    expect(has(a, entry, '암호화한 내용')).toBe(true)
    // 떼면 집에서 고친 파일을 받는다
    a.core.attachments.remove(id)
    await settle(a, b)
    for (const p of [a, b]) expect(p.core.attachments.list(entry).map((x) => readFileSync(pathOf(p, x.id)).includes('집에서 고침'))).toEqual([true])
    await quiet(a, b)
  })
  it('다시 이을 때 형식이 달라진 파일은 사본으로도 보내지 않는다', async () => {
    const { a, b, entry, id } = await make('표.xlsx', Buffer.concat([PK, Buffer.from('처음')]))
    put(pathOf(a, id), Buffer.from('<DRM>'), '암호화한 내용')
    const again = await rejoin(a)
    const r = await settle(again, b)
    expect(r[0]!.held).toContain('형식이 달라졌습니다')
    expect(b.core.attachments.list(entry)).toHaveLength(1)
    expect(has(b, entry, '처음')).toBe(true)
    expect(has(again, entry, '암호화한 내용')).toBe(true)
  })
  it('한 기록에 하루 동안 충돌 사본이 열 개 생기면 더 만들지 않고 미루며, 사본을 지우면 이어서 맞춘다', async () => {
    const { pcs, entry } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const main = (p: Pc): string => p.core.attachments.list(entry).find((x) => x.fileName === '표.xlsx')!.id
    let held: string | null = null
    for (let i = 0; i < 14; i++) {
      for (const p of pcs) save(pathOf(p, main(p)), `${p.name}의 ${i}번째`, 200 - i)
      for (const r of [await a.sync(), await b.sync(), await a.sync(), await b.sync()]) held = r.held ?? held
    }
    for (const p of pcs) expect(p.core.attachments.list(entry).filter((x) => x.fileName.includes('(충돌 사본)'))).toHaveLength(10)
    expect(held).toBe('‘회의’ 기록에 하루 동안 충돌 사본이 10개 생겨 더 만들지 않고 미뤘습니다. 파일은 컴퓨터마다 그대로 있습니다. 필요 없는 사본을 지우면 이어서 맞춥니다.')
    for (const p of pcs) expect(readFileSync(pathOf(p, main(p)), 'utf8')).toBe(`${p.name}의 13번째`)
    for (const x of a.core.attachments.list(entry)) if (x.fileName.includes('(충돌 사본)')) a.core.attachments.remove(x.id)
    await settle(a, b)
    for (const p of pcs) expect(Object.values(files(p, entry)).sort()).toEqual(['A의 13번째', 'B의 13번째'])
    await quiet(a, b)
  })
})
