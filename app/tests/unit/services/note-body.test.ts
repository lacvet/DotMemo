import { describe, expect, it } from 'vitest'
import { bodyLines, gist, type BodyOptions, noteBody } from '../../../src/main/services/stats/note-body'
import { reportOf } from '../../../src/main/services/stats/report-of'
import { report } from '../../../src/main/services/stats/report'
import { openCore, PNG } from './helpers'

const F = '```'
const body = (md: string, o: Partial<BodyOptions> = {}): string[] => bodyLines(noteBody(md, { title: '점검', figures: 'all', ...o }))
const short = (md: string): string[] => bodyLines(gist(noteBody(md, { title: '점검', figures: 'all' })))

describe('기록의 본문을 보고서에 옮기기', () => {
  it('문단은 줄이 여럿이어도 한 항목이고, 빈 줄에서 나뉜다', () => {
    expect(body('첫 줄.\n둘째 줄.\n\n다른 문단.')).toEqual(['- 첫 줄.', '  둘째 줄.', '- 다른 문단.'])
  })
  it('소제목 아래에 묶고, 글이 없는 소제목과 기록의 이름은 뺀다', () => {
    expect(body('# 점검\n\n## 한 일\n글\n\n### 자세히\n- 하나\n  1. 둘\n\n## 빈 곳\n')).toEqual(['- **한 일**', '  - 글', '  - **자세히**', '    - 하나', '      1. 둘'])
  })
  it('표, 코드, 구성도, 수식은 적은 그대로 둔다', () => {
    const table = ['| 가 | 나 |', '|---|---|', '| 1 | 2 |']
    const code = [`${F}js`, 'const a = 1 #색', '', '- b', F]
    const chart = [`${F}mermaid`, 'flowchart LR', '  A --> B', F]
    const math = ['$$', 'x^2', '$$']
    for (const x of [table, code, chart, math]) expect(body(`앞\n\n${x.join('\n')}\n\n뒤`)).toEqual(['- 앞', '', ...x, '', '- 뒤'])
  })
  it('HTML은 조각내지 않는다. 빈 줄이 든 것도 닫는 태그까지 한 덩어리다', () => {
    const box = ['<div style="background:#eee">', '<p>하나</p>', '', '<p>둘</p>', '</div>']
    expect(body(['앞', '', ...box, '', '뒤'].join('\n'))).toEqual(['- 앞', '', ...box, '', '- 뒤'])
    const fold = ['<details><summary>자세히</summary>', '', '안쪽 글', '', '</details>']
    expect(body(fold.join('\n'))).toEqual(['', ...fold, ''])
  })
  it('닫지 않은 코드와 스타일이 뒤의 글을 삼키지 않는다', () => {
    expect(body(`${F}js\nlet a`)).toEqual(['', `${F}js`, 'let a', F, ''])
    expect(body('<style>\n.a{color:red}').join('\n')).not.toMatch(/<style>(?![\s\S]*<\/style>)/)
  })
  it('그림은 어느 기록의 것인지 적는다. 찾지 못한 것은 그대로 둔다', () => {
    const files = { names: new Set(['그래프 (1).png']), ref: (d: string) => (d.startsWith('그래프') ? `기록1/${d}` : null) }
    expect(body('![압력](<그래프 (1).png>)\n\n![없음](x.png)', { files })).toEqual(['', '![압력](<기록1/그래프 (1).png>)', '', '![없음](x.png)', ''])
    expect(body('<img src="그래프.png">', { files })).toEqual(['', '<img src="기록1/그래프.png">', ''])
    expect(body('- 항목\n  ![압력](<그래프 (1).png>)', { files })).toEqual(['- 항목', '', '  ![압력](<기록1/그래프 (1).png>)', ''])
  })
  it('그림을 빼거나, AI로 보낼 때처럼 표만 남길 수 있다', () => {
    const md = `글 ![그림](a.png) 끝\n\n![그림](a.png)\n\n| 가 |\n|---|\n| 1 |\n\n${F}\n비밀\n${F}\n\n<div style="background:red">상자</div>`
    expect(body(md, { figures: 'none' })).toEqual(['- 글  끝'])
    expect(body(md, { figures: 'table' })).toEqual(['- 글  끝', '', '| 가 |', '|---|', '| 1 |', ''])
  })
  it('다른 자리에 나오는 할 일, 정한 것, 이슈, 주의 상자는 뺀다', () => {
    expect(body('- [ ] 할 일\n- 한 일\n\n## 정한 것\n- 바꾼다\n\n## 이슈\n늦는다.\n\n> [!warning] 조심\n> 뜨겁다')).toEqual(['- 한 일'])
  })
})

describe('결론이나 첫 문단만', () => {
  it('‘결론’이나 ‘요약’에 적은 글을 쓴다', () => {
    expect(short('## 배경\n긴 배경.\n\n## 결론\n8% 높다.\n부품을 바꾼다.\n\n## 다음\n끝')).toEqual(['- 8% 높다.', '  부품을 바꾼다.'])
    expect(short('Intro.\n\n## Summary\n- one\n  - detail\n- two')).toEqual(['- one', '- two'])
  })
  it('그런 제목이 없으면 첫 문단이나 첫 항목 셋이다', () => {
    expect(short('첫 문단.\n\n둘째 문단.')).toEqual(['- 첫 문단.'])
    expect(short('- 하나\n- 둘\n- 셋\n- 넷')).toEqual(['- 하나', '- 둘', '- 셋'])
  })
  it('긴 글은 문장이 끝나는 곳에서 자르고, 새로 짓지 않는다', () => {
    const one = `${'가나다라 '.repeat(20)}끝.`
    expect(short(`${one} ${one} ${one}`)).toEqual([`- ${one}`])
    const [cut] = short('가'.repeat(400))
    expect(cut).toBe(`- ${'가'.repeat(200)}…`)
  })
})

describe('보고서에 넣기', () => {
  it('월간도 고르면 적은 글을 넣고, 요약만 넣을 수 있다', async () => {
    const c = await openCore()
    c.entries.create({ title: '점검', entryDate: '2026-12-22', content: '배경 글.\n\n## 결론\n8% 높다.' })
    const month = (o = {}): string => report(c.db, 'monthly', '2026-12-01', o, '2026-12-23')
    expect(month()).not.toContain('8% 높다')
    expect(month({ notes: true })).toContain('- 점검\n  - 배경 글.\n  - **결론**\n    - 8% 높다.')
    expect(month({ notes: true, brief: true })).toContain('- 점검\n  - 8% 높다.')
    expect(month({ notes: true, brief: true })).not.toContain('배경 글')
  })
  it('문장으로 적은 이슈도 문단마다 하나로 나온다. 목록이 있으면 목록만이다', async () => {
    const c = await openCore()
    c.entries.create({ title: '미팅', entryDate: '2026-12-22', content: '## 이슈\n납기가 밀린다.\n한 달쯤이다.\n\n값도 오른다.' })
    c.entries.create({ title: '회의', entryDate: '2026-12-22', content: '## 이슈\n아래와 같다.\n- 소음' })
    const w = report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')
    expect(w).toContain('- 납기가 밀린다. 한 달쯤이다.')
    expect(w).toContain('- 값도 오른다.')
    expect(w).toContain('- 소음')
    expect(w).not.toContain('아래와 같다')
  })
  it('첨부의 자리를 바꾸고, AI로 보내는 글에는 그림과 코드를 넣지 않는다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '점검', entryDate: '2026-12-22', content: '' })
    const a = c.attachments.addBytes(e.id, PNG, '압력 그래프.png', 'image/png')
    const at = c.attachments.toRef(c.attachments.resolvePath('압력 그래프.png', e.id)!)
    expect(a).toBeTruthy()
    c.entries.update(e.id, { content: `글.\n\n![압력](<압력 그래프.png>)\n\n| 가 |\n|---|\n| 1 |\n\n${F}js\nlet a\n${F}` })
    expect(at).toContain(e.id)
    expect(reportOf({ dataDir: c.paths.dataDir, kind: 'weekly', anchor: '2026-12-23', options: { notes: true } })).toContain(`![압력](<${at}>)`)
    const ai = reportOf({ dataDir: c.paths.dataDir, kind: 'weekly', anchor: '2026-12-23', options: { notes: true, forAi: true } })
    expect(ai).toContain('| 가 |')
    expect(ai).not.toMatch(/!\[|let a/)
  })
  it('제목 없는 기록은 첫 줄이 이름이고, 다시 적지 않는다', async () => {
    const c = await openCore()
    c.entries.create({ title: '', entryDate: '2026-12-22', content: '전화함\n답을 기다린다\n\n- 자료 보냄' })
    expect(report(c.db, 'weekly', '2026-12-23', { notes: true }, '2026-12-23')).toContain('- 전화함\n  - 답을 기다린다\n  - 자료 보냄')
  })
})
