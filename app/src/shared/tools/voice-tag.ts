/**
 * 소리 파일에 곁들이는 시각. 맞추기로 첨부만 받은 컴퓨터가 이것으로 표를 채운다.
 * 시각과 숫자만 적는다. 기록의 제목이나 글, 사람과 컴퓨터의 이름은 넣지 않는다. '파일로 저장'한 것에는 이 태그가 없다
 */
import type { VoiceMark } from '../voice-lines'

export interface VoiceTag {
  startedAt: number
  duration: number
  /** 줄 번호가 맞는 본문을 줄인 수 */
  body: number
  levels: Uint8Array
  marks: VoiceMark[]
}
/** 6시간의 크기가 29만 자, 시각 5,000개가 20만 자쯤이다 */
export const TAG_MOST = 2 * 1024 * 1024
const MOST_MARKS = 20_000
const SLICE = 0x8000

const pack = (b: Uint8Array): string => {
  let out = ''
  for (let i = 0; i < b.length; i += SLICE) out += String.fromCharCode(...b.subarray(i, i + SLICE))
  return btoa(out)
}
export function writeTag(t: VoiceTag): string {
  const marks = t.marks.map((m) => [m.at, m.kind === 'flag' ? 1 : 0, m.line ?? '', m.hash ?? ''].join(',')).join(' ')
  return JSON.stringify({ v: 1, at: t.startedAt, long: t.duration, body: t.body, marks, levels: pack(t.levels) })
}
const whole = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0
const orNull = (s: string | undefined): number | null => (s ? Number(s) : null)

/** 모르는 모양이면 null. 다른 프로그램이 만든 파일일 수 있어 값을 하나하나 본다 */
export function readTag(text: string | null): VoiceTag | null {
  if (!text || text.length > TAG_MOST) return null
  try {
    const x = JSON.parse(text) as Record<string, unknown>
    if (x['v'] !== 1 || !whole(x['at']) || !whole(x['long']) || !whole(x['body']) || typeof x['marks'] !== 'string' || typeof x['levels'] !== 'string') return null
    const marks = x['marks'].split(' ').filter(Boolean).map((p): VoiceMark => {
      const [at, kind, line, hash] = p.split(',')
      return { at: Number(at), kind: kind === '1' ? 'flag' : 'line', line: orNull(line), hash: orNull(hash) }
    })
    const good = marks.length <= MOST_MARKS && marks.every((m) => whole(m.at) && (m.line === null || whole(m.line)) && (m.hash === null || whole(m.hash)))
    return good ? { startedAt: x['at'], duration: x['long'], body: x['body'], marks, levels: Uint8Array.from(atob(x['levels']), (c) => c.charCodeAt(0)) } : null
  } catch {
    return null
  }
}
