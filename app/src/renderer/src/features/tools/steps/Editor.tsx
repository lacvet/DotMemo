/** 절차 다듬기 창의 뼈대 */
import { Camera, Type } from 'lucide-react'
import { type ReactElement, useEffect } from 'react'
import { tr } from '../../../../../shared/i18n'
import { api } from '../../../lib/api'
import { useSettings } from '../../../lib/queries'
import { toastError } from '../../../lib/toast'
import { Button, confirm, EmptyState } from '../../../ui'
import { unlocked } from '../common/unlocked'
import { addText, moreNow } from './actions'
import s from './editor.module.css'
import { useKeys } from './keys'
import { flush, take, useSheet } from './store'
import { Foot } from './view/Foot'
import { Header } from './view/Header'
import { List } from './view/List'
import { MakeDialog } from './view/MakeDialog'
import { Stage } from './view/Stage'
import { Words } from './view/Words'

/** 주 프로세스가 볼일이 있다고 하면: 초안을 받고, 닫거나 끝내려 하면 마저 적는다 */
async function read(): Promise<void> {
  const x = await unlocked(() => api.steps.inbox())
  const first = !useSheet.getState().now
  take(x)
  if (x.quitting) {
    await api.steps.finished(await flush())
  } else if (x.closing) {
    const why = await flush()
    if (!why || (await confirm({ title: tr('저장하지 못했습니다'), message: tr('{why} 그래도 닫을까요?', { why }), confirmLabel: tr('닫기'), danger: true }))) await api.steps.close()
  }
  if (first && x.doc) requestAnimationFrame(() => focusFirst())
}
/** 글이 없는 단계가 있으면 그 글 칸에, 없으면 목록의 첫 줄에 */
function focusFirst(): void {
  const { now, current } = useSheet.getState()
  const blank = now?.doc.steps.find((x) => x.id === current && !x.text)
  requestAnimationFrame(() => document.querySelector<HTMLElement>(blank ? '[data-words]' : '[data-row][tabindex="0"]')?.focus())
}

export function Editor(): ReactElement {
  const doc = useSheet((x) => x.now?.doc ?? null)
  const current = useSheet((x) => x.current)
  const making = useSheet((x) => x.making)
  const settings = useSettings()
  useKeys()
  useEffect(() => {
    const run = (): void => void read().catch(toastError)
    run()
    const off = [
      api.on('tool:changed', run),
      // 잠긴 동안 숨어 있던 창을 다시 보인다
      api.on('lock:changed', (x) => { if (!x.enabled || x.unlocked) void api.steps.reveal().catch(() => {}) })
    ]
    return () => { for (const f of off) f() }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: 테마가 바뀐 뒤에 색을 읽는다
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const css = getComputedStyle(document.documentElement)
      void api.steps.frame(css.getPropertyValue('--titlebar').trim(), css.getPropertyValue('--text').trim()).catch(() => {})
    })
    return () => cancelAnimationFrame(id)
  }, [settings])
  const step = doc?.steps.find((x) => x.id === current)
  const at = doc && step ? doc.steps.indexOf(step) : -1
  const withPicture = doc?.steps.filter((x) => x.shot).length ?? 0
  return (
    <div className={s.root}>
      <Header doc={doc} />
      <main className={s.main}>
        {doc && <List doc={doc} />}
        <section className={s.stage}>
          {doc && step ? (
            <>
              <Words step={step} at={at} count={doc.steps.length} />
              <Stage step={step} />
              <Foot step={step} count={withPicture} />
            </>
          ) : doc && (
            <EmptyState icon={Camera} title={tr('단계가 없습니다')}>
              <p>{tr('화면을 더 찍거나 글부터 적을 수 있습니다.')}</p>
              <div className={s.row2}>
                <Button variant="primary" icon={Camera} onClick={() => moreNow()}>{tr('화면 더 찍기')}</Button>
                <Button icon={Type} onClick={() => addText(null)}>{tr('글만 있는 단계')}</Button>
              </div>
            </EmptyState>
          )}
        </section>
      </main>
      {making && doc && <MakeDialog doc={doc} />}
    </div>
  )
}
