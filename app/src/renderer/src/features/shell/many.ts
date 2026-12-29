/** 여러 기록을 다루는 창(모두 바꾸기, 합치기)을 여는 함수와 남은 안내. 창의 코드는 열 때 읽는다 */
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { firstNames } from '../../lib/format'
import { useUi } from '../../lib/store'
import { flushWindows, titleOf } from './actions'

export interface ReplaceArg {
  find?: string
  projectId?: string | null
}

/** 편집 중인 글까지 찾도록 먼저 저장한다 */
export async function openReplaceAll(arg: ReplaceArg = {}): Promise<void> {
  await flushWindows()
  useUi.getState().showDialog('replaceAll', arg)
}
/** 편집 중인 글까지 합치도록 먼저 저장한다 */
export async function openMerge(ids: readonly string[]): Promise<void> {
  await flushWindows()
  useUi.getState().showDialog('merge', ids)
}

export const names = (titles: readonly string[]): string => firstNames(titles.map(titleOf))

/** 앱을 열면서 끝내지 못한 바꾸기를 되돌렸으면 그 안내. 메인(repos/replace.ts)이 남기고, 보인 뒤에 지운다 */
const NOTE_KEY = 'v5_replace_note'
export function interruptedReplace(settings: Record<string, string>): string | null {
  if (!settings[NOTE_KEY]) return null
  const { kept } = JSON.parse(settings[NOTE_KEY]) as { kept: string[] }
  return `${tr('앱이 꺼져 끝내지 못한 바꾸기를 처음으로 되돌렸습니다.')}${kept.length ? tr(' 그 뒤에 고친 기록은 바뀐 채로 두었습니다: {names}', { names: names(kept) }) : ''}`
}
export const clearInterrupted = (): Promise<void> => api.settings.set(NOTE_KEY, '')
