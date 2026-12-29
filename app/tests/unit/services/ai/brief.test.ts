/** 보고서 맨 앞의 요약: 줄에 번호를 매겨 보내고, 근거가 맞는 줄만 받는다. Claude와 Codex에 직접 시킬 때도 같다 */
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Ai } from '../../../../src/main/services/ai'
import { briefBatches, checkBrief, readBrief } from '../../../../src/main/services/ai/brief'
import { pasted } from '../../../../src/main/services/ai/sheet'
import { tokens } from '../../../../src/main/services/ai/prompts'
import { report } from '../../../../src/main/services/stats/report'
import { review } from '../../../../src/main/services/stats/review'
import type { AiRun } from '../../../../src/shared/ai'
import { factSources, reportFacts, withBrief } from '../../../../src/shared/ai-brief'
import { mergeRules } from '../../../../src/shared/company'
import { type ReviewShape, reviewMarkdown } from '../../../../src/shared/review'
import { openCore, tempDir } from '../helpers'
import { fakeServer, type Reply, say } from './server'

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })
async function make(reply: Reply | null, o: { room?: number; off?: boolean } = {}) {
  const room = o.room ?? 32768
  const core = await openCore()
  const ai = new Ai(core, {
    file: join(tempDir(), 'ai.json'), told: () => {}, today: () => '2026-04-19',
    rules: () => mergeRules(o.off ? [{ path: 'p', policy: { version: 1, ai: 'off' }, error: null, unknown: [] }] : [], { on: false, hosts: [] }),
    sealer: { available: async () => true, seal: async (t) => Buffer.from(t), open: async (b) => b.toString() }
  })
  const s = reply && await fakeServer(reply, [{ id: 'm', max_model_len: room }])
  if (s) { servers.push(s); await ai.save({ url: s.url, model: 'm', room, quick: true }) }
  const sent = () => (s?.seen ?? []).flatMap((q) => (q.body ? [q.body.messages.map((m) => m.content).join('\n')] : []))
  return { core, ai, sent }
}
type Core = Awaited<ReturnType<typeof openCore>>
/** 4월 13일은 월요일이다 */
function fill(core: Core) {
  const project = core.projects.create({ name: '설비' })
  const a = core.entries.create({ title: '점검 회의', entryDate: '2026-04-13', projectId: project.id, content: '## 결정 사항\n\n- 게이지를 디지털로 바꾼다\n\n- [x] 게이지 12개 교체 ✅ 2026-04-13\n- [ ] 견적 2곳 받기 >2026-04-14\n' })
  const b = core.entries.create({ title: '점검 회의', entryDate: '2026-04-15', content: '- [x] 배관 도면 받기 ✅ 2026-04-15\n' })
  const c = core.entries.create({ title: '', entryDate: '2026-04-16', content: '- [x] 재고 실사 ✅ 2026-04-16\n' })
  return { a: a.id, b: b.id, c: c.id }
}
const weekly = (core: Core, o = {}): string => report(core.db, 'weekly', '2026-04-15', o, '2026-04-19')
const answer = (...lines: [string, unknown][]): string => JSON.stringify({ lines: lines.map(([text, from]) => ({ text, from })) })
const ask = (text: string): Omit<AiRun, 'id'> => ({ job: 'digest', parts: [{ title: '주간 보고서', text }] })

describe('보고서의 줄에 번호 매기기', () => {
  it('제목과 표, 들여 적은 글을 알아보고 기록 수만 있는 묶음은 뺀다', () => {
    const md = [
      '# 주간 보고서 -- 2026-04-13 ~ 2026-04-19', '', '## 프로젝트 현황', '| 프로젝트 | 끝낸 일 | 기한 지남 |', '|---|--:|--:|', '| 설비 \\| A | 3 | - |', '',
      '## 금주 실적', '### 설비', '- 도면 받기', '  - 2쪽짜리', '', '  ```', '  - 코드', '  ```', '- 견적 비교', '', '## 이슈', '적어 둔 이슈가 없습니다.', '', '## 통계', '- 총 기록 수: **3**개', ''
    ].join('\n')
    expect(reportFacts(md)).toEqual([
      { n: 1, text: '설비 | A: 끝낸 일 3', more: [], heads: ['프로젝트 현황'], line: 5 },
      { n: 2, text: '도면 받기', more: ['  - 2쪽짜리', '', '  ```', '  - 코드', '  ```'], heads: ['금주 실적', '설비'], line: 9 },
      { n: 3, text: '견적 비교', more: [], heads: ['금주 실적', '설비'], line: 15 }
    ])
  })
  it('줄마다 나온 기록의 id를 잇는다. 제목이 같거나 없어도 갈린다', async () => {
    const { core } = await make(null)
    const id = fill(core)
    const text = weekly(core)
    const at = factSources(text, weekly(core, { links: 'id' }))
    const from = Object.fromEntries(reportFacts(text).map((f) => [f.text, at.get(f.line)]))
    expect(from).toMatchObject({ '게이지 12개 교체': id.a, '배관 도면 받기': id.b, '재고 실사': id.c, '게이지를 디지털로 바꾼다 (설비)': id.a })
    // 할 일이 없는 기록은 제목이 곧 항목이다. 여기서도 글은 그대로고 id만 붙는다
    core.entries.create({ title: '현장 방문', entryDate: '2026-04-17', content: '다녀왔다\n' })
    expect(weekly(core, { links: 'id' })).toMatch(/^- 현장 방문 \[\[[^\]]+\]\]$/m)
    expect(weekly(core, { links: true })).toMatch(/^- \[\[현장 방문\]\]$/m)
  })
  it('그사이 보고서가 바뀌었으면 잇지 않는다', () => {
    expect(factSources('- 가\n- 나', '- 가 [[1]]').size).toBe(0)
    expect(factSources('- 가\n- 나', '- 가 [[1]]\n- 다 [[2]]').size).toBe(0)
    expect([...factSources('- 가\n- 나 [[글]]', '- 가 [[1]]\n- 나 [[글]] [[2]]')]).toEqual([[0, '1'], [1, '2']])
  })
  it('분기 정리도 줄마다 기록을 잇고, 줄인 줄과 빈 줄은 세지 않는다', async () => {
    const { core } = await make(null)
    const id = fill(core)
    const d = review(core.db, '2026-04-01', '2026-06-30')
    const shape: ReviewShape = { kind: 'quarter', label: '2026년 2분기', parts: ['decisions', 'done'], months: false, blank: true, open: () => true, lines: (_p, _k, list) => ({ shown: list.slice(0, 1), hidden: list.length - 1 }) }
    const text = reviewMarkdown(d, shape)
    const at = factSources(text, reviewMarkdown(d, { ...shape, ids: true }))
    const facts = reportFacts(text)
    expect(facts.find((f) => f.text.startsWith('게이지를'))).toMatchObject({ heads: ['설비', '정한 것 1'] })
    expect(at.get(facts.find((f) => f.text.startsWith('게이지를'))!.line)).toBe(id.a)
    expect(text).toContain('그 밖에 1줄')
    expect(facts.some((f) => f.text.includes('그 밖에') || !f.text)).toBe(false)
  })
})

describe('답을 읽고 근거 확인하기', () => {
  const facts = reportFacts('## 금주 실적\n### 설비\n- 게이지 12개 교체\n- 배관 도면 받기\n- 재고 실사\n## 진행 중\n- 견적 2곳 받기 (설비, 기한 4월 14일)\n')
  const left = (...lines: [string, number[]][]): string[] => checkBrief(lines.map(([text, from]) => ({ text, from })), facts).lines.map((l) => l.text)
  it('번호를 글자로 적거나 줄 끝에 되풀이해도 읽는다', () => {
    expect(readBrief({ lines: [{ text: '- 게이지를 교체했다 [1, 2].', from: ['1', 2, 2] }, { text: '도면을 받았다 [2][3]', from: '2, 3' }, { text: ' ', from: [1] }, null, { from: [1] }] }))
      .toEqual([{ text: '게이지를 교체했다.', from: [1, 2] }, { text: '도면을 받았다', from: [2, 3] }])
    expect(readBrief([{ text: '가', from: 1 }])).toEqual([{ text: '가', from: [1] }])
    expect([readBrief(null), readBrief({ lines: '글' })]).toEqual([null, null])
  })
  it('근거에 있는 말과 숫자만 받는다', () => {
    expect(left(['게이지 12개를 교체했습니다.', [1]], ['게이지 교체, 도면 받기, 재고 실사 3건을 마쳤다', [1, 2, 3]], ['04월 14일까지 견적을 받아야 한다', [4]])).toHaveLength(3)
    expect(left(['게이지 15개를 교체했습니다.', [1]], ['게이지 교체와 도면 받기 5건을 마쳤다', [1, 2]])).toEqual([])
  })
  it('근거가 없거나, 없는 번호이거나, 다른 줄을 가리키면 뺀다', () => {
    const r = checkBrief([{ text: '게이지를 교체했다', from: [] }, { text: '게이지 교체를 마쳤다', from: [1, 99] }, { text: '게이지 교체함', from: [3] }, { text: '이번 주 업무가 순조롭게 진행되었습니다', from: [1, 2] }, { text: '재고 실사를 했다', from: [3] }, { text: '재고 실사를 했다.', from: [3] }], facts)
    expect(r).toEqual({ lines: [{ text: '재고 실사를 했다', from: [3] }], dropped: 4 })
  })
  it('다른 언어의 보고서도 낱말로 견준다', () => {
    const en = reportFacts('## Done\n- Replaced 12 gauges in line A\n- Collected pipe drawings\n')
    expect(checkBrief([{ text: 'The 12 gauges were replaced.', from: [1] }, { text: 'The 12 gauges were replaced!', from: [2] }], en)).toMatchObject({ lines: [{ from: [1] }], dropped: 1 })
  })
  it('나누어 보내도 제목을 다시 적고, 긴 줄은 같은 번호로 잇는다', () => {
    const many = reportFacts(`## 금주 실적\n### 설비\n${Array.from({ length: 40 }, (_, i) => `- 배관 ${i}번 구간의 누수 점검과 보온재 교체`).join('\n')}\n- 긴 일\n${'  자세히 적은 글이다.\n'.repeat(80)}`)
    const sets = briefBatches(many, 400)
    expect(sets.length).toBeGreaterThan(3)
    for (const s of sets) { expect(tokens(s)).toBeLessThanOrEqual(400); expect(s.startsWith('## 금주 실적\n### 설비\n')).toBe(true) }
    expect(sets.join('\n').match(/^41\. /gm)!.length).toBeGreaterThan(1)
    expect(briefBatches(many, Number.POSITIVE_INFINITY)).toHaveLength(1)
  })
})

describe('서버에 시키기', () => {
  it('번호 붙은 보고서를 보내고, 확인한 세 줄까지만 준다', async () => {
    const { core, ai, sent } = await make(() => say(answer(['게이지 99개를 교체했다', [3]], ['게이지 12개를 교체했다', [3]], ['배관 도면을 받았다', [4]], ['재고를 실사했다', [5]], ['게이지를 디지털로 바꾸기로 했다', [6]])))
    fill(core)
    const text = weekly(core)
    const facts = reportFacts(text)
    expect(facts.slice(2, 6).map((f) => f.text)).toEqual(['게이지 12개 교체', '배관 도면 받기', '재고 실사', '게이지를 디지털로 바꾼다 (설비)'])
    const r = await ai.run({ ...ask(text), id: 'a' })
    expect(r.brief).toEqual([{ text: '게이지 12개를 교체했다', from: [3] }, { text: '배관 도면을 받았다', from: [4] }, { text: '재고를 실사했다', from: [5] }])
    expect(r).toMatchObject({ dropped: 1, turns: 1 })
    expect(sent()[0]).toContain('## 금주 실적\n### 설비\n3. 게이지 12개 교체')
    expect(sent()[0]).not.toContain('총 단어 수')
  })
  it('길면 나누어 보내고, 확인한 줄 가운데서 다시 고른다', async () => {
    const lines = Array.from({ length: 60 }, (_, i) => `- 배관 ${i}번 구간의 누수 점검과 보온재 교체`)
    const { ai, sent } = await make((q) => {
      const user = q.body!.messages.at(-1)!.content
      const own = [...user.matchAll(/^(\d+)\. (.*)$/gm)].map((m) => [m[2]!.replace('교체', '교체를 마쳤다'), [Number(m[1])]] as [string, number[]])
      return say(answer(...(user.includes('## ') ? own.slice(0, 2) : [own.at(-1)!, own[0]!])))
    }, { room: 1300 })
    const r = await ai.run({ ...ask(`# 제목\n\n## 금주 실적\n${lines.join('\n')}\n`), id: 'a' })
    expect(r.turns).toBeGreaterThan(3)
    expect(sent()).toHaveLength(r.turns)
    expect(r.brief).toHaveLength(2)
    // 다시 고른 줄의 근거는 보고서의 줄 번호로 돌아온다
    for (const l of r.brief!) expect(lines[l.from[0]! - 1]!.replace('- ', '').replace('교체', '')).toBe(l.text.replace('교체를 마쳤다를 마쳤다', '').replace('교체를 마쳤다', ''))
  })
  it('모두 빠지면 빈 요약을, 읽을 수 없으면 오류를 준다', async () => {
    let text = answer(['업무가 순조로웠다', [1]])
    const { core, ai } = await make(() => say(text))
    fill(core)
    expect(await ai.run({ ...ask(weekly(core)), id: 'a' })).toMatchObject({ brief: [], dropped: 1 })
    text = '요약을 못 하겠습니다'
    await expect(ai.run({ ...ask(weekly(core)), id: 'a' })).rejects.toThrow('답을 읽지 못했습니다')
    await expect(ai.run({ ...ask('# 주간 보고서\n\n## 이슈\n적어 둔 이슈가 없습니다.\n'), id: 'a' })).rejects.toThrow('요약할 내용이 없습니다')
  })
})

describe('Claude와 Codex에 직접 시키기', () => {
  it('서버를 잇지 않아도 지시와 글을 한 장으로 주고, 붙여 넣은 답을 똑같이 검사한다', async () => {
    const { core, ai } = await make(null)
    fill(core)
    const run = ask(weekly(core))
    const sheet = await ai.sheet(run)
    expect(sheet).toContain('3. 게이지 12개 교체')
    expect(sheet).toContain('"from"')
    expect(sheet).toContain('Do not run commands')
    const good = answer(['게이지 12개를 교체했다', [3]], ['게이지 13개를 교체했다', [3]])
    expect(await ai.readSheet(run, `답입니다.\n\n\`\`\`\`json\n${good}\n\`\`\`\`\n도움이 되었나요?`)).toMatchObject({ brief: [{ text: '게이지 12개를 교체했다', from: [3] }], dropped: 1 })
    await expect(ai.readSheet(run, ' \n ')).rejects.toThrow('붙여 넣은 답이 없습니다')
  })
  it('긴 글도 나누지 않고, 다른 일의 답도 받는다', async () => {
    const { ai } = await make(null)
    const long = { job: 'summary' as const, parts: [{ title: '긴 글', text: '게이지를 바꾸기로 했다.\n\n'.repeat(5000) }] }
    expect((await ai.sheet(long)).match(/게이지를 바꾸기로 했다/g)).toHaveLength(5000)
    expect(await ai.readSheet(long, '````markdown\n바꾼다\n\n```js\nx\n```\n````')).toMatchObject({ text: '바꾼다\n\n```js\nx\n```', turns: 1 })
    const tasks = { job: 'tasks' as const, parts: [{ title: '회의', text: '금요일까지 견적' }] }
    expect(await ai.readSheet(tasks, '{"tasks":[{"name":"견적 받기","due":"2026-04-24"}]}')).toMatchObject({ tasks: [{ name: '견적 받기', due: '2026-04-24' }] })
  })
  it('회사가 AI를 껐으면 지시도 만들지 않는다', async () => {
    const { ai } = await make(null, { off: true })
    await expect(ai.sheet(ask('- 일')).then(() => '')).rejects.toThrow('회사 정책으로 AI를 쓸 수 없습니다')
  })
  it('터미널에서 들여 쓴 채로 복사한 답을 바로잡는다', () => {
    expect(pasted('  ````markdown\r\n  - 가\r\n    - 나\r\n  ````')).toBe('- 가\n  - 나')
    expect(pasted('- 가\n- 나')).toBe('- 가\n- 나')
  })
})

describe('보고서에 넣기', () => {
  const report1 = '# 주간 보고서 -- 1\n\n## 금주 실적\n- 도면 받기\n'
  it('제목 바로 아래에 넣고 보고서의 글은 그대로 둔다', () => {
    const line = { text: '도면을 받았다', from: [1] }
    expect(withBrief(report1, [line])).toBe('# 주간 보고서 -- 1\n\n## 핵심 요약\n- 도면을 받았다\n\n## 금주 실적\n- 도면 받기\n')
    expect(withBrief(report1, [line], () => ['점검 회의', '점검 회의', '', 'a|b', '현장 방문'])).toContain('- 도면을 받았다 ([[점검 회의]], [[현장 방문]])\n')
    expect(withBrief(report1, [])).toBe(report1)
  })
})
