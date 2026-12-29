/** 보고서 맨 앞의 요약: 보낼 글과 줄마다의 출처를 함께 만들고, 답의 번호를 기록으로 잇는다 */
import type { AiPart } from '../../../../shared/ai'
import { type BriefLine, factSources, type ReportFact, reportFacts } from '../../../../shared/ai-brief'
import type { EntryTitle } from '../../../../shared/types'
import { api } from '../../lib/api'
import type { AiReport } from '.'

/** 보낸 글의 줄과, 줄 번호 → 기록의 id */
export interface Proof { facts: ReportFact[]; sources: Map<number, string> }
export interface ShownFact { n: number; where: string; text: string; entry?: EntryTitle }
export interface ShownBrief {
  lines: { line: BriefLine; facts: ShownFact[] }[]
  /** 앱이 만든 보고서. AI로 보내지 않은 기록과 그림까지 든 온전한 글이다 */
  whole: string
}

/** 누를 때의 기록으로 다시 만든다. 두 글은 줄 끝의 id만 다르다 */
export async function briefSource(report: AiReport): Promise<{ part: AiPart; proof: Proof }> {
  const text = await report.make({ forAi: true })
  const ids = await report.make({ forAi: true, links: 'id' })
  return { part: { title: report.title, text }, proof: { facts: reportFacts(text), sources: factSources(text, ids) } }
}
export async function shownBrief(report: AiReport, lines: readonly BriefLine[], proof: Proof): Promise<ShownBrief> {
  const titles = lines.length ? new Map((await api.entries.titles()).map((e) => [e.id, e])) : new Map<string, EntryTitle>()
  const by = new Map(proof.facts.map((f) => [f.n, f]))
  return {
    whole: await report.make(),
    lines: lines.map((line) => ({
      line,
      facts: line.from.flatMap((n) => {
        const f = by.get(n)
        return f ? [{ n, where: f.heads.join(' · '), text: f.text, entry: titles.get(proof.sources.get(f.line) ?? '') }] : []
      })
    }))
  }
}
