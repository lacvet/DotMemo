/** 도구를 바꾸거나 문서가 바뀔 때 도구에게 알린다. 창을 열 때 한 번 부른다 */
import type { DocState } from '../engine/state'
import { usePaint } from '../store'
import { toolOf } from '.'

/** 고른 레이어나 되돌리기 목록이 바뀌었다 */
const changed = (a: DocState, b: DocState): boolean => a.file !== b.file || a.active !== b.active || a.at !== b.at || a.steps.at(-1)?.id !== b.steps.at(-1)?.id

export function runTools(): () => void {
  return usePaint.subscribe((now, was) => {
    const other = now.doc?.file !== was.doc?.file
    const { task } = was
    if (task && !task.stays && now.task === task && (!now.doc || (was.doc && changed(now.doc, was.doc)))) task.cancel()
    if (now.tool !== was.tool || other) {
      toolOf(was.tool).leave?.()
      if (now.doc) toolOf(now.tool).sync?.()
    } else if (now.doc && now.doc !== was.doc) toolOf(now.tool).sync?.()
    if (now.opts !== was.opts) toolOf(now.tool).tune?.(now.opts)
  })
}
