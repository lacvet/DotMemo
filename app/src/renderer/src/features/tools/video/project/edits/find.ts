/** 자막에서 찾아 바꾸기. 대소문자를 가리지 않고, 띄어쓰기는 줄바꿈과도 맞는다 */
import { byTime, type Caption, MOST_WORDS, type Project } from '../model'

/** at: 자막의 몇 번째 글자부터인지 */
export interface Hit {
  id: string
  at: number
  long: number
}
export const captionClips = (p: Project): Caption[] =>
  p.tracks.filter((t) => t.kind === 'caption').flatMap((t) => t.clips as Caption[]).sort(byTime)
const finder = (words: string): RegExp => new RegExp(words.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&').replace(/\s+/g, '\\s+'), 'giu')
/** 앞의 자막부터. 찾을 말이 비었으면 없다 */
export function findWords(p: Project, words: string): Hit[] {
  if (!words.trim()) return []
  const re = finder(words)
  return captionClips(p).flatMap((c) => [...c.text.matchAll(re)].map((m) => ({ id: c.id, at: m.index, long: m[0].length })))
}
/** 글이 바뀐 자막만 새로 만든다. 다 지워져 빈 자막은 남기지 않는다 */
function rewrite(p: Project, f: (c: Caption) => string): Project {
  let any = false
  const tracks = p.tracks.map((t) => {
    if (t.kind !== 'caption') return t
    const clips = (t.clips as Caption[]).flatMap((c) => {
      const text = f(c).slice(0, MOST_WORDS)
      if (text === c.text) return [c]
      any = true
      return text.trim() ? [{ ...c, text }] : []
    })
    return { ...t, clips }
  })
  return any ? { ...p, tracks } : p
}
/** 하나만 바꾼다 */
export const swapOne = (p: Project, hit: Hit, to: string): Project =>
  rewrite(p, (c) => (c.id === hit.id ? c.text.slice(0, hit.at) + to + c.text.slice(hit.at + hit.long) : c.text))
/** 모두 바꾼다. 바꿀 말에 찾을 말이 들어 있어도 한 번씩만 바뀐다 */
export const swapAll = (p: Project, words: string, to: string): Project => {
  if (!words.trim()) return p
  const re = finder(words)
  return rewrite(p, (c) => c.text.replace(re, () => to))
}
/** 하나를 바꾼 뒤에 볼 곳의 차례. 방금 바꿔 넣은 말은 건너뛰고, 뒤에 없으면 처음으로 돌아간다 */
export function afterSwap(p: Project, words: string, hit: Hit, to: string, time: number): number {
  const when = new Map(captionClips(p).map((c) => [c.id, c.at]))
  const i = findWords(p, words).findIndex((x) => (x.id === hit.id ? x.at >= hit.at + to.length : when.get(x.id)! > time))
  return Math.max(0, i)
}
