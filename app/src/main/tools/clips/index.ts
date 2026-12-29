/** 클립보드 모음 조립. 시험(SNOTION_E2E)에서는 가짜 클립보드와 가짜 암호를 쓴다(읽기만 여는 스위치는 adapter.ts) */
import { shell } from 'electron'
import { tr } from '../../../shared/i18n'
import { type ClipsApi, CLIP_FILTERS, CLIP_PERIODS, type CopyAs, type PauseFor, type SendTo } from '../../../shared/tools/clips'
import type { ApiImpl } from '../../ipc'
import { clipboardHistory } from '../../company/windows-policy'
import { isE2E, localDir } from '../../platform/os'
import type { ToolModule } from '..'
import type { ToolHost } from '../common/host'
import { realReads, systemClipboard, systemGuard, systemPeek, systemWrite } from './adapter'
import { pretend } from './fake'
import { panel } from './panel'
import { ClipsService } from './service'
import type { ClipStore } from './store'
import { clipsTray } from './tray'
import { hiddenWindow } from './watch'

/** 창에서 온 값은 여기에서 확인한다 */
const WAYS: readonly CopyAs[] = ['rich', 'plain', 'markdown']
const only = <T>(ok: boolean, value: T): T => {
  if (!ok) throw new Error(tr('허용되지 않은 호출입니다.'))
  return value
}
// 스니펫의 번호에는 줄임말이 들어 있다
const id = (v: unknown): string => only(typeof v === 'string' && v.length <= 300, v as string)
const ids = (v: unknown): string[] => only(Array.isArray(v) && v.length <= 1000, v as unknown[]).map(id)
const words = (v: unknown): string => only(typeof v === 'string', v as string).slice(0, 200)
const to = (v: unknown): SendTo => {
  const x = v as SendTo | null
  if (x?.type === 'journal' || x?.type === 'new') return { type: x.type }
  return only(x?.type === 'entry', { type: 'entry', id: id((x as { id?: unknown } | null)?.id) })
}
/** 맥의 '개인정보 보호 및 보안'의 붙여넣기. 이름이 다르면 개인정보 화면이 열린다 */
const PASTE_PANE = 'x-apple.systempreferences:com.apple.preference.security?Privacy_Pasteboard'

/** 시험은 reg.exe를 부르지 않는다. 화면 시험은 환경 변수로 막힌 것을 흉내 낸다 */
function windowsPolicy(): Promise<'off' | 'unread' | null> {
  const fake = process.env['SNOTION_TEST_WINPOLICY']
  if (isE2E) return Promise.resolve(fake === 'off' || fake === 'unread' ? fake : null)
  return process.platform === 'win32' ? clipboardHistory() : Promise.resolve(null)
}

export function create(host: ToolHost): ReturnType<ToolModule['create']> {
  const test = isE2E ? pretend() : null
  const view = panel(host, isE2E)
  /** 상태가 바뀔 때마다 트레이를 다시 그린다. 처음에는 서비스가 없어 아무것도 하지 않는다 */
  let redraw = (): void => {}
  const fake = test && !realReads() ? test : null
  const peek = fake ? () => fake.clipboard.peek() : process.platform === 'darwin' ? systemPeek : undefined
  const notices = hiddenWindow({ url: host.pageUrl('clips-watch.html'), test: !!fake, peek })
  const told = {
    ...view,
    tell: () => { view.tell(); redraw() },
    // 창을 열 때 말없이 끊긴 알림을 되살린다
    open: (from?: 'key') => { notices.again(); view.open(from) }
  }
  const service = new ClipsService({
    host, policyRead: () => host.policyRead(), company: () => host.policy('clipboard'), windows: windowsPolicy, dir: () => localDir('Clips'), source: fake ? () => fake.clipboard : systemClipboard,
    write: test ? (out) => test.clipboard.write(out) : systemWrite, guard: test?.guard ?? systemGuard(), panel: told,
    notices, now: () => Date.now(), delay: 300, startDelay: isE2E ? 0 : 10_000,
    records: { core: () => host.core, flush: () => host.flush() }, mac: process.platform === 'darwin' || isE2E,
    openPaste: () => {
      if (!test) void shell.openExternal(PASTE_PANE)
    },
    showKeys: () => {
      view.close()
      host.showMain('settings', 'tools/clips')
    },
    showCompany: () => {
      view.close()
      host.showMain('settings', 'company')
    }
  })
  const failed = (e: unknown): void => console.warn(`[clips] tray: ${(e as Error).name}`)
  const actions = {
    open: () => { service.opened(); told.open() },
    pause: (how: PauseFor) => service.pause(how),
    restart: () => void service.restart().catch(failed)
  }
  const draw = host.tray(() => clipsTray(service.status(), Date.now(), actions))
  let minute: NodeJS.Timeout | undefined
  redraw = () => {
    clearTimeout(minute)
    const { mode, until } = service.status()
    // 남은 분이 바뀔 때 다시 적는다
    if (mode === 'paused' && until !== null) minute = setTimeout(redraw, (until - Date.now()) % 60_000 || 60_000)
    draw()
  }
  // 화면 시험이 많은 양을 한 번에 담는다
  if (test) (globalThis as { __snotionClipsStore?: ClipStore }).__snotionClipsStore = service.store
  host.onLock((now) => {
    const locked = service.lock().then(() => null)
    redraw()
    return now ? void locked : locked
  })
  host.onUnlock(() => void service.unlock().then(() => redraw()).catch((e: unknown) => console.warn(`[clips] unlock: ${(e as Error).name}`)))
  host.onQuit(async () => {
    await service.settle()
    return null
  })
  const api: { [M in keyof ClipsApi]: ApiImpl['clips'][M] } = {
    async open(from) {
      service.opened()
      told.open(from === 'key' ? 'key' : undefined)
    },
    async close() { view.close() },
    state: () => service.state(),
    enable: (period, wipe) => service.enable(period, wipe === true),
    disable: () => service.disable(),
    async pause(how) { service.pause(how) },
    restart: () => service.restart(),
    async dismiss() { service.dismiss() },
    retry: () => service.retry(),
    reset: () => service.reset(),
    resume: () => service.resume(),
    list: async (q, kind) => service.list(words(q), only(CLIP_FILTERS.includes(kind), kind)),
    detail: async (clip) => service.detail(id(clip)),
    thumb: async (clip) => service.thumb(id(clip)),
    copy: async (clips, as, sep) => service.copy(ids(clips), only(WAYS.includes(as), as), sep),
    keep: async (clip) => service.keep(id(clip)),
    pin: async (clip, on, name) => service.pin(id(clip), on === true, name === undefined ? undefined : words(name)),
    remove: async (clips) => service.remove(ids(clips)),
    removeRecent: async (minutes) => service.removeRecent(minutes),
    removeAll: () => service.removeAll(),
    places: async (query) => service.places(words(query)),
    send: async (clips, where, sep) => service.send(ids(clips), to(where), sep),
    task: async (text) => service.task(words(text)),
    due: async (text) => service.due(words(text)),
    snip: async (clip, keyword) => service.snip(id(clip), words(keyword).slice(0, 60)),
    undo: async (apply) => service.undo(apply === true),
    expiring: async (period) => service.expiring(only(CLIP_PERIODS.includes(period), period)),
    setPeriod: async (period) => service.setPeriod(only(CLIP_PERIODS.includes(period), period)),
    usage: async () => service.usage(),
    async settings(what) { service.openSettings(only(what === 'keys' || what === 'paste' || what === 'company', what)) }
  }
  return api as ReturnType<ToolModule['create']>
}
