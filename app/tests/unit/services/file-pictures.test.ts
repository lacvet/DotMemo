/** 그림의 글이 색인에 들어가기까지: 서비스, 맞추기, 적는 작업은 진짜이고 읽기 창만 가짜다 */
import { statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findApi } from '../../../src/main/services/file-search/find'
import { type FileSearchDeps, FileSearchService } from '../../../src/main/services/file-search'
import { type OcrPage, PictureReader } from '../../../src/main/services/file-search/ocr'
import { fileTextSave, type PictureResult } from '../../../src/main/services/file-search/save'
import { fileText } from '../../../src/main/services/file-search/batch'
import { inlineRunner } from '../../../src/main/services/jobs'
import { withIndex } from '../../../src/main/repos/file-index'
import type { FileSearchMode, FileSearchState } from '../../../src/shared/types'
import { openCore } from './helpers'

vi.mock('electron', () => ({ ipcMain: {}, app: {}, BrowserWindow: {}, shell: {}, dialog: {} }))

/** 가짜 읽기 창. during은 읽는 도중에 할 일 */
function pages(during: (file: string) => void = () => {}) {
  const read: string[] = []
  let file = ''
  let opened = 0
  const open = async (): Promise<OcrPage> => {
    opened++
    return {
      show: (f) => { if (typeof f === 'string') file = f },
      begin: async () => ({ state: 'ok' }),
      step: async () => {
        read.push(file)
        during(file)
        return { lines: [{ text: '그림 속 견적 합계', first: true, box: [100, 200, 300, 40] }, { text: '둘째 줄', first: true, box: [100, 300, 200, 40] }], done: true }
      },
      destroy: () => {}
    }
  }
  return { open, read, opened: () => opened }
}

const services: FileSearchService[] = []
afterEach(async () => {
  for (const s of services.splice(0)) await s.shutdown()
})

async function setup(more: Partial<FileSearchDeps> = {}, during?: (file: string) => void) {
  const core = await openCore()
  const at = { mode: 'all' as FileSearchMode, battery: false, idle: 120, room: 8 * 1024 ** 3 }
  const window = pages(during)
  const sent: FileSearchState[] = []
  const errors: unknown[] = []
  const service = new FileSearchService({
    paths: () => core.paths, mode: () => at.mode, data: () => core.db, runner: inlineRunner,
    busy: () => false, onBattery: () => at.battery, idleSeconds: () => at.idle, room: () => at.room,
    pictures: () => true, reader: new PictureReader(window.open), freeBytes: () => 10 * 1024 ** 3,
    broadcast: (s) => sent.push(s), onError: (e) => errors.push(e), ...more
  })
  services.push(service)
  const attach = (name: string, title = name) => {
    const entry = core.entries.create({ title, content: '', entryDate: '2026-12-20' }).id
    const added = core.attachments.addBytes(entry, Buffer.from(`not really a picture ${name}`), name, 'image/png')
    return { entry, id: added.id, path: core.attachments.resolvePath(added.filePath, entry)! }
  }
  const search = findApi(core, () => at.mode)
  const rows = () => withIndex(core.paths.searchText, (db) => db.all<{ ref: string; state: string; tries: number }>('SELECT ref, state, tries FROM files ORDER BY ref')) ?? []
  const stored = () => withIndex(core.paths.searchText, (db) => db.get<{ n: number }>("SELECT COUNT(*) AS n FROM parts WHERE place = 'picture'")!.n) ?? 0
  return { core, service, at, window, sent, errors, attach, search, rows, stored }
}
/** 도는 것이 다 끝날 때까지 */
const until = (check: () => void): Promise<void> => vi.waitFor(check, { timeout: 5000, interval: 20 })

describe('그림의 글', () => {
  it('문서를 다 읽은 뒤 읽어 적고, 찾기에 나오며 줄마다 자리가 있다', async () => {
    const t = await setup()
    t.attach('capture.png', '캡처 기록')
    await t.service.start()
    await until(() => expect(t.rows()).toMatchObject([{ state: 'ok', tries: 0 }]))
    const found = await t.search.files({ text: '견적' })
    expect(found).toMatchObject({ total: 1, left: { docs: 0, images: 0 } })
    expect(found.hits[0]).toMatchObject({ fileName: 'capture.png', kind: 'image', at: { place: 'picture', snippet: '그림 속 견적 합계' } })
    expect(await t.search.filePiece(found.hits[0]!.at.part)).toEqual({
      text: '그림 속 견적 합계\n둘째 줄', rows: null, boxes: [[100, 200, 300, 40], [100, 300, 200, 40]], last: true
    })
    expect(t.service.state()).toMatchObject({ images: { total: 1, left: 0 }, wait: null })
    expect(t.errors).toEqual([])
  })

  it('읽는 도중에 첨부를 지우면 읽은 글을 적지 않는다', async () => {
    let t: Awaited<ReturnType<typeof setup>>
    let entry = ''
    t = await setup({}, () => t.core.entries.remove([entry]))
    entry = t.attach('gone.png').entry
    await t.service.start()
    await until(() => expect(t.window.read).toHaveLength(1))
    await until(() => expect(t.rows()).toEqual([]))
    expect(t.stored()).toBe(0)
  })

  it('읽는 도중에 그림을 가려서 바꾸면 버리고, 바뀐 그림을 새로 읽는다', async () => {
    let changed = false
    const t = await setup({}, (file) => {
      if (changed) return
      changed = true
      writeFileSync(file, 'masked picture')
      utimesSync(file, new Date(), new Date(statSync(file).mtimeMs + 5000))
    })
    t.attach('masked.png')
    await t.service.start()
    await until(() => expect(t.window.read).toHaveLength(1))
    await until(() => expect(t.rows()).toMatchObject([{ state: 'wait' }]))
    expect(t.stored()).toBe(0)
    // 다음에는 바뀐 것을 읽어 적는다
    await t.service.read()
    await until(() => expect(t.rows()).toMatchObject([{ state: 'ok' }]))
    expect(t.window.read).toHaveLength(2)
  })

  it('자리를 비우기 전에는 기다리고, 지금 읽기를 누르면 바로 읽는다', async () => {
    const t = await setup()
    t.at.idle = 0
    t.attach('a.png')
    await t.service.start()
    await until(() => expect(t.service.state().wait).toBe('away'))
    expect(t.window.opened()).toBe(0)
    await t.service.read()
    await until(() => expect(t.rows()).toMatchObject([{ state: 'ok' }]))
  })

  it('메모리가 1GB도 없으면 지금 읽기로도 열지 않고 까닭을 말한다', async () => {
    const t = await setup()
    t.at.room = 1024 ** 3 - 1
    t.attach('a.png')
    await t.service.start()
    await t.service.read()
    await until(() => expect(t.service.state().wait).toBe('memory'))
    expect(t.window.opened()).toBe(0)
  })

  it("'문서만'이면 읽지 않고, 읽어 둔 그림도 찾기에서 뺀다", async () => {
    const t = await setup()
    t.at.mode = 'docs'
    t.attach('a.png')
    await t.service.start()
    await until(() => expect(t.rows()).toMatchObject([{ state: 'wait' }]))
    await new Promise((done) => setTimeout(done, 100))
    expect(t.window.opened()).toBe(0)
    expect(t.service.state()).toMatchObject({ images: { total: 0, left: 0 } })
    t.at.mode = 'all'
    t.service.changed('settings')
    await until(() => expect(t.rows()).toMatchObject([{ state: 'ok' }]))
    expect((await t.search.files({ text: '견적' })).total).toBe(1)
    t.at.mode = 'docs'
    expect((await t.search.files({ text: '견적' })).total).toBe(0)
  })

  it('읽다가 창이 세 번 죽는 그림은 broken이 된다', async () => {
    const t = await setup()
    t.attach('crash.png')
    const data = { dataDir: t.core.paths.dataDir, indexDir: t.core.paths.searchText }
    await fileText({ ...data, mode: 'docs', limitMs: 1000, rest: 0 }, () => {})
    const file = withIndex(data.indexDir, (db) => db.get<{ id: number; ref: string; size: number; mtime: number }>('SELECT id, ref, size, mtime FROM files'))!
    const retry: PictureResult = { ...file, state: 'retry', lines: [], cut: false }
    for (const tries of [1, 2]) {
      expect(fileTextSave({ ...data, results: [retry] })).toEqual({ imagesLeft: 1, written: 0 })
      expect(t.rows()).toMatchObject([{ state: 'wait', tries }])
    }
    expect(fileTextSave({ ...data, results: [retry] })).toEqual({ imagesLeft: 0, written: 1 })
    expect(t.rows()).toMatchObject([{ state: 'broken' }])
  })

  it('snotion.db를 읽지 못하면 아무것도 적지 않는다', async () => {
    const t = await setup()
    t.attach('a.png')
    const data = { dataDir: t.core.paths.dataDir, indexDir: t.core.paths.searchText }
    await fileText({ ...data, mode: 'docs', limitMs: 1000, rest: 0 }, () => {})
    const file = withIndex(data.indexDir, (db) => db.get<{ id: number; ref: string; size: number; mtime: number }>('SELECT id, ref, size, mtime FROM files'))!
    const result: PictureResult = { ...file, state: 'ok', lines: [{ text: '글', box: [0, 0, 1, 1] }], cut: false }
    expect(fileTextSave({ dataDir: join(data.dataDir, 'nowhere'), indexDir: data.indexDir, results: [result] })).toEqual({ imagesLeft: 1, written: 0 })
    expect(t.stored()).toBe(0)
  })
})
