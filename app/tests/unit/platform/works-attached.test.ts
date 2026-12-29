/** 기록에 붙인 그림을 최근 작업에 적는 길. 기록과 그림이 지워진 때와, 5.18.0이 같은 목록을 연 때 */
import { existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const opened: string[] = []
vi.mock('electron', () => ({ app: { getPath: () => '/없음' }, dialog: {}, BrowserWindow: class {}, nativeImage: { createThumbnailFromPath: async (p: string) => ({ isEmpty: () => false, toDataURL: () => `data:${p}` }) } }))
vi.mock('../../../src/main/platform/tool-windows', () => ({ allowMic: vi.fn(), allowCapture: vi.fn(), openToolWindow: vi.fn() }))
vi.mock('../../../src/main/platform/os', () => ({ os: { files: { open: async (p: string) => { opened.push(p); return '' }, show: vi.fn() } } }))
import type { Core } from '../../../src/main/core'
import { IN_ENTRY, MOST, Works } from '../../../src/main/platform/works'
import { worksApi } from '../../../src/main/platform/works-api'
import { attach } from '../../../src/main/tools/capture/attach'
import { swapPicture } from '../../../src/main/tools/paint/put'
import { dirKey, type ToolDef, TOOLS } from '../../../src/shared/tools/registry'
import type { Place } from '../../../src/shared/tools/place'
import type { WorkItem } from '../../../src/shared/tools/works'
import { openCore, PNG, tempDir } from '../services/helpers'
import { Works as OldWorks } from './old/works-5.18'

const png = new Uint8Array(PNG)
let clock = 0
const options = { now: () => new Date(Date.UTC(2026, 11, 25) + ++clock * 1000), changed: () => {}, onError: (e: unknown) => { throw e } }
let core: Core
let file: string
let works: Works
let edited: [string, string][]
let off: string[]
/** 도구를 켜며 건넨 것 */
let given: [string, unknown][]
const api = (settings: Record<string, string> = {}) => worksApi({
  works, core, settings: () => settings, isOff: (t: ToolDef) => off.includes(t.id), open: (t, x) => void given.push([t.id, x]), ask: async () => '/영상/고른 것.mp4', edit: async (ref, entry) => void edited.push([ref, entry])
})
/** 찍은 그림을 새 기록에 붙이고 적는다 */
function put(title = '주간 회의'): { place: Place; ref: string; file: string; id: string } {
  const e = core.entries.create({ title, content: '앞 글' })
  const { place, made } = attach(core, { png, layers: null }, { type: 'entry', id: e.id })
  works.keepAttached('capture', made)
  return { place, ref: made.ref, file: join(core.paths.attachments, made.ref), id: made.id }
}
const only = async (): Promise<WorkItem> => {
  const list = await api().list()
  expect(list).toHaveLength(1)
  return list[0]!
}
beforeEach(async () => {
  core = await openCore()
  file = join(tempDir(), 'tool-works.json')
  works = new Works(file, options)
  ;[edited, off, given] = [[], [], []]
  opened.length = 0
})

describe('기록에 붙인 그림', () => {
  it('붙인 도구와 기록을 알리고, 열면 그 기록의 그림을 고친다', async () => {
    const { place, ref, file: at } = put()
    const w = await only()
    expect(w).toMatchObject({ tool: 'capture', lost: false, path: null, entry: { id: place.id, title: '주간 회의' } })
    expect(w.version).toBeGreaterThan(0)
    expect(await api().picture(w.id)).toBe(`data:${at}`)
    await api().open(w.id)
    expect(edited).toEqual([[ref, place.id]])
    // 적은 것에는 기록의 제목도, 첨부 파일의 자리도 없다
    expect(readFileSync(file, 'utf8')).not.toMatch(/주간 회의|attachments/)
  })
  it('기록의 제목을 바꾸면 바꾼 제목이 보인다', async () => {
    const { place } = put()
    core.entries.update(place.id, { title: '월간 회의' })
    expect((await only()).entry!.title).toBe('월간 회의')
  })
  it('그림을 지우면 열지 않고 까닭을 알리고, 되돌리면 다시 열린다', async () => {
    const { id } = put()
    const undo = core.attachments.remove(id)!
    const w = await only()
    expect([w.lost, w.entry!.title]).toEqual([true, ''])
    expect(await api().picture(w.id)).toBeNull()
    await expect(api().open(w.id)).rejects.toThrow('기록에서 지웠거나 휴지통에 있는')
    core.attachments.undoRemove(undo)
    await api().open((await only()).id)
    expect(edited).toHaveLength(1)
  })
  it('기록이 휴지통에 있거나 완전히 지워졌으면 제목도 보이지 않는다', async () => {
    const { place } = put()
    core.entries.remove([place.id])
    expect(await only()).toMatchObject({ lost: true, entry: { title: '' } })
    core.entries.restore([place.id])
    expect((await only()).lost).toBe(false)
    core.entries.remove([place.id])
    core.entries.purge([place.id])
    const w = await only()
    expect(w).toMatchObject({ lost: true, entry: { title: '' }, version: 0 })
    await expect(api().open(w.id)).rejects.toThrow('휴지통')
    await api().forget(w.id)
    expect(await api().list()).toEqual([])
  })
  it('파일이 앱 밖에서 없어졌거나 다른 데이터 폴더를 열었을 때도 까닭을 알린다', async () => {
    rmSync(put().file)
    expect((await only()).lost).toBe(true)
    core = await openCore()
    expect((await only()).lost).toBe(true)
  })
  it('고쳐서 새로 붙이면 앞의 그림 대신 새 그림 하나만 남고, 같은 그림을 바꾸면 새로 읽는다', async () => {
    const { place, ref, file: at } = put()
    const next = core.attachments.addBytes(place.id, png, '고침.png', 'image/png')
    expect(swapPicture(core.entries.require(place.id).content, (x) => x === ref, 0, next.ref)).toContain(next.ref)
    works.keepAttached('paint', next, ref)
    expect(await only()).toMatchObject({ tool: 'paint', title: '고침.png' })
    works.keepAttached('capture', { entryId: place.id, ref, fileName: 'a.png' })
    const before = (await api().list())[0]!.version
    writeFileSync(at, Buffer.concat([PNG, Buffer.alloc(9)]))
    utimesSync(at, new Date(), new Date(Date.now() + 5000))
    expect((await api().list())[0]!.version).not.toBe(before)
  })
  it('회사가 끈 도구가 붙인 것은 보이지 않는다', async () => {
    put()
    off = ['capture']
    expect(await api().list()).toEqual([])
  })
  it('어느 기록인지 적히지 않은 줄은 버린다', () => {
    writeFileSync(file, JSON.stringify([{ tool: IN_ENTRY, key: 'a/b.png', title: 'b', at: 'x' }, { tool: IN_ENTRY, key: 'a/c.png', title: 'c', at: 'x', by: 'capture', entry: 'a' }]))
    expect(works.list().map((w) => w.key)).toEqual(['a/c.png'])
  })
})

describe('5.18.0이 같은 목록을 열면', () => {
  const known = new Set(TOOLS.map((t) => t.id))
  it('붙인 그림은 보이지 않고 나머지는 그대로 보이며, 다시 적어도 남는다', async () => {
    works.keep('paint', { key: 'draft', title: '그리던 것' })
    const { place, ref } = put()
    const old = new OldWorks(file, options)
    // 5.18.0의 '도구' 화면은 등록 표에 없는 도구의 것을 뺀다
    expect(old.list().filter((w) => known.has(w.tool)).map((w) => w.title)).toEqual(['그리던 것'])
    // 그림 편집의 최근 그림(works('paint'))에도 섞이지 않는다
    expect(old.list('capture')).toEqual([])
    expect(old.list().some((w) => w.lost)).toBe(false)
    old.keep('capture', { key: '/그림/a.png', title: 'a.png', path: '/그림/a.png' })
    old.drop('paint', 'draft')
    works = new Works(file, options)
    const list = await api().list()
    expect(list.map((w) => [w.tool, w.title, w.entry?.id])).toEqual([['capture', 'a.png', undefined], ['capture', expect.stringMatching(/^capture_/), place.id]])
    await api().open(list[1]!.id)
    expect(edited).toEqual([[ref, place.id]])
  })
  it('5.18.0이 적은 목록을 그대로 읽고, 정한 수를 넘지 않는다', () => {
    const old = new OldWorks(file, options)
    for (let i = 0; i < MOST; i++) old.keep('capture', { key: String(i), title: String(i), note: '1 MB' })
    works = new Works(file, options)
    expect(works.list()).toEqual(old.list())
    put()
    expect(works.list()).toHaveLength(MOST)
  })
})

it('저장 폴더는 없으면 만들어 열고, 모르는 도구면 거절한다', async () => {
  const dir = join(tempDir(), '새 폴더', 'DotMemo')
  await api({ [dirKey('capture')]: dir }).openDir('capture')
  expect([existsSync(dir), opened]).toEqual([true, [dir]])
  await expect(api().openDir('../x')).rejects.toThrow('파일로 저장하지 않는')
  writeFileSync(join(dir, 'x'), '')
  await expect(api({ [dirKey('capture')]: join(dir, 'x', 'y') }).openDir('capture')).rejects.toThrow('만들지 못했습니다')
})
describe('바로 할 일', () => {
  it('최근 작업의 파일을 열거나 새로 고를 때 할 일을 함께 넘긴다. 글이 아니면 버린다', async () => {
    const path = join(tempDir(), '녹화.mp4')
    writeFileSync(path, 'x')
    works.keep('record', { key: path, title: '녹화.mp4', path })
    const { id } = await only()
    await api().open(id, 'trim')
    await api().pick('video', 'hide')
    await api().open(id)
    await api().pick('video', { evil: 1 } as never)
    expect(given).toEqual([
      ['video', { files: [path], job: 'trim' }], ['video', { files: ['/영상/고른 것.mp4'], job: 'hide' }],
      ['video', { files: [path] }], ['video', { files: ['/영상/고른 것.mp4'] }]
    ])
  })
})
