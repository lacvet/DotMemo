/** 그림 편집 조립 */
import type { PaintApi } from '../../../shared/tools/paint'
import type { ApiImpl } from '../../ipc'
import { isE2E } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { real } from './adapter'
import { PaintService } from './service'
import { tr } from '../../../shared/i18n'

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const service = new PaintService(host, real, isE2E)
  const { window, drafts } = service
  /** 편집 창만 부를 수 있는 것 */
  const own = <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: { event: Electron.IpcMainInvokeEvent } | undefined, ...a: A): R {
      if (!this || !window.owns(this.event.sender)) throw new Error(tr('허용되지 않은 호출입니다.'))
      return f(...a)
    }
  const api: { [M in keyof PaintApi]: ApiImpl['paint'][M] } = {
    start: service.start,
    edit: service.edit,
    inbox: own(service.inbox),
    got: own(service.got),
    finished: own(service.finished),
    pick: own(service.pick),
    paste: own(service.paste),
    copy: own(service.copy),
    save: own(service.save),
    saveAs: own(service.saveAs),
    saveOver: own(service.saveOver),
    showSaved: own(service.showSaved),
    recents: own(service.recents),
    recentPicture: own(service.recentPicture),
    openRecent: own(service.openRecent),
    put: own(service.put),
    add: own(service.add),
    letGo: own(service.letGo),
    places: own(service.places),
    leftovers: own(() => host.pictures.leftovers()),
    openEntry: own(service.openEntry),
    frame: own((color, symbol) => window.frame(String(color), String(symbol))),
    reveal: own(() => window.back()),
    close: own(service.close),
    drafts: own(() => drafts.list()),
    draftStart: own(drafts.begin),
    draftTile: own(drafts.tile),
    draftState: own(drafts.state),
    draftPicture: own(drafts.picture),
    draftRead: own(drafts.read),
    draftTidy: own(drafts.tidy),
    draftOpen: own(drafts.open),
    draftClose: own(drafts.leave),
    draftDrop: own(drafts.drop)
  }
  return api as ReturnType<ToolModule['create']>
}
