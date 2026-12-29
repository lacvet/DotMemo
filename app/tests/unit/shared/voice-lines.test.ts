/** 본문이 바뀔 때 녹음의 시각이 제 줄을 따라가는지. 알 수 없으면 비워야 한다 */
import { describe, expect, it } from 'vitest'
import { bare } from '../../../src/shared/line-pairs'
import { digest, follow, hashOf, linesOf, settle, Texts, type VoiceMark } from '../../../src/shared/voice-lines'

const mark = (content: string, line: number, at = (line + 1) * 1000, kind: VoiceMark['kind'] = 'line'): VoiceMark => ({ at, kind, line, hash: new Texts(linesOf(content)).own(line) })
/** 빈 줄을 뺀 모든 줄에 시각을 붙이고 바꾼 뒤, 시각마다 간 줄 */
function go(before: string[], after: string[], only?: number[]): (number | null)[] {
  const text = before.join('\n')
  const marks = before.flatMap((l, i) => (bare(l) && (!only || only.includes(i)) ? [mark(text, i)] : []))
  return follow(marks, text, after.join('\n')).map((m) => m.line)
}

describe('글에서 뗄 것', () => {
  it('들여쓰기, 목록, 체크 상자, 제목의 표시는 뗀다', () => {
    for (const s of ['가격 확인', '- 가격 확인', '  * 가격 확인  ', '- [ ] 가격 확인', '- [x] 가격 확인', '3. 가격 확인', '## 가격 확인', '> - 가격 확인'])
      expect(bare(s)).toBe('가격 확인')
    expect(bare('-10% 할인')).toBe('-10% 할인')
    expect(bare('#태그')).toBe('#태그')
    for (const s of ['', '  ', '- ', '- [ ]', '>']) expect(hashOf(s)).toBeNull()
  })
  it('표시만 수백만 번 이어진 줄도 읽는다', () => {
    const long = '- '.repeat(5_000_000)
    expect(bare(`${long}끝`).endsWith('- 끝')).toBe(true)
    expect(go(['가', '나'], ['가', long, '나'])).toEqual([0, 2])
    const digits = (n: string): string => n.repeat(100_000)
    expect(go([digits('1'), '가격', digits('2')], [digits('3'), digits('4')])).toEqual([null, null, null])
  })
  it('줄인 수는 53비트 안의 정수다', () => {
    const all = new Set(Array.from({ length: 20_000 }, (_, i) => digest(`${i}번째 줄`)))
    expect(all.size).toBe(20_000)
    for (const n of all) expect(Number.isSafeInteger(n) && n >= 0).toBe(true)
  })
})

describe('줄을 고친 때', () => {
  const doc = ['# 주간 회의', '', '- 가격 협상은 다음 주', '- 일정 확인', '- 담당자 정하기']
  it('글을 고쳐도 남고, 조합하던 글자가 이어져도 남는다', () => {
    expect(go(doc, doc.with(3, '- 일정 다시 확인하기'))).toEqual([0, 2, 3, 4])
    expect(go(['- ㄱ', '- 확인'], ['- 가격 협상은 다음 주', '- 확인'])).toEqual([0, 1])
    expect(go(doc, doc.with(3, '- [x] 일정 확인'))).toEqual([0, 2, 3, 4])
  })
  it('위에 줄을 더하거나 지우면 따라 움직인다', () => {
    expect(go(doc, ['새 줄', ...doc])).toEqual([1, 3, 4, 5])
    expect(go(doc, doc.toSpliced(1, 1))).toEqual([0, 1, 2, 3])
  })
  it('줄을 옮기면 같은 글을 따라간다', () => {
    expect(go(doc, [doc[4]!, ...doc.slice(0, 4)])).toEqual([1, 3, 4, 0])
    // 들여쓰기가 바뀌며 옮겨도
    expect(go(doc, [doc[0]!, '', `  ${doc[4]}`, doc[2]!, doc[3]!])).toEqual([0, 3, 4, 2])
  })
  it('둘로 나누면 앞줄에 남는다', () => {
    expect(go(doc, doc.toSpliced(2, 1, '- 가격 협상은', '- 다음 주'))).toEqual([0, 2, 4, 5])
    // 줄 머리에서 나누면 글이 내려간다
    expect(go(doc, doc.toSpliced(2, 0, '- '))).toEqual([0, 3, 4, 5])
  })
  it('둘을 합치면 이른 시각이 남고, 다른 하나는 점이 된다', () => {
    const next = follow([mark(doc.join('\n'), 2, 9000), mark(doc.join('\n'), 3, 12_000)], doc.join('\n'), doc.toSpliced(2, 2, '- 가격 협상은 다음 주일정 확인').join('\n'))
    expect(next.map((m) => m.line)).toEqual([2, null])
    // 뒤의 줄에만 시각이 있었으면 그것이 남는다
    expect(go(doc, doc.toSpliced(2, 2, '- 가격 협상은 다음 주일정 확인'), [3])).toEqual([2])
  })
  it('지우면 점이 되고, 실행 취소하면 돌아온다', () => {
    const [a, b] = [doc.join('\n'), doc.toSpliced(3, 1).join('\n')]
    const gone = follow([mark(a, 2), mark(a, 3), mark(a, 4)], a, b)
    expect(gone.map((m) => m.line)).toEqual([2, null, 3])
    expect(follow(gone, b, a).map((m) => m.line)).toEqual([2, 3, 4])
  })
  it('여러 줄에서 한 낱말을 모두 바꿔도 제 줄에 남는다', () => {
    const list = Array.from({ length: 40 }, (_, i) => `- 3월 ${i + 1}일 점검 완료`)
    expect(go(list, list.map((l) => l.replace('점검', '검사')))).toEqual(list.map((_, i) => i))
    const same = ['- 확인', '- 확인', '- 네', '- 확인']
    expect(go(same, same.map((l) => l.replace('확인', '확정')))).toEqual([0, 1, 2, 3])
  })
  it('줄바꿈 글자가 달라져도, 빈 본문이 되어도 된다', () => {
    const a = doc.join('\n')
    expect(follow([mark(a, 2)], a, doc.join('\r\n')).map((m) => m.line)).toEqual([2])
    expect(follow([mark(a, 2)], a, '').map((m) => m.line)).toEqual([null])
  })
  it('깃발은 한 줄에 여럿 있을 수 있다', () => {
    const a = '하나\n둘'
    const marks = [mark(a, 0, 1000, 'flag'), mark(a, 0, 2000), mark(a, 0, 3000, 'flag')]
    expect(follow(marks, a, '하나둘').map((m) => m.line)).toEqual([0, 0, 0])
  })
})

describe('되풀이되는 줄', () => {
  it('같은 두 줄 가운데 하나를 지우면 어느 쪽도 짐작하지 않는다', () => {
    expect(go(['가', '- 확인', '- 확인', '나'], ['가', '- 확인', '나'])).toEqual([0, null, null, 2])
    expect(go(['가', '- 확인', '- 네', '- 확인', '- 네', '나'], ['가', '- 확인', '- 네', '나'])).toEqual([0, null, null, null, null, 3])
  })
  it('떨어져 있는 것을 지우면 남은 것은 그대로다', () => {
    expect(go(['- 확인', '가격', '- 확인', '일정'], ['- 확인', '가격', '일정'])).toEqual([0, 1, null, 2])
  })
  it('지운 글이 둘 이상이었으면 나중에 같은 글이 나타나도 붙이지 않는다', () => {
    const a = '- 확인\n가격\n- 확인'
    const b = '가격\n- 확인'
    const gone = follow([mark(a, 0)], a, b)
    expect(gone[0]).toMatchObject({ line: null, hash: null })
    expect(follow(gone, b, '- 확인\n가격\n- 확인')[0]!.line).toBeNull()
  })
  it('지운 글이 다시 나타나도, 같은 줄이 이미 있거나 시각이 있으면 붙이지 않는다', () => {
    const [a, b] = ['가격\n- 확인\n일정', '가격\n일정']
    const gone = follow([mark(a, 1)], a, b)
    expect(gone[0]!.line).toBeNull()
    expect(follow(gone, b, '- 확인\n가격\n- 확인\n일정')[0]!.line).toBeNull()
    expect(follow(gone, b, a)[0]!.line).toBe(1)
    // 이미 있던 줄이 글을 고쳐 같은 글이 된 것은 새 줄이 아니다
    const c = '가격\n일정\n- 확인하'
    expect(follow(follow(gone, b, c), c, '가격\n일정\n- 확인')[0]!.line).toBeNull()
  })
  it('빈 줄에는 붙이지 않는다', () => {
    expect(follow([{ at: 1, kind: 'line', line: null, hash: null }], '가', '가\n\n')[0]!.line).toBeNull()
    const gone = follow([mark('가\n나', 1)], '가\n나', '가\n- ')
    expect(gone[0]).toMatchObject({ line: null, hash: hashOf('나') })
  })
})

describe('한 번에 여러 곳을 고친 때', () => {
  it('비슷한 줄이 둘이면 어느 쪽인지 짐작하지 않는다', () => {
    expect(go(['예산 2안 검토'], ['예산 1안 검토', '예산 2안 다시 검토함'])).toEqual([null])
    expect(go(['- 네'], ['- 네 알겠습니다 다음에 봅시다', '- 네 그럼'])).toEqual([null])
    expect(go(['1차 점검', '2차 점검', '3차 점검'], ['2차 점검 완료', '3차 점검 완료', '4차 점검 완료'])).toEqual([null, null, null])
    expect(go(['예산 1안', '예산 2안'], ['예산 2안 통과', '예산 1안 보류'])).toEqual([null, null])
  })
  it('같은 차례의 줄이 가장 비슷하면 그대로 남는다', () => {
    expect(go(['1차 점검', '2차 점검', '3차 점검'], ['1차 점검 완료', '2차 점검 완료', '3차 점검 완료'])).toEqual([0, 1, 2])
    expect(go(['가격 협상', '일정 확인'], ['가격 협상 끝', '새로 적은 일', '일정 확인함'])).toEqual([0, 2])
  })
  it('같은 묶음이 아주 커도 한 줄씩 밀린 것은 짝짓지 않는다', () => {
    const list = (from: number, tail: string): string[] => Array.from({ length: 3000 }, (_, i) => `- ${i + from}번 설비 점검과 담당자 확인${tail}`)
    expect(new Set(go(list(1, ''), list(2, ' 완료')))).toEqual(new Set([null]))
    expect(go(list(1, ''), list(1, ' 완료'))).toEqual(Array.from({ length: 3000 }, (_, i) => i))
  })
})

describe('여러 녹음', () => {
  it('한 줄에 하나인 것은 녹음마다 따로 센다', () => {
    const a = '가격\n일정'
    const marks = [{ ...mark(a, 0, 1000), voice: '가' }, { ...mark(a, 0, 2000), voice: '나' }, { ...mark(a, 1, 3000), voice: '가' }]
    expect(follow(marks, a, `새 줄\n${a}`).map((m) => m.line)).toEqual([1, 1, 2])
    expect(follow(marks, a, '가격일정').map((m) => m.line)).toEqual([0, 0, null])
  })
})

describe('앞 본문을 모를 때', () => {
  it('되풀이되던 줄은 하나만 남아도 붙이지 않는다', () => {
    const a = '- 확인\n- 가격\n- 확인\n- 끝'
    expect(settle([mark(a, 0), mark(a, 1), mark(a, 2)], '- 가격\n- 확인\n- 끝').map((m) => m.line)).toEqual([null, 0, null])
    // 되풀이되던 것이 하나만 남은 뒤에 저장했으면 그때부터는 하나뿐인 글이다
    const b = '가격\n- 확인\n- 확인 끝'
    const kept = follow([mark('가격\n- 확인\n- 확인', 1)], '가격\n- 확인\n- 확인', b)
    expect(kept[0]).toMatchObject({ line: 1, hash: hashOf('확인') })
  })
  it('하나뿐인 같은 글에만 붙이고, 줄 번호가 맞아도 되풀이되는 글이면 비운다', () => {
    const a = '가격 협상\n- 확인\n일정'
    const marks = [mark(a, 0), mark(a, 1), mark(a, 2)]
    expect(settle(marks, '새 줄\n일정\n- 확인\n- 확인\n- [ ] 가격 협상').map((m) => m.line)).toEqual([4, null, 1])
    expect(settle(marks, a)).toEqual(marks)
  })
})

// ── 무작위 고치기 ──
/** 고정한 씨앗의 무작위 값 */
function dice(seed: number): (n: number) => number {
  let s = seed
  return (n) => (s = (s * 48271) % 2147483647) % n
}
interface Line { ids: number[]; text: string }
const OFTEN = ['- 확인', '- 네', '확인', '네', '- 알겠습니다', '- [ ] 확인', '- [x] 확인', '', '', '- ', '- 네 확인', '  - 확인']
const WORDS = ['가격', '협상', '일정', '점검', '확인', '담당', '다음 주', '이번 달', '보고서', '검토', '네', '설비']

/** batch: 저장 한 번에 고치는 가짓수. 둘이 넘으면 합치기, 나누기, 모두 바꾸기, 되돌리기는 뺀다 */
function play(seed: number, steps: number, dup: number, batch = 1): { wrong: string[]; kept: number; all: number } {
  const roll = dice(seed)
  const pick = <T>(l: readonly T[]): T => l[roll(l.length)]!
  let ids = 0
  const fresh = (): Line => ({ ids: [++ids], text: roll(100) < dup ? pick(OFTEN) : `- ${pick(WORDS)} ${pick(WORDS)} ${roll(60)}` })
  let doc: Line[] = Array.from({ length: 12 + roll(20) }, fresh)
  /** 되돌리면 합쳐질 줄. 나눈 줄을 되돌리는 것은 두 줄을 합치는 것과 같다 */
  const past: { doc: Line[]; split: number | null }[] = []
  let cutAt: number | null = null
  let marks: VoiceMark[] = []
  const text = (d: Line[]): string => d.map((l) => l.text).join('\n')
  const out = { wrong: [] as string[], kept: 0, all: 0 }
  const range = (): [number, number] => { const at = roll(doc.length); return [at, Math.min(doc.length - at, 1 + roll(3))] }
  const ops: Record<string, () => Line[]> = {
    edit: () => {
      const at = roll(doc.length)
      const t = doc[at]!.text
      const cut = roll(t.length + 1)
      const next = pick([`${t}${pick(WORDS)}`, t.slice(0, cut), `${t.slice(0, cut)}${pick(WORDS)}${t.slice(cut)}`, pick(OFTEN), t.replace(/^- (?:\[.\] )?/, pick(['- [ ] ', '- [x] ', '  - ', ''])), `${pick(WORDS)}${t.slice(cut)}`])
      return doc.with(at, { ids: doc[at]!.ids, text: next })
    },
    add: () => doc.toSpliced(roll(doc.length + 1), 0, ...Array.from({ length: 1 + roll(3) }, fresh)),
    drop: () => (doc.length > 6 ? doc.toSpliced(...range()) : doc),
    move: () => {
      const [at, n] = range()
      const rest = doc.toSpliced(at, n)
      return rest.toSpliced(roll(rest.length + 1), 0, ...doc.slice(at, at + n))
    },
    split: () => {
      const at = roll(doc.length)
      const { ids: own, text: t } = doc[at]!
      const from = t.length - bare(t).length
      const want = from + roll(t.length - from + 1)
      // 글 속에 남은 체크 상자의 가운데는 자르지 않는다
      const cut = /\[[ xX]?$/.test(t.slice(0, want)) ? t.length : want
      cutAt = at
      // 앞에 글이 없으면 글이 든 쪽이 제 줄이다
      const head = !/[\p{L}\p{N}]/u.test(bare(t.slice(0, cut))) && !!bare(t.slice(cut))
      return doc.toSpliced(at, 1, { ids: head ? [++ids] : own, text: t.slice(0, cut) }, { ids: head ? own : [++ids], text: `- ${t.slice(cut)}` })
    },
    join: () => {
      if (doc.length < 6) return doc
      const at = roll(doc.length - 1)
      return doc.toSpliced(at, 2, { ids: [...doc[at]!.ids, ...doc[at + 1]!.ids], text: doc[at]!.text + bare(doc[at + 1]!.text) })
    },
    all: () => { const [x, y] = [pick(WORDS), pick(WORDS)]; return doc.map((l) => ({ ...l, text: l.text.replaceAll(x, y) })) },
    undo: () => {
      const { doc: was, split } = past.pop() ?? { doc, split: null }
      return split === null ? was : was.with(split, { ...was[split]!, ids: [...was[split]!.ids, ...doc[split]!.ids, ...doc[split + 1]!.ids] })
    }
  }
  for (let n = 0; n < steps; n++) {
    // 시각이 없는 줄에 새 시각을 붙인다
    const at = roll(doc.length)
    if (bare(doc[at]!.text) && !marks.some((m) => m.line === at)) marks.push(mark(text(doc), at, (n + 1) * 1000))
    if (marks.length > 40) marks = marks.slice(10)
    const before = doc
    cutAt = null
    let name = ''
    for (let k = 0; k < batch; k++) {
      name = pick(batch > 1 ? ['edit', 'add', 'drop', 'move'] : Object.keys(ops))
      doc = ops[name]!()
    }
    // 똑같은 이웃 줄끼리 자리를 바꾸면 본문이 그대로다. 저장할 것도 없다
    if (text(doc) === text(before)) doc = before
    if (name !== 'undo') past.push({ doc: before, split: cutAt })
    if (past.length > 4) past.shift()
    const was = marks
    marks = follow(marks, text(before), text(doc))
    const say = (m: VoiceMark, why: string): void => void out.wrong.push(`${seed}/${n} ${name} ${m.at} ${why}\n${text(before)}\n=>\n${text(doc)}`)
    const taken = new Set<number>()
    const own = new Texts(doc.map((l) => l.text))
    marks.forEach((m, i) => {
      const old = was[i]!
      const mine = old.line === null ? [] : before[old.line]!.ids
      if (m.line !== null) {
        const now = doc[m.line]
        if (!now) say(m, '없는 줄')
        else if (m.hash !== own.own(m.line)) say(m, '글이 다름')
        if (taken.has(m.line)) say(m, '한 줄에 둘')
        taken.add(m.line)
        if (old.line === null) {
          // 다시 붙은 것. 본문에 하나뿐인 글이어야 한다
          if (!bare(now!.text) || doc.filter((l) => bare(l.text) === bare(now!.text)).length !== 1) say(m, '되풀이되는 글에 다시 붙음')
        } else if (!now!.ids.some((x) => mine.includes(x))) say(m, `제 줄이 아님 ${old.line}→${m.line} [${before[old.line]!.text}] → [${now!.text}] 제줄 [${doc.filter((l) => l.ids.some((x) => mine.includes(x))).map((l) => l.text).join('|') || '지움'}]`)
      }
      if (doc.some((l) => l.ids.some((x) => mine.includes(x)) && bare(l.text))) {
        out.all++
        if (m.line !== null) out.kept++
      }
    })
  }
  return out
}

const MORE = Number(process.env['SNOTION_LINES'] ?? 1)
describe('무작위로 고치기', () => {
  it('보통의 본문에서 1만 번 고쳐도 엉뚱한 줄에 붙지 않고, 거의 다 남는다', () => {
    const runs = Array.from({ length: 100 * MORE }, (_, i) => play(1000 + i * 7919, 100, 15))
    expect(runs.flatMap((r) => r.wrong).slice(0, 3).join('\n\n')).toBe('')
    const sum = (f: (r: (typeof runs)[number]) => number): number => runs.reduce((n, r) => n + f(r), 0)
    if (MORE > 1) console.log(sum((r) => r.kept), sum((r) => r.all))
    expect(sum((r) => r.kept) / sum((r) => r.all)).toBeGreaterThan(0.97)
  })
  it.each([[15, 2, 0.002], [15, 8, 0.02], [60, 2, 0.002], [60, 8, 0.02]])('되풀이 %i/100인 본문을 저장 한 번에 %i가지 고쳐도 엉뚱한 줄에 붙는 것이 드물다', (dup, batch, most) => {
    const runs = Array.from({ length: 100 * MORE }, (_, i) => play(9000 + i * 7919, 50, dup, batch))
    const sum = (f: (r: (typeof runs)[number]) => number): number => runs.reduce((n, r) => n + f(r), 0)
    if (MORE > 1) console.log(dup, batch, sum((r) => r.wrong.length), sum((r) => r.kept), sum((r) => r.all))
    // 글만 봐서는 알 수 없는 때가 남는다. 줄을 지우고 똑같은 글을 다른 데에 새로 썼으면 옮긴 것과 같다
    expect(sum((r) => r.wrong.length) / sum((r) => r.kept)).toBeLessThan(most)
  })
  it('되풀이되는 줄이 많은 본문에서 2만 번 고쳐도 엉뚱한 줄에 붙지 않는다', () => {
    const runs = Array.from({ length: 200 * MORE }, (_, i) => play(5000 + i * 104729, 100, 75))
    expect(runs.flatMap((r) => r.wrong).slice(0, 3).join('\n\n')).toBe('')
    const sum = (f: (r: (typeof runs)[number]) => number): number => runs.reduce((n, r) => n + f(r), 0)
    if (MORE > 1) console.log(sum((r) => r.kept), sum((r) => r.all))
    expect(sum((r) => r.kept) / sum((r) => r.all)).toBeGreaterThan(0.85)
  })
})
