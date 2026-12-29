/**
 * 기록의 지난 판. 이 컴퓨터가 올렸거나 받았던 내용을 잠시 기억해, 양쪽에서 고쳤을 때 합칠 기준으로 쓴다.
 * 이 컴퓨터에만 둔다. 폴더에 올리지 않는다.
 */
import { hashOf } from './items'
import { common, compare, type Fields, join, mergeFields, mergeText, type Version } from './merge'

export interface Past { version: Version; at: string; fields: Fields; content: string }

/**
 * 두 컴퓨터가 함께 알던 판(point).
 * 서로 엇갈려 합쳤으면 그 판이 어느 쪽에도 그대로 남아 있지 않다. 그때는 그 앞의 판들을 실제로 합칠 때와 같은 규칙으로 합쳐 다시 만든다.
 */
export function pastAt(list: Past[], point: Version): Past | null {
  const known = list.findLast((p) => compare(p.version, point) === 'same')
  if (known) return known
  const before = list.filter((p) => compare(p.version, point) === 'older')
  const last = before.filter((p, i) => !before.some((q, j) => compare(p.version, q.version) === 'older' || (j > i && compare(p.version, q.version) === 'same')))
  let out = last[0]
  for (const p of last.slice(1)) {
    const base = pastAt(list, common(out!.version, p.version))
    if (!base) return null
    out = blend(base, out!, p)
  }
  return out && compare(out.version, point) === 'same' ? out : null
}
function blend(base: Past, a: Past, b: Past): Past {
  const [early, late] = a.at < b.at || (a.at === b.at && hashOf(a) < hashOf(b)) ? [a, b] : [b, a]
  return {
    version: join(a.version, b.version), at: late.at, fields: mergeFields(base.fields, early.fields, late.fields),
    content: mergeText(base.content, early.content, late.content) ?? late.content
  }
}
