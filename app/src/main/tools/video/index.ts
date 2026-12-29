/** 동영상 편집 조립 */
import { join } from 'node:path'
import type { VideoApi } from '../../../shared/tools/video'
import type { ApiImpl } from '../../ipc'
import { isE2E } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { mediaFilesIn } from '../common/media-files'
import { PROJECTS } from '../common/media-uses'
import { real } from './adapter'
import { Lights } from './lights'
import { VideoService } from './service'
import { tr } from '../../../shared/i18n'

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const { paths } = host.core
  const service = new VideoService(host, real, mediaFilesIn(paths.media), () => join(paths.media, PROJECTS), new Lights(real.lights()), isE2E)
  const { window } = service
  /** 편집 창만 부를 수 있는 것 */
  const own = <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: { event: Electron.IpcMainInvokeEvent } | undefined, ...a: A): R {
      if (!this || !window.owns(this.event.sender)) throw new Error(tr('허용되지 않은 호출입니다.'))
      return f(...a)
    }
  const api: { [M in keyof VideoApi]: ApiImpl['video'][M] } = {
    start: service.start,
    count: service.count,
    inbox: own(service.inbox),
    got: own(service.got),
    finished: own(service.finished),
    frame: own((color, symbol) => window.frame(String(color), String(symbol))),
    reveal: own(() => window.back()),
    close: own(service.close),
    canRecord: own(service.canRecord),
    record: own(service.record),
    pick: own(service.pick),
    drop: own(service.drop),
    read: own(service.read),
    relink: own(service.relink),
    renew: own(service.renew),
    light: own(service.light),
    makeLight: own(service.makeLight),
    tossLight: own(service.tossLight),
    projects: own(service.list),
    thumb: own(service.thumb),
    begin: own(service.begin),
    open: own(service.open),
    save: own(service.save),
    picture: own(service.picture),
    toss: own(service.toss),
    pickCaptions: own(service.pickCaptions),
    make: own(service.make),
    makeFor: own(service.makeFor),
    write: own(service.write),
    keep: own(service.keep),
    stop: own(service.stop),
    check: own(service.check),
    attach: own(service.attach),
    show: own(service.show),
    saveSmall: own(service.saveSmall),
    places: own(service.places),
    openEntry: own(service.openEntry)
  }
  return api as ReturnType<ToolModule['create']>
}
