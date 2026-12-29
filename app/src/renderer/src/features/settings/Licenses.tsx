/** 앱에 든 오픈소스와 라이선스 전문. 목록은 이 창을 열 때만 읽는다 */
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, type KeyboardEvent, type ReactElement } from 'react'
import { countLicenses, type LicenseItem } from '../../../../shared/licenses'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button, Input } from '../../ui'
import { Frame, useBusy, type Close } from './parts'
import s from './company.module.css'
import common from './settings.module.css'
import { tr } from '../../../../shared/i18n'

const keyOf = (x: LicenseItem): string => `${x.name}@${x.version}@${x.inside ?? ''}`

/** 위아래 키로 옮긴다. Tab은 목록을 한 번에 지난다 */
function move(e: KeyboardEvent<HTMLElement>): void {
  const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
  const at = items.indexOf(document.activeElement as HTMLButtonElement)
  const to = {
    ArrowDown: at + 1,
    ArrowUp: at - 1,
    Home: 0,
    End: items.length - 1
  }[e.key]
  if (to === undefined || at < 0) return
  e.preventDefault()
  const next = items[Math.min(items.length - 1, Math.max(0, to))]
  next?.focus()
  next?.click()
}

export function LicensesDialog({ onClose }: Close): ReactElement {
  const { data, error } = useQuery({
    queryKey: ['licenses'],
    queryFn: () => api.licenses.list(),
    gcTime: 0
  })
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<string | null>(null)
  const [busy, run] = useBusy()
  const words = q.trim().toLowerCase()
  const shown = useMemo(() => (data ?? []).filter((x) => `${x.name} ${x.license} ${x.inside ?? ''}`.toLowerCase().includes(words)), [data, words])
  const now = shown.find((x) => keyOf(x) === picked) ?? shown[0]
  const save = (): Promise<void> =>
    run(async () => {
      const path = await api.licenses.save()
      if (path)
        toast(tr('라이선스 전문을 저장했습니다.'), {
          label: tr('폴더 열기'),
          run: () => void api.app.showInFolder(path).catch(toastError)
        })
    })
  return (
    <Frame
      title={tr('오픈소스 라이선스')}
      onClose={onClose}
      width={900}
      height={680}
      flush
      footer={
        <>
          <span className={common.muted}>{data ? tr('모두 {n}개', { n: data.length }) : ''}</span>
          <Button disabled={!data || busy} onClick={() => void save()}>{tr('글 파일로 저장…')}</Button>
        </>
      }
    >
      <div className={s.find}>
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('이름이나 라이선스로 찾기')} aria-label={tr('오픈소스 찾기')} autoFocus />
        {data && (
          <p className={s.counts}>
            {countLicenses(shown)
              .map(([l, n]) => `${l} ${n}`)
              .join(' · ') || tr('‘{q}’에 맞는 것이 없습니다.', { q: q.trim() })}
          </p>
        )}
        {error && (
          <p className={common.error} role="alert">
            {error.message}
          </p>
        )}
      </div>
      <div className={common.split}>
        <nav className={common.list} aria-label={tr('오픈소스')} onKeyDown={move}>
          {shown.map((x) => {
            const on = x === now
            return (
              <button key={keyOf(x)} type="button" className={common.item} aria-current={on} tabIndex={on ? 0 : -1} onClick={() => setPicked(keyOf(x))}>
                <span className={s.itemName}>
                  <span className="truncate">{x.name}</span>
                  <small>{x.version}</small>
                </span>
                <small className="truncate">
                  {x.license}
                  {x.inside ? tr(' · {inside}에 들어 있음', { inside: x.inside }) : ''}
                </small>
              </button>
            )
          })}
        </nav>
        {now && (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: 전문을 키보드로 넘겨 본다
          <section className={common.scroll} key={keyOf(now)} tabIndex={0} aria-label={tr('{name} 라이선스', { name: now.name })}>
            <div className={s.meta}>
              <strong>{now.name}</strong>
              {[now.version, now.license, now.inside && tr('{inside}에 들어 있음', { inside: now.inside })].filter(Boolean).join(' · ')}
            </div>
            <pre className={s.text}>{now.text}</pre>
            {now.file === 'chromium' && (
              <Button size="sm" style={{ marginTop: 12 }} onClick={() => void api.licenses.openChromium().catch(toastError)}>{tr('브라우저로 전문 열기')}</Button>
            )}
          </section>
        )}
      </div>
    </Frame>
  )
}
