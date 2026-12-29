/** 그림 편집이 받고 돌려주는 것: 다른 창이 넘긴 것, 기다리는 본문, 파일 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { getSchema } from '@tiptap/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { pictureSpots } from '../../../../src/main/repos/replace'
import { readImage, replaceImage } from '../../../../src/main/services/image-edit'
import type { Locking, PictureJob, ToolHost } from '../../../../src/main/tools/common/host'
import type { PaintAdapter } from '../../../../src/main/tools/paint/adapter'
import { PaintService } from '../../../../src/main/tools/paint/service'
import type { AddRequest, Marks } from '../../../../src/shared/tools/paint'
import type { Attachment } from '../../../../src/shared/types'
import { MarkdownDoc } from '../../../../src/renderer/src/features/editor/engine'
import { schemaExtensions } from '../../../../src/renderer/src/features/editor/schema'
import { openCore, PNG } from '../../services/helpers'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-paint-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))
const png = (n = 0): Uint8Array<ArrayBuffer> => Uint8Array.from([...PNG, n])

interface Rig {
  pictures?: PictureJob[]
  pick?: string[]
  locked?: boolean
  /** 연 창. 처음부터 차례로 */
  windows?: ReturnType<typeof windowOf>[]
  quit?: () => Promise<string | null>
  lock?: Locking
  /** 창 밖으로 알린 것 */
  told?: string[]
  /** 회사가 끈 것 */
  off?: string[]
}
type Fn = () => void
function windowOf() {
  const on = new Map<string, Fn[]>()
  const add = (k: string, f: Fn): void => void on.set(k, [...(on.get(k) ?? []), f])
  const fire = (k: string): void => { for (const f of on.get(k) ?? []) f() }
  const win = {
    shown: 0, visible: false, told: 0, gone: false, on: add, once: add, isVisible: () => win.visible, isDestroyed: () => win.gone,
    showInactive: () => { win.shown++; win.visible = true }, hide: () => { win.visible = false },
    webContents: { on: add, send: () => { win.told++ } }, ready: () => fire('ready-to-show'), crash: () => fire('render-process-gone'),
    destroy: () => { win.gone = true; fire('closed') }
  }
  return win
}
function serviceOf(c: Core, o: Rig = {}): PaintService {
  const host = {
    core: c, flush: async () => null, onLock: (f: Locking) => { o.lock = f }, tell: (why: string) => void (o.told ??= []).push(why), onQuit: (f: () => Promise<string | null>) => { o.quit = f }, isQuitting: () => false, isLocked: () => !!o.locked,
    isOff: (what: string) => !!o.off?.includes(what),
    showMain() {}, keepWork() {}, keepAttached() {}, dropWork() {}, works: () => [], received: () => ({ files: [], work: null, pictures: o.pictures?.splice(0) ?? [] }),
    openWindow: () => { const w = windowOf(); (o.windows ??= []).push(w); return w },
    pictures: {
      read: (r: string, e: string) => readImage(c, r, e),
      replace: (r: string, e: string, b: Uint8Array, s: string, l: Uint8Array | null) => replaceImage(c, r, e, b, s, l),
      leftovers: async () => ({ backup: false, sync: { status: 'off', resume: null } })
    }
  }
  return new PaintService(host as unknown as ToolHost, { pick: async () => o.pick ?? [] } as unknown as PaintAdapter, true)
}
const request = (name: string, to: AddRequest['to']): AddRequest => ({ picture: png(1), layers: null, drafts: [], name, to })
const schema = getSchema(schemaExtensions)
/** 편집기가 그림으로 읽는 것의 수 */
function imagesIn(content: string): number {
  let n = 0
  new MarkdownDoc(schema, content).doc.descendants((x) => { if (x.type.name === 'image') n++ })
  return n
}

it('회사가 화면 캡처를 끄면 창에 알려, 캡처로 하라고 안내하지 않게 한다', async () => {
  const c = await openCore()
  expect(serviceOf(c).inbox().shoots).toBe(true)
  expect(serviceOf(c, { off: ['capture'] }).inbox().shoots).toBe(false)
})

describe('기록에 붙이기', () => {
  it.each(['스크린샷 2026-12-25 오후 3.10.12.png', '화면 (1).png', '[공지] 초안.png', '보고서 (최종.png', '표 ] 1.png', '가.png'])('%s도 본문에 그림으로 보이고, 다시 찾는다', async (name) => {
    const c = await openCore()
    const s = serviceOf(c)
    const e = c.entries.create({ title: '보고', content: '앞' })
    const { home } = await s.add(request(name, { type: 'entry', id: e.id }))
    const { content } = c.entries.require(e.id)
    expect(imagesIn(content)).toBe(1)
    expect(pictureSpots(content)).toHaveLength(1)
    const next = await s.put({ picture: png(2), layers: null, drafts: [], home, replace: false })
    expect(next.notes).toEqual([])
    expect(imagesIn(c.entries.require(e.id).content)).toBe(1)
  })
})
describe('주석 창에서 넘긴 그림', () => {
  const made = async (layers: Uint8Array | null): Promise<{ c: Core; s: PaintService; id: string; ref: string }> => {
    const c = await openCore()
    const { id } = c.entries.create({ title: '보고', content: '' })
    const { ref } = c.attachments.addBytes(id, png(), '가.png', 'image/png', layers)
    c.entries.update(id, { content: `![가](${ref})` })
    return { c, s: serviceOf(c), id, ref }
  }
  const marks = (o: Partial<Marks>): Marks => ({ layers: null, base: null, crop: null, whole: true, ...o })
  it('주석 창이 모르는 레이어가 있던 그림은 바꾸지 않는다. 저장하면 새 그림이고 레이어는 남는다', async () => {
    const { c, s, id, ref } = await made(Uint8Array.of(9, 9, 9, 9))
    await s.edit(ref, id, 0, marks({ layers: Uint8Array.of(1, 1), whole: false }))
    const [got] = s.inbox().pictures
    expect(got!.home!.own).toBe(false)
    await s.put({ picture: png(5), layers: null, drafts: [], home: got!.home!, replace: got!.home!.own })
    expect(readdirSync(c.paths.imageLayers)).toHaveLength(1)
    expect(c.attachments.list(id)).toHaveLength(2)
  })
  it('레이어를 모두 담았으면 같은 그림을 이어서 고친다', async () => {
    const { s, id, ref } = await made(Uint8Array.of(9, 9))
    await s.edit(ref, id, 0, marks({ layers: Uint8Array.of(1, 1) }))
    expect(s.inbox().pictures[0]).toMatchObject({ home: { own: true }, fresh: true })
  })
  it('주석을 모두 지우고 넘기면 지운 주석이 되살아나지 않는다', async () => {
    const { s, id, ref } = await made(Uint8Array.of(9, 9))
    await s.edit(ref, id, 0, marks({ base: png(7) }))
    const [got] = s.inbox().pictures
    expect(got!.layers).toBeNull()
    expect([...got!.bytes]).toEqual([...png(7)])
    await s.edit(ref, id, 0)
    expect([...s.inbox().pictures[0]!.layers!]).toEqual([9, 9])
  })
})
describe('기다리는 본문', () => {
  it.each([['휴지통에', '휴지통에 있는 기록입니다'], ['편집을 막은 채로', '편집을 막아 둔 기록입니다']])('그사이 기록이 %s 있으면 넣지 않고 까닭을 알린다. 기다림은 남는다', async (how, why) => {
    const c = await openCore()
    const e = c.entries.create({ title: '보고', content: '글' })
    const got: (Attachment | null)[] = []
    const s = serviceOf(c, { pictures: [{ png: png(), layers: null, into: { place: { id: e.id, title: '보고' }, done: (a) => void got.push(a) } }] })
    await s.start()
    const [p] = s.inbox().pictures
    if (how === '휴지통에') c.entries.remove([e.id])
    else c.entries.update(e.id, { isLocked: true })
    const r = request('가.png', { type: 'here', into: p!.into!.id })
    await expect(s.add(r)).rejects.toThrow(why)
    expect(got).toEqual([])
    expect(c.attachments.list(e.id)).toHaveLength(0)
    if (how !== '휴지통에') c.entries.update(e.id, { isLocked: false })
    else c.entries.restore([e.id])
    await s.add(r)
    expect(got.map((a) => a?.fileName)).toEqual(['가.png'])
  })
})
describe('넘겨받은 그림', () => {
  const jobs = (n: number, done?: (a: Attachment | null) => void): PictureJob[] =>
    Array.from({ length: n }, (_, i) => ({ png: png(i + 1), layers: null, into: done ? { place: { id: 'e', title: '보고' }, done } : null }))
  const marksIn = (s: PaintService): number[] => s.inbox().pictures.map((p) => p.bytes.at(-1)!)
  const leftOf = (n: number): string => `그림 편집이 넘겨받은 그림 ${n}장을 아직 열지 못했습니다.`

  it('창이 받아 두었다고 알릴 때까지 창을 닫지 않는다', async () => {
    const o: Rig = { pictures: jobs(2) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const [win] = o.windows!
    const { pictures } = s.inbox()
    expect(pictures).toHaveLength(2)
    expect(s.inbox().pictures).toEqual([])
    s.close()
    expect(win!.gone).toBe(false)
    s.got([pictures[0]!.id])
    s.close()
    expect(win!.gone).toBe(false)
    s.got([pictures[1]!.id])
    s.close()
    expect([win!.gone, o.windows!.length]).toEqual([true, 1])
  })
  it('받아 두기 전에 창이 죽으면 새 창에 다시 건네고, 기다리는 본문도 그대로다', async () => {
    const done = vi.fn()
    const o: Rig = { pictures: jobs(2, done) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const first = s.inbox().pictures
    s.got([first[0]!.id])
    o.windows![0]!.crash()
    expect(o.windows).toHaveLength(2)
    const { pictures, failed } = s.inbox()
    expect(pictures.map((p) => p.id)).toEqual([first[1]!.id])
    expect(failed).toEqual(['그림 편집이 갑자기 꺼져 다시 열었습니다.'])
    // 받아 둔 그림을 기다리던 본문에는 그만두었다고 알린다
    expect(done.mock.calls).toEqual([[null]])
    // 그 그림 때문에 꺼지는 것이면 되풀이하지 않고 까닭을 알린다
    o.windows![1]!.crash()
    expect(o.windows).toHaveLength(3)
    expect(done.mock.calls).toEqual([[null], [null]])
    expect(s.inbox()).toMatchObject({ pictures: [], failed: [`‘${first[1]!.name}’을 여는 동안 그림 편집이 두 번 꺼져 열지 않았습니다.`] })
    o.windows![2]!.crash()
    expect(o.windows).toHaveLength(3)
  })
  it('창이 죽은 뒤에는 한 장씩 건네, 탈이 난 그림만 빼고 모두 연다', async () => {
    const o: Rig = { pictures: jobs(3) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    expect(marksIn(s)).toEqual([1, 2, 3])
    o.windows![0]!.crash()
    const [one] = s.inbox().pictures
    expect(one!.bytes.at(-1)).toBe(1)
    expect(s.inbox().pictures).toEqual([])
    const { told } = o.windows![1]!
    s.got([one!.id])
    expect(o.windows![1]!.told).toBe(told + 1)
    expect(marksIn(s)).toEqual([2])
    o.windows![1]!.crash()
    const { pictures, failed } = s.inbox()
    expect([pictures.map((p) => p.bytes.at(-1)), failed.length]).toEqual([[3], 2])
  })
  it('창이 읽기도 전에 거듭 죽으면 다시 열기를 그만두고 알린다. 그림은 남아 다음에 열거나 끝낼 때 받는다', async () => {
    const o: Rig = { pictures: jobs(2) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    o.windows![0]!.crash()
    expect([o.windows!.length, o.told]).toEqual([2, undefined])
    o.windows![1]!.crash()
    expect(o.windows).toHaveLength(2)
    expect(o.told).toEqual(['그림 편집을 열지 못했습니다. 넘겨받은 그림 2장은 앱을 끄기 전까지 남아 있습니다. 그림 편집을 다시 켜 보세요.'])
    // 끝낼 때 한 번 더 열어 본다. 그래도 안 되면 끝낼지 묻게 한다
    const quitting = o.quit!()
    await vi.waitFor(() => expect(o.windows).toHaveLength(3))
    o.windows![2]!.crash()
    expect(await quitting).toBe(leftOf(2))
    expect([o.windows!.length, o.told!.length]).toEqual([3, 1])
    await s.start()
    expect(o.windows).toHaveLength(4)
    expect(marksIn(s)).toEqual([1, 2])
  })
  it('그만둔 그림을 알리기 전에 창이 또 죽으면 창 밖으로 알린다', async () => {
    const o: Rig = { pictures: jobs(1) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const { name } = s.inbox().pictures[0]!
    o.windows![0]!.crash()
    s.inbox()
    o.windows![1]!.crash()
    o.windows![2]!.crash()
    expect(o.windows).toHaveLength(3)
    expect(o.told).toEqual([`‘${name}’을 여는 동안 그림 편집이 두 번 꺼져 열지 않았습니다.`])
  })
  it('설정을 읽지 못한 때에 가져가려 했어도 그림은 다음에 온다', async () => {
    const c = await openCore()
    const s = serviceOf(c, { pictures: jobs(1) })
    await s.start()
    const broken = vi.spyOn(c.settings, 'get').mockImplementation(() => { throw new Error('닫힌 DB') })
    expect(() => s.inbox()).toThrow('닫힌 DB')
    broken.mockRestore()
    expect(marksIn(s)).toEqual([1])
  })
  it('잠그느라 숨긴 창은, 풀린 뒤에 화면이 뜨면 보인다', async () => {
    const o: Rig = { pictures: jobs(1) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const [win] = o.windows!
    win!.ready()
    // 잠그기 전에 적는 동안 화면이 읽어도 다시 보이지 않는다
    const flushing = o.lock!(false)
    expect(win!.visible).toBe(false)
    await vi.waitFor(() => expect(win!.told).toBeGreaterThan(0))
    s.got(s.inbox().pictures.map((p) => p.id))
    expect(win!.visible).toBe(false)
    s.finished()
    expect(await flushing).toBeNull()
    o.lock!(true)
    o.locked = true
    expect(win!.visible).toBe(false)
    o.locked = false
    s.inbox()
    expect(win!.visible).toBe(true)
  })
  it('끝내려는데 다시 연 창이 또 죽으면, 남은 그림이 있다고 답한다', async () => {
    const o: Rig = { pictures: jobs(2) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    o.windows![0]!.crash()
    const quitting = o.quit!()
    await vi.waitFor(() => expect(o.windows![1]!.told).toBeGreaterThan(0))
    o.windows![1]!.crash()
    expect(await quitting).toBe(leftOf(2))
  })
  it('잠그는 동안 창이 죽으면 보이지 않게 다시 열고, 그만둔 그림은 풀린 뒤에 알린다', async () => {
    const o: Rig = { pictures: jobs(1) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const { name } = s.inbox().pictures[0]!
    o.windows![0]!.crash()
    s.inbox()
    const flushing = o.lock!(false)
    await vi.waitFor(() => expect(s.inbox().quitting).toBe(true))
    o.windows![1]!.crash()
    const why = `‘${name}’을 여는 동안 그림 편집이 두 번 꺼져 열지 않았습니다.`
    expect(await flushing).toBe(why)
    expect(o.windows).toHaveLength(3)
    o.windows![2]!.ready()
    o.lock!(true)
    o.locked = true
    expect(o.windows![2]!.visible).toBe(false)
    o.locked = false
    expect(s.inbox().failed).toEqual([why])
    expect(o.windows![2]!.visible).toBe(true)
  })
  it('창이 뜨기 전에 잠기면 잠긴 화면 위에 보이지 않고, 풀면 건넨다', async () => {
    const o: Rig = { pictures: jobs(2) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    o.locked = true
    const [win] = o.windows!
    win!.ready()
    expect(win!.shown).toBe(0)
    expect(await o.quit!()).toBe(leftOf(2))
    o.locked = false
    s.window.back()
    expect(win!.shown).toBe(1)
    expect(marksIn(s)).toEqual([1, 2])
  })
  it('창이 다 적었다고 해도 그 뒤에 온 그림이 있으면 까닭을 답한다', async () => {
    const o: Rig = { pictures: jobs(1) }
    const s = serviceOf(await openCore(), o)
    await s.start()
    const { pictures } = s.inbox()
    const quitting = o.quit!()
    await vi.waitFor(() => expect(s.inbox().quitting).toBe(true))
    s.got(pictures.map((p) => p.id))
    o.pictures!.push(...jobs(1))
    await s.start()
    s.finished()
    expect(await quitting).toBe(leftOf(1))
    s.got(s.inbox().pictures.map((p) => p.id))
    const again = o.quit!()
    await vi.waitFor(() => expect(s.inbox().quitting).toBe(true))
    s.finished()
    expect(await again).toBeNull()
  })
})
it('기록 창 없이 그림 편집만 켜도 7일이 지난 이어 하기 파일을 치운다. 곧 사라질 것은 목록에 보이지 않는다', async () => {
  const c = await openCore()
  const files = c.pictureDrafts
  const ids: string[] = []
  for (const name of ['오래된 것', '새것']) {
    const id = await files.start(JSON.stringify({ name, home: null }))
    await files.state(id, '문서')
    await files.draw(id, png())
    await files.leave(id)
    ids.push(id)
  }
  const long = new Date(Date.now() - 8 * 86_400_000)
  utimesSync(join(c.paths.pictureDrafts, `${ids[0]}.draft`), long, long)
  const s = serviceOf(c)
  const starting = s.start('alone')
  expect((await s.drafts.list()).map((x) => x.name)).toEqual(['새것'])
  await starting
  expect(readdirSync(c.paths.pictureDrafts).toSorted()).toEqual([`${ids[1]}.draft`, `${ids[1]}.png`])
  await s.drafts.letGo()
})
describe('파일', () => {
  it('움직이는 그림은 첫 장만 열고, 원래 파일에 덮어쓰지 못하게 한다', async () => {
    const chunk = (type: string, body: number[]): Buffer => {
      const b = Buffer.alloc(12 + body.length)
      b.writeUInt32BE(body.length)
      b.write(type, 4, 'latin1')
      b.set(body, 8)
      return b
    }
    const p = join(dir, '움직임.png')
    writeFileSync(p, Buffer.concat([PNG.subarray(0, 33), chunk('acTL', [0, 0, 0, 2, 0, 0, 0, 0]), PNG.subarray(33)]))
    const was = readFileSync(p)
    const s = serviceOf(await openCore(), { pick: [p] })
    await s.start()
    const { pictures, failed } = await s.pick()
    expect(pictures[0]!.spot).toMatchObject({ name: '움직임.png', writable: false })
    expect(failed).toEqual(['‘움직임.png’은 움직이는 그림이라 첫 장만 열었습니다. 원래 파일은 바꾸지 않습니다.'])
    expect(readFileSync(p).equals(was)).toBe(true)
  })
})
