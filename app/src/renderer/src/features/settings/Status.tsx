/** 설정의 '상태 확인'. 문제가 생겼을 때 결과를 복사해 알려 줄 수 있게 한다 */
import { useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { errorLine, statusLines, statusText, type StatusInput } from '../../../../shared/status'
import { api } from '../../lib/api'
import { APP_FONT, shownFont } from '../../lib/app-font'
import { queryClient } from '../../lib/queries'
import { toast } from '../../lib/toast'
import { Button } from '../../ui'
import { useBusy } from './parts'
import s from './settings.module.css'
import { tr } from '../../../../shared/i18n'

const KEY = ['status']
function fontState(chosen: string): StatusInput['font'] {
  if (shownFont(chosen) !== APP_FONT) return 'other'
  const faces = [...document.fonts].filter((f) => f.family.replace(/['"]/g, '') === APP_FONT)
  return faces.some((f) => f.status === 'loaded') && !faces.some((f) => f.status === 'error') ? 'ok' : 'failed'
}
async function load(): Promise<StatusInput> {
  const [app, backup, sync, settings] = await Promise.all([api.app.status(), api.backup.status(), api.sync.state(), api.settings.all()])
  return { app, backup, sync, font: fontState(settings['v5_ui_font'] ?? APP_FONT) }
}

export function Status(): ReactElement | null {
  const { data } = useQuery({ queryKey: KEY, queryFn: load, staleTime: 0, refetchOnMount: 'always' })
  const [busy, run] = useBusy()
  if (!data) return null
  const refresh = (): Promise<void> => queryClient.invalidateQueries({ queryKey: KEY })
  const test = (): Promise<void> => run(async () => {
    await api.app.testNotification()
    // 운영체제가 답할 시간을 준다
    await new Promise((r) => setTimeout(r, 1200))
    const next = await queryClient.fetchQuery({ queryKey: KEY, queryFn: load, staleTime: 0 })
    toast(next.app.notification?.state === 'failed' ? tr('알림을 띄우지 못했습니다.') : tr('시험 알림을 보냈습니다. 보이지 않으면 시스템 설정의 알림에서 DotMemo를 허용하세요.'))
  })
  const makeLink = (): Promise<void> => run(async () => {
    await api.app.makeStartMenu()
    await refresh()
    toast(tr('시작 메뉴에 바로가기를 만들었습니다. 앱을 다시 켠 뒤 알림을 시험하세요.'))
  })
  return (
    <div className={s.stackSm}>
      <dl className={s.status} aria-label={tr('상태')}>
        {statusLines(data).map((l) => <div key={l.label} data-bad={l.bad}><dt>{l.label}</dt><dd>{l.value}</dd></div>)}
        <div data-bad={data.app.errors.length > 0}><dt>{tr('최근 오류')}</dt><dd>{data.app.errors.length ? data.app.errors.map((e, i) => <span key={i}>{errorLine(e)}</span>) : tr('없음')}</dd></div>
      </dl>
      <div className={s.inline}>
        <Button size="sm" disabled={busy} onClick={() => void run(async () => { await api.clipboard.write({ text: statusText(await load()) }); toast(tr('상태를 복사했습니다.')) })}>{tr('결과 복사')}</Button>
        <Button size="sm" disabled={busy} onClick={() => void test()}>{tr('알림 시험')}</Button>
        {data.app.startMenu === 'missing' && <Button size="sm" disabled={busy} onClick={() => void makeLink()}>{tr('시작 메뉴에 바로가기 만들기')}</Button>}
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => api.app.openLogs())}>{tr('로그 폴더 열기')}</Button>
      </div>
    </div>
  )
}
