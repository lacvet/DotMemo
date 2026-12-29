/** 원래 그림을 지우거나 다른 기록의 그림까지 바뀔 때, 저장하기 전에 묻는다 */
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import type { PictureHome } from '../../../../../../shared/tools/paint'
import { api } from '../../../../lib/api'
import { Button, Dialog, Switch } from '../../../../ui'
import { leftNote } from '../../common/annotate/left'
import type { Outlook } from '../engine/parts/save'
import s from './forms.module.css'
import { tr } from '../../../../../../shared/i18n'

interface How {
  replace: boolean
}
interface Asking {
  home: PictureHome
  outlook: Outlook
  note: string
  done(how: How | null): void
}
const useAsking = create<{ now: Asking | null }>(() => ({ now: null }))

/** 숨긴 레이어에 가린 내용의 사본이 있는지는 앱이 알 수 없다 */
export const hiddenNote = (n: number): string => (n
  ? tr('숨긴 레이어 {n}장도 함께 저장합니다. 가린 자리는 비웠지만, 같은 내용을 다른 자리에 옮겨 두었다면 그 레이어를 지우고 저장하세요.', { n })
  : '')
async function noteOf(home: PictureHome, { gone, blurs, clear, hidden }: Outlook): Promise<string> {
  const jpeg = clear && /\.jpe?g$/i.test(home.fileName) && tr('JPEG라 비치는 곳은 흰색이 됩니다.')
  if (gone) return [leftNote({ ...home, blurs, ...(await api.paint.leftovers()) }), hiddenNote(hidden), jpeg].filter(Boolean).join('\n\n')
  return [home.shared && tr('이 그림을 함께 쓰는 다른 기록에서도 바뀝니다.'), jpeg].filter(Boolean).join('\n\n')
}
/** 취소하면 null */
export async function askHow(home: PictureHome, outlook: Outlook): Promise<How | null> {
  const note = await noteOf(home, outlook)
  return new Promise((resolve) => useAsking.setState({ now: { home, outlook, note, done: (how) => {
    useAsking.setState({ now: null })
    resolve(how)
  } } }))
}
export function SaveDialog(): ReactElement | null {
  const now = useAsking((x) => x.now)
  const [keep, setKeep] = useState(false)
  const cancel = useRef<HTMLButtonElement>(null)
  const save = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (now) setKeep(false) }, [now])
  if (!now) return null
  const { gone } = now.outlook
  const danger = gone && !keep
  return (
    <Dialog
      title={danger ? tr('원래 그림을 지울까요?') : keep ? tr('새 그림으로 넣을까요?') : tr('그림을 바꿀까요?')} width={460} onClose={() => now.done(null)}
      first={gone ? cancel : save}
      footer={(
        <>
          <Button ref={cancel} onClick={() => now.done(null)}>{tr('취소')}</Button>
          <Button ref={save} variant={danger ? 'danger' : 'primary'} onClick={() => now.done({ replace: !keep })}>{danger ? tr('지우고 저장') : tr('저장')}</Button>
        </>
      )}
    >
      <p className={s.note}>{keep ? `${tr('고친 그림을 새로 넣고 본문의 그림을 그것으로 바꿉니다. 원래 그림은 첨부에 남습니다.')}${gone ? tr(' 가리지 않은 모습이 앱에 남습니다.') : ''}` : now.note}</p>
      <label className={s.line}>{tr('원래 그림도 남기기')}<Switch label={tr('원래 그림도 남기기')} checked={keep} onChange={setKeep} /></label>
    </Dialog>
  )
}
