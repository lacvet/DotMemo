/** 화면 녹화 조립 */
import { BrowserWindow, type WebContents } from 'electron'
import type { RecordApi } from '../../../shared/tools/record'
import type { ApiImpl } from '../../ipc'
import { isE2E } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { mediaFilesIn } from '../common/media-files'
import { real } from './adapter'
import { fake } from './fake'
import { RecordService } from './service'
import { tr } from '../../../shared/i18n'

type Event = { event: Electron.IpcMainInvokeEvent } | undefined
const refuse = (): never => { throw new Error(tr('허용되지 않은 호출입니다.')) }

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const pretend = isE2E ? fake() : null
  const files = mediaFilesIn(host.core.paths.media)
  const service = new RecordService(host, pretend ?? real, files, { quiet: isE2E, loopback: !isE2E, ...(pretend && { room: () => pretend.room() }) })
  const from = (who: (wc: WebContents) => boolean) => <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: Event, ...a: A): R {
      return this && who(this.event.sender) ? f(...a) : refuse()
    }
  /** 막대만 부를 수 있는 것 */
  const bar = from(service.ownsBar)
  /** 막대와 덮는 창. 어느 모니터인지는 서비스가 창을 견주어 안다 */
  const either = (wc: WebContents): boolean => service.ownsBar(wc) || service.ownsArea(wc)
  const api: { [M in keyof RecordApi]: ApiImpl['record'][M] } = {
    start: (how, from) => service.start(how, from),
    insert(how, entryId) { return service.insert(how, entryId, this.event.sender) },
    mention: (made, entryId) => service.mention(String(made), String(entryId)),
    async resume() { await service.resume() },
    state: bar(service.state),
    tune: bar((change) => service.tune(change)),
    windows: bar(() => service.windows()),
    aim: bar((target) => service.aim(target)),
    tell: bar((phase, count) => service.tell(phase, count)),
    cursor: bar(() => service.cursor()),
    askScreen: bar(service.askScreen),
    askMic: bar(() => service.askMic()),
    openSettings: bar(service.openSettings),
    fit: bar(service.fit),
    close: bar(service.close),
    area() { return either(this.event.sender) ? service.area(this.event.sender) : refuse() },
    setBox(box) { return either(this.event.sender) ? service.setBox(this.event.sender, box) : refuse() },
    make: bar((of) => service.make(of)),
    put: bar(service.put),
    open: bar((name) => service.openFile(name)),
    get: bar(service.get),
    keep: bar((file) => service.keep(file)),
    keepRaw: bar((name) => service.keepRaw(name)),
    shut: bar((file) => service.shut(file)),
    room: bar(() => service.room()),
    async attach(name, to) {
      const made = await service.attach(name, to)
      if (service.ownsBar(this.event.sender) && to.type !== 'here') service.chose('journal')
      return made
    },
    places: (query) => service.places(query),
    async save(name) {
      const made = await service.save(name)
      if (service.ownsBar(this.event.sender)) service.chose('file')
      return made
    },
    async saveAs(name) {
      const made = await service.saveAs(BrowserWindow.fromWebContents(this.event.sender), name)
      if (made && service.ownsBar(this.event.sender)) service.chose('file')
      return made
    },
    canEdit: () => service.canEdit(),
    edit: (name, job) => service.edit(name, typeof job === 'string' ? job : undefined),
    reveal: (name, copy) => service.reveal(name, copy === true),
    inUse: (name) => service.inUse(name),
    toss: (name, told) => service.toss(name, told && { projects: Array.isArray(told.projects) ? told.projects : [], unsure: told.unsure === true }),
    openEntry: (id) => service.openEntry(id),
    list: () => service.list()
  }
  return api as ReturnType<ToolModule['create']>
}
