/** 기록을 열면서 갈 자리. 탭에는 저장하지 않고 한 번 쓰면 지운다 */
import { scanTasks } from './task-scan'
import { plainInline } from './text'

export type LineSpot =
  | { kind: 'task'; text: string; dueDate: string | null }
  | { kind: 'line'; line: number; text: string }
  /** 이 제목을 링크하거나 언급한 곳 */
  | { kind: 'mention'; title: string }
export type Spot =
  | LineSpot
  /** 검색에서 찾은 낱말. 찾기 막대를 채우고 첫 일치로 간다 */
  | { kind: 'find'; words: string[] }

const LINK = /!?\[\[([^\][]+)\]\]/g
/** 갈 자리의 원문 줄 번호. 목록을 읽은 뒤 본문이 바뀌었을 수 있어 글로 다시 찾는다. 없으면 null */
export function spotLine(content: string, spot: Spot): number | null {
  if (spot.kind === 'task') {
    const same = scanTasks(content).filter((t) => t.text === spot.text)
    return (same.find((t) => t.due === spot.dueDate) ?? same[0])?.line ?? null
  }
  const lines = content.split('\n')
  const pick = (test: (line: string) => boolean, from = 0): number | null =>
    lines.flatMap((l, i) => (test(l) ? [i] : [])).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? null
  if (spot.kind === 'line') return pick((l) => plainInline(l.trim()).includes(spot.text), spot.line)
  const has = (text: string): number | null => pick((l) => l.toLowerCase().includes(text.toLowerCase()))
  if (spot.kind === 'find') return [spot.words.join(' '), ...spot.words].reduce<number | null>((at, w) => at ?? has(w), null)
  const title = spot.title.trim().toLowerCase()
  return pick((l) => [...l.matchAll(LINK)].some((m) => m[1]!.split(/[#|^]/)[0]!.trim().toLowerCase() === title)) ?? has(title)
}
/** 운영체제 알림에서 화면으로 넘기는 명령 인자 */
export const openArg = (id: string, spot?: Spot): string => (spot ? `${id}\n${JSON.stringify(spot)}` : id)
export function readOpenArg(arg: string): { id: string; spot?: Spot } {
  const at = arg.indexOf('\n')
  return at < 0 ? { id: arg } : { id: arg.slice(0, at), spot: JSON.parse(arg.slice(at + 1)) as Spot }
}
