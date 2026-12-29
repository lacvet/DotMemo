/** 앱 최상위. 창 종류(메인/기록 창/빠른 메모)와 테마·잠금·전역 호스트를 담당한다. */
import { useEffect, useRef, type ReactElement } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DialogHost, LockScreen, QuickCapture } from '../features/settings'
import { EntryWindow, Shell } from '../features/shell'
import { AnnotateHost } from '../features/tools'
import { api } from '../lib/api'
import { useLang } from '../lib/lang'
import { queryClient, useSettings } from '../lib/queries'
import { useLook } from '../lib/look'
import { installShortcuts } from '../lib/shortcuts'
import { PrivacyHost } from '../features/privacy'
import { AiHost } from '../features/ai'
import { FormHost } from '../features/forms'
import { AskHost, Toasts, TooltipProvider } from '../ui'

export function App(): ReactElement | null {
  useLang()
  const settings = useSettings()
  const latest = useRef(settings)
  latest.current = settings
  const { data: lock } = useQuery({ queryKey: ['lock'], queryFn: () => api.lock.state().catch(() => ({ enabled: false, unlocked: true })) })

  useLook()
  useEffect(() => installShortcuts(() => latest.current), [])
  useEffect(() => api.on('lock:changed', async (state) => {
    const rest = { predicate: (q: { queryKey: readonly unknown[] }): boolean => q.queryKey[0] !== 'lock' }
    if (state.enabled && !state.unlocked) {
      // 화면을 먼저 잠근 뒤 메모리에 남은 기록을 지운다
      queryClient.setQueryData(['lock'], state)
      setTimeout(() => queryClient.removeQueries(rest))
      return
    }
    // 잠긴 동안에는 설정 일부만 받았으므로 전체를 다시 읽은 뒤 화면을 연다
    await queryClient.invalidateQueries({ queryKey: ['settings'] })
    queryClient.setQueryData(['lock'], state)
    void queryClient.invalidateQueries(rest)
  }), [])
  if (!lock) return null

  const hash = decodeURIComponent(location.hash.slice(1))
  const locked = lock.enabled && !lock.unlocked
  return (
    <TooltipProvider delayDuration={400} skipDelayDuration={200}>
      {locked ? <LockScreen /> : hash === 'capture' ? <QuickCapture /> : hash.startsWith('entry/') ? <EntryWindow entryId={hash.slice(6)} /> : <Shell />}
      {!locked && hash !== 'capture' && <DialogHost />}
      {!locked && hash !== 'capture' && <FormHost />}
      {!locked && hash !== 'capture' && <AiHost />}
      {!locked && <AnnotateHost />}
      <AskHost />
      {!locked && <PrivacyHost />}
      <Toasts />
    </TooltipProvider>
  )
}
