/**
 * 이름 맞추기. AI와 사람이 조금 다르게 적은 프로젝트와 태그를 이미 있는 것에 잇는다.
 * 띄어쓰기, 부호, 앞의 [묶음], 뒤의 ‘프로젝트’, 헷갈리는 모음 하나(포털·포탈)까지만 같은 이름으로 본다.
 * 숫자나 자음이 다르면(1팀·2팀, 가동·나동) 다른 이름이다. 그런 것은 비슷한 이름으로 알려만 준다.
 */
export const flatName = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

const coreName = (s: string): string =>
  flatName(s.normalize('NFKC').replace(/^\s*[[(【][^\])】]*[\])】]/, '').replace(/(?:프로젝트|project)\s*$/i, '')) || flatName(s)
const words = (s: string): string[] => s.normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)

/** 소리가 비슷해 바꿔 적는 모음의 차례(ㅏ=0 … ㅣ=20) */
const VOWELS: readonly (readonly number[])[] = [[0, 4], [1, 5], [3, 7], [4, 8], [10, 11, 15], [13, 18], [19, 20]]
const vowel = (ch: string): { rest: number; mid: number } | null => {
  const n = ch.charCodeAt(0) - 0xac00
  return n < 0 || n > 11171 ? null : { rest: Math.floor(n / 588) * 28 + (n % 28), mid: Math.floor((n % 588) / 28) }
}
/** 네 글자부터, 한 글자의 모음만 다르다 */
function slip(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 4) return false
  const off = [...a].flatMap((ch, i) => (ch === b[i] ? [] : [[ch, b[i]!] as const]))
  if (off.length !== 1) return false
  const [x, y] = [vowel(off[0]![0]), vowel(off[0]![1])]
  return !!x && !!y && x.rest === y.rest && VOWELS.some((g) => g.includes(x.mid) && g.includes(y.mid))
}

export interface Match<T> {
  hit: T | null
  /** 맞는 것이 없을 때 비슷한 것. 고르는 일은 사람이나 AI가 한다 */
  near: T[]
}
export function matchName<T extends { name: string }>(name: string, list: readonly T[], most = 5): Match<T> {
  const own = name.trim().toLowerCase()
  const exact = list.find((x) => x.name.trim().toLowerCase() === own)
  if (exact) return { hit: exact, near: [] }
  const [flat, core, set] = [flatName(name), coreName(name), words(name).sort().join(' ')]
  if (!flat) return { hit: null, near: [] }
  const same: ((x: T) => boolean)[] = [
    (x) => flatName(x.name) === flat, (x) => coreName(x.name) === core,
    (x) => set.includes(' ') && words(x.name).sort().join(' ') === set, (x) => slip(coreName(x.name), core)
  ]
  for (const is of same) {
    const found = list.filter(is)
    if (found.length === 1) return { hit: found[0]!, near: [] }
    if (found.length > 1) return { hit: null, near: found.slice(0, most) }
  }
  const mine = words(name).filter((w) => w.length > 1 && !/^\d+$/.test(w))
  const close = (x: T): boolean => {
    const other = coreName(x.name)
    return (Math.min(core.length, other.length) > 1 && (other.includes(core) || core.includes(other))) || words(x.name).some((w) => mine.includes(w))
  }
  return { hit: null, near: list.filter(close).slice(0, most) }
}

/** 태그는 `업무/점검`처럼 층이 있다. 끝 이름만 적었고 그런 것이 하나면 그것이다 */
export function matchTag<T extends { name: string }>(name: string, list: readonly T[]): T | null {
  const { hit } = matchName(name, list)
  if (hit || name.includes('/')) return hit
  const leaf = list.filter((x) => x.name.includes('/') && flatName(x.name.slice(x.name.lastIndexOf('/') + 1)) === flatName(name))
  return leaf.length === 1 ? leaf[0]! : null
}
