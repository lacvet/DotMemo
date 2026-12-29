/** 화면의 언어. 창을 띄울 때 주 프로세스가 정한 언어로 시작하고, 바뀌면 글을 새로 읽은 뒤 다시 그린다 */
import { useSyncExternalStore } from 'react'
import { loadPack } from 'virtual:texts'
import type { Pack } from '../../../../build/texts/packs'
import { type Lang, lang, setTexts } from '../../../shared/i18n'
import { api } from './api'
import { queryClient } from './queries'

const packs = new Set<Pack>()
const heard = new Set<() => void>()
/** 마지막으로 바꾸라고 한 언어. 글을 읽는 사이에 또 바뀌면 앞의 것은 버린다 */
let wanted: Lang = 'ko'

const show = (): void => { document.documentElement.lang = lang() }

/** 이 창이 쓸 글을 읽는다. 첫 화면을 그리기 전이나, 설명서처럼 늦게 여는 화면의 코드를 읽을 때 함께 부른다 */
export async function loadTexts(...more: Pack[]): Promise<void> {
  if (!packs.size) wanted = api.lang
  const fresh = more.filter((p) => !packs.has(p))
  for (const p of fresh) packs.add(p)
  if (fresh.length && wanted !== 'ko') await read(wanted, fresh)
  show()
}
async function read(next: Lang, which: Iterable<Pack>): Promise<boolean> {
  const loaded = next === 'ko' ? [] : await Promise.all([...which].map((p) => loadPack(p, next)))
  if (next !== wanted) return false
  setTexts(next, Object.assign({}, ...loaded))
  return true
}
async function change(next: Lang): Promise<void> {
  wanted = next
  if (next === lang() || !(await read(next, packs))) return
  show()
  for (const cb of heard) cb()
  // 주 프로세스가 만들어 보낸 글도 새 언어로 다시 받는다
  void queryClient.invalidateQueries()
}
/** 창마다 한 번 부른다 */
export const watchLang = (): (() => void) => api.on('language', (next) => void change(next))

const on = (cb: () => void): (() => void) => { heard.add(cb); return () => heard.delete(cb) }
/** 지금 언어. 창의 맨 위와 memo로 감싼 컴포넌트가 불러, 언어가 바뀌면 다시 그린다 */
export const useLang = (): Lang => useSyncExternalStore(on, lang)
/** 화면 밖(편집기, 캔버스)에서 언어가 바뀐 것을 듣는다 */
export const onLang = on
