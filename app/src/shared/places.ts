/** 기록마다 마지막으로 보던 자리. 이 컴퓨터에만 남긴다. 본문의 글은 적지 않고 숫자만 적는다 */
export interface Place {
  /** 화면 맨 위에 있던 원문 줄 번호 */
  line: number
  /** 그 줄이 그려진 높이에서 화면 맨 위가 있던 곳(0~1000) */
  part: number
  /** 그 줄의 글에서 만든 24비트 수. 다른 곳에서 고쳐 줄 번호가 밀렸는지 본다 */
  hash: number
}
type Row = [id: string, line: number, part: number, hash: number, day: number]
const KEEP = 200
const DAYS = 30

export const dayNumber = (now = Date.now()): number => Math.floor(now / 86_400_000)
export function hashLine(line: string): number {
  let h = 0x811c9dc5
  for (const c of line.trim()) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193)
  return (h ^ (h >>> 24)) & 0xffffff
}
/** 지금 본문에서 그 줄의 번호. 밀렸으면 같은 글이 있는 가장 가까운 줄이고, 없어졌으면 null */
export function lineOfPlace(content: string, p: Place): number | null {
  const lines = content.split('\n')
  const same = (i: number): boolean => i >= 0 && i < lines.length && !!lines[i]!.trim() && hashLine(lines[i]!) === p.hash
  for (let d = 0; d < Math.max(lines.length, p.line + 1); d++) {
    if (same(p.line - d)) return p.line - d
    if (same(p.line + d)) return p.line + d
  }
  return null
}

function rows(raw: string | undefined, day: number): Row[] {
  try {
    const v: unknown = JSON.parse(raw || '[]')
    if (!Array.isArray(v)) return []
    return v.filter((r): r is Row => Array.isArray(r) && r.length === 5 && typeof r[0] === 'string' && r.slice(1).every((n) => Number.isSafeInteger(n) && n >= 0) && day - r[4] <= DAYS)
  } catch {
    return []
  }
}
export function placeOf(raw: string | undefined, id: string, day = dayNumber()): Place | null {
  const r = rows(raw, day).find((x) => x[0] === id)
  return r ? { line: r[1], part: r[2], hash: r[3] } : null
}
/** 자리를 적거나(place) 지운다(null). 최근에 본 것이 앞에 온다 */
export function putPlace(raw: string | undefined, id: string, place: Place | null, day = dayNumber()): string {
  const rest = rows(raw, day).filter((r) => r[0] !== id)
  return write(place ? [[id, place.line, place.part, place.hash, day], ...rest] : rest)
}
/** 남아 있는 기록의 자리만 둔다 */
export const keepPlaces = (raw: string | undefined, alive: (id: string) => boolean, day = dayNumber()): string => write(rows(raw, day).filter((r) => alive(r[0])))
const write = (list: Row[]): string => (list.length ? JSON.stringify(list.slice(0, KEEP)) : '')
