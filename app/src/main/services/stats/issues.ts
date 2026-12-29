/** 기록에 적은 이슈 찾기 */
import { eachLine, markDone, plainLine } from '../../../shared/task-scan'
import { plainInline } from '../../../shared/text'
import { clean } from './clean'
import { NOTHING } from './decisions'

/** 다른 언어로 쓴 기록도 맞추어 오므로 화면의 언어와 관계없이 모두 읽는다 */
export const ISSUE = /이슈|리스크|문제|\bissues?\b|\brisks?\b|課題|リスク|問題|问题|风险|vấn đề|rủi ro/i
/** 본문의 경고 상자 첫 줄: `[!warning] 제목` 또는 구버전 `⚠️ **WARNING**` */
export const ALERT = /^(?:\[!(?:warning|caution|danger)\][+-]?\s*(.*)|\S+ \*\*(?:WARNING|CAUTION|DANGER)\*\*)$/i
/** 표, 그림, HTML, 할 일 */
const NOT_PROSE = /^(?:\||!\[|<|(?:[-*+]|\d+[.)])(?:\s|$)|[-*_]{3,}$)/
/** 이슈·리스크·문제 제목 아래의 목록(없으면 문단)과 주의·경고·위험 콜아웃 */
export function issuesOf(content: string): { text: string; done: boolean; line: number }[] {
  const out: { text: string; done: boolean; line: number }[] = []
  let level = 0
  let box: string[] | null = null
  let boxAt = 0
  let quoted = false
  /** 이슈 제목 아래에 문장으로 적은 글. 목록이 하나도 없을 때만 문단마다 하나로 본다 */
  let prose: { text: string; at: number; end: number }[] = []
  let listed = false
  const settle = (): void => {
    if (!listed) out.push(...prose.filter((x) => !NOTHING.test(x.text)).map((x) => ({ text: x.text, done: false, line: x.at })))
    prose = []
    listed = false
  }
  const close = (): void => {
    const [title, ...body] = box ?? []
    const text = [title, body.filter(Boolean).join(' ')].filter(Boolean).join(': ')
    if (text) out.push({ text, done: false, line: boxAt })
    box = null
  }
  eachLine(content, (raw, at) => {
    const s = raw.trim()
    const q = /^>\s?(.*)$/.exec(s)
    if (q) {
      const alert = quoted ? null : ALERT.exec(q[1]!.trim())
      if (alert) { box = [plainInline(alert[1] ?? '')]; boxAt = at }
      else box?.push(plainInline(q[1]!))
      quoted = true
      return
    }
    quoted = false
    close()
    const h = /^(#{1,6})\s+(.+)$/.exec(s)
    if (h) {
      if (!level || h[1]!.length <= level) {
        settle()
        level = ISSUE.test(h[2]!.normalize('NFC')) ? h[1]!.length : 0
      }
      return
    }
    const b = level ? /^(?:[-*+]|\d+[.)])\s+(\[[ xX]\]\s*)?(.*)$/.exec(s) : null
    const text = b ? clean(b[1] ? markDone(b[2]!, null) : b[2]!) : ''
    if (text && !NOTHING.test(text)) out.push({ text, done: /x/i.test(b![1] ?? ''), line: at })
    if (b) listed = true
    else if (level && !NOT_PROSE.test(s)) {
      const words = clean(plainLine(s))
      const last = prose.at(-1)
      if (!/[\p{L}\p{N}]/u.test(words)) return
      if (last?.end === at - 1) Object.assign(last, { text: `${last.text} ${words}`, end: at })
      else prose.push({ text: words, at, end: at })
    }
  })
  close()
  settle()
  return out
}
