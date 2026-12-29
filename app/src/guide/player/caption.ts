/** 자막 한 줄. 이름은 굵게, 키는 키 모양으로 적는다 */
import { el } from './dom'
import { keyNames } from './keys'
import { type Piece, pieces } from './timeline'

const DRAW: Readonly<Record<Piece['kind'], (text: string) => Node | string>> = {
  text: (t) => t,
  name: (t) => el('strong', {}, t),
  code: (t) => el('code', {}, t),
  key: (t) => el('span', { class: 'chord' }, ...keyNames(t).map((k) => el('kbd', {}, k)))
}
export const caption = (say: string): (Node | string)[] => pieces(say).map((p) => DRAW[p.kind](p.text))
