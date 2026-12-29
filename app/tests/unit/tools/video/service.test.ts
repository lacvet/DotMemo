/** 편집 창과 주 프로세스가 주고받는 것: 받은 파일, 잠금, 끝내기, 창이 죽을 때, 만드는 파일 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { newFile } from '../../../../src/main/platform/new-file'
import { type MediaFiles, mediaFilesIn } from '../../../../src/main/tools/common/media-files'
import type { Locking, Rest, ToolHost, Writing } from '../../../../src/main/tools/common/host'
import type { VideoAdapter } from '../../../../src/main/tools/video/adapter'
import { Lights } from '../../../../src/main/tools/video/lights'
import { VideoService } from '../../../../src/main/tools/video/service'
import type { Given } from '../../../../src/shared/tools/video'
import { emptyProject } from '../../../../src/renderer/src/features/tools/video/project/model'
import { openCore } from '../../services/helpers'
import { video } from './kit'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-video-')) })
afterEach(() => {
  vi.restoreAllMocks()
  // 그만둔 파일을 아직 닫는 중일 수 있다
  rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 20 })
})
type Fn = () => void
function windowOf() {
  const on = new Map<string, Fn[]>()
  const add = (k: string, f: Fn): void => void on.set(k, [...(on.get(k) ?? []), f])
  const fire = (k: string): void => { for (const f of on.get(k) ?? []) f() }
  const win = {
    visible: false, told: 0, gone: false, on: add, once: add, isVisible: () => win.visible, isDestroyed: () => win.gone,
    showInactive: () => { win.visible = true }, hide: () => { win.visible = false },
    webContents: { on: add, send: () => { win.told++ } }, ready: () => fire('ready-to-show'), crash: () => fire('render-process-gone'),
    destroy: () => { win.gone = true; fire('closed') }
  }
  return win
}
interface Rig {
  s: VideoService
  c: Core
  files: MediaFiles
  windows: ReturnType<typeof windowOf>[]
  told: string[]
  works: Map<string, string>
  lock: Locking
  quit: Rest
  o: { files: string[]; work: string | null; job?: string; pick: string[]; locked: boolean; saveAs: string | null; moving: boolean; quitting: boolean }
  again(): VideoService
}
async function rig(): Promise<Rig> {
  const c = await openCore()
  const o: Rig['o'] = { files: [], work: null, pick: [], locked: false, saveAs: null, moving: false, quitting: false }
  const r = { c, o, windows: [] as Rig['windows'], told: [] as string[], works: new Map<string, string>() } as Rig
  const host = {
    core: c, flush: async () => null, tell: (why: string) => void r.told.push(why), isQuitting: () => o.quitting, isLocked: () => o.locked, isMoving: () => o.moving,
    onLock: (f: Locking) => { r.lock = f }, onQuit: (f: Rig['quit']) => { r.quit = f }, showMain() {},
    keepWork: (w: { key: string; title: string; note: string }) => void r.works.set(w.key, `${w.title} ${w.note}`), dropWork: (k: string) => void r.works.delete(k),
    received: () => { const got = { files: o.files, work: o.work, pictures: [], job: o.job }; o.files = []; o.work = null; delete o.job; return got },
    openWindow: () => { const w = windowOf(); r.windows.push(w); return w },
    allowFonts: () => {},
    saveFile: (name: string, data: Writing) => newFile(join(dir, 'out'), name, data),
    async saveAs(_w: unknown, _name: string, data: (part: string) => Promise<void>) {
      if (!o.saveAs) return null
      await data(`${o.saveAs}.part`)
      return o.saveAs
    }
  }
  const os = { pick: async () => o.pick, toss: async (p: string) => rmSync(p, { recursive: true }), lights: () => join(dir, 'lights') } satisfies VideoAdapter
  r.again = () => {
    r.files = mediaFilesIn(join(dir, 'media'))
    return new VideoService(host as unknown as ToolHost, os as unknown as VideoAdapter, r.files, () => join(dir, 'video'), new Lights(join(dir, 'lights'), 1e12, 0), true)
  }
  r.s = r.again()
  return r
}
const put = (name: string, text = '영상'): string => {
  const path = join(dir, name)
  writeFileSync(path, text)
  return path
}
const projectOf = (g: Given, name = '시험'): string => JSON.stringify({ ...emptyProject(name), sources: [video(g.source, 9_000_000)] })
const outs = (): string[] => (existsSync(join(dir, 'out')) ? readdirSync(join(dir, 'out')).sort() : [])

describe('받은 파일과 창', () => {
  it('받은 파일은 창이 넣었다고 할 때까지 다시 온다. 그사이 온 것도 잃지 않는다', async () => {
    const { s, o } = await rig()
    o.files = [put('가.mp4'), put('나.txt')]
    await s.start('file')
    const one = await s.inbox()
    expect(one.files.map((f) => f.name)).toEqual(['가.mp4'])
    expect(one.failed[0]).toContain('나.txt')
    o.files = [put('다.mov')]
    await s.start('file')
    s.got()
    expect((await s.inbox()).files.map((f) => f.name)).toEqual(['다.mov'])
    s.got()
    expect((await s.inbox()).files).toEqual([])
  })
  it('바로 할 일은 그 파일을 열 때까지 함께 간다. 다시 띄우기만 하면 남고, 새 파일이 오면 그 일로 바뀐다', async () => {
    const { s, o } = await rig()
    Object.assign(o, { files: [put('가.mp4')], job: 'caption' })
    await s.start('file')
    expect((await s.inbox()).job).toBe('caption')
    // 열기 전에 메뉴에서 다시 띄웠다
    await s.start('alone')
    expect((await s.inbox()).job).toBe('caption')
    s.got()
    expect(await s.inbox()).toMatchObject({ files: [], job: null })
    Object.assign(o, { files: [put('나.mp4')], job: 'hide' })
    await s.start('file')
    o.files = [put('다.mp4')]
    await s.start('file')
    expect(await s.inbox()).toMatchObject({ files: [{ name: '나.mp4' }, { name: '다.mp4' }], job: null })
  })
  it('닫는 사이에 온 파일이 있으면 닫지 않는다', async () => {
    const { s, o, windows } = await rig()
    await s.start('alone')
    o.files = [put('가.mp4')]
    await s.start('file')
    s.close()
    expect(windows[0]!.gone).toBe(false)
    s.got()
    await s.inbox()
    s.got()
    s.close()
    expect(windows[0]!.gone).toBe(true)
  })
  it('창이 죽으면 고치던 프로젝트로 다시 열고, 거듭 죽으면 그만두고 알린다', async () => {
    const { s, o, windows, told } = await rig()
    await s.start('alone')
    o.pick = [put('가.mp4')]
    const [g] = (await s.pick()).files
    const id = await s.begin([g!.source])
    await s.save(id, projectOf(g!), 9_000_000)
    windows[0]!.crash()
    expect(windows).toHaveLength(2)
    const box = await s.inbox()
    expect(box.work).toBe(id)
    expect(box.failed[0]).toContain('갑자기 꺼져')
    expect((await s.open(id)).sources).toMatchObject([{ source: g!.source, state: 'ok', name: '가.mp4' }])
    o.files = [put('죽이는 것.mp4')]
    await s.start('file')
    windows[1]!.crash()
    expect(windows).toHaveLength(2)
    expect(told[0]).toContain('저장되어 있습니다')
    // 넘겨받은 파일 때문에 죽었을 수 있다. 다시 열 때 또 오지 않는다
    await s.start('alone')
    expect((await s.inbox()).files).toEqual([])
  })
  it('잠그기 전에 적게 하고, 잠그면 숨긴다', async () => {
    const { s, lock, windows, o } = await rig()
    await s.start('alone')
    windows[0]!.ready()
    expect(windows[0]!.visible).toBe(true)
    const done = lock(false)
    expect(windows[0]!.visible).toBe(false)
    expect((await s.inbox()).quitting).toBe(true)
    s.finished(null)
    expect(await done).toBeNull()
    o.locked = true
    void lock(true)
    s.window.back()
    expect(windows[0]!.visible).toBe(false)
  })
  it('끝낼 때 적지 못한 까닭과, 만드는 중인 영상을 알린다', async () => {
    const { s, quit } = await rig()
    expect(await quit('quit')).toBeNull()
    await s.start('alone')
    const one = quit('quit')
    s.finished('디스크가 찼습니다.')
    expect(await one).toBe('디스크가 찼습니다.')
    const id = await s.make('완성.mp4', false)
    const two = quit('quit')
    s.finished(null)
    expect(await two).toContain('만드는 중')
    await s.stop(id!)
    const three = quit('quit')
    s.finished(null)
    expect(await three).toBeNull()
  })
})
describe('데이터 폴더 옮기기', () => {
  it('마지막으로 적은 뒤에는 막고 저장을 거절한다. 옮기지 못하면 푼다', async () => {
    const { s, o, quit, windows } = await rig()
    await s.start('alone')
    o.pick = [put('가.mp4')]
    const [g] = (await s.pick()).files
    const id = await s.begin([g!.source])
    const save = (name: string): Promise<void> => s.save(id, projectOf(g!, name), 9_000_000)
    // 복사하기 전에 한 번 묻는다. 복사하는 동안에는 계속 고칠 수 있다
    const one = quit('move')
    expect(await s.inbox()).toMatchObject({ quitting: true, moving: false })
    s.finished(null)
    expect(await one).toBeNull()
    o.moving = true
    await save('복사하는 사이')
    const two = quit('move')
    expect(await s.inbox()).toMatchObject({ quitting: true, moving: true })
    await save('마지막')
    s.finished(null)
    expect(await two).toBeNull()
    await expect(save('늦음')).rejects.toThrow('옮기는 중')
    expect(await s.list()).toMatchObject([{ name: '마지막' }])
    const { told } = windows[0]!
    o.moving = false
    await expect.poll(() => windows[0]!.told).toBeGreaterThan(told)
    expect((await s.inbox()).moving).toBe(false)
    await save('이어서')
    expect(await s.list()).toMatchObject([{ name: '이어서' }])
  })
  it('영상을 만드는 중이면 옮기지 않는다', async () => {
    const { s, quit } = await rig()
    const id = await s.make('완성.mp4', false)
    expect(await quit('move')).toContain('다 만들거나')
    await s.stop(id!)
    expect(await quit('move')).toBeNull()
  })
})
describe('프로젝트', () => {
  it('저장하지 못한 채 잠기면 끝낼 때 까닭을 알린다', async () => {
    const { s, o, quit } = await rig()
    await s.start('alone')
    o.pick = [put('가.mp4')]
    const [g] = (await s.pick()).files
    const id = await s.begin([g!.source])
    writeFileSync(join(dir, 'video'), '폴더가 아님')
    await expect(s.save(id, projectOf(g!), 9_000_000)).rejects.toThrow('다루지 못했습니다')
    o.locked = true
    expect(await quit('quit')).toContain('다루지 못했습니다')
    rmSync(join(dir, 'video'))
    await s.save(id, projectOf(g!), 9_000_000)
    expect(await quit('quit')).toBeNull()
  })
  it('원본의 자리는 주 프로세스만 적고, 창에는 이름만 준다', async () => {
    const { s, works } = await rig()
    const { files: [g] } = await s.drop([put('가.mp4')])
    const id = await s.begin([g!.source])
    await s.save(id, projectOf(g!, '설명'), 9_000_000)
    expect(works.get(id)).toBe('설명 1분 40초')
    expect(readFileSync(join(dir, 'video', id, 'project.json'), 'utf8')).toContain('가.mp4')
    const got = await s.open(id)
    expect(JSON.stringify(got)).not.toContain(dir)
    expect(await s.list()).toMatchObject([{ id, name: '설명', long: 9_000_000, lost: 0 }])
    rmSync(join(dir, '가.mp4'))
    expect(await s.list()).toMatchObject([{ lost: 1 }])
    // 찾지 못한 원본이 있어도 저장되고, 그 자리를 잊지 않는다
    expect((await s.open(id)).sources[0]!.state).toBe('lost')
    await s.save(id, projectOf(g!, '바꿈'), 9_000_000)
    expect(readFileSync(join(dir, 'video', id, 'project.json'), 'utf8')).toContain('가.mp4')
    await s.toss(id)
    expect(works.size).toBe(0)
    await expect(s.open(id)).rejects.toThrow('찾지 못했습니다')
  })
  it('첫 화면에서 치운 프로젝트의 원본은 놓는다. 다른 프로젝트를 치우면 지금 것은 그대로다', async () => {
    const { s, files } = await rig()
    const { files: [g] } = await s.drop([put('가.mp4')])
    const old = await s.begin([g!.source])
    await s.save(old, projectOf(g!), 1)
    const id = await s.begin([g!.source])
    await s.save(id, projectOf(g!), 1)
    await s.toss(old)
    expect(files.isHeld('가.mp4')).toBe(true)
    await s.toss(id)
    expect(files.isHeld('가.mp4')).toBe(false)
  })
  it('읽지 못한 프로젝트도 목록에 보여 치울 수 있게 한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { s } = await rig()
    const id = await s.begin([])
    await s.save(id, JSON.stringify(emptyProject('x')), 1)
    writeFileSync(join(dir, 'video', id, 'project.json'), '상함')
    expect(await s.list()).toMatchObject([{ id, state: 'broken', long: 0, lost: 0 }])
    await s.toss(id)
    expect(await s.list()).toEqual([])
  })
  it('모르는 원본이 든 것은 저장하지 않는다', async () => {
    const { s } = await rig()
    const id = await s.begin([])
    await expect(s.save(id, JSON.stringify({ ...emptyProject('x'), sources: [video('모름', 90_000)] }), 1)).rejects.toThrow('자리를 알 수 없어')
  })
})
describe('만드는 파일', () => {
  const bytes = new Uint8Array([1, 2, 3, 4])
  it('다 쓴 뒤에 이름이 붙고, 그만두면 남지 않는다', async () => {
    const { s } = await rig()
    const id = await s.make('완성.mp4', false)
    await s.write(id!, 2, bytes)
    await s.write(id!, 0, new Uint8Array([9, 9]))
    expect([...(await s.check(id!, 0, 9))]).toEqual([9, 9, 1, 2, 3, 4])
    expect(outs().every((n) => n.startsWith('.'))).toBe(true)
    expect(await s.keep(id!, 6)).toMatchObject({ file: '완성.mp4', folder: 'out' })
    expect(readFileSync(join(dir, 'out', '완성.mp4'))).toHaveLength(6)
    const two = await s.make('완성.mp4', false)
    await s.write(two!, 0, bytes)
    await s.stop(two!)
    expect(outs()).toEqual(['완성.mp4'])
    await expect(s.write(two!, 0, bytes)).rejects.toThrow('만들고 있는 파일이 아닙니다')
  })
  it('창이 죽으면 만들던 것을 치운다', async () => {
    const { s, windows } = await rig()
    await s.start('alone')
    const id = await s.make('완성.mp4', false)
    await s.write(id!, 0, bytes)
    windows[0]!.crash()
    await expect.poll(outs).toEqual([])
  })
  it('앱이 끝날 때 만들던 것을 바로 치우고, 강제로 꺼져 남은 것은 다음에 켤 때 치운다', async () => {
    const { s, windows, o, again } = await rig()
    await s.start('alone')
    const id = await s.make('완성.mp4', false)
    await s.write(id!, 0, bytes)
    o.quitting = true
    windows[0]!.destroy()
    // 기다릴 틈이 없다
    expect(outs()).toEqual([])
    const two = await s.make('완성.mp4', false)
    await s.write(two!, 0, bytes)
    writeFileSync(join(dir, 'out', '.남의것.part'), 'x')
    expect(outs()).toHaveLength(2)
    again()
    await expect.poll(outs).toEqual(['.남의것.part'])
  })
  it('녹화가 켜지며 치워도 만드는 중인 것은 남고, 이름에 /가 있어도 만든다', async () => {
    const { s } = await rig()
    const id = await s.makeFor('12/25 회의.mp4')
    await s.write(id, 0, bytes)
    expect(mediaFilesIn(join(dir, 'media'))).toBe(mediaFilesIn(join(dir, 'media')))
    await mediaFilesIn(join(dir, 'media')).sweep()
    expect((await s.keep(id, 4)).file).toBe('25 회의.mp4')
  })
  it('원본의 자리에는 저장하지 않는다', async () => {
    const { s, o } = await rig()
    await s.start('alone')
    const path = put('원본.mp4')
    await s.drop([path])
    o.saveAs = path
    await expect(s.make('x.mp4', true)).rejects.toThrow('원본 영상과 같은 파일')
    expect(readFileSync(path, 'utf8')).toBe('영상')
    o.saveAs = null
    expect(await s.make('x.mp4', true)).toBeNull()
  })
  it('기록에 붙인다. 파일로 저장한 뒤에 붙여도 그 파일은 남는다', async () => {
    const { s, c } = await rig()
    const id = await s.makeFor('동영상.mp4')
    await s.write(id, 0, bytes)
    const made = await s.keep(id, 4)
    const e = c.entries.create({ title: '보고', content: '앞' })
    expect(await s.attach(made.id, { type: 'entry', id: e.id })).toMatchObject({ linked: false, place: { title: '보고' } })
    const two = await s.make('완성.mp4', false)
    await s.write(two!, 0, bytes)
    await s.attach((await s.keep(two!, 4)).id, { type: 'entry', id: e.id })
    expect(outs()).toEqual(['완성.mp4'])
    expect(c.entries.require(e.id).content.match(/\.mp4\]\(/g)).toHaveLength(2)
    expect(readdirSync(join(dir, 'media'))).toEqual([])
  })
  it('도중에 처음부터 다시 만들어 짧아졌으면, 앞에 쓰던 것이 뒤에 남지 않는다', async () => {
    const { s } = await rig()
    for (const id of [await s.make('완성.mp4', false), await s.makeFor('동영상.mp4')]) {
      await s.write(id!, 0, new Uint8Array(100).fill(7))
      await s.write(id!, 0, bytes)
      await expect(s.keep(id!, 0)).rejects.toThrow('크기')
      await s.keep(id!, 4)
    }
    expect(readFileSync(join(dir, 'out', '완성.mp4'))).toEqual(Buffer.from(bytes))
    expect(readFileSync(join(dir, 'media', '동영상.mp4'))).toEqual(Buffer.from(bytes))
  })
})
describe('미리 보기 파일', () => {
  const lights = (): string[] => (existsSync(join(dir, 'lights')) ? readdirSync(join(dir, 'lights')) : [])
  const make = async (s: VideoService, source: string): Promise<void> => {
    const id = await s.makeLight(source)
    await s.write(id!, 0, new Uint8Array([5, 6, 7]))
    await s.keep(id!, 3)
  }
  it('원본의 번호 대신 주면 읽힌다. 한 번 만들면 다른 프로젝트에서도 다시 쓰고, 같은 것을 두 번 만들지 않는다', async () => {
    const { s } = await rig()
    const [g] = (await s.drop([put('a.mp4')])).files
    expect(await s.light(g!.source)).toBeNull()
    const id = await s.makeLight(g!.source)
    expect(await s.makeLight(g!.source)).toBeNull()
    await s.write(id!, 0, new Uint8Array([5, 6, 7]))
    expect(await s.light(g!.source)).toBeNull()
    await s.keep(id!, 3)
    const light = await s.light(g!.source)
    expect(light).toMatchObject({ bytes: 3 })
    expect([...(await s.read(light!.id, 1, 9))]).toEqual([6, 7])
    await s.begin([])
    const [again] = (await s.drop([put('이름이 다른 같은 영상.mp4')])).files
    expect(again!.source).not.toBe(g!.source)
    expect(await s.light(again!.source)).toEqual(light)
    await expect(s.read('light-../../x', 0, 1)).rejects.toThrow('열려 있지 않은')
  })
  it('원본이 바뀌었으면 앞 모습을 보이지 않고, 영상이 아니면 만들지 않는다', async () => {
    const { s } = await rig()
    const path = put('a.mp4')
    const [g, i] = (await s.drop([path, put('b.png')])).files
    await make(s, g!.source)
    expect(await s.makeLight(i!.source)).toBeNull()
    const project = await s.begin([g!.source])
    await s.save(project, projectOf(g!), 90_000)
    writeFileSync(path, '다른 영상')
    expect(await s.light(g!.source)).toBeNull()
    expect(await s.makeLight(g!.source)).toBeNull()
    // 다시 열어도 그렇다
    expect((await s.open(project)).sources[0]!.state).toBe('changed')
    expect(await s.light(g!.source)).toBeNull()
  })
  it('만드는 중이어도 앱을 끝낼 때 묻지 않고, 창이 닫히면 만들던 것이 남지 않는다', async () => {
    const { s, quit, windows } = await rig()
    await s.start('alone')
    const [g] = (await s.drop([put('a.mp4')])).files
    const id = await s.makeLight(g!.source)
    await s.write(id!, 0, new Uint8Array([1, 2]))
    s.finished()
    const asked = quit('quit')
    s.finished()
    expect(await asked).toBeNull()
    windows[0]!.crash()
    await expect.poll(lights).toEqual([])
  })
  it('미리 보기 파일로 보던 프로젝트를 치우거나 녹화를 지워도 남지 않는다', async () => {
    const { s, windows } = await rig()
    await s.start('alone')
    const path = put('a.mp4')
    const view = async (): Promise<string> => {
      const [g] = (await s.drop([path])).files
      await make(s, g!.source)
      const id = await s.begin([g!.source])
      await s.save(id, projectOf(g!), 90_000)
      await s.read((await s.light(g!.source))!.id, 0, 3)
      return id
    }
    await s.toss(await view())
    await expect.poll(lights).toEqual([])
    // 원본을 지우면 창을 닫을 때 치운다
    await view()
    rmSync(path)
    s.close()
    windows[0]!.crash()
    await expect.poll(lights).toEqual([])
  })
  it('프로젝트를 치우면 그 영상의 것도 치운다. 다른 프로젝트가 쓰면 둔다', async () => {
    const { s } = await rig()
    const files = (await s.drop([put('a.mp4', '가'), put('b.mp4', '나')])).files
    const ids: string[] = []
    for (const g of files) await make(s, g.source)
    for (const g of [files[0]!, files[1]!]) {
      const id = await s.begin(files.map((x) => x.source))
      await s.save(id, projectOf(g), 90_000)
      ids.push(id)
    }
    expect(lights()).toHaveLength(2)
    await s.toss(ids[1]!)
    await expect.poll(lights).toHaveLength(1)
    expect(await s.open(ids[0]!)).toMatchObject({ sources: [{ state: 'ok' }] })
    expect(await s.light(files[0]!.source)).not.toBeNull()
  })
})
