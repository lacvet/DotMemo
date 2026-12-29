/** 정리에서 꼽은 것. 하나가 saved_views의 한 행이라 두 컴퓨터에서 따로 꼽아도 모두 남는다 */
import { useMemo } from 'react'
import { PICK_SCOPE, pickId, pickName } from '../../../../shared/review'
import type { ReviewLine, ReviewPart, SavedView } from '../../../../shared/types'
import { api } from '../../lib/api'
import { queryClient, useViews } from '../../lib/queries'
import { toastError } from '../../lib/toast'

const KEY = ['views', PICK_SCOPE]
export interface Picks { has(projectId: string | null, part: ReviewPart, line: ReviewLine): boolean; toggle(projectId: string | null, part: ReviewPart, line: ReviewLine): void }

export function usePicks(year: string): Picks {
  const { data } = useViews(PICK_SCOPE)
  return useMemo(() => {
    const names = new Set(data?.map((v) => v.config.pick))
    return {
      has: (project, part, line) => names.has(pickName(year, project, part, line.key)),
      toggle: (project, part, line) => {
        const pick = pickName(year, project, part, line.key)
        // 다른 자료와 합치며 프로젝트의 id가 바뀐 것은 셈한 id와 행의 id가 다르다
        const id = data?.find((v) => v.config.pick === pick)?.id ?? pickId(pick)
        const row = { id, name: line.text, scope: PICK_SCOPE, type: 'list' as const, config: { pick }, sortOrder: 0 }
        const on = names.has(pick)
        // 저장을 기다리지 않고 화면부터 바꾼다
        queryClient.setQueryData<SavedView[]>(KEY, (old = []) => (on ? old.filter((v) => v.id !== id) : [...old, row]))
        ;(on ? api.views.remove(id) : api.views.save(row)).catch((e) => { void queryClient.invalidateQueries({ queryKey: KEY }); toastError(e) })
      }
    }
  }, [data, year])
}
