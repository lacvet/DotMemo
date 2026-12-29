/** 스크롤하는 동안과 끝난 뒤에 보일 글 */
import type { Progress } from './port'
import { type Msg, tr, trLater } from '../../../../../../shared/i18n'

export interface Status {
  tone: 'idle' | 'good' | 'warn'
  text: Msg
}
/** 같은 형편이면 늘 같은 것을 준다. 화면이 바뀐 것만 알아본다 */
const SAID = {
  wait: { tone: 'idle', text: trLater('화면을 읽는 중입니다.') },
  start: { tone: 'idle', text: trLater('테두리 안에서 천천히 내리세요.') },
  ok: { tone: 'good', text: trLater('이어 붙이고 있습니다.') },
  same: { tone: 'warn', text: trLater('똑같은 줄이 이어져 얼마나 내렸는지 알 수 없습니다. 줄이 빠질 수 있습니다.') },
  lost: { tone: 'warn', text: trLater('이어지는 곳을 놓쳤습니다. 조금 위로 올렸다가 천천히 내리세요.') }
} as const satisfies Record<string, Status>
export const statusOf = (seen: Progress | null): Status => SAID[!seen ? 'wait' : seen.state !== 'ok' ? seen.state : seen.moved ? 'ok' : 'start']
/** 이은 그림과 함께 보일 주의. 모르고 붙이지 않게 한다 */
export function notesOf({ breaks, repeated, stop }: Progress): string[] {
  const out: string[] = []
  if (breaks) out.push(tr('이어지지 않은 곳이 {breaks}군데 있습니다. 그림에 띠로 표시했습니다. 줄이 빠졌을 수 있으니 확인하세요.', { breaks }))
  if (repeated) out.push(tr('똑같은 줄이 이어진 곳이 있습니다. 줄이 빠졌을 수 있으니 확인하세요.'))
  if (stop === 'long') out.push(tr('한 번에 이을 수 있는 길이를 다 채워 여기까지 찍었습니다.'))
  if (stop === 'size') out.push(tr('화면의 크기가 바뀌어 그 앞까지 찍었습니다.'))
  if (stop === 'black') out.push(tr('캡처를 막은 화면이 나와 그 앞까지 찍었습니다.'))
  return out
}
