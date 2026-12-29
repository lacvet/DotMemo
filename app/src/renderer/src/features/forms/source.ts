/** 빈칸의 값을 고를 거리: 기록이나 보고서를 읽어 온다 */
import type { FormSource } from '../../../../shared/form/values'
import { tr } from '../../../../shared/i18n'
import { STATUS_LABEL } from '../../../../shared/types'
import { weekRule, workWeekNo } from '../../../../shared/week'
import { api } from '../../lib/api'
import { localDate } from '../../lib/format'
import { flushEditors } from '../editor'
import { viewRows } from '../views/model/csv'
import { buildFields } from '../views/model/fields'
import type { FormAsk } from '.'

export async function loadSource(ask: FormAsk): Promise<FormSource> {
  // 지금 쓰던 기록을 먼저 저장해 마지막 내용까지 넣는다
  await flushEditors()
  const [info, settings] = await Promise.all([api.app.info(), api.settings.all()])
  const now = new Date()
  const common = { author: info.userName, now, week: workWeekNo(localDate(now), weekRule(settings)) }
  if ('report' in ask) {
    const { title, from, to, make } = ask.report
    return { ...common, kind: 'report', title, content: await make(), date: from, to }
  }
  const e = await api.entries.get(ask.entryId)
  if (!e) throw new Error(tr('기록을 찾을 수 없습니다.'))
  const [projects, defs, values] = await Promise.all([api.projects.list(), api.properties.defs(e.projectId), api.properties.values([e.id])])
  // 속성의 글은 표 보기와 같은 모양이다
  const [names = [], cells = []] = viewRows([e], buildFields(projects, [], defs).filter((f) => f.prop), values)
  return {
    ...common, kind: 'entry', title: e.title, content: e.content, date: e.entryDate, startTime: e.startTime, endTime: e.endTime,
    project: projects.find((p) => p.id === e.projectId)?.name, tags: e.tags.map((t) => t.name), status: tr(STATUS_LABEL[e.status]),
    props: names.map((name, i) => ({ name, value: cells[i] ?? '' }))
  }
}
