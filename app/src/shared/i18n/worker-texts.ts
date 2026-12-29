/** 작업자의 맨 앞에서 읽는다. 창이 건넨 글(relay.ts)을 받아 두고, 작업자의 일로는 넘기지 않는다 */
import { setTexts, type textsNow } from '.'
import { MARK } from './relay'

addEventListener('message', (e: MessageEvent<Record<string, ReturnType<typeof textsNow>> | null>) => {
  const said = e.data?.[MARK]
  if (!said) return
  e.stopImmediatePropagation()
  setTexts(said.lang, said.texts)
})
