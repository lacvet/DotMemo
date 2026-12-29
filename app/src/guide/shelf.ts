/** 설명서 파일 안에 화면을 담는 모양. 여러 번 나오는 긴 글(앱의 CSS, 그림)은 한 번만 담고 번호로 가리킨다 */
import type { Reel } from './format'

/** 파일 안에서 자료가 놓인 곳의 이름 */
export const BLOCK = { edition: 'edition', fonts: 'fonts', shared: 'shared', licenses: 'licenses', reel: (id: string): string => `reel-${id}` } as const
/** 이보다 긴 글만 따로 담는다 */
const LONG = 1500
const MARK = '\u0002'

export interface Shelf { reels: Record<string, string>; shared: string[] }

export function shelve(reels: Readonly<Record<string, Reel>>): Shelf {
  const at = new Map<string, number>()
  const swap = (_key: string, v: unknown): unknown => {
    if (typeof v !== 'string' || v.length < LONG) return v
    if (!at.has(v)) at.set(v, at.size)
    return MARK + at.get(v)
  }
  const packed = Object.fromEntries(Object.entries(reels).map(([id, reel]) => [id, JSON.stringify(reel, swap)]))
  return { reels: packed, shared: [...at.keys()] }
}
export function unshelve(reel: string, shared: readonly string[]): Reel {
  return JSON.parse(reel, (_key, v: unknown) => (typeof v === 'string' && v.startsWith(MARK) ? shared[Number(v.slice(1))] : v)) as Reel
}
