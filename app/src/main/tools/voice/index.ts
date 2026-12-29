/** 회의 녹음 조립 */
import { tr } from '../../../shared/i18n'
import { app, BrowserWindow, type WebContents } from 'electron'
import { PRETEND_MODEL, SPEECH_MODEL } from '../../../shared/tools/speech'
import { HEAR_JOBS, type VoiceApi } from '../../../shared/tools/voice'
import type { ApiImpl } from '../../ipc'
import { isE2E, localDir } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { mediaFilesIn } from '../common/media-files'
import { ModelStore, realDisk, SpeechSetup, usesPretend } from '../common/speech/model'
import { real } from './adapter'
import { real as realEar } from './ear'
import { fake } from './fake'
import { Listener } from './hear'
import { Saver } from './save'
import { VoiceService } from './service'
import { VoiceShelf } from './shelf'
import { VoiceStore } from './store'

type Event = { event: Electron.IpcMainInvokeEvent } | undefined
const refuse = (): never => { throw new Error(tr('허용되지 않은 호출입니다.')) }

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const pretend = isE2E ? fake() : null
  const files = mediaFilesIn(host.core.paths.media)
  const store = new VoiceStore(host.core, files)
  const saver = new Saver(host, files)
  const service = new VoiceService(host, pretend ?? real, files, store, { saving: () => saver.busy, ...(pretend && { room: () => pretend.room() }) })
  const shelf = new VoiceShelf(host, files, store, saver, () => service.current)
  const stub = usesPretend({ packaged: app.isPackaged, e2e: isE2E, mode: process.env['SNOTION_E2E_SPEECH'] }) ? pretend : null
  const model = new ModelStore(() => localDir('Speech'), stub ? PRETEND_MODEL : SPEECH_MODEL, realDisk, () => listener.hearer.release())
  const listener: Listener = new Listener({
    host, files, store, model, eye: stub?.ear ?? realEar, jobs: () => localDir(HEAR_JOBS)
  })
  const speech = new SpeechSetup(host, model, (owner) => (pretend ?? real).pickModel(owner))
  /** 받아쓰기 파일이나 녹음이 바뀌었으면 바로 다시 본다 */
  const again = <T>(x: T): T => {
    listener.hearer.tick()
    return x
  }
  const from = (who: (wc: WebContents) => boolean) => <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: Event, ...a: A): R {
      return this && who(this.event.sender) ? f(...a) : refuse()
    }
  /** 녹음하는 창만 부를 수 있는 것 */
  const dock = from(service.owns)
  const saving = from(saver.owns)
  const hearing = from(listener.owns)
  const api: { [M in keyof VoiceApi]: ApiImpl['voice'][M] } = {
    // 전역 단축키나 메뉴에서 부르면 부른 창이 없다
    async start(entryId) { return typeof entryId === 'string' && (this as Event) ? service.start(entryId, this.event.sender) : service.meet() },
    async insert(entryId) {
      await service.start(entryId, this.event.sender)
      return null
    },
    meet: () => service.meet(),
    agree: () => service.agree(),
    cancel: () => service.cancel(),
    order: (x) => service.order(x),
    flag: (at, voice) => service.flag(at, voice),
    unflag: (voice, at) => service.unflag(voice, at),
    live: () => service.now(),
    list: (entryId) => shelf.list(entryId),
    place: (entryId, body, known, fresh) => shelf.place(entryId, body, known, fresh),
    save(voice) { return shelf.save(BrowserWindow.fromWebContents(this.event.sender), voice) },
    stopSave: () => saver.stop(),
    toss: async (voice, what) => again(shelf.toss(voice, what === 'both' || what === 'text' ? what : 'sound')),
    untoss: (voice) => shelf.untoss(voice),
    reveal: (voice) => shelf.reveal(voice),
    revealLeft: (file) => shelf.revealLeft(file),
    back: () => service.back(),
    resume: () => service.resume(),
    openSettings: () => (pretend ?? real).openSettings(),
    model: () => speech.model(),
    pickModel() {
      return speech.pickModel(BrowserWindow.fromWebContents(this.event.sender)).then((x) => {
        if (x.ready && x.fail === null) listener.hearer.modelBack()
        return again(x)
      })
    },
    cancelModel: async () => speech.cancelModel(),
    removeModel: () => speech.removeModel().then(again),
    hearing: async () => listener.status(),
    hear: (voice, what) => listener.order(voice, what),
    heard: async (voice) => listener.heard(voice) ?? shelf.text(voice),
    wake: () => listener.hearer.wake(),
    hearJob: hearing(() => listener.take()),
    hearEnd: hearing((detail) => listener.broke(detail)),
    desk: dock(service.desk),
    tell: dock((told) => service.tell(told)),
    pulse: dock((p) => service.pulse(p)),
    askMic: dock(() => service.askMic()),
    keepMic: dock(service.keepMic),
    fit: dock(service.fit),
    close: dock(service.close),
    make: dock((of) => service.make(of)),
    put(file, at, bytes) { return saver.owns(this.event.sender) ? saver.put(file, at, bytes) : service.owns(this.event.sender) ? service.put(file, at, bytes) : refuse() },
    open: dock((name) => service.open(name)),
    get(file, a, b) {
      if (saver.owns(this.event.sender)) return saver.get(file, a, b)
      if (listener.owns(this.event.sender)) return listener.get(file, a, b)
      return service.owns(this.event.sender) ? service.get(file, a, b) : refuse()
    },
    shut: dock(service.shut),
    tag: dock((_raw, duration) => service.tag(duration)),
    keep: dock((file, raw, duration) => service.keep(file, raw, duration)),
    keepRaw: dock((raw, duration) => service.keepRaw(raw, duration)),
    job: saving(() => saver.take()),
    jobAt: saving((ratio) => saver.at(ratio)),
    jobDone: saving((error) => saver.done(error))
  }
  return api as ReturnType<ToolModule['create']>
}
