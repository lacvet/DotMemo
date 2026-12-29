import type { ReactElement } from 'react'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { tr } from '../../../../shared/i18n'

/** 움직이는 설명서를 여는 단추. save면 파일로 저장하는 단추도 둔다. 설명서는 한국어뿐이라 다른 언어의 단추에는 그렇다고 적고, 설정에서는 줄의 설명이 대신 알린다 */
export function MovingGuide({ size, save }: { size?: 'sm'; save?: boolean }): ReactElement {
  const store = async (): Promise<void> => {
    const path = await api.app.saveMovingGuide()
    if (path) toast(tr('설명서를 저장했습니다.'), { label: tr('폴더 열기'), run: () => void api.app.showInFolder(path).catch(toastError) })
  }
  return (
    <>
      {save && <Button size={size} onClick={() => void store().catch(toastError)}>{tr('파일로 저장…')}</Button>}
      <Button size={size} onClick={() => void api.app.openMovingGuide().catch(toastError)}>{save ? tr('움직이는 설명서 보기@@설정') : tr('움직이는 설명서 보기')}</Button>
    </>
  )
}
