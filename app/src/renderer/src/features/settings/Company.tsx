/** 설정의 '사내 모드': 켜기, 사내 주소, 막은 연결과 점검, 정책 파일 */
import { Lock, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactElement } from 'react'
import { CHECKS, cleanHost, type CheckId, type CheckLine, type CompanyState } from '../../../../shared/company'
import { blockedLine } from '../../../../shared/net-guard'
import type { BlockedEntry } from '../../../../shared/net-guard'
import { api } from '../../lib/api'
import { queryClient, useCompany } from '../../lib/queries'
import { toastError } from '../../lib/toast'
import { Button, IconButton, Input, Switch } from '../../ui'
import { saveSetting, useBusy } from './parts'
import { rtcBlocked } from './rtc'
import s from './company.module.css'
import common from './settings.module.css'
import { tr } from '../../../../shared/i18n'
import { trRich } from '../../lib/rich'
import { atTime, num } from '../../../../shared/i18n/dates'

/** 회사가 정해 바꿀 수 없는 줄에 붙인다 */
export const byPolicy = (contact: string | null): string => (contact ? tr('회사에서 정했습니다. 문의: {contact}', { contact }) : tr('회사에서 정했습니다'))
function ByPolicy({ contact }: { contact: string | null }): ReactElement {
  return (
    <span className={s.locked}>
      <Lock size={14} aria-hidden />
      {byPolicy(contact)}
    </span>
  )
}

export function CompanySwitch(): ReactElement {
  const company = useCompany()
  const set = (on: boolean): void => void saveSetting('v5_company_mode', String(on)).catch(toastError)
  return <Switch label={tr('사내 모드')} checked={!!company?.on} disabled={!company || company.forced} onChange={set} />
}

export function CompanyHosts(): ReactElement | null {
  const company = useCompany()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (!company) return null
  if (company.openLinks === 'none')
    return (
      <div>
        <ByPolicy contact={company.contact} />
        <p className={common.muted}>{tr('주소를 하나도 열지 않습니다.')}</p>
      </div>
    )
  if (company.hostsForced) {
    const hosts = [...new Set(company.hostLists.flat())]
    return (
      <div className={common.stackSm}>
        <ByPolicy contact={company.contact} />
        {hosts.length > 0 && (
          <ul className={s.hosts}>
            {hosts.map((h) => (
              <li key={h}>
                <span className="truncate">{h}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
  }
  const save = (hosts: string[]): Promise<void> => saveSetting('v5_company_hosts', JSON.stringify(hosts))
  const add = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const host = cleanHost(text)
    if (!host) return setError(tr('corp.example처럼 점이 있는 도메인을 적으세요.'))
    await save([...new Set([...company.hosts, host])]).catch(toastError)
    setText('')
  }
  return (
    <div className={common.stackSm}>
      {company.hosts.length > 0 && (
        <ul className={s.hosts}>
          {company.hosts.map((h) => (
            <li key={h}>
              <span className="truncate" title={h}>
                {h}
              </span>
              <IconButton icon={X} size="sm" label={tr('{h} 빼기', { h })} onClick={() => void save(company.hosts.filter((x) => x !== h)).catch(toastError)} />
            </li>
          ))}
        </ul>
      )}
      <form className={common.inline} onSubmit={(e) => void add(e)}>
        <Input
          className={s.hostInput}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
          }}
          placeholder="corp.example"
          aria-label={tr('더할 사내 도메인')}
        />
        <Button type="submit" size="sm" disabled={!text.trim()}>{tr('더하기')}</Button>
      </form>
      {error && (
        <p className={common.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** 주 프로세스의 길과 화면의 WebRTC를 함께 본다 */
export async function runCheck(): Promise<Record<CheckId, boolean>> {
  const [main, rtc] = await Promise.all([api.company.check(), rtcBlocked()])
  return { ...main, rtc }
}
const lines = (r: Record<CheckId, boolean>): CheckLine[] =>
  (Object.keys(CHECKS) as CheckId[]).map((id) => ({
    id,
    label: tr(CHECKS[id]),
    ok: r[id]
  }))

export function Connections(): ReactElement | null {
  const company = useCompany()
  const [busy, run] = useBusy()
  const [result, setResult] = useState<CheckLine[] | null>(null)
  const [recent, setRecent] = useState<BlockedEntry[] | null>(null)
  // 막은 수는 바뀌어도 알려 오지 않으므로 볼 때 다시 읽는다
  useEffect(() => void queryClient.invalidateQueries({ queryKey: ['company'] }), [])
  if (!company) return null
  const refresh = (): Promise<void> => queryClient.invalidateQueries({ queryKey: ['company'] })
  const show = async (): Promise<void> => {
    if (recent) return setRecent(null)
    setRecent(await api.company.blocked())
    await refresh()
  }
  const open = result?.filter((x) => !x.ok).length ?? 0
  return (
    <div className={common.stackSm}>
      <p>{trRich('이번에 켠 뒤 막은 연결 <b>{blocked}건</b>', { blocked: num(company.blocked), b: (x) => <strong className={common.count}>{x}</strong> })}
      </p>
      <div className={common.inline}>
        <Button
          size="sm"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              setResult(lines(await runCheck()))
              await refresh()
            })
          }
        >
          {busy ? tr('점검하는 중…') : tr('지금 점검')}
        </Button>
        <Button size="sm" variant="ghost" aria-expanded={!!recent} onClick={() => void show().catch(toastError)}>{tr('막은 연결 보기')}</Button>
      </div>
      {result && (
        <div role="status" className={common.stackSm}>
          <p className={open ? common.error : common.muted}>
            {open ? tr('막히지 않은 길이 {open}가지 있습니다. ‘상태 확인’의 결과와 함께 알려 주세요.', { open }) : tr('{n}가지 길로 보내 봤고 모두 막혔습니다.', { n: result.length })}
          </p>
          <dl className={common.status}>
            {result.map((x) => (
              <div key={x.id} data-bad={!x.ok}>
                <dt>{x.label}</dt>
                <dd>{x.ok ? tr('막힘') : tr('막히지 않음')}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {recent &&
        (recent.length ? (
          <ul className={s.recent} aria-label={tr('막은 연결')}>
            {recent.map((b, i) => (
              <li key={i}>
                <time>
                  {atTime(new Date(b.at), {
                    hour12: false
                  })}
                </time>
                <span>{blockedLine(b)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={common.muted}>{tr('막은 연결이 없습니다. 있으면 시각, 호스트, 포트만 적고 주소의 나머지는 남기지 않습니다.')}</p>
        ))}
    </div>
  )
}

export function PolicyFiles({ sources }: { sources: CompanyState['sources'] }): ReactElement {
  return (
    <div className={common.stackSm}>
      {sources.map((x) => (
        <div key={x.path}>
          <span className={common.path}>{x.path}</span>
          {x.error && <p className={common.error}>{tr('읽지 못했습니다. {error}. 무엇을 막으려는 정책인지 알 수 없어 사내 모드를 켜 두었습니다.', { error: x.error })}</p>}
          {x.unknown.length > 0 && <p className={common.muted}>{tr('이 버전이 모르는 항목: {unknown}', { unknown: x.unknown.join(', ') })}</p>}
        </div>
      ))}
    </div>
  )
}
