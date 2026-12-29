/** 저장하고 끝내는 차례: 어느 자리에 무엇이 들어 있는지 틀리게 말하지 않고, 끝낼 때 잃을 것을 말없이 버리지 않는다 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Arrival, Handed, PaintInbox, PictureHome, Spot } from '../../../../src/shared/tools/paint'
import { pictureOf } from './fake-engine'

type Call = [name: string, ...args: unknown[]]
const h = vi.hoisted(() => ({
  calls: [] as unknown[][], fail: new Map<string, string>(), slow: new Map<string, Promise<void>>(), seq: 100,
  confirm: async (): Promise<boolean> => true
}))
await vi.hoisted(async () => (await import('./fake-engine')).install())
vi.mock('../../../../src/renderer/src/lib/api', () => {
  const answers: Record<string, (r: never) => unknown> = {
    drafts: () => [], draftStart: () => `draft-${++h.seq}`, save: () => ({ id: ++h.seq, name: `저장${h.seq}.png`, made: true, writable: true }),
    put: (r: { home: PictureHome }) => ({ home: { ...r.home, stamp: 'new', own: true }, notes: [] }),
    add: () => ({ home: { entryId: 'e', title: '일지', ref: 'e/x.png', fileName: 'x.png', stamp: 's', nth: 0, own: true, shared: false, same: [] }, notes: [] })
  }
  const paint = new Proxy({}, { get: (_t, k: string) => async (...a: unknown[]) => {
    h.calls.push([k, ...a])
    if (h.fail.has(k)) throw new Error(h.fail.get(k))
    await h.slow.get(k)
    return answers[k]?.(a[0] as never)
  } })
  return { api: { still: false, on: () => () => {}, lock: { state: async () => ({ enabled: false }) }, paint } }
})
vi.mock('../../../../src/renderer/src/lib/toast', () => ({
  useToasts: { getState: () => ({ push: (x: { message: string }) => h.calls.push(['refusal', x.message]) }) },
  toast: (m: string) => h.calls.push(['toast', m]), toastError: (e: unknown) => h.calls.push(['broken', String(e)])
}))
vi.mock('../../../../src/renderer/src/ui', () => ({ confirm: () => h.confirm() }))
vi.mock('../../../../src/renderer/src/features/tools/paint/view/SaveDialog', () => ({ askHow: async () => ({ replace: false }) }))
vi.mock('../../../../src/renderer/src/features/tools/paint/view/PlaceDialog', () => ({ askPlace: async () => ({ type: 'journal' }) }))
vi.mock('../../../../src/renderer/src/features/tools/paint/view/ExportDialog', () => ({ askExport: async () => null }))

const { closeFile, take } = await import('../../../../src/renderer/src/features/tools/paint/actions')
const { putPicture, placePicture } = await import('../../../../src/renderer/src/features/tools/paint/saving')
const { saveFile, saveOver } = await import('../../../../src/renderer/src/features/tools/paint/exporting')
const { paint, usePaint } = await import('../../../../src/renderer/src/features/tools/paint/store')

const inbox = (o: Partial<PaintInbox>): PaintInbox => ({ closing: false, quitting: false, pictures: [], resume: [], coming: false, failed: [], first: 'file', job: null, shoots: true, ...o })
let arrivals = 0
const given = (o: Partial<Handed>): Arrival => ({ id: ++arrivals, name: '가.png', bytes: pictureOf(600, 400), layers: null, crop: null, home: null, spot: null, into: null, fresh: false, ...o })
const spot = (id: number): Spot => ({ id, name: `원래${id}.png`, made: false, writable: true })
const said = (...names: string[]): Call[] => (h.calls as Call[]).filter(([k]) => names.includes(k))
const clear = (): void => void h.calls.splice(0)
/** 이어 하기까지 다 적을 때까지 */
const rest = (ms = 80): Promise<void> => new Promise((r) => setTimeout(r, ms))
async function open(o: Partial<Handed>): Promise<void> {
  await take(inbox({ pictures: [given(o)] }))
  await rest()
}
async function change(): Promise<void> {
  await paint.layers.add()
  await rest(400)
}
/** 아래 줄에 ‘편집 중인 상태를 저장해 두었습니다’라고 보이는지 */
const isKept = (): boolean => usePaint.getState().kept.has(usePaint.getState().doc!.file)
const original = (): Spot => usePaint.getState().origins.get(usePaint.getState().doc!.file)!.spots.find((x) => !x.made)!
afterEach(() => {
  h.fail.clear()
  h.slow.clear()
  h.confirm = async () => true
  clear()
})

describe('파일마다 무엇이 들어 있는지', () => {
  it('파일로 저장한 뒤 고쳐서 일지에 붙였으면, 다시 파일로 저장할 때 새로 쓴다', async () => {
    await open({ spot: spot(1) })
    expect(isKept()).toBe(false)
    await change()
    expect(isKept()).toBe(true)
    await saveFile()
    expect(isKept()).toBe(false)
    expect(said('save')).toHaveLength(1)
    await saveFile()
    expect(said('save')).toHaveLength(1)
    expect(said('toast').at(-1)![1]).toContain('저장한 뒤로 고친 것이 없습니다.')
    await change()
    await placePicture()
    expect(said('add')).toHaveLength(1)
    await saveFile()
    expect(said('save')).toHaveLength(2)
  })
  it('새 파일로 저장한 뒤에도 원래 파일에 저장할 수 있다. 같은 것을 두 번 쓰지는 않는다', async () => {
    await open({ spot: spot(2) })
    await saveOver(original())
    expect(said('saveOver')).toHaveLength(0)
    await change()
    await saveFile()
    await saveOver(original())
    expect(said('saveOver')).toHaveLength(1)
    await saveOver(original())
    expect(said('saveOver')).toHaveLength(1)
    // 새 파일에는 같은 그림이 들어 있다
    await saveFile()
    expect(said('save')).toHaveLength(1)
  })
})
it('이어 하기 파일을 지우지 못해도 저장한 것은 저장했다고 하고, 남은 것을 알린다. 다음에 고치면 새 파일에 적고 다시 지운다', async () => {
  await open({ spot: spot(3) })
  await change()
  const old = said('draftState').at(-1)![1]
  h.fail.set('draftDrop', '파일을 다룰 권한이 없습니다.')
  clear()
  await saveFile()
  expect(said('refusal', 'broken')).toEqual([])
  expect(said('toast')[0]![1]).toMatch(/으로 저장했습니다\. 저장했지만 이어 하기 파일을 지우지 못했습니다\./)
  expect(usePaint.getState().files.find((f) => f.id === usePaint.getState().doc!.file)!.changed).toBe(false)
  h.fail.clear()
  clear()
  await change()
  expect(said('draftStart')).toHaveLength(1)
  expect(said('draftState').at(-1)![1]).not.toBe(old)
  expect(said('draftDrop')).toEqual([['draftDrop', old]])
})
describe('넘겨받은 그림', () => {
  it('이어 하기에 적은 뒤에야 받아 두었다고 알린다. 아직 잃을 것이 없는 그림은 바로 알린다', async () => {
    const { promise, resolve } = Promise.withResolvers<void>()
    h.slow.set('draftState', promise)
    const one = given({ name: '찍은 것.png', fresh: true })
    const two = given({ spot: spot(9) })
    await take(inbox({ pictures: [one, two] }))
    await rest()
    expect(said('got')).toEqual([['got', [two.id]]])
    resolve()
    await rest()
    expect(said('got')).toEqual([['got', [two.id]], ['got', [one.id]]])
  })
  it('열지 못한 그림은 까닭을 알리고 더 기다리지 않는다', async () => {
    const bad = given({ bytes: new Uint8Array([0x89, 0x50, 0x21]), fresh: true, into: { id: 77, place: { id: 'e', title: '보고' } } })
    await take(inbox({ pictures: [bad] }))
    expect(said('refusal', 'broken')).toHaveLength(1)
    expect(said('got')).toEqual([['got', [bad.id]]])
    // 기다리던 본문에도 바로 답한다
    expect(said('letGo')).toEqual([['letGo', 77]])
  })
  it('적기 전에 버리고 닫으면 다시 열리지 않게 알린다', async () => {
    h.fail.set('draftState', '디스크가 가득 찼습니다.')
    const p = given({ name: '버릴 것.png', fresh: true })
    await take(inbox({ pictures: [p] }))
    await rest()
    expect(said('got')).toEqual([])
    await closeFile(usePaint.getState().doc!.file)
    expect(said('got')).toEqual([['got', [p.id]]])
  })
  it('닫을지 묻는 사이에 온 그림은 버리지 않는다. 묻던 것만 닫고 연다', async () => {
    const { promise, resolve } = Promise.withResolvers<boolean>()
    h.confirm = () => promise
    await change()
    const closing = take(inbox({ closing: true }))
    await rest()
    const late = given({ name: '늦은 것.png', fresh: true })
    const coming = take(inbox({ pictures: [late] }))
    resolve(true)
    await Promise.all([closing, coming])
    await rest()
    // 주 프로세스는 아직 받아 두지 않은 그림이 있으면 닫지 않는다
    expect(said('close')).toHaveLength(1)
    expect((h.calls as Call[]).findIndex(([k]) => k === 'close')).toBeLessThan((h.calls as Call[]).findIndex(([k, ids]) => k === 'got' && (ids as number[]).includes(late.id)))
    expect(usePaint.getState().files.map((f) => f.name)).toEqual(['늦은 것.png'])
  })
})
describe('끝낼 때', () => {
  it('저장하던 것을 마저 저장한 뒤에 끝내도 된다고 답한다', async () => {
    const home: PictureHome = { entryId: 'e', title: '보고', ref: 'e/나.png', fileName: '나.png', stamp: '1', nth: 0, own: true, shared: false, same: [] }
    await open({ home, layers: null })
    await change()
    const { promise, resolve } = Promise.withResolvers<void>()
    h.slow.set('put', promise)
    clear()
    const saving = putPicture()
    await rest()
    const quitting = take(inbox({ quitting: true }))
    await rest()
    expect(said('put')).toHaveLength(1)
    expect(said('finished')).toEqual([])
    resolve()
    await Promise.all([saving, quitting])
    expect(said('finished')).toEqual([['finished', null]])
  })
  it('함께 넘어온 그림은 열어서 이어 하기에 적는다', async () => {
    const was = usePaint.getState().files.length
    await take(inbox({ quitting: true, pictures: [given({ name: '찍은 것.png', fresh: true })] }))
    expect(usePaint.getState().files).toHaveLength(was + 1)
    expect(said('draftStart')[0]![1]).toMatchObject({ name: '찍은 것.png' })
    expect(said('draftState')).toHaveLength(1)
    expect(said('finished')).toEqual([['finished', null]])
  })
  it('묻는 창에 막혀 열지 못한 그림이 있으면 까닭을 답한다', async () => {
    const { promise, resolve } = Promise.withResolvers<boolean>()
    h.confirm = () => promise
    await change()
    const closing = take(inbox({ closing: true }))
    await rest()
    const waiting = take(inbox({ pictures: [given({ name: '늦은 것.png', fresh: true })] }))
    await take(inbox({ quitting: true }))
    expect(said('finished')).toEqual([['finished', '그림 편집이 넘겨받은 그림 1장을 아직 열지 못했습니다.']])
    resolve(false)
    await Promise.all([closing, waiting])
    clear()
    await take(inbox({ quitting: true }))
    expect(said('finished')).toEqual([['finished', null]])
  })
})
