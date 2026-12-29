/** 영상에 곁들이는 것: 표시한 시각과 커서가 지나간 자리. 편집기가 읽어 놓을 곳을 정한다. 어디를 눌렀는지는 적지 않는다 */
import type { RecordNotes } from '../../../../../shared/tools/record'

/** 자리는 만분의 일까지, 시각은 십분의 일 초까지만 적는다 */
const FINE = 10_000
const TENTH = 10
/** 이만큼은 움직여야 적는다 */
const STEP = 0.002

export class Notebook {
  private readonly marks: number[] = []
  private readonly path: [number, number, number][] = []

  mark(time: number): number {
    this.marks.push(Math.round(time * 100) / 100)
    return this.marks.length
  }
  /** 1초에 열 번, 움직였을 때만 적는다 */
  cursor(time: number, x: number, y: number): void {
    const last = this.path.at(-1)
    const t = Math.round(time * TENTH) / TENTH
    if (last && (t <= last[0] || Math.hypot(x - last[1], y - last[2]) < STEP)) return
    this.path.push([t, x, y])
  }
  get notes(): RecordNotes {
    return { marks: this.marks, cursor: this.path }
  }
}

export function writeNotes(n: RecordNotes): string {
  const path = n.cursor.map(([t, x, y]) => `${Math.round(t * TENTH)},${Math.round(x * FINE)},${Math.round(y * FINE)}`).join(' ')
  return JSON.stringify({ v: 1, marks: n.marks, path })
}
/** 모르는 모양이면 빈 것 */
export function readNotes(text: string | null): RecordNotes {
  const none: RecordNotes = { marks: [], cursor: [] }
  if (!text) return none
  try {
    const x = JSON.parse(text) as { marks?: unknown; path?: unknown }
    const marks = Array.isArray(x.marks) ? x.marks.filter((m): m is number => typeof m === 'number' && m >= 0) : []
    const cursor = typeof x.path === 'string' ? x.path.split(' ').flatMap((p): [number, number, number][] => {
      const [t, a, b] = p.split(',').map(Number)
      return [t, a, b].every((v) => Number.isFinite(v)) ? [[t! / TENTH, a! / FINE, b! / FINE]] : []
    }) : []
    return { marks, cursor }
  } catch {
    return none
  }
}
/** 앞뒤를 잘라 낸 영상에 맞춘다 */
export function cutNotes(n: RecordNotes, start: number, end: number): RecordNotes {
  const inside = (t: number): boolean => t >= start && t <= end
  const move = (t: number): number => Math.round((t - start) * 100) / 100
  return { marks: n.marks.filter(inside).map(move), cursor: n.cursor.filter(([t]) => inside(t)).map(([t, x, y]) => [move(t), x, y]) }
}
