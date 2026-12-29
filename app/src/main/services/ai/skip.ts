/** 보내지 않기로 한 태그가 붙은 기록. 보고서처럼 여러 기록을 모은 글을 AI로 보낼 때 뺀다 */
import { readSkipTags, skipsTag } from '../../../shared/ai'
import type { Core } from '../../core'

export function hiddenFromAi(core: Core): Set<string> {
  const skip = readSkipTags(core.settings.get('v5_ai_skip_tags', ''))
  if (!skip.length) return new Set()
  const rows = core.db.all<{ id: string; name: string }>('SELECT et.entry_id AS id, t.name FROM entry_tags et JOIN tags t ON t.id = et.tag_id')
  return new Set(rows.filter((r) => skipsTag([r.name], skip)).map((r) => r.id))
}
