/** 하루·한 주 초안: 갈래는 앱이 정해 보내고, AI의 문장은 원래 글에 없는 것을 더하지 못한다 */
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { Ai } from '../../../../src/main/services/ai'
import { draftBatches, writeDraft } from '../../../../src/main/services/ai/draft'
import { decisionsOf } from '../../../../src/main/services/stats/decisions'
import type { AiPart } from '../../../../src/shared/ai'
import { mergeRules } from '../../../../src/shared/company'
import { scanTasks } from '../../../../src/shared/task-scan'
import { openCore, tempDir } from '../helpers'
import { fakeServer, type Reply, say } from './server'

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })

async function make(reply: Reply, room = 32768) {
  const s = await fakeServer(reply, [{ id: 'm', max_model_len: room }])
  servers.push(s)
  const core = await openCore()
  const ai = new Ai(core, {
    file: join(tempDir(), 'ai.json'), rules: () => mergeRules([], { on: false, hosts: [] }), told: () => {}, today: () => '2026-04-15',
    sealer: { available: async () => true, seal: async (t) => Buffer.from(t), open: async (b) => b.toString() }
  })
  await ai.save({ url: s.url, model: 'm', room, quick: true })
  const sent = () => s.seen.flatMap((q) => (q.body ? [q.body] : []))
  return { s, ai, core, sent }
}
type Core = Awaited<ReturnType<typeof openCore>>
/** 4월 13일은 월요일이다 */
function fill(core: Core): void {
  const project = core.projects.create({ name: '설비' })
  const meeting = '## 결정 사항\n\n- 게이지를 바꾼다\n\n## 할 일\n\n- [x] 도면 받기 ✅ 2026-04-13\n- [ ] 견적 2곳 받기 @한대리 >2026-04-14\n'
  core.entries.create({ title: '점검 회의', entryDate: '2026-04-13', startTime: '10:00', projectId: project.id, content: meeting })
  core.entries.create({ title: '수요일 일지', entryDate: '2026-04-15', content: '- [x] 배관 확인 ✅ 2026-04-15\n- [ ] 보고서 쓰기\n' })
  core.entries.create({ title: '지난 일', entryDate: '2026-03-02', content: '- [ ] 밸브 주문 >2026-04-17\n- [ ] 다음 달 일 >2026-05-30\n' })
  const hidden = '- [x] 통보 ✅ 2026-04-13\n- [ ] 면담 >2026-04-14\n## 결정 사항\n- 감봉\n'
  core.entries.create({ title: '징계', entryDate: '2026-04-13', startTime: '14:00', tags: ['비공개'], content: hidden })
  core.settings.setMany({ v5_ai_skip_tags: '비공개' })
}
const of = (parts: readonly AiPart[]) => parts.map((p) => [p.section, p.title, p.text.split('\n'), p.tails])

describe('모으기', () => {
  it('그날의 것만 갈래와 프로젝트로 나누고, 보내지 않기로 한 태그는 뺀다', async () => {
    const { ai, core } = await make(() => say(''))
    fill(core)
    const day = ai.draft('day', '2026-04-13')
    expect(of(day)).toEqual([
      ['done', '설비', ['도면 받기'], ['']],
      ['decisions', '설비', ['게이지를 바꾼다'], ['']],
      ['open', '설비', ['견적 2곳 받기 (한대리)'], [expect.stringMatching(/^\(기한 4월 14일/)]],
      ['events', '설비', ['점검 회의'], ['(10:00)']]
    ])
    expect(JSON.stringify(day)).not.toMatch(/통보|면담|감봉|징계|보고서 쓰기|밸브/)
  })
  it('한 주는 월요일부터 일요일까지이고, 앞에 적었어도 이 주까지인 일은 남은 일이다', async () => {
    const { ai, core } = await make(() => say(''))
    fill(core)
    const week = ai.draft('week', '2026-04-15')
    const text = week.map((p) => p.text).join('\n')
    for (const w of ['도면 받기', '배관 확인', '견적 2곳 받기', '보고서 쓰기', '밸브 주문', '게이지를 바꾼다', '점검 회의']) expect(text).toContain(w)
    expect(text).not.toMatch(/다음 달|통보|면담/)
    expect(week[0]!.date).toBe('2026-04-13')
    expect(week.find((p) => p.section === 'open' && p.title === '미분류')!.tails!.join()).toMatch(/기한 4월 17일/)
    expect(week.find((p) => p.section === 'open' && p.title === '설비')!.tails).toEqual([expect.stringMatching(/4월 14일.*기한 지남/)])
  })
  it('아무것도 없으면 빈 목록이고, 날짜가 아니면 알린다', async () => {
    const { ai } = await make(() => say(''))
    expect(ai.draft('week', '2026-04-15')).toEqual([])
    expect(() => ai.draft('day', '어제')).toThrow('날짜')
  })
})

describe('지난 날', () => {
  it('기간 뒤에 끝낸 일은 그날의 남은 일이다', async () => {
    const { ai, core } = await make(() => say(''))
    core.entries.create({ title: '일', entryDate: '2026-04-13', content: '- [ ] 아직\n- [x] 나중에 끝냄 ✅ 2026-04-15\n' })
    expect(of(ai.draft('day', '2026-04-13'))).toEqual([['open', '미분류', ['아직', '나중에 끝냄'], ['', '']]])
  })
})

describe('문장만 쓰기', () => {
  it('갈래는 앱이 적고, 빠진 줄과 없던 숫자를 적은 줄은 원래 글을 둔다', async () => {
    const { ai, core, sent } = await make(() => say(JSON.stringify({
      items: [
        { n: 1, text: '도면 수령을 마쳤습니다.' }, { n: 2, text: '게이지를 30% 싼 것으로 바꾸기로 했습니다.' },
        { n: 3, text: '- [ ] 2곳에서 견적을 받아야 합니다.' }, { n: 99, text: '매출을 올렸습니다.' }
      ]
    })))
    fill(core)
    const parts = ai.draft('day', '2026-04-13')
    const r = await ai.run({ id: 'a', job: 'draft', parts, say: 'day' })
    expect(r.text).toContain('## 끝낸 일\n\n### 설비\n\n- 도면 수령을 마쳤습니다.')
    expect(r.text).toContain('## 이 기간에 정한 것\n\n### 설비\n\n- 게이지를 바꾼다\n')
    expect(r.text).toMatch(/## 남은 일\n\n### 설비\n\n- 2곳에서 견적을 받아야 합니다\. \(기한 4월 14일/)
    expect(r.text).toContain('## 일정\n\n### 설비\n\n- 점검 회의 (10:00)')
    expect(r.text).not.toMatch(/30%|매출/)
    expect(r.kept).toBe(2)
    // 넣어도 '정한 것'과 '할 일'에 같은 것이 또 모이지 않는다
    expect(decisionsOf(r.text)).toEqual([])
    expect(scanTasks(r.text)).toEqual([])
    const [body] = sent()
    expect(body!.messages[0]!.content).toContain('never add results')
    expect(body!.messages[1]!.content).toContain('<note kind="open" title="설비">\n3. 견적 2곳 받기 (한대리)\n</note>')
    expect(body!.messages[1]!.content).not.toContain('기한')
    expect(body).toMatchObject({ response_format: { json_schema: { name: 'draft' } } })
  })
  it('많으면 줄에서 나눠 보내고 번호를 잇는다', async () => {
    const { ai, sent } = await make((q) => {
      const items = [...q.body!.messages[1]!.content.matchAll(/^(\d+)\. (.*)$/gm)].map((m) => ({ n: Number(m[1]), text: `${m[2]} 완료` }))
      return say(JSON.stringify({ items }))
    }, 2000)
    const lines = Array.from({ length: 120 }, (_, i) => `설비 ${i}번을 점검하고 기록했다`)
    const r = await ai.run({ id: 'a', job: 'draft', parts: [{ title: '미분류', text: lines.join('\n'), section: 'done' }], say: 'week' })
    expect(sent().length).toBeGreaterThan(1)
    expect(r.turns).toBe(sent().length)
    expect(r.kept).toBe(0)
    expect(r.text.match(/^- 설비 \d+번을 점검하고 기록했다 완료$/gm)).toHaveLength(120)
  })
  it('답을 읽지 못하면 알린다', async () => {
    const { ai } = await make(() => say('썼습니다'))
    await expect(ai.run({ id: 'a', job: 'draft', parts: [{ title: '가', text: '나', section: 'done' }] })).rejects.toThrow('답을 읽지 못했습니다')
  })
  it('갈래 제목은 어느 언어에서도 정한 것으로 읽히지 않는다', async () => {
    const { default: texts } = await import('../../../../src/shared/i18n/texts/ai-minutes')
    for (const head of ['이 기간에 정한 것', ...Object.values(texts['이 기간에 정한 것'])]) expect(decisionsOf(`## ${head}\n\n- 가`)).toEqual([])
    expect(draftBatches([], 100)).toEqual([])
    expect(writeDraft([], [])).toEqual({ text: '', kept: 0 })
  })
})

describe('답의 번호', () => {
  const parts: AiPart[] = [{ title: '설비', text: '도면 받기', section: 'done' }, { title: '설비', text: '견적 받기', section: 'open' }]
  const answer = (...items: [number, string][]) => () => say(JSON.stringify({ items: items.map(([n, text]) => ({ n, text })) }))

  it('묶음마다 1부터 세어 겹치면 남은 일의 문장을 끝낸 일에 넣지 않는다', async () => {
    const { ai } = await make(answer([1, '도면을 받았습니다.'], [1, '견적을 받아야 합니다.']))
    const r = await ai.run({ id: 'a', job: 'draft', parts })
    expect(r.text).toContain('## 끝낸 일\n\n### 설비\n\n- 도면 받기\n\n## 남은 일\n\n### 설비\n\n- 견적 받기')
    expect(r.kept).toBe(2)
  })
  it('나눠 보낸 뒤쪽 묶음을 1부터 다시 세면 앞 묶음의 문장을 덮지 않는다', async () => {
    const { ai } = await make((q) => {
      const lines = [...q.body!.messages[1]!.content.matchAll(/^(\d+)\. (.*)$/gm)]
      // 뒤쪽 묶음은 1부터 다시 센다
      return say(JSON.stringify({ items: lines.map((m, i) => ({ n: i + 1, text: `${m[2]} 완료` })) }))
    }, 2000)
    // 줄에 숫자가 없어 숫자 검사로는 걸러지지 않는다
    const lines = Array.from({ length: 120 }, (_, i) => `${String.fromCharCode(0xac00 + i * 28)} 구역을 점검하고 기록했다`)
    const r = await ai.run({ id: 'a', job: 'draft', parts: [{ title: '미분류', text: lines.join('\n'), section: 'done' }] })
    r.text.split('\n').filter((l) => l.startsWith('- ')).forEach((l, i) => expect(l.startsWith(`- ${lines[i]}`)).toBe(true))
    expect(r.kept).toBeGreaterThan(0)
  })
  it('보내지 않은 번호가 뒤에 붙은 것은 버리고 나머지를 쓴다', async () => {
    const { ai } = await make(answer([1, '도면을 받았습니다.'], [2, '견적을 받아야 합니다.'], [3, '더한 말']))
    expect((await ai.run({ id: 'a', job: 'draft', parts })).text).toContain('- 견적을 받아야 합니다.')
  })
})

describe('앞 기록의 일을 나중에 끝냄', () => {
  const week = async (content: string) => {
    const { ai, core } = await make(() => say(''))
    core.entries.create({ title: '지난 일', entryDate: '2026-03-02', content })
    return of(ai.draft('week', '2026-04-13')).map(([section, , lines]) => [section, lines])
  }
  it('기한이 지난 주이고 이 주에 끝낸 일은 끝낸 일이다', async () => {
    expect(await week('- [x] 밸브 주문 ✅ 2026-04-15 >2026-04-10\n')).toEqual([['done', ['밸브 주문']]])
  })
  it('이 주 뒤에 끝낸 일은 그때는 남은 일이었다', async () => {
    expect(await week('- [x] 밸브 주문 ✅ 2026-04-21 >2026-04-10\n- [x] 먼저 끝냄 ✅ 2026-04-01 >2026-04-10\n')).toEqual([['open', ['밸브 주문']]])
  })
  it('끝낸 날이 없으면 언제 끝냈는지 몰라 넣지 않는다', async () => {
    expect(await week('- [x] 밸브 주문 >2026-04-10\n')).toEqual([])
  })
})
