/** 확인 카드를 누르면 만든다. 앱에 이미 있는 만들기만 쓰고, 알림에서 되돌릴 수 있다 */
import { type AiAction, actionPlan } from '../../../../shared/ai-talk'
import { tr } from '../../../../shared/i18n'
import { SPAN_COLORS } from '../../../../shared/span'
import { api } from '../../lib/api'
import { saveSpan } from '../../lib/day-spans'
import { toast, toastError } from '../../lib/toast'
import { flushEditors } from '../editor'

/** 만들었으면 true. 여러 날 일정은 saveSpan이 오류를 알리고 false를 돌려준다. 알림에서 되돌리면 undone을 부른다 */
export async function makeAction(a: AiAction, undone: () => void): Promise<boolean> {
  const plan = actionPlan(a)
  if (plan.how === 'span')
    return saveSpan({ id: crypto.randomUUID(), title: plan.title, from: plan.from, to: plan.to, color: SPAN_COLORS[0]!.value, memo: '' }, null, undone)
  if (plan.how === 'entry') {
    const { id } = await api.entries.create(plan.entry)
    const remove = (): void => void api.entries.remove([id]).then(undone).catch(toastError)
    toast(tr('일정 ‘{title}’을 넣었습니다.', { title: plan.entry.title }), { label: tr('실행 취소'), run: remove })
    return true
  }
  // 열려 있는 오늘 일지의 고친 글을 먼저 저장해야 덧붙인 줄이 남는다
  await flushEditors()
  await api.window.saveAll()
  const undo = await api.tasks.add([{ text: plan.text, due: plan.due }])
  toast(tr('할 일을 오늘 일지에 적었습니다.'), {
    label: tr('실행 취소'),
    run: () => void flushEditors().then(() => api.tasks.undoCarry(undo))
      .then((kept) => { if (kept.length) toast(tr('그 뒤에 오늘 일지를 고쳐서 되돌리지 않았습니다.')); else undone() }).catch(toastError)
  })
  return true
}
