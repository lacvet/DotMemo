/** '도구' 화면의 계산 */
import { lang, tr } from '../../../../../shared/i18n'
import type { ToolCommand, ToolDef } from '../../../../../shared/tools/registry'
import { friendlyDate, friendlyTime, localDate } from '../../../lib/format'

/** 카드에 바로 보이는 다른 방법의 수. 나머지는 메뉴에 둔다 */
export const WAYS = 3

/** 따로 켤 때 부르는 명령. 표에 정해 두지 않았으면 첫 명령 */
export const startOf = (t: ToolDef): ToolCommand => t.commands.find((c) => c.id === t.alone?.command) ?? t.commands[0]!
/** 기록 창에서 켠 것이 아니라 따로 켠 것이라고 알릴지. 켜는 명령과 같은 이름을 부르는 명령만 그 말을 알아듣는다 */
export const isAlone = (t: ToolDef, c: ToolCommand): boolean => !!t.alone && Array.isArray(c.call) && c.call[0] === startOf(t).call[0]
export const waysOf = (t: ToolDef): readonly ToolCommand[] => t.commands.filter((c) => c !== startOf(t))

/** 도구 이름과 끝말이 같으면 뺀다: '화면 캡처'의 '영역 캡처'는 '영역' */
export function shortName(t: ToolDef, c: ToolCommand): string {
  if (lang() !== 'ko') return tr(c.short ?? c.name)
  const name = tr(c.name)
  const last = ` ${tr(t.name).split(' ').at(-1)}`
  return name.endsWith(last) ? name.slice(0, -last.length) : name
}
/** 최근 작업의 때. 오늘이 아니면 날짜만 적는다: 옆에 크기나 길이가 함께 온다 */
export const whenOf = (at: string, today = localDate()): string => {
  const day = localDate(new Date(at))
  return day === today ? friendlyTime(at).replace(`${tr('오늘')} `, '') : friendlyDate(day).replace(/ \(.\)$/, '')
}
/** 켜는 명령에 딸린, 다른 앱을 쓰는 중에도 듣는 단축키. 켜 둔 동안에만 듣는 것은 켜 두었을 때만 */
export function keyOf(t: ToolDef, settings: Readonly<Record<string, string>>): string | null {
  const running = !!(t.resume && settings[t.resume.setting])
  const key = t.globalKeys.find((k) => k.command === startOf(t).id && (!k.held || running))
  return (key && settings[key.setting]) || null
}
