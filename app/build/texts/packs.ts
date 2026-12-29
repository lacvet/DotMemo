/** 창마다 읽는 글의 묶음. 길은 src부터 적는다 */
import type { Scan } from './scan'

interface PackDef { from: readonly string[]; not?: readonly string[] }
const TOOLS = 'renderer/src/features/tools'
const SETTINGS = 'renderer/src/features/settings'
/** 어느 창에서나 쓰는 부품. 보안 담당자의 요약과 상태 확인은 앱 창에만 있다 */
const COMMON: PackDef = { from: ['renderer/src/ui/', 'renderer/src/lib/', `${TOOLS}/common/`, 'shared/'], not: ['shared/company-report.ts', 'shared/status.ts', 'shared/commands.ts'] }
const tool = (id: string): PackDef => ({ from: [`${TOOLS}/${id}/`, ...COMMON.from], not: COMMON.not })
/** 설명서와 새로운 기능은 열 때 읽는다 */
const HELP = [`${SETTINGS}/guide`, `${SETTINGS}/whats-new`]

/** 회의 녹음은 앱 창의 편집기 안에서도 쓰므로 app에도 넣는다 */
export const PACKS = {
  main: { from: ['main/', 'shared/'] },
  app: {
    from: ['renderer/src/', 'shared/'],
    not: [...['capture', 'clips', 'record', 'paint', 'video'].map((id) => `${TOOLS}/${id}/`), `${TOOLS}/steps/windows/`, ...HELP]
  },
  help: { from: HELP },
  capture: tool('capture'),
  clips: tool('clips'),
  record: tool('record'),
  steps: tool('steps'),
  paint: tool('paint'),
  video: tool('video'),
  voice: tool('voice')
} satisfies Record<string, PackDef>
export type Pack = keyof typeof PACKS

export const holds = (pack: Pack, file: string): boolean => {
  const { from, not }: PackDef = PACKS[pack]
  return from.some((p) => file.startsWith(p)) && !not?.some((p) => file.startsWith(p))
}
export const keysOf = (pack: Pack, scans: readonly Scan[]): string[] =>
  [...new Set(scans.filter((s) => holds(pack, s.file)).flatMap((s) => s.used.map((u) => u.key)))].sort()
