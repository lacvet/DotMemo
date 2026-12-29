/** 개인정보로 보이는 번호를 종류마다 보이고, 가려서 보낼지 그대로 보낼지 고른다 */
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { ChevronRight, Link2 } from 'lucide-react'
import { type ReactElement, useId, useState } from 'react'
import { PRIVACY_KINDS, type PrivacyKind } from '../../../../shared/privacy-kinds'
import { num } from '../../../../shared/i18n/dates'
import { showTitle } from '../../../../shared/day-title'
import { trRich } from '../../lib/rich'
import { Button, Checkbox, Dialog } from '../../ui'
import type { Ask, How } from './index'
import s from './privacy.module.css'

/** 하려던 일마다 온전한 말로 적는다. 열쇠는 부르는 쪽이 넘기는 이름이다 */
const AS_IS: Record<How, Msg> = { 내보내기: trLater('그대로 내보내기'), 복사: trLater('그대로 복사'), 인쇄: trLater('그대로 인쇄'), 보내기: trLater('그대로 보내기') }
const HIDDEN: Record<How, (n: number) => string> = {
  내보내기: (n) => tr('{n}개 가리고 내보내기', { n }), 복사: (n) => tr('{n}개 가리고 복사', { n }), 인쇄: (n) => tr('{n}개 가리고 인쇄', { n }), 보내기: (n) => tr('{n}개 가리고 보내기', { n })
}

export default function PrivacyDialog({ report: { total, docs, counts, fixed, spots }, how, done }: Ask): ReactElement {
  const kinds = PRIVACY_KINDS.filter((k) => counts[k.id] || fixed[k.id])
  const [on, setOn] = useState<ReadonlySet<PrivacyKind>>(new Set(kinds.filter((k) => counts[k.id]).map((k) => k.id)))
  // 가장 위의 것만 펼쳐 무엇을 찾았는지 바로 보인다
  const [open, setOpen] = useState<ReadonlySet<PrivacyKind>>(new Set(kinds.slice(0, 1).map((k) => k.id)))
  const flip = (set: ReadonlySet<PrivacyKind>, id: PrivacyKind): Set<PrivacyKind> => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next }
  const id = useId()
  const picked = [...on].reduce((n, k) => n + (counts[k] ?? 0), 0)
  const stuck = Object.values(fixed).reduce((a, n) => a + n, 0)
  const can = Object.keys(counts).length > 0
  return (
    <Dialog
      title={tr('개인정보로 보이는 번호가 있습니다')} width={600} onClose={() => done(null)}
      footer={
        <>
          <Button variant="ghost" className={s.back} onClick={() => done(null)}>{tr('돌아가기')}</Button>
          <Button variant={can ? 'default' : 'primary'} autoFocus={!can} onClick={() => done([])}>{tr(AS_IS[how])}</Button>
          {can && <Button variant="primary" autoFocus disabled={!picked} onClick={() => done([...on])}>{HIDDEN[how](picked)}</Button>}
        </>
      }
    >
      <p className={s.lead}>
        {total > 1 ? tr('기록 {total}개 가운데 {n}개에서 찾았습니다.', { total: num(total), n: num(docs) }) : tr('내보낼 글에서 찾았습니다.')} {can && tr('고른 것은 내보내는 글에서만 가리고, 원래 기록은 그대로 둡니다.')}
      </p>
      <ul className={s.kinds}>
        {kinds.map((k) => {
          const mine = spots.filter((x) => x.kind === k.id)
          const n = counts[k.id] ?? 0
          const all = n + (fixed[k.id] ?? 0)
          return (
            <li key={k.id}>
              <div className={s.kind}>
                <label><Checkbox checked={on.has(k.id)} disabled={!n} onChange={() => setOn(flip(on, k.id))} /><span>{tr(k.label)}</span></label>
                <button type="button" aria-expanded={open.has(k.id)} aria-controls={id + k.id} aria-label={tr('{name} 찾은 곳 {n}개', { name: tr(k.label), n: all })} onClick={() => setOpen(flip(open, k.id))}>{tr('{n}개', { n: num(all) })}<ChevronRight size={16} /></button>
              </div>
              {open.has(k.id) && (
                <ul id={id + k.id} className={s.spots}>
                  {mine.map((x, i) => (
                    <li key={i}>
                      <span className={s.said}>{x.before}<mark data-hide={on.has(k.id) && !x.fixed}>{x.masked}</mark>{x.after}</span>
                      {x.fixed && <span className={s.link}><Link2 size={12} />{tr('링크 주소')}</span>}
                      {total > 1 && <span className={s.from}><span className="truncate">{showTitle(x.title)}</span></span>}
                    </li>
                  ))}
                  {all > mine.length && <li className={s.rest}>{tr('그 밖에 {n}곳', { n: all - mine.length })}</li>}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      <div className={s.limits}>
        {stuck > 0 && <p>{trRich('<b>링크 주소에 든 {n}개는 가리지 못합니다.</b> 가리면 링크가 끊기기 때문입니다.', { n: stuck, b: (x) => <b>{x}</b> })}</p>}
        <p>{tr('번호의 모양과 앞뒤 글, 표의 열 이름으로 찾습니다. 놓치거나 잘못 찾은 것이 있을 수 있습니다.')}</p>
        <p>{tr('첨부 파일과 그림 속은 보지 않습니다. 알릴 번호는 설정의 보안에서 바꿉니다.')}</p>
      </div>
    </Dialog>
  )
}
