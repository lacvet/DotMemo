/** 기록에 적은 '정한 것' 찾기 */
import { eachLine } from '../../../shared/task-scan'
import { SAVED_REPORT } from '../../../shared/review'
import { stripMarks } from '../../../shared/project-line'
import { DECISION_NAME as NAME, plainInline } from '../../../shared/text'
import type { Decision } from '../../../shared/types'
import type { Row, Sqlite } from '../../db/sqlite'
import { lineMarks } from '../../repos/line-marks'

/** '- 해당 사항 없음' 같은 빈 답. 다섯 언어를 모두 읽는다 */
export const NOTHING = /^(?:(?:(?:해당|특이)\s*(?:사항)?\s*)?없음|none|n\/a|(?:特に)?(?:なし|無し)|該当なし|無|无|没有|暂无|không(?: có)?)[.。]?$/i

/** 성공 상자의 첫 줄: `[!SUCCESS] 결정`, `[!SUCCESS] 결정: 내용` */
export const BOX = new RegExp(`^\\[!success\\][+-]?\\s*${NAME}(?:\\s*[:：]\\s*(.+))?$`, 'i')
/** '## 2. 결정 사항'처럼 번호나 그림 글자가 앞에 있어도 된다 */
export const HEAD = new RegExp(`^[^\\p{L}]*${NAME}\\s*[:：]?$`, 'iu')
/** 줄마다 살필 기록을 먼저 골라 낸다. 말마다 LIKE로 찾으면 언어가 늘 때마다 느려진다(1만 건에서 330ms, 이것은 100ms) */
const HINT = new RegExp(NAME, 'i')
const BULLET = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/

type Found = Pick<Decision, 'text' | 'detail' | 'line'>
interface Raw { t: string; line: number }

/** 상자 안의 글. 목록이면 항목마다 하나, 아니면 첫 줄이 정한 것이고 나머지는 설명이다 */
function fromLines(lines: Raw[], title = '', titleLine = 0): Found[] {
  const out: Found[] = title ? [{ text: title, detail: '', line: titleLine }] : []
  let list = false
  for (const { t: raw, line } of lines) {
    const b = BULLET.exec(raw)
    const text = plainInline(raw.trim())
    if (!text) continue
    if (b && !b[1] && !title && (list || !out.length)) {
      list = true
      out.push({ text, detail: '', line })
    } else if (!out.length) out.push({ text, detail: '', line })
    else out.at(-1)!.detail = `${out.at(-1)!.detail} ${text}`.trim()
  }
  return out
}

/** '결정' 제목의 성공 상자와 '결정 사항'·'정한 것' 제목 아래의 목록 */
export function decisionsOf(content: string): Found[] {
  const out: Found[] = []
  let level = 0
  let box: { title: string; line: number; lines: Raw[] } | null = null
  let list: Raw[] = []
  let quoted = false
  const close = (): void => {
    if (box) out.push(...fromLines(box.lines, box.title, box.line))
    if (list.length) out.push(...fromLines(list))
    box = null
    list = []
  }
  eachLine(content, (text, line) => {
    const raw = text.trimEnd()
    const q = /^\s*>\s?(.*)$/.exec(raw)
    if (q) {
      const head = quoted ? null : BOX.exec(q[1]!.trim().normalize('NFC'))
      if (head) {
        close()
        box = { title: plainInline(head[1] ?? ''), line, lines: [] }
      } else box?.lines.push({ t: q[1]!, line })
      quoted = true
      return
    }
    if (quoted) close()
    quoted = false
    const h = /^\s{0,3}(#{1,6})\s+(.+)$/.exec(raw)
    if (h) {
      close()
      if (!level || h[1]!.length <= level) level = HEAD.test(h[2]!.trim().normalize('NFC')) ? h[1]!.length : 0
      return
    }
    // 체크 상자는 정한 것이 아니라 할 일이다
    if (level && BULLET.test(raw) && !/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]/.test(raw)) list.push({ t: raw, line })
  })
  close()
  return out.filter((d) => !NOTHING.test(d.text))
}

/** 날짜, 시작 시각, 만든 때가 늦은 것부터. DB에서 차례를 정하면 고르지 않을 기록의 본문까지 들고 늘어놓아 두 배 걸린다 */
function recent(a: Row, b: Row): number {
  for (const k of ['entry_date', 'start_time', 'created_at']) {
    const [x, y] = [String(a[k] ?? ''), String(b[k] ?? '')]
    if (x !== y) return x < y ? 1 : -1
  }
  return 0
}

/** 최근 기록부터. 보관한 기록의 결정도 남아 있는 사실이므로 함께 찾는다. 프로젝트는 정한 것을 적은 줄의 것이다 */
export function decisions(db: Sqlite, o: { projectId?: string; from?: string; to?: string } = {}): Decision[] {
  const { marks, known, lines } = lineMarks(db)
  const sub = o.projectId
    ? new Set(db.all<{ id: string }>('WITH RECURSIVE sub(id) AS (SELECT ? UNION SELECT p.id FROM projects p JOIN sub ON p.parent_id = sub.id) SELECT id FROM sub', [o.projectId]).map((r) => r.id))
    : null
  // 다른 프로젝트의 기록은 줄에 표시를 적었을 수 있는 것만 읽는다
  const project = sub ? `AND (e.project_id IN (${[...sub].map(() => '?').join()}) OR instr(e.content, '#') > 0)` : ''
  return db
    .pick(
      `SELECT e.id, e.title, e.entry_date, e.start_time, e.created_at, e.project_id, e.content FROM entries e
       WHERE e.deleted_at IS NULL AND e.entry_date BETWEEN ? AND ? ${project}`,
      [o.from ?? '0000', o.to ?? '9999', ...(sub ?? [])], (r) => HINT.test(r['content']) && !SAVED_REPORT.test(r['content']))
    .sort(recent)
    .flatMap((r) => {
      const found = decisionsOf(r['content'])
      if (!found.length) return []
      const at = lines(r['content'], known(r['project_id']))
      return found.map((d) => ({ entryId: r['id'], entryTitle: r['title'], entryDate: String(r['entry_date']).slice(0, 10), projectId: at(d.line), ...d, text: stripMarks(d.text, marks) || d.text, detail: stripMarks(d.detail, marks) }))
    })
    .filter((d) => !sub || (d.projectId !== null && sub.has(d.projectId)))
}
