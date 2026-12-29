/** 도구 창의 뼈대. 앱과 같은 테마와 글꼴, 알림 줄, 확인 창을 쓴다 */
import { QueryClientProvider } from '@tanstack/react-query'
import { type ReactElement, StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { loadAppFont } from '../../../lib/app-font'
import { useLang } from '../../../lib/lang'
import { useLook, useUiFont } from '../../../lib/look'
import { queryClient, startInvalidation } from '../../../lib/queries'
import { AskHost, Toasts, TooltipProvider } from '../../../ui'

interface Page { title: () => string; page: () => ReactElement }
function Frame({ title, page }: Page): ReactElement {
  const lang = useLang()
  // biome-ignore lint/correctness/useExhaustiveDependencies: 언어가 바뀌면 이름도 새로 읽는다
  useEffect(() => { document.title = title() }, [lang, title])
  useLook()
  useUiFont()
  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={200}>
      {page()}
      <AskHost />
      <Toasts />
    </TooltipProvider>
  )
}
/** 이름과 화면은 언어가 바뀔 때마다 다시 만든다 */
export function mountTool(root: HTMLElement, title: () => string, page: () => ReactElement): void {
  loadAppFont()
  startInvalidation()
  createRoot(root).render(<StrictMode><QueryClientProvider client={queryClient}><Frame title={title} page={page} /></QueryClientProvider></StrictMode>)
}
