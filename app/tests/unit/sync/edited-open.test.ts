/** 다른 프로그램에서 열어 둔 채 고친 첨부를 받을 때를 본다 */
import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { attached, COPY, files, openInApp, pathOf, type Pc, quiet, save, settle } from './attached'
import { locks, reads } from './busy'

vi.mock('node:fs', async (load) => (await import('./busy')).busyFs(load))
afterEach(() => { vi.restoreAllMocks(); locks.clear(); reads.length = 0 })

describe('열어 둔 채 받을 때', () => {
  it('앱에서 연 뒤에 바뀐 파일을 덮어 저장하면, 받은 파일을 사본으로 남기고 알린다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    const at = openInApp(b, id)
    save(pathOf(a, id), 'A가 고침')
    await a.sync()
    await b.sync()
    expect(readFileSync(at, 'utf8')).toBe('A가 고침')
    save(at, 'B가 처음 내용에서 고침', 30)
    const told = await b.sync()
    expect(told.conflicts).toEqual([{ id: entry, title: `${COPY} (회의)` }])
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': 'B가 처음 내용에서 고침', [COPY]: 'A가 고침' })
    await quiet(a, b)
    // 같은 프로그램에서 이어서 저장하는 것은 사본을 만들지 않는다
    save(at, 'B가 또 고침', 20)
    await settle(a, b)
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': 'B가 또 고침', [COPY]: 'A가 고침' })
    // 그대로 열어 둔 채 또 받았다
    save(pathOf(a, a.core.attachments.list(entry).find((x) => x.fileName === '표.xlsx')!.id), 'A가 또 고침', 15)
    await settle(a, b)
    save(at, 'B가 세 번째로 고침', 10)
    await settle(b, a)
    for (const p of pcs) expect(Object.values(files(p, entry)).sort()).toEqual(['A가 고침', 'A가 또 고침', 'B가 세 번째로 고침'])
    await quiet(a, b)
  })
  it('앱에서 다시 열었거나 연 뒤에 바뀌지 않았으면 사본을 만들지 않는다', async () => {
    const { pcs, entry, id } = await attached(['A', 'B'])
    const [a, b] = pcs as [Pc, Pc]
    save(openInApp(b, id), 'B가 고침')
    await settle(b, a)
    save(pathOf(a, a.core.attachments.list(entry)[0]!.id), 'A가 고침', 40)
    await settle(a, b)
    save(openInApp(b, b.core.attachments.list(entry)[0]!.id), 'B가 받은 것을 고침', 30)
    expect((await settle(b, a)).flatMap((r) => r.conflicts)).toEqual([])
    for (const p of pcs) expect(files(p, entry)).toEqual({ '표.xlsx': 'B가 받은 것을 고침' })
    await quiet(a, b)
  })
})
