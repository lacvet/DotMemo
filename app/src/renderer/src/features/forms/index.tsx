/** 회사 양식에 채우기를 여는 곳. 창과 계산은 열 때 읽는다 */
import { lazy, type ReactElement, Suspense, useEffect } from 'react'
import { create } from 'zustand'
import { tr } from '../../../../shared/i18n'
import { useCommand } from '../../lib/shortcuts'
import { currentEntryId } from '../../lib/store'
import { toast } from '../../lib/toast'

export interface ReportAsk {
  title: string
  /** 기간의 첫날과 끝날 */
  from: string
  to: string
  /** 밖으로 낼 보고서의 글 */
  make(): Promise<string>
}
export type FormAsk = { entryId: string } | { report: ReportAsk }

const useFormAsk = create<{ ask: FormAsk | null }>()(() => ({ ask: null }))
export const openCompanyForm = (ask: FormAsk): void => useFormAsk.setState({ ask })
const close = (): void => useFormAsk.setState({ ask: null })
const FormFill = lazy(() => import('./FormFill'))

export function FormHost(): ReactElement | null {
  const ask = useFormAsk((x) => x.ask)
  useCommand('company_form', (arg) => {
    const id = arg ?? currentEntryId()
    if (id) openCompanyForm({ entryId: id })
    else toast(tr('먼저 기록을 여세요.'))
  })
  // 잠기면 창도 닫는다
  useEffect(() => close, [])
  return ask && <Suspense><FormFill ask={ask} onClose={close} /></Suspense>
}
