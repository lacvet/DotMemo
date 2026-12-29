/** 꾸민 글에 쓰는 글꼴. 고른 때에만 읽는다. 작업자와 화면이 저마다 자기 것을 읽는다 */
import black from '../../../../assets/fonts/BlackHanSans-Regular.woff2?url'
import gamja from '../../../../assets/fonts/GamjaFlower-Regular.woff2?url'
import batangBold from '../../../../assets/fonts/GowunBatang-Bold.woff2?url'
import batang from '../../../../assets/fonts/GowunBatang-Regular.woff2?url'
import plex from '../../../../assets/fonts/IBMPlexSansKR-Regular.woff2?url'
import jua from '../../../../assets/fonts/Jua-Regular.woff2?url'
import type { Face, TitleStyle } from '../project/model'
import { FACE } from './draw/letters'

export type Need = Face | 'thin'
/** 굵기가 하나뿐인 글꼴은 모든 굵기를 맡는다. 그러지 않으면 브라우저가 획을 덧대어 굵게 그린다 */
const FILES: Record<Need, readonly (readonly [family: string, url: string, weight: string])[]> = {
  round: [[FACE.round.family, jua, '100 900']],
  heavy: [[FACE.heavy.family, black, '100 900']],
  hand: [[FACE.hand.family, gamja, '100 900']],
  serif: [[FACE.serif.family, batang, '100 500'], [FACE.serif.family, batangBold, '501 900']],
  thin: [['IBM Plex Sans KR', plex, '400']]
}
const loaded = new Map<Need, Promise<void>>()
const ready = new Set<Need>()
/** 화면에는 document.fonts, 작업자에는 self.fonts가 있다 */
const shelf = (): FontFaceSet => (typeof document === 'undefined' ? (self as unknown as { fonts: FontFaceSet }).fonts : document.fonts)

async function load(need: Need): Promise<void> {
  try {
    const all = await Promise.all(FILES[need].map(([family, url, weight]) => new FontFace(family, `url("${new URL(url, import.meta.url).href}")`, { weight }).load()))
    for (const f of all) shelf().add(f)
  } catch (e) {
    // 읽지 못하면 고딕으로 이어진다. 다시 읽어도 같으므로 거듭하지 않는다
    console.warn('글씨체를 읽지 못했습니다', need, e)
  }
  ready.add(need)
}
/** 다 읽었으면 null. 기다릴 것이 있을 때만 약속을 준다 */
export function loadFaces(needs: readonly Need[]): Promise<void> | null {
  const left = needs.filter((x) => !ready.has(x))
  if (!left.length) return null
  return Promise.all(left.map((x) => {
    const job = loaded.get(x) ?? load(x)
    loaded.set(x, job)
    return job
  })).then(() => {})
}
let ruler: OffscreenCanvasRenderingContext2D | null = null
const found = new Map<string, boolean>()
/** 이 PC에 깔린 글꼴인지. 대신 그려질 글꼴과 폭이 다르면 깔린 것이다 */
export function hasFont(name: string): boolean {
  const old = found.get(name)
  if (old !== undefined) return old
  ruler ??= new OffscreenCanvas(1, 1).getContext('2d')!
  const wide = (family: string): number => {
    ruler!.font = `40px ${family}`
    return ruler!.measureText('가나다 mmmWWWiii 0123').width
  }
  const has = ['monospace', 'serif'].some((b) => wide(`"${name.replace(/["\\]/g, '')}", ${b}`) !== wide(b))
  found.set(name, has)
  return has
}
/** 이 PC에 없는 글꼴이면 글씨체를 정하지 않은 것과 똑같이 그린다. 높이도 고딕에 맞춘다 */
export const known = <S extends TitleStyle>(s: S): S => (s.local && !hasFont(s.local) ? { ...s, local: undefined } : s)
