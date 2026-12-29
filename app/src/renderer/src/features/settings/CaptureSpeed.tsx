/** 설정의 '캡처 속도 재기'. 개발 도구가 없는 PC에서도 재서 숫자를 복사해 알릴 수 있게 한다 */
import { useState, type ReactElement } from 'react'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import type { SpeedName, SpeedReport } from '../../../../shared/tools/capture'
import { api } from '../../lib/api'
import { toast, toastError } from '../../lib/toast'
import { Button } from '../../ui'
import { useBusy } from './parts'
import s from './settings.module.css'

const NAMES: Record<SpeedName, Msg> = {
  'grab.sources': trLater('화면 읽기'), 'grab.copy': trLater('읽은 그림 옮기기'), 'cover.window': trLater('덮는 창 만들기'),
  'cover.shown': trLater('누르고 뜨기까지, 새 창'), 'cover.shown.ahead': trLater('누르고 뜨기까지, 미리 만든 창'), 'step.saved': trLater('절차 기록 한 장 적기')
}

const middle = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!

/** [이름, 값] 줄. 화면과 복사한 글이 같은 것을 쓴다 */
export function speedLines(r: SpeedReport): [string, string][] {
  const rows = (from: SpeedReport['measured'], recent: boolean): [string, string][] =>
    (Object.keys(NAMES) as SpeedName[]).flatMap((name) => {
      const values = from[name]
      if (!values?.length) return []
      const label = recent ? tr('최근 사용: {name}', { name: tr(NAMES[name]) }) : tr(NAMES[name])
      return [[label, tr('처음 {first} ms, 가운데 {middle} ms ({n}번)', { first: values[0]!, middle: middle(values), n: values.length })]]
    })
  return [
    [tr('운영체제'), r.os],
    [tr('모니터'), r.monitors.map((m) => `${m.width}×${m.height} (${Math.round(m.scale * 100)}%)`).join(', ')],
    ...rows(r.measured, false),
    ...rows(r.recent, true)
  ]
}

export function CaptureSpeed(): ReactElement {
  const [busy, run] = useBusy()
  const [lines, setLines] = useState<[string, string][] | null>(null)
  const measure = (): Promise<void> => run(async () => {
    setLines(null)
    await api.capture.measure().then((r) => setLines(speedLines(r)), toastError)
  })
  const copy = (): void => {
    void api.clipboard.write({ text: lines!.map((l) => l.join(': ')).join('\n') }).then(() => toast(tr('잰 값을 복사했습니다.')), toastError)
  }
  return (
    <div className={s.stackSm}>
      {lines && <dl className={s.status} aria-label={tr('캡처 속도')}>{lines.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>}
      <div className={s.inline}>
        <Button size="sm" disabled={busy} onClick={() => void measure()}>{busy ? tr('속도를 재는 중…') : tr('속도 재기')}</Button>
        {lines && <Button size="sm" variant="ghost" disabled={busy} onClick={copy}>{tr('결과 복사')}</Button>}
      </div>
    </div>
  )
}
