/** 다듬은 절차를 보통 기록과 첨부로 적는다. 그림은 첨부 폴더에 먼저 다 베끼고, 기록과 첨부와 본문은 한 트랜잭션으로 적는다 */
import { randomUUID } from 'node:crypto'
import { tr } from '../../../shared/i18n'
import { appendText } from '../../../shared/quick-note'
import { localDate } from '../../../shared/text'
import type { Place } from '../../../shared/tools/place'
import { MOST_STEPS, MOST_TEXT, MOST_TITLE, type MakeSteps } from '../../../shared/tools/steps'
import type { Attachment } from '../../../shared/types'
import type { Core } from '../../core'
import type { StepDrafts } from '../../repos/step-drafts'
import { stamp } from '../../services/data/files'
import { pictureText } from '../common/attach'

export interface Written {
  text: string
  picture: Attachment | null
}
const nameOf = (n: number): string => tr('{n}단계', { n })

/** 번호 목록. 편집기에서 단계를 옮겨도 번호가 저절로 맞는다. 둘째 줄부터는 번호의 폭만큼 들여 쓴다 */
export function bodyOf(steps: readonly Written[]): string {
  return steps.map(({ text, picture }, i) => {
    const pad = ' '.repeat(`${i + 1}. `.length)
    const lines = text.replace(/\r\n?/g, '\n').trim().split('\n').map((l, n) => (n && l ? pad + l : l))
    const image = picture ? pictureText({ fileName: `${nameOf(i + 1)}.png`, ref: picture.ref }) : ''
    // 글이 없으면 그림을 번호 줄에 둔다. 빈 줄로 시작하는 목록 항목은 거기서 끝난다
    const body = lines[0] ? [lines.join('\n'), image && `${pad}${image}`].filter(Boolean).join('\n\n') : image
    return `${i + 1}. ${body}`
  }).join('\n\n')
}

function checked(x: MakeSteps): MakeSteps {
  const steps = Array.isArray(x?.steps) ? x.steps : []
  if (!steps.length) throw new Error(tr('기록으로 만들 단계가 없습니다.'))
  if (steps.length > MOST_STEPS) throw new Error(tr('단계는 {n}개까지 만들 수 있습니다.', { n: MOST_STEPS }))
  return {
    title: String(x.title ?? '').slice(0, MOST_TITLE).trim(), to: typeof x.to === 'string' && x.to ? x.to : null,
    steps: steps.map((s) => ({ text: String(s.text ?? '').slice(0, MOST_TEXT), picture: Number.isInteger(s.picture) ? s.picture : null }))
  }
}

/** 붙일 기록이 쓸 수 있는 것인지. 없으면 새 기록을 만든다 */
function target(core: Core, to: string | null): void {
  if (!to) return
  const e = core.entries.require(to)
  if (e.deletedAt) throw new Error(tr('휴지통에 있는 기록입니다. 다른 기록을 고르세요.'))
  if (e.isLocked) throw new Error(tr('편집을 막아 둔 기록입니다. 다른 기록을 고르세요.'))
}

export async function writeSteps(core: Core, drafts: StepDrafts, draft: string, raw: MakeSteps, now = new Date()): Promise<Place> {
  const x = checked(raw)
  target(core, x.to)
  const files = await Promise.all(x.steps.flatMap(({ picture }, i) => (picture === null ? [] : [{ i, picture }])).map(async ({ i, picture }) => {
    const { from, layers } = await drafts.made(draft, picture)
    return { i, from, layers, name: `steps_${stamp(now)}_${String(i + 1).padStart(2, '0')}.png` }
  }))
  const id = x.to ?? randomUUID()
  const title = x.title || tr('{date} 절차', { date: localDate(now) })
  return core.attachments.bringAll(id, files, (attach) => {
    // 베끼는 동안 지워졌거나 잠겼을 수 있다
    target(core, x.to)
    if (!x.to) core.entries.create({ id, title })
    const made = attach()
    const written = x.steps.map((s, i) => ({ text: s.text, picture: made[files.findIndex((f) => f.i === i)] ?? null }))
    const e = core.entries.require(id)
    const list = bodyOf(written)
    // 제목 줄이 없으면 앞의 번호 목록과 하나로 이어진다
    const content = x.to ? appendText(e.content, `## ${title}\n\n${list}`) : list
    core.entries.update(id, { content })
    return { id, title: e.title }
  })
}
