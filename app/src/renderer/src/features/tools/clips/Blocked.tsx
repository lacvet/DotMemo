/** 회사가 막았거나 막았는지 확인하지 못했을 때. 까닭을 적고, 모아 둔 것이 남아 있으면 지울 수 있게 한다 */
import { Building2 } from 'lucide-react'
import { type ReactElement, useEffect, useRef } from 'react'
import { tr } from '../../../../../shared/i18n'
import type { ClipBlock } from '../../../../../shared/tools/clips'
import { api } from '../../../lib/api'
import { toastError } from '../../../lib/toast'
import { Button, confirm, EmptyState } from '../../../ui'
import { close } from './Panel'
import s from './clips.module.css'

/** 지우는 것은 회사 정책이 분명히 껐을 때뿐이다. 그 밖에는 남아 있다고 적는다 */
function words(block: ClipBlock, stored: boolean): { title: string; lines: string[] } {
  const kept = stored ? [tr('모아 둔 것은 지우지 않았습니다.')] : []
  if (block === 'company') {
    const then = stored ? tr('모아 둔 것은 앱을 다시 켜면 지웁니다.') : tr('전에 모은 것이 있었다면 모두 지웠습니다.')
    return { title: tr('회사 정책이 클립보드 모음을 껐습니다'), lines: [then, tr('필요하면 회사의 컴퓨터 담당자에게 물어보세요.')] }
  }
  if (block === 'company-unread') {
    return { title: tr('회사 정책 파일을 읽지 못했습니다'), lines: [tr('무엇을 막았는지 알 수 없어 모으지 않습니다.'), tr('회사의 컴퓨터 담당자에게 알려 주세요. 파일 이름과 까닭은 ‘사내 모드 설정’에 있습니다.'), ...kept] }
  }
  if (block === 'windows') {
    return {
      title: tr('회사가 윈도우의 클립보드 기록을 꺼 두었습니다'),
      lines: [tr('회사가 막은 일이라 이 앱에서도 켜지 않습니다. 필요하면 회사의 컴퓨터 담당자에게 물어보세요.'), ...kept]
    }
  }
  return { title: tr('회사가 막았는지 확인하지 못했습니다'), lines: [tr('윈도우의 회사 정책을 읽을 수 없어 켜지 않았습니다. 회사의 컴퓨터 담당자에게 물어보세요.'), ...kept] }
}

export function Blocked({ block, stored }: { block: ClipBlock; stored: boolean }): ReactElement {
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => card.current?.focus(), [])
  const { title, lines } = words(block, stored)
  const erase = async (): Promise<void> => {
    const ok = await confirm({
      title: tr('모두 지울까요?'), message: tr('모아 둔 것을 고정한 것까지 모두 지우고 클립보드 모음을 끕니다. 되돌릴 수 없습니다.'),
      confirmLabel: tr('끄고 모두 지우기'), danger: true
    })
    if (ok) await api.clips.disable()
  }
  return (
    <div ref={card} className={`${s.card} ${s.blocked}`} role="dialog" aria-label={tr('클립보드 모음')} tabIndex={-1}>
      <EmptyState icon={Building2} title={title}>
        {lines.map((line) => <p key={line}>{line}</p>)}
        <div>
          {block.startsWith('company') && <Button onClick={() => void api.clips.settings('company').catch(toastError)}>{tr('사내 모드 설정')}</Button>}
          {stored && <Button onClick={() => void erase().catch(toastError)}>{tr('모은 것 모두 지우기…')}</Button>}
          <Button onClick={close}>{tr('닫기')}</Button>
        </div>
      </EmptyState>
    </div>
  )
}
