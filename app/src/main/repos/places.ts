/** 보던 자리를 설정 표에 적는다. 기록의 본문과 수정한 때는 건드리지 않는다 */
import { dayNumber, keepPlaces, type Place, putPlace } from '../../shared/places'
import { localDate } from '../../shared/text'
import type { AppContext } from '../context'
import type { Core } from '../core'
import { SettingsRepo } from './misc'

const KEY = 'v5_places'
export function savePlace(core: Core, id: string, place: Place | null): void {
  // 오늘 일지는 늘 처음부터 연다
  const keep = place && core.entries.journalId(localDate()) !== id ? { line: place.line, part: place.part, hash: place.hash } : null
  update(core, (raw) => putPlace(raw, id, keep, dayNumber()))
}
/** 영구 삭제한 기록의 자리를 지운다 */
export function forgetPlaces(ctx: AppContext, ids: readonly string[]): void {
  const raw = new SettingsRepo(ctx).get(KEY)
  if (raw && ids.some((id) => raw.includes(id))) update(ctx, (x) => x)
}

function update(ctx: AppContext, change: (raw: string) => string): void {
  const settings = new SettingsRepo(ctx)
  const raw = settings.get(KEY)
  // 예전 버전에서 영구 삭제한 기록도 이때 함께 정리한다
  const next = keepPlaces(change(raw), (id) => !!ctx.db.get('SELECT 1 AS x FROM entries WHERE id = ?', [id]))
  if (next !== raw) settings.setMany({ [KEY]: next })
}
