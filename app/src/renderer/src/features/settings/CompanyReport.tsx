/** 보안 담당자에게 보여 줄 요약. 열 때 점검도 함께 한다 */
import { useQuery } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { reportHtml, reportSections, type ReportInput } from '../../../../shared/company-report'
import { countLicenses } from '../../../../shared/licenses'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { runCheck } from './Company'
import { Frame, useBusy, type Close } from './parts'
import s from './company.module.css'
import common from './settings.module.css'
import { tr } from '../../../../shared/i18n'

async function load(): Promise<ReportInput> {
  const check = await runCheck().catch(() => null)
  const [facts, state, recent, sync, licenses] = await Promise.all([
    api.company.facts(),
    api.company.state(),
    api.company.blocked(),
    api.sync.state(),
    api.licenses.list()
  ])
  return {
    facts,
    state,
    recent,
    check,
    sync: sync.status === 'off' ? null : sync.folder,
    licenses: countLicenses(licenses)
  }
}

export function CompanyReportDialog({ onClose }: Close): ReactElement {
  const { data, error } = useQuery({
    queryKey: ['companyReport'],
    queryFn: load,
    staleTime: 0,
    gcTime: 0
  })
  const [busy, run] = useBusy()
  const save = (): Promise<void> =>
    run(async () => {
      const path = await api.company.saveReport(reportHtml(data!))
      if (path)
        toast(tr('보안 요약을 저장했습니다.'), {
          label: tr('폴더 열기'),
          run: () => void api.app.showInFolder(path).catch(toastError)
        })
    })
  return (
    <Frame
      title={tr('보안 요약')}
      onClose={onClose}
      width={760}
      height={720}
      footer={
        <>
          <span className={common.muted}>{tr('폴더 경로가 들어 있습니다.')}</span>
          <Button variant="primary" disabled={!data || busy} onClick={() => void save()}>{tr('HTML로 저장…')}</Button>
        </>
      }
    >
      {error ? (
        <p className={common.error} role="alert">{tr('요약을 만들지 못했습니다. {message}', { message: error.message })}
        </p>
      ) : !data ? (
        <p className={common.muted} role="status">{tr('점검하고 요약을 만드는 중…')}</p>
      ) : (
        <div className={s.report}>
          {reportSections(data).map((x) => (
            <section key={x.title} aria-label={x.title}>
              <h3>{x.title}</h3>
              {x.lines.length > 0 && (
                <dl className={common.status}>
                  {x.lines.map((l, i) => (
                    <div key={i} data-bad={l.bad}>
                      <dt>{l.label}</dt>
                      <dd>{l.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {x.notes?.map((n) => (
                <p key={n}>{n}</p>
              ))}
              {x.code && <pre className={s.code}>{x.code}</pre>}
            </section>
          ))}
        </div>
      )}
    </Frame>
  )
}
