/** 앞서 AI 도구에 넣어 둔 안내를 새 버전의 것으로 바꾸고 알림창으로 알린다. 넣은 적이 없으면 아무 일도 없다 */
import { useEffect, useRef } from 'react'
import { AGENT_NAME, AGENT_SKILL } from '../../../../shared/agent-guide'
import { tr } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { queryClient } from '../../lib/queries'
import { useUi } from '../../lib/store'
import { toastError } from '../../lib/toast'
import { confirm } from '../../ui'

/** 켜는 일이 끝난 뒤에 본다 */
const WAIT = 2500
/** 바꾸지 못한 까닭은 버전마다 한 번만 알린다 */
const TOLD = 'v5_agent_guide_told'
/** 새로운 기능처럼 먼저 뜬 창을 닫은 뒤에 띄운다 */
const quiet = (): Promise<void> => new Promise((done) => {
  if (!useUi.getState().dialog) return done()
  const off = useUi.subscribe((x) => { if (!x.dialog) { off(); done() } })
})

async function run(version: string): Promise<void> {
  const { updated, failed } = await api.agentGuide.refresh()
  if (updated.length) void queryClient.invalidateQueries({ queryKey: ['agentGuide'] })
  const told = failed.length > 0 && (await api.settings.all())[TOLD] === version
  if (!updated.length && (!failed.length || told)) return
  if (failed.length) await api.settings.set(TOLD, version)
  await quiet()
  const lines = [
    updated.length && tr('{names}에 넣어 둔 안내를 이 버전에 맞게 바꿨습니다. 스킬 이름은 {skill}입니다.', { names: updated.map((id) => AGENT_NAME[id]).join(', '), skill: AGENT_SKILL }),
    updated.length && tr('새 대화부터 기록, 일정, 할 일, 일지, 연차, 알림을 말로 넣을 수 있습니다.'),
    ...failed.map((f) => tr('{name}의 안내는 바꾸지 못했습니다. {why}', { name: AGENT_NAME[f.id], why: f.why }))
  ]
  const more = await confirm({
    title: updated.length ? tr('AI 도구에 새 스킬을 등록했습니다') : tr('AI 도구의 안내를 바꾸지 못했습니다'),
    message: lines.filter(Boolean).join('\n\n'), confirmLabel: tr('할 수 있는 것 보기'), cancelLabel: tr('닫기')
  })
  if (more) useUi.getState().showDialog('settings', 'ai/agents')
}

export function useAgentNotice(on: boolean, version: string | undefined): void {
  const done = useRef(false)
  useEffect(() => {
    if (!on || !version || done.current) return
    const timer = setTimeout(() => {
      done.current = true
      void run(version).catch(toastError)
    }, WAIT)
    return () => clearTimeout(timer)
  }, [on, version])
}
