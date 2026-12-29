/** 받아쓰기를 마쳤다는 알림. 앞에 있는 창에 보인다(앞에 창이 없으면 안쪽이 운영체제로 알린다). 마쳤을 때만 읽는다 */
import { tr } from '../../../../../../shared/i18n'
import { useUi } from '../../../../lib/store'
import { useToasts } from '../../../../lib/toast'
import type { VoiceGoto } from '../../../../../../shared/tools/voice'

export default function done({ voice, entry, title }: { voice: string; entry: string; title: string }): void {
  if (!document.hasFocus()) return
  const open = (): void => {
    useUi.getState().openEntry(entry)
    sessionStorage.setItem('sntn:voice-goto', JSON.stringify({ entry, voice, at: null } satisfies VoiceGoto))
    dispatchEvent(new Event('sntn:voice-goto'))
  }
  const message = title ? tr('받아쓰기를 마쳤습니다: {title}', { title }) : tr('받아쓰기를 마쳤습니다.')
  useToasts.getState().push({ kind: 'success', message, action: { label: tr('말 찾기'), run: open } }, 12_000)
}
