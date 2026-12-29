/** 받아쓴 글의 판이 쓰는 계산. 화면도 소리도 모른다 */
import { matcher, spanOf } from '../../../../../../shared/tools/near'
import type { SpeechGap, SpeechJob } from '../../../../../../shared/tools/speech'
import type { Transcript } from '../../../../../../shared/tools/transcript'

/** 띠의 단추가 말하는 것: 받아쓰기 전 / 하는 중 / 기다림 / 멈춤 / 실패 / 다 됨 */
export type Say = 'before' | 'run' | 'wait' | 'stop' | 'bad' | 'done'
export interface KeyInput {
  job: SpeechJob | null
  /** 받아쓴 글이 있다 */
  text: boolean
  /** 들을 수 있는 소리가 있다 */
  sound: boolean
  /** 받아쓰기 파일이 있다 */
  ready: boolean
  /** 정책이 껐다 */
  off: boolean
  unsupported: boolean
}
const OF_STATE = { running: 'run', waiting: 'wait', paused: 'stop', failed: 'bad' } as const
export function sayOf(x: KeyInput): Say | null {
  if (x.job && x.job.state in OF_STATE) return OF_STATE[x.job.state as keyof typeof OF_STATE]
  if (x.text) return 'done'
  return x.sound && x.ready && !x.off && !x.unsupported ? 'before' : null
}
export const percent = (job: Pick<SpeechJob, 'at' | 'total'>): number => (job.total > 0 ? Math.min(99, Math.floor((job.at / job.total) * 100)) : 0)

/** 목록의 한 칸. 시각은 ms */
export interface Row {
  kind: 'line' | SpeechGap
  from: number
  to: number
  text: string
}
export function rowsOf({ lines, gaps }: Transcript): Row[] {
  const rows: Row[] = [
    ...lines.map((l): Row => ({ kind: 'line', from: l.from, to: l.to, text: l.text.normalize('NFC') })),
    ...gaps.map((g): Row => ({ ...g, text: '' }))
  ]
  return rows.sort((a, b) => a.from - b.from)
}
/** now에 듣고 있는 칸의 번호. 조용한 구간은 건너뛴다. 첫 줄 전이면 -1 */
export function heardRow(rows: readonly Row[], now: number): number {
  let [lo, hi] = [0, rows.length]
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (rows[mid]!.from <= now) lo = mid + 1
    else hi = mid
  }
  let i = lo - 1
  while (i >= 0 && rows[i]!.kind === 'quiet') i--
  return i
}

export interface Hit {
  /** 칸의 번호 */
  at: number
  /** 표시할 글자의 [처음, 끝) */
  span: [number, number]
  /** 적은 그대로가 아니다 */
  near: boolean
}
/** 그대로 맞은 줄을 시각 차례로, 그 뒤에 비슷한 말을 시각 차례로 */
export function findIn(rows: readonly Row[], query: string): Hit[] {
  const match = matcher(query)
  const span = spanOf(query)
  if (!match || !span) return []
  const same: Hit[] = []
  const like: Hit[] = []
  rows.forEach((row, at) => {
    if (row.kind !== 'line') return
    const exact = match.exact(row.text)
    if (!exact && !match.near(row.text)) return
    ;(exact ? same : like).push({ at, span: span(row.text) ?? [0, 0], near: !exact })
  })
  return [...same, ...like]
}

/** 숫자는 자주 틀리게 받아써 늘 점선을 긋는다. 바로 붙은 단위까지 */
const NUMBER = /\d[\d,.]*(?:%|시간|분|초|시|년|월|일|개월|개|명|번|원|층|차|마이크로미터)?/g
export interface Part {
  text: string
  num: boolean
  hit: 'same' | 'near' | null
}
export function pieces(text: string, hit?: Pick<Hit, 'span' | 'near'>): Part[] {
  const chars = [...text]
  /** 코드 단위의 자리를 코드 포인트의 번호로 */
  const point = (unit: number): number => [...text.slice(0, unit)].length
  const numbers = [...text.matchAll(NUMBER)].map((m): [number, number] => [point(m.index), point(m.index + m[0].length)])
  const cuts = [...new Set([0, chars.length, ...numbers.flat(), ...(hit?.span ?? [])])].sort((a, b) => a - b)
  return cuts.slice(0, -1).map((from, i) => ({
    text: chars.slice(from, cuts[i + 1]).join(''),
    num: numbers.some(([a, b]) => a <= from && from < b),
    hit: hit && hit.span[0] <= from && from < hit.span[1] ? (hit.near ? 'near' : 'same') : null
  }))
}
