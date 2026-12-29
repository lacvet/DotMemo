/** 설정의 ‘AI’ 쪽: AI가 쓰는 글의 말투와, 연관된 기록 잇기 */
import { useQueryClient } from '@tanstack/react-query'
import type { ReactElement } from 'react'
import { AGENT_NAME, AI_LINKS } from '../../../../shared/agent-guide'
import { AI_TONE, type AiTone, readTone, TONES } from '../../../../shared/ai-tone'
import { type Msg, tr, trLater } from '../../../../shared/i18n'
import { api } from '../../lib/api'
import { saveSetting } from '../../lib/platform'
import { useSettings } from '../../lib/queries'
import { toast, toastError } from '../../lib/toast'
import { Select, Switch } from '../../ui'
import s from './ai.module.css'

const LABEL: Record<AiTone, Msg> = {
  keep: trLater('원래 글을 따름'), formal: trLater('합니다체'), polite: trLater('해요체'), plain: trLater('한다체'), brief: trLater('개조식')
}
const SAMPLE: Record<AiTone, Msg> = {
  keep: trLater('말투를 바꾸지 않습니다. 새로 쓰는 글은 한 말투로 맞춥니다.'),
  formal: trLater('2호기를 점검했습니다. 압력이 기준을 넘어 다시 재야 합니다.'), polite: trLater('2호기를 점검했어요. 압력이 기준을 넘어 다시 재야 해요.'),
  plain: trLater('2호기를 점검했다. 압력이 기준을 넘어 다시 재야 한다.'), brief: trLater('2호기 점검 완료. 압력 기준 초과로 재측정 필요.')
}

export function Tone(): ReactElement {
  const client = useQueryClient()
  const tone = readTone(useSettings()[AI_TONE])
  // 넣어 둔 Claude Code와 Codex의 안내에도 말투가 적혀 있다. 고쳐 쓴 안내는 건드리지 않는다
  const pick = async (v: AiTone): Promise<void> => {
    await saveSetting(AI_TONE, v)
    const { updated, failed } = await api.agentGuide.refresh()
    if (updated.length) {
      void client.invalidateQueries({ queryKey: ['agentGuide'] })
      toast(tr('{names}의 안내에도 이 말투를 적었습니다. 새 대화부터 씁니다.', { names: updated.map((id) => AGENT_NAME[id]).join(', ') }))
    }
    for (const f of failed) toast(tr('{name}의 안내는 바꾸지 못했습니다. {why}', { name: AGENT_NAME[f.id], why: f.why }))
  }
  return (
    <div className={s.server}>
      <div className={s.line}>
        <Select label={tr('AI가 쓰는 말투')} value={tone} onChange={(v) => void pick(readTone(v)).catch(toastError)} options={TONES.map((t) => ({ value: t, label: tr(LABEL[t]) }))} />
      </div>
      <p className={s.muted} data-tone-sample>{tr(SAMPLE[tone])}</p>
    </div>
  )
}
export function Links(): ReactElement {
  const on = useSettings()[AI_LINKS] !== 'false'
  return <Switch label={tr('연관된 기록 잇기')} checked={on} onChange={(v) => void saveSetting(AI_LINKS, String(v)).catch(toastError)} />
}
