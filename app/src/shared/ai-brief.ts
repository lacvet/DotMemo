/**
 * 보고서 맨 앞의 요약. AI는 요약 몇 줄과 근거가 된 줄의 번호만 쓴다.
 * 보고서의 줄에 번호를 매기는 일을 주 프로세스(보내고 검사하기)와 화면(근거 보이기)이 함께 쓴다
 */
import { tr, trLater } from './i18n'

/** 요약의 줄 수 */
export const BRIEF_LINES = 3
export interface BriefLine {
  text: string
  /** 근거가 된 줄의 번호. 하나는 있다 */
  from: number[]
}
/** 보고서의 줄 하나. 번호는 1부터다 */
export interface ReportFact {
  n: number
  text: string
  /** 그 줄 아래에 들여 적은 글 */
  more: string[]
  /** 위의 제목. '금주 실적', '설비' */
  heads: string[]
  /** 보고서의 줄 번호(0부터) */
  line: number
}

/** 기록과 단어의 수만 있는 묶음. 요약할 일이 아니다 */
const COUNTS = [trLater('통계'), trLater('요약@@보고서'), trLater('주차별 통계'), trLater('프로젝트별'), trLater('기록 목록')]
const TABLE_RULE = /^\|[\s:|-]+\|?$/

/** 앱이 만든 보고서와 정리의 글에서 줄마다 번호를 매긴다. 본문에서 온 글은 늘 들여 적혀 있어 줄 앞의 표시는 앱이 적은 것이다 */
export function reportFacts(md: string): ReportFact[] {
  const skip = new Set(COUNTS.map((x) => tr(x)))
  const hidden = tr('그 밖에 {n}줄', { n: '#' })
  const out: ReportFact[] = []
  let heads: string[] = []
  /** 들여 적은 글이 붙을 줄 */
  let open: ReportFact | null = null
  let row = 0
  md.split('\n').forEach((raw, line) => {
    const head = /^(#{2,3}) (.*)$/.exec(raw)
    if (/^#{1,3} /.test(raw)) {
      heads = !head ? [] : head[1] === '##' ? [head[2]!.trim()] : [...heads.slice(0, 1), head[2]!.trim()]
      open = null
      return
    }
    if (/^\s/.test(raw) || !raw) {
      if (open && (raw.trim() || open.more.length)) open.more.push(raw.trimEnd())
      return
    }
    open = null
    if (skip.has(heads[0] ?? '')) return
    const add = (text: string): ReportFact | null => {
      if (!text) return null
      const fact: ReportFact = { n: out.length + 1, text, more: [], heads, line }
      out.push(fact)
      return fact
    }
    // 표는 머리와 구분 줄 다음부터 한 줄씩 센다
    row = raw.startsWith('|') ? row + 1 : 0
    if (row) { if (row > 2 && !TABLE_RULE.test(raw)) add(cells(raw, tableHead(md, line - row + 1))); return }
    const item = /^- ?(.*)$/.exec(raw)
    if (item) { if (item[1]!.replace(/[\d.,]+/g, '#') !== hidden) open = add(item[1]!.trim()) } else if (/\d/.test(raw)) add(raw.trim())
  })
  for (const f of out) while (f.more.length && !f.more.at(-1)) f.more.pop()
  return out
}
const split = (row: string): string[] => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|').replace(/\*\*/g, ''))
const tableHead = (md: string, line: number): string[] => split(md.split('\n')[line]!)
/** '설비: 끝낸 일 3, 남은 일 2'. 머리글과 떨어져 있어도 읽힌다 */
const cells = (row: string, head: readonly string[]): string => {
  const [first = '', ...rest] = split(row)
  return `${first}: ${rest.flatMap((c, i) => (c && c !== '-' ? [`${head[i + 1] ?? ''} ${c}`.trim()] : [])).join(', ')}`
}

/** 줄 번호 → 그 줄이 나온 기록의 id. ids는 같은 보고서에 줄마다 [[id]]를 단 글이다. 그사이 기록이 바뀌어 줄이 어긋나면 비운다 */
export function factSources(md: string, ids: string): Map<number, string> {
  const [a, b] = [md.split('\n'), ids.split('\n')]
  const out = new Map<number, string>()
  if (a.length !== b.length) return out
  for (const [i, line] of b.entries()) {
    if (line === a[i]) continue
    const id = /^(.*) \[\[([^\]\n]+)\]\]$/.exec(line)
    if (!id || id[1] !== a[i]) return new Map()
    out.set(i, id[2]!)
  }
  return out
}

/** 요약을 보고서의 제목 바로 아래에 넣는다. 보고서의 글은 그대로 둔다. titles는 줄마다 근거로 이을 기록의 제목이다 */
export function withBrief(report: string, lines: readonly BriefLine[], titles: (l: BriefLine) => readonly string[] = () => []): string {
  if (!lines.length) return report
  const link = (l: BriefLine): string => {
    const list = [...new Set(titles(l).map((t) => t.trim()))].filter((t) => t && !/[[\]|\n#^]/.test(t))
    return list.length ? ` (${list.map((t) => `[[${t}]]`).join(', ')})` : ''
  }
  const brief = [`## ${tr('핵심 요약')}`, ...lines.map((l) => `- ${l.text}${link(l)}`)].join('\n')
  const title = /^# .*\n/.exec(report)?.[0] ?? ''
  return `${title}${title && '\n'}${brief}\n\n${report.slice(title.length).replace(/^\n+/, '')}`
}
