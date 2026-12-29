/** 화면 캡처 조립 */
import type { CaptureApi } from '../../../shared/tools/capture'
import { isE2E, makesAhead } from '../../platform/os'
import type { ApiImpl } from '../../ipc'
import type { ToolHost } from '../common/host'
import type { ToolModule } from '..'
import { real } from './adapter'
import { fake } from './fake'
import { CaptureService } from './service'
import { tr } from '../../../shared/i18n'

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const service = new CaptureService(host, isE2E ? fake() : real, {
    quiet: isE2E,
    ahead: makesAhead,
    limit: isE2E ? 20_000 : 180_000,
    longest: isE2E ? 30_000 : 900_000,
    // 윈도우는 창이 사라지는 모습을 보여 주는 동안에도 화면에 남는다
    settle: process.platform === 'win32' ? 250 : 150
  })
  /** 작은 창만 부를 수 있는 것 */
  const panel = <A extends unknown[], R>(f: (...a: A) => R) =>
    function (this: { event: Electron.IpcMainInvokeEvent } | undefined, ...a: A): R {
      if (!this || !service.ownsPanel(this.event.sender)) throw new Error(tr('허용되지 않은 호출입니다.'))
      return f(...a)
    }
  const api: { [M in keyof CaptureApi]: ApiImpl['capture'][M] } = {
    // 부른 창이 있으면 '도구' 화면에서 누른 것이다. 그 창이 화면을 가리고 있다
    start(how, from, job) { return service.start(how, from, !!this, job) },
    startText(from) { return service.start('region', from, !!this, 'text') },
    insert(how, entryId) { return service.insert(how, entryId, this.event.sender) },
    mention(id) { return service.mention(String(id)) },
    prepare() { service.prepare() },
    measure() { return service.measure() },
    // 덮는 창인지는 서비스가 창을 견주어 확인한다
    frame() { return service.frame(this.event.sender) },
    painted() { service.painted(this.event.sender) },
    choose(choice) { service.choose(this.event.sender, choice) },
    palette() { return service.palette(this.event.sender) },
    tune(change) { return service.tune(this.event.sender, change) },
    windows() { return service.windows(this.event.sender) },
    cancel() { service.cancel(this.event.sender) },
    inbox: panel(service.inbox),
    attach: panel((shot, png, to, layers) => service.attach(shot, png, to, layers)),
    places: panel(service.places),
    copy: panel((shot, png) => service.copy(shot, png)),
    text: panel((shot, png) => service.text(shot, png)),
    stopText: panel(() => service.stopText()),
    copyText: panel((text) => service.copyText(String(text))),
    canPlan: panel(() => host.aiReady()),
    plan: panel((text) => host.showMain('ai_plan_read', String(text).slice(0, 20_000))),
    save: panel((shot, png) => service.saveFile(shot, png)),
    saveAs: panel((shot, png) => service.saveAs(shot, png)),
    edit: panel((shot, png, layers) => service.edit(shot, png, layers)),
    showSaved: panel(service.showSaved),
    drop: panel((shot) => service.drop(shot)),
    resize: panel(service.resize),
    reveal: panel(service.reveal),
    close: panel(service.close),
    openEntry: panel((id) => service.openEntry(id)),
    aim: panel((id) => service.aim(id)),
    roll: panel(() => service.roll()),
    rolled: panel(() => service.rolled()),
    askPermission: panel(service.ask),
    openSettings: panel(service.openSettings)
  }
  return api as ReturnType<ToolModule['create']>
}
