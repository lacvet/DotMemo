import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { API_SHAPE, type SNotionApi } from '../shared/api'
import { TOOLS } from '../shared/tools/registry'
import { tr } from '../shared/i18n'
import type { Sqlite } from './db/sqlite'

/** 렌더러 인자 앞에 호출 이벤트가 필요한 메서드를 위한 현재 호출 정보 */
export interface CallInfo {
  event: IpcMainInvokeEvent
}
type AnyFn = (...args: any[]) => unknown
type Impl<N extends keyof SNotionApi> = {
  [M in keyof SNotionApi[N]]: SNotionApi[N][M] extends (...a: infer A) => Promise<infer R> ? (this: CallInfo, ...a: A) => R | Promise<R> : never
}
export type ApiImpl = { [N in keyof SNotionApi]: Impl<N> }

const registry = new Map<string, AnyFn>()

/** 네임스페이스 단위로 구현을 등록한다. 서비스 파일이 나뉘어도 같은 레지스트리를 쓴다. */
export function registerApi(impl: Partial<{ [N in keyof SNotionApi]: Partial<Impl<N>> }>): void {
  for (const [ns, methods] of Object.entries(impl))
    for (const [name, fn] of Object.entries(methods as Record<string, AnyFn>)) registry.set(`${ns}.${name}`, fn)
}

/** 도구의 구현. 이름은 등록 표에서 오므로 타입 대신 표로 확인한다(main/tools) */
export function registerTools(api: Record<string, Record<string, AnyFn>>): void {
  registerApi(api as Parameters<typeof registerApi>[0])
}

/** 잠금 상태에서도 허용되는 호출 */
const OPEN_WHEN_LOCKED = new Set(['lock.state', 'lock.unlock', 'app.info', 'app.quit', 'window.minimize', 'window.toggleMaximize', 'window.close', 'window.closeQuickCapture', ...TOOLS.flatMap((t) => (t.whenLocked ?? []).map((name) => `${t.id}.${name}`))])

/** 잠금 화면을 사용자의 테마로 그리는 데 필요한 설정. 최근 기록·검색어 같은 나머지는 잠긴 동안 내보내지 않는다 */
const SETTINGS_WHEN_LOCKED = ['theme', 'font_size', 'v5_theme_light', 'v5_theme_dark', 'v5_ui_font']

/** 부른 창. app은 주 창과 기록 창, tool은 도구 창이다. 앱의 화면이 아니면 null */
export type Caller = { type: 'app' } | { type: 'tool'; id: string } | null
/** 도구 창이 자기 도구 말고 부를 수 있는 이름. 화면을 그리는 데 필요한 것만 둔다 */
const FROM_TOOL = new Set(['settings.all', 'settings.toured', 'lock.state'])
export const mayCall = (caller: Caller, ns: string, key: string): boolean =>
  caller?.type === 'app' || (caller?.type === 'tool' && (ns === caller.id || FROM_TOOL.has(key)))

/**
 * 디스크를 기다리는 동안 주 프로세스를 멈추지 않는 저장. 답은 디스크에 다 쓰인 뒤에 보낸다(Sqlite.soft).
 * DB에만 쓰는 것만 둔다. 저장한 뒤에 파일을 지우거나 옮기는 것은 넣지 않는다
 */
const SOFT = new Set(['entries.saveContent', 'entries.update', 'entries.updateMany', 'entries.create', 'drafts.save', 'drafts.clear', 'settings.set', 'settings.setMany', 'tasks.toggle', 'tasks.edit', 'tasks.add', 'views.save'])
export interface IpcOptions {
  isLocked: () => boolean
  callerOf: (e: IpcMainInvokeEvent) => Caller
  /** 지금의 DB. 디스크를 따로 기다려도 되지 않을 때는 null */
  db?: () => Pick<Sqlite, 'soft' | 'settle'> | null
  /** 호출 하나가 주 스레드를 붙든 시간 */
  took?: (key: string, ms: number) => void
}
export function installIpc(opts: IpcOptions): void {
  /** 저장이면 디스크에 다 쓰일 때까지 기다린 뒤에 답한다 */
  const call = async (key: string, fn: () => unknown): Promise<unknown> => {
    const from = performance.now()
    const db = SOFT.has(key) ? (opts.db?.() ?? null) : null
    let value: unknown
    try {
      value = db ? db.soft(fn) : fn()
    } finally {
      opts.took?.(key, performance.now() - from)
    }
    const r = await value
    await db?.settle()
    return r
  }
  ipcMain.handle('snotion:call', async (event, ns: unknown, method: unknown, args: unknown) => {
    const key = `${String(ns)}.${String(method)}`
    try {
      if (!mayCall(opts.callerOf(event), String(ns), key)) throw new Error(tr('허용되지 않은 호출입니다.'))
      const known = Object.hasOwn(API_SHAPE, String(ns)) && Object.hasOwn(API_SHAPE[ns as keyof SNotionApi], String(method))
      const fn = known ? registry.get(key) : undefined
      if (!fn) throw new Error(tr('구현되지 않은 기능입니다: {key}', { key }))
      if (opts.isLocked() && key === 'settings.all') {
        const all = (await fn.apply({ event } satisfies CallInfo, [])) as Record<string, string>
        return { ok: true, value: Object.fromEntries(SETTINGS_WHEN_LOCKED.flatMap((k) => (k in all ? [[k, all[k]]] : []))) }
      }
      if (opts.isLocked() && !OPEN_WHEN_LOCKED.has(key)) throw new Error(tr('앱이 잠겨 있습니다.'))
      return { ok: true, value: await call(key, () => fn.apply({ event } satisfies CallInfo, Array.isArray(args) ? args : [])) }
    } catch (e) {
      console.error(`[ipc] ${key}`, e)
      return { ok: false, error: e instanceof Error ? e.message : String(e) }
    }
  })
}
export function missingApi(): string[] {
  return Object.entries(API_SHAPE).flatMap(([ns, m]) => Object.keys(m).map((k) => `${ns}.${k}`)).filter((k) => !registry.has(k))
}
