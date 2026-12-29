/** 기록 만들기: 제목, 넣을 곳, 진행 */
import { CornerDownRight, FilePlus2, Search, TriangleAlert } from 'lucide-react'
import { type ReactElement, useRef, useState } from 'react'
import { tr } from '../../../../../../shared/i18n'
import type { StepDoc } from '../../../../../../shared/tools/steps'
import { api } from '../../../../lib/api'
import { localDate } from '../../../../lib/format'
import { Button, Dialog, Field, Input } from '../../../../ui'
import { PlaceForm } from '../../common/AttachForms'
import s from '../editor.module.css'
import { makeRecord } from '../make'
import { blanks, nextBlank } from '../model'
import { editDoc, flush, select, useSheet } from '../store'

type Where = 'new' | 'from' | 'other'

export function MakeDialog({ doc }: { doc: StepDoc }): ReactElement {
  const from = useSheet((x) => x.from)
  const [where, setWhere] = useState<Where>(from ? 'from' : 'new')
  const [other, setOther] = useState<{ id: string; title: string } | null>(null)
  const [progress, setProgress] = useState<{ i: number; n: number } | null>(null)
  const [why, setWhy] = useState('')
  const stop = useRef(false)
  const found = useRef<{ id: string; title: string }[]>([])
  const close = (): void => { if (!progress) useSheet.setState({ making: false }) }
  // 저장되는 제목이라 '오늘'이나 '어제'를 쓰지 않는다
  const when = tr('{date} 절차', { date: localDate(new Date(doc.made)) })
  const to = where === 'from' ? from!.id : where === 'other' ? (other?.id ?? null) : null
  const run = async (): Promise<void> => {
    setWhy('')
    stop.current = false
    setProgress({ i: 0, n: doc.steps.filter((x) => x.shot).length })
    try {
      const unsaved = await flush()
      if (unsaved) throw new Error(unsaved)
      const made = await makeRecord(useSheet.getState().now!.doc, doc.title || (to ? '' : when), to, (i, n) => setProgress({ i, n }), () => stop.current)
      if (!made) setProgress(null)
    } catch (e) {
      await api.steps.unmake().catch(() => {})
      setWhy(e instanceof Error ? e.message : String(e))
      setProgress(null)
    }
  }
  const empty = blanks(doc)
  const places: { value: Where; icon: typeof Search; label: string; note?: string }[] = [
    ...(from ? [{ value: 'from' as const, icon: CornerDownRight, label: tr('‘{title}’의 끝에', { title: from.title || tr('제목 없음') }) }] : []),
    { value: 'new', icon: FilePlus2, label: tr('새 기록'), note: tr('오늘 날짜로 만듭니다') },
    { value: 'other', icon: Search, label: other ? tr('‘{title}’의 끝에', { title: other.title || tr('제목 없음') }) : tr('다른 기록의 끝에') }
  ]
  return (
    <Dialog
      title={tr('기록 만들기')} width={480} onClose={close}
      footer={progress ? (
        <Button onClick={() => { stop.current = true }} disabled={progress.i >= progress.n}>{tr('그만두기@@시작 전')}</Button>
      ) : (
        <>
          <Button onClick={close}>{tr('취소')}</Button>
          <Button variant="primary" autoFocus disabled={where === 'other' && !other} onClick={() => void run()}>{why ? tr('다시 해 보기') : where === 'new' ? tr('기록 만들기') : tr('끝에 붙이기')}</Button>
        </>
      )}
    >
      {progress ? (
        <div className={s.progress} role="status">
          <p>{tr('그림을 넣는 중 {i} / {n}', { i: progress.i, n: progress.n })}</p>
          <progress value={progress.i} max={progress.n || 1} />
        </div>
      ) : (
        <div className={s.make}>
          {where === 'new' && (
            <Field label={tr('제목')}>
              <Input value={doc.title} maxLength={200} placeholder={when} onChange={(e) => editDoc((d) => ({ ...d, title: e.target.value }), { key: 'title' })} />
            </Field>
          )}
          <fieldset className={s.places} aria-label={tr('넣을 곳')}>
            {places.map((p) => (
              <label key={p.value} data-on={where === p.value || undefined}>
                <input type="radio" name="where" checked={where === p.value} onChange={() => setWhere(p.value)} />
                <p.icon size={16} aria-hidden />
                <span>{p.label}</span>
                {p.note && <small>{p.note}</small>}
              </label>
            ))}
          </fieldset>
          {where === 'other' && (
            <PlaceForm
              find={async (q) => (found.current = await api.steps.places(q))}
              onDone={(id) => setOther(found.current.find((x) => x.id === id) ?? null)}
              onCancel={() => setWhere(from ? 'from' : 'new')}
            />
          )}
          {empty > 0 && (
            <p className={s.check}>
              <TriangleAlert size={14} aria-hidden />
              <span>{tr('글이 없는 단계가 {n}개 있습니다. 그림만 들어갑니다', { n: empty })}</span>
              <button
                type="button" className={s.textLink}
                onClick={() => {
                  const id = nextBlank(doc, null)
                  if (id) select(id)
                  useSheet.setState({ making: false })
                }}
              >{tr('첫 빈 단계로')}</button>
            </p>
          )}
          <p className={s.notice}>{tr('가린 곳은 그림 자체를 덮어 저장합니다. 만든 뒤에는 초안과 가리기 전 화면을 지웁니다.')}</p>
          {why && <p className={s.bad} role="alert">{why} · {tr('초안은 그대로 있습니다')}</p>}
        </div>
      )}
    </Dialog>
  )
}