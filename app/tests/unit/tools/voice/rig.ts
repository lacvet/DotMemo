/** 녹음 서비스를 창과 마이크 없이 돌린다. 녹음하는 창이 하는 일은 시험이 대신한다 */
import { EventEmitter } from 'node:events'
import type { BrowserWindow, WebContents } from 'electron'
import { afterEach } from 'vitest'
import type { Core } from '../../../../src/main/core'
import type { Locking, Rest } from '../../../../src/main/tools/common/host'
import { MediaFiles } from '../../../../src/main/tools/common/media-files'
import { Saver } from '../../../../src/main/tools/voice/save'
import { VoiceService } from '../../../../src/main/tools/voice/service'
import { VoiceShelf } from '../../../../src/main/tools/voice/shelf'
import { VoiceStore } from '../../../../src/main/tools/voice/store'
import { copyMedia, type MediaPort } from '../../../../src/renderer/src/features/tools/common/media'
import type { VoicePhase } from '../../../../src/shared/tools/voice'
import { openCore } from '../../services/helpers'
import { makeSound } from './sound'

export interface Win extends EventEmitter {
  page: string
  shown: boolean
  sent: string[]
  crash(): void
  webContents: WebContents & EventEmitter
}
const windows: Win[] = []
const used: MediaFiles[] = []
/** 녹음하는 채로 끝난 시험의 파일을 닫는다 */
afterEach(async () => {
  for (const files of used.splice(0)) for (const f of (files as unknown as { opened: Map<number, { handle: { close(): Promise<void> } }> }).opened.values()) await f.handle.close().catch(() => {})
})
function open(page: string): BrowserWindow {
  const web = new EventEmitter()
  const win = new EventEmitter() as Win
  let gone = false
  const destroy = (): void => {
    if (gone) return
    gone = true
    web.emit('destroyed')
    win.emit('closed')
  }
  const own = {
    page, shown: false, sent: [] as string[], webContents: Object.assign(web, { send: (_: string, event: string) => void own.sent.push(event), isDestroyed: () => gone }),
    crash: () => web.emit('render-process-gone'), destroy, isDestroyed: () => gone, isVisible: () => own.shown, showInactive: () => { own.shown = true }, hide: () => { own.shown = false },
    close: () => {
      let stopped = false
      win.emit('close', { preventDefault: () => { stopped = true } })
      if (!stopped) destroy()
    }
  }
  windows.push(Object.assign(win, own))
  // Object.assign은 값을 베끼므로 보이는지는 own에서 읽게 한다
  Object.defineProperty(win, 'shown', { get: () => own.shown })
  return new Proxy(win, { get: (t, k) => (t as unknown as Record<string | symbol, unknown>)[k] ?? (() => {}) }) as unknown as BrowserWindow
}
export interface Rig {
  core: Core
  files: MediaFiles
  service: VoiceService
  shelf: VoiceShelf
  entry: string
  said: { event: string; payload: unknown }[]
  told: string[]
  shown: unknown[][]
  settings: Core['settings']
  /** 녹음을 누른 창 */
  asker: WebContents & { asked: number }
  state: { locked: boolean; moving: boolean; quitting: boolean; front: boolean; room: number; awake: boolean; saved: string | null }
  lock(): void
  quit(why?: 'quit' | 'move'): Promise<string | null>
  sleep(): void
  wake(): void
  look(): void
  /** 지금 녹음하는 창 */
  dock(): Win
  last(): { event: string; payload: any } | undefined
  kept(): any[]
}
export const BODY = '- 가격\n- 일정\n끝'
export async function rig(core?: Core): Promise<Rig> {
  core ??= await openCore()
  windows.length = 0
  const files = new MediaFiles(core.paths.media)
  used.push(files)
  const state: Rig['state'] = { locked: false, moving: false, quitting: false, front: true, room: 1e12, awake: false, saved: null }
  const said: Rig['said'] = []
  const told: string[] = []
  const shown: unknown[][] = []
  let lock: Locking = () => {}
  let quit: Rest = async () => null
  const heard: Record<'sleep' | 'wake' | 'look', () => void> = { sleep: () => {}, wake: () => {}, look: () => {} }
  const host = {
    core, isLocked: () => state.locked, isOff: () => false, isQuitting: () => state.quitting, isMoving: () => state.moving, onLock: (f: Locking) => { lock = f }, onQuit: (f: Rest) => { quit = f },
    openWindow: open, allowMic: () => {}, flush: async () => null, showMain: (...a: unknown[]) => void shown.push(a), tell: (why: string) => void told.push(why),
    announce: (event: string, payload: unknown) => void said.push({ event, payload }), showFile: (path: string) => void shown.push(['file', path]),
    async saveAs(_: unknown, name: string, write: (part: string) => Promise<void>) {
      state.saved = `${core!.paths.media}/${name}.part`
      await write(state.saved)
      return state.saved
    }
  }
  const eye = {
    askMic: async () => true, openSettings: async () => {}, front: () => state.front, onFront: (f: () => void) => { heard.look = f }, onSleep: (f: () => void) => { heard.sleep = f },
    onWake: (f: () => void) => { heard.wake = f }, keepAwake: (on: boolean) => { state.awake = on }, area: () => ({ x: 0, y: 0, width: 1000, height: 800 }), pickModel: async () => null
  }
  const store = new VoiceStore(core, files)
  const saver = new Saver(host as never, files)
  const service = new VoiceService(host as never, eye, files, store, { room: () => state.room, saving: () => saver.busy })
  const shelf = new VoiceShelf(host as never, files, store, saver, () => service.current)
  const web = new EventEmitter()
  const asker = Object.assign(web, { asked: 0, isDestroyed: () => false, send: () => { asker.asked++ } }) as unknown as Rig['asker']
  const entry = core.entries.create({ title: '주간 회의', content: BODY }).id
  return {
    core, files, service, shelf, entry, said, told, shown, settings: core.settings, asker, state, lock: () => { state.locked = true; void lock(true) }, quit: (why = 'quit') => quit(why),
    sleep: () => heard.sleep(), wake: () => heard.wake(), look: () => heard.look(), dock: () => windows.at(-1)!, last: () => said.at(-1), kept: () => said.filter((x) => x.event === 'voice:kept').map((x) => x.payload)
  }
}
export const told = (phase: VoicePhase, why: string | null = null): Parameters<VoiceService['tell']>[0] => ({ phase, mics: [{ id: 'a', name: '내장 마이크' }], mic: 'a', why })
const portOf = (s: VoiceService): MediaPort => ({ get: (f, a, b) => s.get(f, a, b), put: (f, at, bytes) => s.put(f, at, bytes) })

/** 녹음하는 창이 하는 일: 파일을 만들어 5초를 적는다 */
export async function tape(r: Rig, seconds = 5): Promise<{ file: number; name: string }> {
  r.settings.setMany({ v5_tool_voice_told: 'true' })
  await r.service.start(r.entry, r.asker)
  return write(r, seconds)
}
export async function write(r: Rig, seconds = 5): Promise<{ file: number; name: string }> {
  const made = await r.service.make()
  r.service.tell(told('live'))
  await makeSound(portOf(r.service), made.file, seconds, true)
  r.service.pulse({ now: seconds * 1000, levels: Array.from({ length: seconds * 10 }, () => 120), bytes: 4000 })
  return made
}
/** 끝내기: 시각을 넣어 옮겨 적는다 */
export async function wrap(r: Rig, raw: string, file?: number, seconds = 5): Promise<void> {
  const { service } = r
  if (file !== undefined) await service.shut(file)
  service.tell(told('finishing'))
  const from = await service.open(raw)
  const notes = await service.tag(seconds * 1000)
  const to = await service.make(raw)
  await copyMedia(portOf(service), { from, to: to.file, ...(notes !== null && { notes }) })
  await service.shut(from.file)
  await service.keep(to.file, raw, seconds * 1000)
}
