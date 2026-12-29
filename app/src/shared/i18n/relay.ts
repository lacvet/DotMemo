/**
 * 작업자에게 글을 건넨다. 작업자는 모듈을 따로 읽어 창이 읽은 글을 모르므로, 받지 못하면 한국어로 답한다.
 * 만들자마자 불러 다른 말보다 먼저 보낸다. 받는 쪽은 worker-texts.ts다.
 */
import { lang, onTexts, textsNow } from '.'

export const MARK = '$texts'
/** 돌려준 함수를 부르면 언어가 바뀌어도 더 보내지 않는다. 작업자를 끝낼 때 부른다 */
export function shareTexts(worker: { postMessage(m: unknown): void }): () => void {
  const send = (): void => worker.postMessage({ [MARK]: textsNow() })
  if (lang() !== 'ko') send()
  return onTexts(send)
}
