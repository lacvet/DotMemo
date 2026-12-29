/** 이 PC에 깔린 글꼴. 이름만 읽는다. 파일을 앱이나 프로젝트에 담지 않는다 */
import { create } from 'zustand'
import { toast } from '../../../../lib/toast'
import { hasFont } from '../engine/faces'
import type { Project } from '../project/model'
import { localsIn } from '../project/styles'
import { listed, locale, tr } from '../../../../../../shared/i18n'

type Ask = () => Promise<{ family: string }[]>
export const useFonts = create<{ names: readonly string[] | null }>(() => ({ names: null }))
let asked = false
/** 글꼴을 고르려 할 때 한 번 읽는다. 창이 가려진 때처럼 읽지 못했으면 다음에 고를 때 다시 읽는다 */
export async function askFonts(): Promise<void> {
  if (asked) return
  asked = true
  try {
    const all = await (window as unknown as { queryLocalFonts: Ask }).queryLocalFonts()
    const names = [...new Set(all.map((f) => f.family))].filter((n) => n && !n.startsWith('.') && n.length <= 120)
    useFonts.setState({ names: names.sort((a, b) => a.localeCompare(b, locale())) })
  } catch (e) {
    // 앱에 든 글씨체만 고를 수 있다
    console.warn('이 PC의 글꼴을 읽지 못했습니다', e)
    useFonts.setState({ names: [] })
    asked = false
  }
}
export const lostFonts = (p: Project): string[] => localsIn(p).filter((n) => !hasFont(n))
/** 다른 PC에서 만든 프로젝트를 열었을 때 */
export function tellLost(p: Project): void {
  const lost = lostFonts(p)
  if (lost.length) toast(tr('이 PC에 없는 글꼴({lost})은 기본 글씨체로 그립니다. 고른 것은 프로젝트에 그대로 남습니다.', { lost: listed(lost) }))
}
