// 띄어쓰기가 달라도 찾기. 앞의 묶음은 5.10에서 만든 결과로, 느슨하게 찾게 된 뒤에도 그대로여야 한다
import { beforeEach, describe, expect, it } from 'vitest'
import type { Core } from '../../src/main/core'
import { previewReplace } from '../../src/main/repos/replace'
import { squeeze, written } from '../../src/shared/spacing'
import type { SearchQuery } from '../../src/shared/types'
import { openCore } from './services/helpers'

let c: Core
/** 뒤에 적은 것일수록 나중에 고친 기록이다 */
const NOTES: [id: string, title: string, content: string][] = [
  ['split-body', '3월 정리', '오전에 견적서 검토 회의를 했다.\n세금 계산서 발행일을 정했다.'],
  ['joined-body', '4월 정리', '견적서검토 결과를 보냈다.\n세금계산서 발행일은 그대로다.'],
  ['split-title', '견적서 검토', '첨부를 확인한다'],
  ['joined-title', '견적서검토', '첨부를 확인한다'],
  ['room', '좌석 배치', '회의실 예약과 회의 실적'],
  ['result', '분기 정리', '회의 실적만 적었다'],
  ['english', 'Release note', 'the notebook is on the desk. API 명세서'],
  ['two', '둘째 주', '가 시작했다. 가시 제거'],
  ['two-split', '셋째 주', '가 시작했다'],
  ['wrapped', '줄 바뀜', '견적서\n검토']
]
beforeEach(async () => {
  c = await openCore()
  c.db.run('DELETE FROM entries')
  NOTES.forEach(([id, title, content], i) => c.db.run('INSERT INTO entries (id, title, content, entry_date, updated_at) VALUES (?,?,?,?,?)', [id, title, content, '2026-03-01', `2026-03-01T00:00:${10 + i}.000Z`]))
})
const ids = (text: string, more: Partial<SearchQuery> = {}): string[] => c.search.query({ text, ...more }).map((h) => h.entryId)
const suggest = (q: string, n?: number): string[] => c.entries.suggest(q, n).map((e) => e.id)

describe('5.10과 같은 것', () => {
  it('따옴표, 뺄 낱말, 영문, 두 글자는 글자 그대로 찾는다', () => {
    expect(ids('"견적서검토"')).toEqual(['joined-title', 'joined-body'])
    expect(ids('"세금 계산서"')).toEqual(['split-body'])
    expect(ids('"회의 실"')).toEqual(['result', 'room'])
    expect(ids('제목:"견적서검토"')).toEqual(['joined-title'])
    expect(ids('정리 -견적서검토')).toEqual(['result', 'split-body'])
    expect(ids('정리 -"견적서 검토"')).toEqual(['result', 'joined-body'])
    expect(ids('note')).toEqual(['english'])
    expect(ids('thenotebook')).toEqual([])
    expect(ids('releasenote')).toEqual([])
    expect(ids('가시')).toEqual(['two'])
    expect(ids('둘째주')).not.toContain('two-split')
  })
  it('띄어서 찾으면 낱말이 모두 든 기록을 같은 순서로 찾는다', () => {
    expect(ids('견적서 검토')).toEqual(['split-title', 'joined-title', 'wrapped', 'split-body', 'joined-body'])
    expect(ids('계산서 발행일')).toEqual(['split-body', 'joined-body'])
  })
  it('[[제목]]이 가리키는 기록과 같은 이름 검사는 띄어쓰기까지 본다', () => {
    expect(c.entries.findByTitle('견적서 검토')?.id).toBe('split-title')
    expect(c.entries.findByTitle('견적서검토')?.id).toBe('joined-title')
    expect(c.entries.findByTitle('릴리스 노트')).toBeNull()
    expect(c.entries.findByTitle('좌석배치')).toBeNull()
    c.entries.update('room', { content: '[[견적서 검토]]와 [[좌석배치]], [[분기정리]]' })
    expect(c.links.forEntry('room').outgoing.map((l) => l.entryId)).toEqual(['split-title'])
    expect(c.links.forEntry('joined-title').backlinks).toEqual([])
    expect(c.links.forEntry('result').backlinks).toEqual([])
  })
  it('여러 기록에서 바꾸기는 띄어쓰기가 다른 글을 건드리지 않는다', async () => {
    const found = async (find: string): Promise<string[]> => (await previewReplace(c, { find, replace: 'X', matchCase: false, wholeWord: false, titles: true, projectId: null })).counts.map(([id]) => id).sort()
    expect(await found('견적서검토')).toEqual(['joined-body', 'joined-title'])
    expect(await found('견적서 검토')).toEqual(['split-body', 'split-title'])
    expect(await found('세금계산서')).toEqual(['joined-body'])
    expect(await found('좌석배치')).toEqual([])
  })
  it('글자 그대로 맞는 제목이 링크 후보의 앞에 같은 순서로 온다', () => {
    expect(suggest('정리')).toEqual(['result', 'joined-body', 'split-body'])
    expect(suggest('견적서검토')[0]).toBe('joined-title')
    expect(suggest('견적서 검토', 1)).toEqual(['split-title'])
    expect(suggest('releasenote')).toEqual([])
    expect(suggest('Release no')).toEqual(['english'])
    expect(suggest('바뀜')).toEqual(['wrapped'])
    expect(suggest('째주')).toEqual([])
  })
})

describe('띄어쓰기가 달라도 찾기', () => {
  const hit = (text: string, id: string, more: Partial<SearchQuery> = {}) => c.search.query({ text, ...more }).find((h) => h.entryId === id)!
  it('글자 그대로 맞는 것을 먼저, 띄어쓰기만 다른 것을 그 아래에 놓는다', () => {
    expect(ids('견적서검토')).toEqual(['joined-title', 'joined-body', 'split-title', 'split-body'])
    expect(c.search.query({ text: '견적서검토' }).map((h) => h.spaced)).toEqual([false, false, true, true])
    expect(ids('견적서검토', { limit: 1 })).toEqual(['joined-title'])
    expect(ids('세금계산서발행일')).toEqual(['joined-body', 'split-body'])
    expect(ids('회의실')).toEqual(['room', 'result'])
    expect(ids('제목:견적서검토')).toEqual(['joined-title', 'split-title'])
    expect(ids('본문:견적서검토', { textMode: 'content' })).toEqual(['joined-body', 'split-body'])
    expect(ids('견적서검토 세금')).toEqual(['joined-body', 'split-body'])
    expect(ids('api명세서')).toEqual(['english'])
  })
  it('줄이 바뀐 곳은 잇지 않는다', () => {
    expect(ids('견적서검토')).not.toContain('wrapped')
  })
  it('색을 칠하고 찾아갈 수 있게 실제로 적힌 글을 돌려준다', () => {
    expect(hit('견적서검토', 'split-body')).toMatchObject({ terms: ['견적서 검토'], titleTerms: ['견적서검토'], snippet: expect.stringContaining('견적서 검토 회의') })
    expect(hit('견적서검토', 'split-title')).toMatchObject({ terms: ['견적서 검토'], titleTerms: ['견적서 검토'] })
    expect(hit('세금계산서발행일', 'split-body').terms).toEqual(['세금 계산서 발행일'])
    expect(hit('세금계산서발행일', 'split-body').snippet).toContain('세금 계산서 발행일')
    expect(hit('견적서검토 회의', 'split-body').terms).toEqual(['견적서 검토', '회의'])
    // 글자 그대로 맞는 기록에서는 친 그대로다
    expect(hit('견적서검토', 'joined-body').terms).toEqual(['견적서검토'])
    c.entries.update('split-title', { content: '견적서검토를 마쳤다' })
    expect(hit('견적서검토', 'split-title')).toMatchObject({ spaced: false, terms: ['견적서검토'], titleTerms: ['견적서 검토'] })
  })
  it('최근 기록 1,000건이 띄어쓰기만 달라도 글자 그대로 맞는 오래된 기록과 제목이 맞는 기록이 남는다', () => {
    c.db.tx(() => {
      for (let i = 0; i < 1200; i++) c.db.run('INSERT INTO entries (id, title, content, entry_date, updated_at) VALUES (?,?,?,?,?)', [`n${i}`, `메모 ${i}`, '주간 회의에서 정한 것', '2026-03-01', `2026-03-02T00:00:00.${String(1000 + i)}Z`])
      for (const [id, title, content] of [['old', '메모', '주간회의에서 정한 것'], ['old-title', '주간 회의', '보고']]) c.db.run('INSERT INTO entries (id, title, content, entry_date, updated_at) VALUES (?,?,?,?,?)', [id!, title!, content!, '2020-01-01', '2020-01-01T00:00:00.000Z'])
    })
    expect(ids('주간회의').slice(0, 2)).toEqual(['old', 'old-title'])
  })
  it('프로젝트 이름은 글자 그대로 같은 것을 먼저 보고, 없을 때만 띄어쓰기를 무시한다', () => {
    const portal = c.projects.create({ name: '고객 포털' }).id
    c.entries.update('room', { projectId: portal })
    expect(ids('project:고객포털')).toEqual(['room'])
    expect(ids('프로젝트:고객포털 회의')).toEqual(['room'])
    expect(ids('project:"고객 포털"')).toEqual(['room'])
    expect(ids('project:"고객포털"')).toEqual([])
    expect(ids('project:고객')).toEqual([])
    c.entries.update('result', { projectId: c.projects.create({ name: '고객포털' }).id })
    expect(ids('project:고객포털')).toEqual(['result'])
  })
  it('링크 후보에도 띄어쓰기가 다른 제목이 아래에 나온다', () => {
    expect(suggest('견적서검토')).toEqual(['joined-title', 'split-title'])
    expect(suggest('견적서 검토')).toEqual(['split-title', 'joined-title'])
    expect(suggest('좌석배치')).toEqual(['room'])
    expect(suggest('분기정')).toEqual(['result'])
    expect(suggest('좌 석배')).toEqual(['room'])
  })
  it('적힌 모양을 찾는다', () => {
    expect(written('오늘 견적서  검토', '견적서검토')).toBe('견적서  검토')
    expect(written('API 명세서', 'api명세서')).toBe('API 명세서')
    expect(written('견적서\n검토', '견적서검토')).toBeNull()
    expect(written('가 시', '가시')).toBeNull()
    expect(written('비율(100 %)입니다', '(100%)입니다')).toBe('(100 %)입니다')
    expect(squeeze('release note')).toBeNull()
  })
})
