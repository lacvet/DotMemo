/** 색과 효과, 전환을 한꺼번에 고치는 것 */
import { effectsFor } from '../effects'
import { type Clip, clipOf, isMedia, type Fx, type Look, mainOf, type MediaClip, type Project, trackOf } from '../model'
import { isWritten, kindOfWords, setOwn } from '../styles'
import { change, setEnter } from './items'

const NONE: Look = { light: 0, contrast: 0, color: 0 }
/** 0은 적지 않는다. 모두 0이면 칸도 뺀다. 되돌려 놓은 프로젝트는 앞 버전에서도 열린다 */
export function setLook(p: Project, id: string, patch: Partial<Look>): Project {
  const c = clipOf(p, id)
  if (!c || !isMedia(c)) return p
  const look = { ...NONE, ...c.look, ...patch }
  const same = c.look ? (Object.keys(look) as (keyof Look)[]).every((k) => c.look![k] === look[k]) : false
  return same ? p : change(p, id, { look: Object.values(look).some(Boolean) ? look : undefined })
}
export function setFx(p: Project, id: string, patch: Partial<Fx>): Project {
  const c = clipOf(p, id)
  if (!c || !isMedia(c)) return p
  const fx = Object.fromEntries(Object.entries({ ...c.fx, ...patch }).filter(([, v]) => v)) as Fx
  const [a, b] = [Object.entries(fx), Object.entries(c.fx ?? {})]
  if (a.length === b.length && a.every(([k, v]) => c.fx?.[k as keyof Fx] === v)) return p
  return change(p, id, { fx: a.length ? fx : undefined })
}
/** 색과 효과를 모두 원래대로. 서서히 나타나고 사라지는 것은 둔다 */
export const bare = (p: Project, id: string): Project => change(p, id, { fx: undefined, look: undefined })
/** 이어 붙인 자리마다 같은 전환을 넣는다 */
export const setEnters = (p: Project, enter: NonNullable<MediaClip['enter']> | null): Project =>
  mainOf(p).clips.slice(1).reduce((q, c) => setEnter(q, c.id, enter), p)
/** 복사한 것의 색과 효과, 글이면 모양만 옮긴다. 갈래가 다르면 그대로 둔다 */
export function dress(p: Project, id: string, from: Clip): Project {
  const c = clipOf(p, id)
  if (!c || c.id === from.id) return p
  if (isWritten(c) && isWritten(from)) return kindOfWords(c) === kindOfWords(from) ? setOwn(p, id, from.style ?? null) : p
  const track = trackOf(p, id)
  if (!isMedia(c) || !isMedia(from) || track?.kind === 'sound') return p
  // 주 영상과 얹은 것은 걸 수 있는 효과가 다르다
  const fx = Object.fromEntries(effectsFor(track === mainOf(p)).map((k) => [k, from.fx?.[k] ?? 0]))
  return setFx(setLook(p, id, { ...NONE, ...from.look }), id, { ...Object.fromEntries(Object.keys(c.fx ?? {}).map((k) => [k, 0])), ...fx })
}
