/** 회의록 쓰기: 받아쓴 글을 붙여 보내고, 근거 시각을 검사해 '정한 것'과 '할 일'에 모이는 모양으로 만든다 */
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { allTexts } from '../../../../build/texts'
import { Ai } from '../../../../src/main/services/ai'
import { mergeMinutes, minutesBundles, readMinutes, writeMinutes } from '../../../../src/main/services/ai/minutes'
import { tokens } from '../../../../src/main/services/ai/prompts'
import { decisionsOf } from '../../../../src/main/services/stats/decisions'
import type { AiPart } from '../../../../src/shared/ai'
import { mergeRules } from '../../../../src/shared/company'
import { setTexts } from '../../../../src/shared/i18n'
import { OTHER_LANGS } from '../../../../src/shared/i18n/langs'
import { scanTasks } from '../../../../src/shared/task-scan'
import { taskParts } from '../../../../src/shared/task-time'
import { type Line, writeTranscript } from '../../../../src/shared/tools/transcript'
import { openCore, tempDir } from '../helpers'
import { fakeServer, type Reply, say } from './server'

const servers: { close(): Promise<unknown> }[] = []
afterEach(async () => { for (const s of servers.splice(0)) await s.close() })

async function make(reply: Reply, room = 32768) {
  const s = await fakeServer(reply, [{ id: 'm', max_model_len: room }])
  servers.push(s)
  const core = await openCore()
  const ai = new Ai(core, {
    file: join(tempDir(), 'ai.json'), rules: () => mergeRules([], { on: false, hosts: [] }), told: () => {}, today: () => '2026-04-14',
    sealer: { available: async () => true, seal: async (t) => Buffer.from(t), open: async (b) => b.toString() }
  })
  await ai.save({ url: s.url, model: 'm', room, quick: true })
  const meeting = (content: string, tags: string[] = []) => core.entries.create({ title: '점검 회의', content, entryDate: '2026-04-13', tags })
  const record = (entryId: string, name: string, lines: Line[]) =>
    core.attachments.addBytes(entryId, Buffer.from(writeTranscript({ lines, gaps: [] })), name, 'text/vtt')
  const sent = () => s.seen.flatMap((q) => (q.body ? [q.body] : []))
  return { s, ai, core, meeting, record, sent }
}
const line = (sec: number, text: string): Line => ({ from: sec * 1000, to: sec * 1000 + 900, text })
const FIRST = 'voice_20260413_100000_0a1b2c3d.vtt'
const answer = (o: object) => () => say(JSON.stringify(o))
const notes: AiPart = { title: '점검 회의', text: '게이지 교체 논의\n', date: '2026-04-13' }
const said = (text: string): AiPart => ({ title: '점검 회의', text, date: '2026-04-13', said: true })

describe('받아쓴 글 읽기', () => {
  it('시각을 붙여 따로 주고, 녹음이 여럿이면 몇 번째인지 적는다', async () => {
    const { ai, meeting, record } = await make(() => say(''))
    const e = meeting('내가 적은 글')
    expect(ai.pick([e.id]).said).toBeUndefined()
    record(e.id, FIRST, [line(5, '시작합니다.'), line(3725, '끝냅니다.')])
    expect(ai.pick([e.id]).said).toEqual([{ entryId: e.id, title: '점검 회의', date: '2026-04-13', said: true, text: '[0:05] 시작합니다.\n[1:02:05] 끝냅니다.' }])
    record(e.id, 'voice_20260413_100000_0a1b2c3d (1).vtt', [line(5, '다른 컴퓨터가 받아쓴 것')])
    record(e.id, 'voice_20260413_140000_1a1b2c3d.vtt', [line(61, '오후 회의')])
    expect(ai.pick([e.id]).said![0]!.text).toBe('[1/0:05] 시작합니다.\n[1/1:02:05] 끝냅니다.\n[2/1:01] 오후 회의')
  })
  it('보내지 않기로 한 태그가 있으면 받아쓴 글도 주지 않는다', async () => {
    const { ai, core, meeting, record } = await make(() => say(''))
    core.settings.setMany({ v5_ai_skip_tags: '비공개' })
    const e = meeting('글', ['비공개/인사'])
    record(e.id, FIRST, [line(1, '사람을 평가합니다.')])
    expect(ai.pick([e.id])).toEqual({ parts: [], skipped: 1 })
  })
})

describe('회의록', () => {
  const reply = answer({
    discussion: [{ text: '압력 게이지의 오차', at: '[00:12]' }],
    decisions: [{ text: '게이지를 새것으로 바꾼다', at: '1:05' }, { text: '예산을 늘린다', at: '9:59' }],
    tasks: [
      { name: '- [ ] 견적 받기 >2026-04-01', owner: '한 대리', due: '2026-04-17', at: '2:00' },
      { name: '@누구 도면 확인', owner: '없는 사람', due: '다음 주', at: '' }
    ]
  })
  it('내 글과 받아쓴 글을 나눠 보내고, 없는 시각과 사람은 그대로 두지 않는다', async () => {
    const { ai, sent } = await make(reply)
    const heard = said('[0:12] 게이지 오차가 큽니다.\n[1:05] 새것으로 바꿉시다.\n[2:00] 한 대리가 견적을 금요일까지 받아 주세요.')
    const r = await ai.run({ id: 'a', job: 'minutes', parts: [notes, heard] })
    expect(r.text).toBe(`## 논의

- 압력 게이지의 오차 (0:12)

## 결정 사항

- 게이지를 새것으로 바꾼다 (1:05)
- 예산을 늘린다 (근거 확인 필요)

## 할 일

- [ ] 견적 받기 (2:00) @한_대리 >2026-04-17
- [ ] 누구 도면 확인 (근거 확인 필요)`)
    expect(r.unsure).toBe(2)
    // '정한 것'과 '할 일' 화면이 읽는다. 근거 시각이 일정 시각이 되지 않는다
    expect(decisionsOf(r.text).map((d) => d.text)).toEqual(['게이지를 새것으로 바꾼다 (1:05)', '예산을 늘린다 (근거 확인 필요)'])
    const tasks = scanTasks(r.text)
    expect(tasks.map((t) => t.due)).toEqual(['2026-04-17', null])
    expect(taskParts(tasks[0]!.text)).toMatchObject({ name: '견적 받기 (2:00)', person: '한_대리', start: null })
    const [body] = sent()
    expect(body!.messages[1]!.content).toContain('<note kind="mine" title="점검 회의" date="2026-04-13">\n게이지 교체 논의')
    expect(body!.messages[1]!.content).toContain('<note kind="transcript" title="점검 회의" date="2026-04-13">\n[0:12]')
    expect(body!.messages[0]!.content).toContain('only when the transcript actually says it')
    expect(body).toMatchObject({ response_format: { type: 'json_schema', json_schema: { name: 'minutes' } } })
  })
  it('내가 적은 글이 없어도 쓰고, 빈 갈래는 없음으로 둔다', async () => {
    const { ai, sent } = await make(answer({ discussion: [{ text: '일정', at: '0:12' }], decisions: [], tasks: [] }))
    const r = await ai.run({ id: 'a', job: 'minutes', parts: [{ ...notes, text: '' }, said('[0:12] 일정을 봅시다.')] })
    expect(r.text).toBe('## 논의\n\n- 일정 (0:12)\n\n## 결정 사항\n\n- 없음\n\n## 할 일\n\n- 없음')
    expect(decisionsOf(r.text)).toEqual([])
    expect(sent()[0]!.messages[1]!.content).not.toContain('kind="mine"')
  })
  it('읽지 못할 답과 받아쓴 글이 없는 부탁은 알린다', async () => {
    const { ai } = await make(() => say('회의록을 썼습니다'))
    await expect(ai.run({ id: 'a', job: 'minutes', parts: [notes, said('[0:01] 말')] })).rejects.toThrow('답을 읽지 못했습니다')
    await expect(ai.run({ id: 'b', job: 'minutes', parts: [notes] })).rejects.toThrow('보낼 글이 없습니다')
  })
})

describe('긴 회의', () => {
  const long = Array.from({ length: 200 }, (_, i) => `[${Math.floor(i / 2)}:${i % 2 ? '30' : '00'}] ${i}번째로 설비 상태를 이야기했습니다.`).join('\n')
  const part = (q: { body: { messages: { content: string }[] } | null }) => q.body!.messages[0]!.content.includes('partial minutes')
  const piece = (n: number) => ({ discussion: [{ text: `논의 ${n}`, at: `${n}:00` }], decisions: [{ text: '같은 결정', at: '0:30' }], tasks: [] })

  it('줄에서 나누고, 짧은 내 글은 조각마다 함께 보내고, 받은 것을 한 번 더 합친다', async () => {
    const { ai, sent } = await make((q, n) => say(JSON.stringify(part(q) ? { discussion: [{ text: '합친 논의', at: '1:00' }], decisions: [], tasks: [] } : piece(n))), 2600)
    const r = await ai.run({ id: 'a', job: 'minutes', parts: [notes, said(long)] })
    const users = sent().map((b) => b.messages[1]!.content)
    expect(users.length).toBeGreaterThan(2)
    expect(r.turns).toBe(users.length)
    for (const u of users.slice(0, -1)) expect(u).toContain('게이지 교체 논의')
    const lines = users.slice(0, -1).flatMap((u) => u.match(/^\[\d+:\d\d\].*$/gm) ?? [])
    expect(lines).toEqual(long.split('\n'))
    expect(Math.max(...users.map(tokens))).toBeLessThan(2000)
    expect(sent().at(-1)).toMatchObject({ response_format: { json_schema: { name: 'minutes' } } })
    expect(r.text).toContain('- 합친 논의 (1:00)')
    expect(r.text.match(/^- 같은 결정/gm)).toHaveLength(1)
  })
  it('합친 답이 끊기거나 읽지 못하면 조각의 답을 차례로 잇는다', async () => {
    for (const end of [() => say('{"discussion":[{"text":"반', 'length'), () => say('합쳤습니다')]) {
      const { ai, sent } = await make((q, n) => (part(q) ? end() : say(JSON.stringify(piece(n)))), 2600)
      const r = await ai.run({ id: 'a', job: 'minutes', parts: [notes, said(long)] })
      const pieces = sent().length - 1
      expect(r.text.match(/^- 논의 \d+/gm)).toHaveLength(pieces)
      expect(r.text.match(/같은 결정/g)).toHaveLength(1)
      expect(r.cut).toBe(false)
    }
  })
  it('내 글이 길면 받아쓴 글과 함께 나눈다', () => {
    const got = minutesBundles([{ ...notes, text: '긴 메모 '.repeat(400) }, said(long)], 900)
    const all = got.flat()
    expect(all.filter((p) => !p.said).map((p) => p.text).join('')).toBe('긴 메모 '.repeat(400))
    expect(all.filter((p) => p.said).map((p) => p.text).join('')).toBe(long)
  })
})

describe('답 읽기', () => {
  it('모양이 아니면 읽지 않고, 여러 녹음의 시각은 녹음까지 맞춰 본다', () => {
    expect(readMinutes({ titles: [] })).toBeNull()
    expect(readMinutes(null)).toBeNull()
    const m = readMinutes({ discussion: [{ text: '## 가 [2/0:05]', at: '2/0:05' }, { text: '나', at: '1/0:09' }, null, { text: '' }] })!
    expect(writeMinutes(m, [said('[1/0:05] 말\n[2/0:05] 말')])).toMatchObject({ text: expect.stringContaining('- 가 (2/0:05)\n- 나 (근거 확인 필요)'), unsure: 1 })
  })
})

describe('할 일 합치기', () => {
  it('이름이 같아도 담당이나 기한이 다르면 따로 둔다', () => {
    const one = { name: '점검 결과 보고', owner: '김 과장', due: '2026-04-17', at: '0:10' }
    const m = readMinutes({ tasks: [one, { ...one, owner: '박 대리', due: '2026-04-20', at: '0:20' }, { ...one, due: '2026-04-24', at: '0:20' }, { ...one, owner: '김_과장', at: '0:20' }] })!
    const r = writeMinutes(mergeMinutes([m]), [said('[0:10] 김 과장이 보고하세요.\n[0:20] 박 대리도 보고하세요.')])
    expect(scanTasks(r.text).map((t) => [taskParts(t.text).person, t.due])).toEqual([['김_과장', '2026-04-17'], ['박_대리', '2026-04-20'], ['김_과장', '2026-04-24']])
  })
})

describe('합친 답이 빠뜨린 것', () => {
  const long = Array.from({ length: 200 }, (_, i) => `[${Math.floor(i / 2)}:${i % 2 ? '30' : '00'}] ${i}번째로 설비 상태를 이야기했습니다.`).join('\n')
  const merging = (q: { body: { messages: { content: string }[] } | null }) => q.body!.messages[0]!.content.includes('partial minutes')
  const piece = (n: number) => ({ discussion: [{ text: `논의 ${n}`, at: `${n}:00` }], decisions: [{ text: `결정 ${n}`, at: `${n}:00` }], tasks: [{ name: `할 일 ${n}`, owner: null, due: null, at: `${n}:30` }] })
  const run = async (merged: object) => {
    const { ai, sent } = await make((q, n) => say(JSON.stringify(merging(q) ? merged : piece(n))), 2600)
    const r = await ai.run({ id: 'a', job: 'minutes', parts: [notes, said(long)] })
    return { r, pieces: sent().length - 1 }
  }
  it('결정이나 할 일이 빠지면 조각에서 뽑은 것을 모두 두고 알린다', async () => {
    for (const merged of [{ discussion: [{ text: '합친 논의', at: '1:00' }], decisions: [], tasks: [] }, { discussion: [{ text: '합친 논의', at: '1:00' }], decisions: [{ text: '결정 1', at: '1:00' }], tasks: [{ name: '할 일 1', owner: null, due: null, at: '1:30' }] }]) {
      const { r, pieces } = await run(merged)
      expect(pieces).toBeGreaterThan(1)
      expect(r.text).toContain('- 합친 논의 (1:00)')
      expect(r.text.match(/^- 결정 \d+/gm)).toHaveLength(pieces)
      expect(r.text.match(/^- \[ \] 할 일 \d+/gm)).toHaveLength(pieces)
      expect(r.restored).toBe(true)
    }
  })
  it('빠진 것이 없으면 알리지 않는다. 합친 답이 논의를 비우면 조각의 논의를 둔다', async () => {
    const all = Array.from({ length: 20 }, (_, i) => piece(i + 1))
    const { r, pieces } = await run({ discussion: [], decisions: all.flatMap((x) => x.decisions), tasks: all.flatMap((x) => x.tasks) })
    expect(r.text.match(/^- 논의 \d+/gm)).toHaveLength(pieces)
    expect(r.restored).toBeUndefined()
  })
})

describe('글에 든 시각과 #', () => {
  it('앱이 다는 근거 시각과 같은 것만 떼고, 말한 시각과 번호는 둔다', () => {
    const m = readMinutes({
      decisions: [{ text: '정기 점검 시작을 바꾼다 (9:30)', at: '0:10' }, { text: '#3 라인을 멈춘다', at: '0:10' }, { text: '- 다시 켠다 (00:10) [0:10]', at: '0:10' }, { text: '## 제목처럼 쓴 말', at: '0:10' }],
      tasks: [{ name: '#2 설비 확인 (14:00)', owner: null, due: null, at: '0:10' }]
    })!
    expect(writeMinutes(m, [said('[0:10] 말')]).text).toContain(`## 결정 사항

- 정기 점검 시작을 바꾼다 (9:30) (0:10)
- #3 라인을 멈춘다 (0:10)
- 다시 켠다 (0:10)
- 제목처럼 쓴 말 (0:10)

## 할 일

- [ ] #2 설비 확인 (14:00) (0:10)`)
  })
})

describe('담당 이름', () => {
  const of = (heard: string, owner: string) => writeMinutes(readMinutes({ tasks: [{ name: '재고 확인', owner, due: null, at: '0:10' }] })!, [said(`[0:10] ${heard}`)]).text.split('## 할 일\n\n')[1]!
  it.each([
    ['이 대리가 확인해 주세요.', '이 대리'], ['이대리님께서 봐 주세요.', '이 대리'], ['담당은 이 대리, 내일까지.', '이 대리'], ['김 과장한테 부탁합니다.', '김 과장님'],
    ['Ask Kim to check it.', 'Kim'], ['佐藤さんが確認してください。', '佐藤']
  ])('낱말로 적혀 있으면 담당이다: %s', (heard, owner) => expect(of(heard, owner)).toMatch(/ @\S+$/))
  it.each([['납품처는 이 대리점입니다.', '이 대리'], ['서이 대리 쪽 일입니다.', '이 대리'], ['Kimchi was served.', 'Kim'], ['佐藤商事に納品します。', '佐藤']])(
    '다른 말의 한 부분이면 담당으로 적지 않고 확인하라고 한다: %s', (heard, owner) => {
      const line = of(heard, owner)
      expect(line).toBe(`- [ ] 재고 확인 (0:10) (담당 확인 필요: ${owner})`)
      expect(taskParts(scanTasks(line)[0]!.text)).toMatchObject({ person: null, start: null, rule: null })
    })
  it('원문에 없는 이름은 적지 않는다', () => expect(of('확인해 주세요.', '박 부장')).toBe('- [ ] 재고 확인 (0:10)'))
})

describe('한국어가 아닌 화면의 회의록', () => {
  afterEach(() => setTexts('ko'))
  it.each(OTHER_LANGS)('%s 화면의 제목으로 써도 정한 것과 할 일에 모인다', (lang) => {
    setTexts(lang, Object.fromEntries(Object.entries(allTexts()).map(([k, v]) => [k, v[lang]!])))
    const { text } = writeMinutes(readMinutes({ discussion: [], decisions: [{ text: 'Replace the gauge', at: '' }], tasks: [{ name: 'Get a quote', owner: '', due: '2026-04-17', at: '' }] })!, [])
    expect(text).not.toMatch(/[가-힣]/)
    expect(decisionsOf(text).map((d) => d.text)).toEqual([expect.stringMatching(/^Replace the gauge/)])
    expect(scanTasks(text).map((t) => [t.text, t.done, t.due])).toEqual([[expect.stringContaining('Get a quote'), false, '2026-04-17']])
  })
})
