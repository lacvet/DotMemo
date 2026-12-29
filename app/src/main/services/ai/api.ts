/** AI와 AI 도구 안내의 IPC. 무거운 코드는 쓸 때 읽는다 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import type { AiText } from '../../../shared/ai'
import { AI_TONE, readTone } from '../../../shared/ai-tone'
import type { CompanyRules } from '../../../shared/company'
import type { Core } from '../../core'
import type { ApiImpl } from '../../ipc'
import type { AgentGuide } from '../agent-guide'
import { sealer } from '../sealer'
import type { Ai, AiHost } from './index'

export interface AiParts {
  core: Core
  rules(): CompanyRules
  announce(event: 'ai:text' | 'ai:changed', payload: AiText | null): void
  onLock(fn: (now: boolean) => void): void
  readPicture: AiHost['readPicture']
}
const isE2E = !!process.env['SNOTION_E2E']
/** 안내에 적을 앱의 자리. 무설치판은 받은 파일이 임시 폴더에 풀려 돌므로 받은 파일을 적는다 */
export function appPlace(exe = process.env['PORTABLE_EXECUTABLE_FILE'] ?? process.execPath, platform = process.platform): string {
  return platform === 'darwin' ? exe.replace(/\/Contents\/MacOS\/[^/]+$/, '') : exe
}

/** 설정 화면과 보안 요약이 읽는다 */
export function aiApi({ core, rules, announce, onLock, readPicture }: AiParts) {
  const file = (): string => join(app.getPath('userData'), 'ai.json')
  let ai: Promise<Ai> | undefined
  let guide: Promise<AgentGuide> | undefined
  const get = (): Promise<Ai> => (ai ??= import('./index').then((m) => new m.Ai(core, { file: file(), rules, sealer, readPicture, told: (t) => announce('ai:text', t) })))
  const agents = (): Promise<AgentGuide> => (guide ??= import('../agent-guide').then((m) => new m.AgentGuide({
    home: process.env['SNOTION_AGENT_HOME'] ?? app.getPath('home'), env: isE2E ? {} : process.env, place: { platform: process.platform, app: appPlace() }, tone: () => readTone(core.settings.get(AI_TONE, ''))
  })))
  const changed = <T>(state: T): T => {
    announce('ai:changed', null)
    return state
  }
  // 잠그면 보내던 것을 그만둔다
  onLock(() => void ai?.then((a) => a.stopAll()))
  const api = {
    ai: {
      state: async () => (await get()).state(),
      models: async (url, key, outside) => (await get()).models(url, key, outside),
      save: async (o) => changed(await (await get()).save(o)),
      check: async (id) => (await get()).check(id),
      forget: async () => changed(await (await get()).forget()),
      pick: async (ids) => (await get()).pick(ids),
      draft: async (span, date) => (await get()).draft(span, date),
      find: async (id, question) => (await get()).find(id, question),
      sheet: async (r) => (await get()).sheet(r),
      readSheet: async (r, answer) => (await get()).readSheet(r, answer),
      run: async (r) => (await get()).run(r),
      lookUp: async (id, question, before) => (await get()).lookUp(id, question, before),
      talk: async (r) => (await get()).talk(r),
      plan: async (id, text) => (await get()).plan(id, text),
      ready: async () => existsSync(file()) && (await (await get()).state()).on,
      readPicture: async (id, picture) => (await get()).readPicture(id, picture),
      stop: async (id) => (await get()).stop(id)
    },
    agentGuide: {
      state: async () => (await agents()).state(),
      install: async (id) => (await agents()).install(id),
      // 개발 실행과 시험이 진짜 사용자 폴더의 안내를 바꾸지 않게 한다
      refresh: async () => (process.env['SNOTION_AGENT_HOME'] || (app.isPackaged && !isE2E) ? (await agents()).refresh() : { updated: [], failed: [] }),
      remove: async (id) => (await agents()).remove(id),
      text: async () => (await agents()).text()
    }
  } satisfies Pick<ApiImpl, 'ai' | 'agentGuide'>
  /** 보안 요약에 적을 주소. 잇지 않았으면 null */
  return { api, address: async (): Promise<string | null> => { const s = await (await get()).state(); return s.on ? s.url : null } }
}
