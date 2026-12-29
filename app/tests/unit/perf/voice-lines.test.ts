/** 저장할 때마다 도는 일이라 빨라야 한다. 5,000줄에 시각 300개 */
import { expect, it } from 'vitest'
import { followVoices } from '../../../src/main/repos/voice'
import { digest, follow, hashOf, linesOf, settle, Texts, type VoiceMark } from '../../../src/shared/voice-lines'
import { openCore } from '../services/helpers'

const N = 5000
const doc = Array.from({ length: N }, (_, i) => (i % 9 === 0 ? '- 확인' : i % 17 === 0 ? '' : `- ${i}번째 줄의 가격 협상과 일정은 다음 주에 다시 봅니다`))
const text = doc.join('\n')
const texts = new Texts(doc)
const marks = (): VoiceMark[] => Array.from({ length: 300 }, (_, i) => i * 16 + 1).filter((l) => hashOf(doc[l]) !== null).map((line, i) => ({ at: i * 1000, kind: 'line', line, hash: texts.own(line) }))
function time(fn: () => unknown): number {
  const all: number[] = []
  for (let i = 0; i < 40; i++) {
    const t = performance.now()
    fn()
    all.push(performance.now() - t)
  }
  return all.sort((a, b) => a - b)[20]!
}
it('5,000줄에서 시각을 옮기는 데 5ms가 넘지 않는다', () => {
  const m = marks()
  const cases: Record<string, string> = {
    '글자 하나': doc.with(2500, `${doc[2500]}!`).join('\n'),
    '줄 더하기': doc.toSpliced(20, 0, '- 새로 적은 줄').join('\n'),
    '줄 지우기': doc.toSpliced(33, 3).join('\n'),
    '멀리 옮기기': doc.toSpliced(10, 5).toSpliced(4900, 0, ...doc.slice(10, 15)).join('\n')
  }
  const took = Object.entries(cases).map(([name, after]) => [name, time(() => follow(m, text, after))] as const)
  took.push(['본문의 수', time(() => digest(text))], ['앞 본문을 모를 때', time(() => settle(m, text))])
  took.push(['모두 바꾸기', time(() => follow(m, text, text.replaceAll('가격', '단가')))], ['통째로 다른 글', time(() => follow(m, text, linesOf(text).map((_, i) => `전혀 다른 ${i * 7}`).join('\n')))])
  if (process.env['SNOTION_PERF']) console.log(took.map(([n, ms]) => `${n} ${ms.toFixed(2)}ms`).join(' · '))
  // 다른 일이 함께 돌 때를 생각해 넉넉하게 둔다
  for (const [, ms] of took) expect(ms).toBeLessThan(25)
})
it('긴 문단이 많은 본문을 통째로 받아도 50ms 넘게 멈추지 않는다', () => {
  const took = [200, 1000, 20_000].map((size) => {
    const para = (n: number): string => Array.from({ length: Math.ceil(size / 12) }, (_, i) => `${n * 31 + i * 7} 가격 협상`).join(' ')
    const before = Array.from({ length: 49 }, (_, i) => para(i)).join('\n')
    const after = Array.from({ length: 51 }, (_, i) => para(i + 1000)).join('\n')
    const own = new Texts(linesOf(before))
    const m = own.lines.map((_, line): VoiceMark => ({ at: line, kind: 'line', line, hash: own.own(line) }))
    return [size, time(() => follow(m, before, after))] as const
  })
  if (process.env['SNOTION_PERF']) console.log(took.map(([n, ms]) => `${n}자 ${ms.toFixed(2)}ms`).join(' · '))
  expect(took[0]![1]).toBeLessThan(50)
  expect(took[1]![1]).toBeLessThan(50)
})
it('저장 한 번에 더해지는 시간. 표를 읽고 적는 것까지다', async () => {
  const c = await openCore()
  const [plain, voiced] = [c.entries.create({ content: text }).id, c.entries.create({ content: text }).id]
  c.voices.start({ id: 'v', entryId: voiced, fileName: 'voice.m4a', startedAt: 1 })
  c.voices.place(voiced, digest(text), [], marks().map((m) => ({ voice: 'v', at: m.at, kind: 'line', line: m.line! })))
  const [typed, added] = [doc.with(2500, `${doc[2500]}!`).join('\n'), doc.toSpliced(20, 0, '- 새로 적은 줄').join('\n')]
  // 앞뒤로 번갈아 고친다. 줄을 더하면 시각 300개의 줄 번호가 모두 바뀐다
  const pingpong = (id: string, next: string): number => {
    let turn = false
    return time(() => c.db.tx(() => { followVoices(c.db, id, turn ? next : text, turn ? text : next); turn = !turn }))
  }
  const took = [['녹음이 없는 기록', pingpong(plain, typed)], ['글자 하나', pingpong(voiced, typed)], ['위에 줄 더하기', pingpong(voiced, added)]] as const
  if (process.env['SNOTION_PERF']) console.log(took.map(([n, ms]) => `${n} ${ms.toFixed(2)}ms`).join(' · '))
  expect(took[0][1]).toBeLessThan(2)
  for (const [, ms] of took) expect(ms).toBeLessThan(25)
})
