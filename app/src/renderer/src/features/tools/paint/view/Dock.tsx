/** 그림 아래에 떠 있는 막대. 하는 일이 있으면 그 일을 묻고, 없으면 '바로 하기'를 보인다 */
import type { ReactElement } from 'react'
import { Button } from '../../../../ui'
import { BarNote, FloatBar, ToolButton } from '../../../../ui/tool'
import { usePaint } from '../store'
import { QUICK } from '../tasks'
import { runTask, type Task } from '../tasks/task'
import s from './dock.module.css'
import { forKeys } from './words'
import { tr } from '../../../../../../shared/i18n'

export function Dock(): ReactElement | null {
  const task = usePaint((x) => x.task)
  const has = usePaint((x) => x.doc !== null)
  if (!has || (!task && !QUICK.length)) return null
  if (task?.Panel) return <task.Panel />
  if (!task) {
    return (
      <div data-float>
        <FloatBar key="quick" label={tr('바로 하기')} className={s.quick}>
          {QUICK.map((q) => <ToolButton key={q.id} icon={q.icon} label={tr(q.label)} text="beside" onClick={q.begin} />)}
        </FloatBar>
      </div>
    )
  }
  return (
    <>
      {task.Over && <task.Over />}
      <div data-float><FloatBar key={task.id} label={task.say} className={s.ask}><Ask t={task} /></FloatBar></div>
    </>
  )
}
function Ask({ t }: { t: Task }): ReactElement {
  return (
    <>
      <i className={s.icon} aria-hidden><t.icon size={17} /></i>
      <div role="status"><BarNote sub={t.more && forKeys(t.more)}>{t.say}</BarNote></div>
      {t.Controls && <t.Controls />}
      <Button onClick={() => t.cancel()}>{t.ok ? tr('취소') : tr('끝내기')}</Button>
      {t.ok && <Button variant="primary" icon={t.icon} onClick={() => void runTask()}>{t.ok}</Button>}
    </>
  )
}
