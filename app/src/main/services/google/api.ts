/** 구글 달력의 IPC. 이은 적이 없으면 무거운 코드를 읽지 않는다 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app, shell } from 'electron'
import type { CompanyRules } from '../../../shared/company'
import { googleBlocked, type GoogleState } from '../../../shared/google'
import type { ApiImpl } from '../../ipc'
import { sealer } from '../sealer'
import type { Google } from './index'

export interface GoogleParts {
  rules(): CompanyRules
  announce(event: 'google:changed', payload: null): void
  onLock(fn: (now: boolean) => void): void
}
/** 시험에서만 이 컴퓨터 안의 가짜 구글로 바꾼다. 다른 주소는 받지 않는다 */
const fake = process.env['SNOTION_E2E'] ? /^http:\/\/127\.0\.0\.1:\d+$/.exec(process.env['SNOTION_GOOGLE'] ?? '')?.[0] : undefined

export function googleApi({ rules, announce, onLock }: GoogleParts) {
  const file = (): string => join(app.getPath('userData'), 'google.json')
  let google: Promise<Google> | undefined
  const get = (): Promise<Google> => (google ??= Promise.all([import('./index'), import('./client')]).then(([m, c]) => new m.Google({
    file: file(), cache: join(app.getPath('userData'), 'google-events.json'), rules, sealer,
    ends: fake ? { sign: `${fake}/sign`, token: `${fake}/token`, revoke: `${fake}/revoke`, calendar: `${fake}/calendar` } : c.GOOGLE,
    openBrowser: (url) => shell.openExternal(url), changed: () => announce('google:changed', null)
  })))
  const stop = (): void => void google?.then((g) => g.stopAll())
  onLock(stop)
  const none = (): GoogleState => ({ on: false, blocked: googleBlocked(rules()), client: '', calendars: [], readAt: null, error: null, again: false })
  const used = (): boolean => !!google || existsSync(file())
  const changed = (s: GoogleState): GoogleState => {
    announce('google:changed', null)
    return s
  }
  const api = {
    google: {
      state: async () => (used() ? (await get()).state() : none()),
      connect: async (client) => changed(await (await get()).connect(client)),
      cancel: async () => void google?.then((g) => g.cancel()),
      disconnect: async () => changed(await (await get()).disconnect()),
      choose: async (calendar, on) => changed(await (await get()).choose(calendar, on)),
      refresh: async () => (await get()).refresh(),
      events: async (from, to) => (used() ? (await get()).events(from, to) : [])
    }
  } satisfies Pick<ApiImpl, 'google'>
  return {
    api,
    /** 사내 모드나 정책이 바뀌었다. 막혔으면 하던 것을 그만둔다 */
    rulesChanged: () => { if (googleBlocked(rules())) stop() },
    /** 보안 요약에 적는다 */
    on: async (): Promise<boolean> => used() && !googleBlocked(rules()) && (await (await get()).state()).on
  }
}
