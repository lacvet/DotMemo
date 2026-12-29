/** 끝내지 않은 절차를 적어 둔다: 켤 때 이어서 할지 묻는 번호와, '도구' 화면의 최근 작업. 작은 그림은 주지 않는다. 운영체제가 베껴 두면 초안을 지운 뒤에도 가리기 전의 모습이 남는다 */
import { tr } from '../../../shared/i18n'
import { OPEN_STEPS, type StepDoc } from '../../../shared/tools/steps'
import type { ToolHost } from '../common/host'

export const openId = (host: ToolHost): string => host.core.settings.get(OPEN_STEPS) ?? ''
export function noteOpen(host: ToolHost, id: string | null): void {
  if (openId(host) !== (id ?? '')) host.core.settings.setMany({ [OPEN_STEPS]: id ?? '' })
}
export function remember(host: ToolHost, doc: StepDoc): void {
  if (!doc.steps.length && !doc.title) return
  host.keepWork({ key: doc.id, title: doc.title || tr('절차 기록'), note: tr('{n}단계@@수', { n: doc.steps.length }) })
}
