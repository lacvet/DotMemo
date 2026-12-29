/** 절차 기록 조립 */
import type { StepsApi } from '../../../shared/tools/steps'
import type { ApiImpl } from '../../ipc'
import { isE2E } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { real } from './adapter'
import { fake } from './fake'
import { StepsService } from './service'
import { tr } from '../../../shared/i18n'

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const service = new StepsService(host, isE2E ? fake() : real, isE2E)
  const { recorder, editing } = service
  /** 정해진 창만 부를 수 있는 것 */
  const only = (owns: (wc: Electron.WebContents) => boolean) => <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: { event: Electron.IpcMainInvokeEvent } | undefined, ...a: A): R {
      if (!this || !owns(this.event.sender)) throw new Error(tr('허용되지 않은 호출입니다.'))
      return f(...a)
    }
  const bar = only(recorder.owns)
  const ring = only(recorder.ownsRing)
  const desk = only(editing.owns)
  const either = only((wc) => recorder.owns(wc) || editing.owns(wc))
  const api: { [M in keyof StepsApi]: ApiImpl['steps'][M] } = {
    start: service.start,
    here: service.here,
    insert: service.insert,
    resume: service.resume,
    list: service.list,
    open: service.open,
    toss: service.toss,
    small: service.small,
    state: bar(recorder.state),
    fit: bar(recorder.fit),
    raw: bar(recorder.raw),
    put: bar(recorder.put),
    lost: bar(recorder.lost),
    shoot: bar(recorder.shoot),
    pause: bar(recorder.pause),
    goOn: bar(recorder.goOn),
    undo: bar(recorder.undo),
    unshoot: bar(recorder.unshoot),
    hush: bar(recorder.hush),
    finish: bar(recorder.finish),
    fresh: bar(recorder.fresh),
    leave: bar(recorder.leave),
    askScreen: bar(service.askScreen),
    openSettings: bar(service.openSettings),
    setKeys: bar(service.setKeys),
    ring: ring(recorder.ringState),
    inbox: desk(editing.inbox),
    picture: desk(editing.picture),
    marks: desk(editing.marks),
    save: desk(editing.save),
    finished: desk(editing.finished),
    more: desk(editing.more),
    places: desk(editing.places),
    made: desk(editing.made),
    unmake: desk(editing.unmake),
    make: desk(editing.make),
    drop: desk(editing.drop),
    frame: desk(editing.frame),
    reveal: either(() => {
      recorder.reveal()
      editing.reveal()
    }),
    close: desk(editing.close)
  }
  return api as ReturnType<ToolModule['create']>
}
