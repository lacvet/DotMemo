// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { moveReminder } from '../../../src/renderer/src/features/views/model/dates'
import { extOf, kindOf, toneOf } from '../../../src/renderer/src/features/views/model/files'
import { neighbors, visibleGraph } from '../../../src/renderer/src/features/views/graph'
import { heatCell, heatLevel, heatWeeks, highlights, niceTicks, recentWeeks, topWithRest, trimMonths } from '../../../src/renderer/src/features/views/model/stats'
import { parseDateInput } from '../../../src/renderer/src/lib/date-input'
import { previewOf } from '../../../src/renderer/src/features/views/parts'
import { addDays, localDate } from '../../../src/shared/text'

// 화면 모듈은 불러올 때 브리지의 platform을 읽는다
vi.hoisted(() => { (globalThis as unknown as { snotion: unknown }).snotion = { platform: 'darwin', on: () => () => {} } })

describe('통계 계산', () => {
  it('활동 단계는 구버전 경계와 같다', () => expect([0, 1, 2, 3, 4, 6, 7, 40].map(heatLevel)).toEqual([0, 1, 2, 2, 3, 3, 4, 4]))
  it('일요일부터 7칸씩 나누고 범위 밖은 비운다', () => {
    const daily = Array.from({ length: 20 }, (_, i) => ({ date: addDays('2026-12-03', i) }))
    const w = heatWeeks(daily)
    expect(w).toHaveLength(4)
    expect(w[0]!.days.map((d) => d?.date ?? null)).toEqual([null, null, null, null, '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(w.at(-1)!.days.at(-1)).toBeNull()
    expect(w.flatMap((x) => x.days).filter(Boolean)).toHaveLength(20)
    expect(heatWeeks([])).toEqual([])
  })
  it('달 이름은 달마다 한 번만 붙는다', () => {
    const daily = Array.from({ length: 371 }, (_, i) => ({ date: addDays('2025-12-17', i) }))
    const names = heatWeeks(daily).flatMap((w) => w.month ?? [])
    expect(new Set(names).size).toBe(names.length)
    expect(names[0]).toBe('2026-01')
  })
  it('눈금은 0에서 시작해 최댓값을 덮는다', () => {
    for (const max of [0, 1, 3, 7, 99, 16141, 1234567]) {
      const t = niceTicks(max)
      expect(t[0]).toBe(0)
      expect(t.at(-1)!).toBeGreaterThanOrEqual(max)
      expect(t.length).toBeLessThanOrEqual(6)
      expect(t.every(Number.isInteger)).toBe(true)
    }
  })
  it('많은 항목은 나머지로 묶고 합계를 지킨다', () => {
    const list = Array.from({ length: 12 }, (_, i) => ({ v: i }))
    const r = topWithRest(list, 5, (x) => x.v)
    expect(r.top.map((x) => x.v)).toEqual([11, 10, 9, 8])
    expect(r.top.reduce((s, x) => s + x.v, 0) + r.rest).toBe(66)
    expect(r.restCount).toBe(7)
    expect(topWithRest(list.slice(0, 4), 5, (x) => x.v)).toMatchObject({ rest: 0, restCount: 0 })
  })
})

describe('그래프', () => {
  const node = (id: string) => ({ id, title: id, icon: null, projectId: null, degree: 0 })
  const data = { nodes: ['a', 'b', 'c'].map(node), edges: [{ source: 'a', target: 'b' }] }
  it('연결 없는 기록은 켰을 때만 나온다', () => {
    expect(visibleGraph(data, false).nodes.map((n) => n.id)).toEqual(['a', 'b'])
    expect(visibleGraph(data, true).nodes).toHaveLength(3)
  })
  it('이웃은 양방향이다', () => expect([...neighbors(data.edges).get('b')!]).toEqual(['a']))
})

describe('입력과 표시', () => {
  it('여러 날짜 표기를 받고 없는 날짜는 거른다', () => {
    const y = localDate().slice(0, 4)
    expect(parseDateInput('2026.12.25')).toBe('2026-12-25')
    expect(parseDateInput('20261225')).toBe('2026-12-25')
    expect(parseDateInput('3/7')).toBe(`${y}-03-07`)
    expect(parseDateInput('2026-02-30')).toBeNull()
    expect(parseDateInput('내일', '2026-12-31')).toBe('2027-01-01')
    expect(parseDateInput('언젠가')).toBeNull()
  })
  it('미리보기에서 제목 반복을 뺀다', () => {
    expect(previewOf({ title: '회의', preview: '회의 · 결정 사항' })).toBe('결정 사항')
    expect(previewOf({ title: '', preview: '본문' })).toBe('본문')
  })
  it('알림은 시각을 지키고 날짜만 옮긴다', () => {
    const at = new Date(2026, 11, 22, 9, 30)
    const d = new Date(moveReminder(at.toISOString(), '2026-12-25'))
    expect([localDate(d), d.getHours(), d.getMinutes()]).toEqual(['2026-12-25', 9, 30])
  })
  it('파일 종류는 확장자로도 알아낸다', () => {
    expect(kindOf({ mimeType: 'image/png', fileName: 'a.png', isImage: true })).toBe('image')
    expect(['견적.v2.XLSX', '메모', '.gitignore', 'a.', '한글 문서.hwpx', '사진.한글'].map(extOf)).toEqual(['XLSX', '', '', '', 'HWPX', '한글'])
    const tone = (fileName: string): string => toneOf({ mimeType: '', fileName, isImage: false })
    expect([tone('a.xlsx'), tone('a.pdf'), tone('a.docx'), tone('a.zip')]).toEqual(['var(--success)', 'var(--danger)', 'var(--info)', 'var(--text-2)'])
    expect(kindOf({ mimeType: '', fileName: 'a.xlsx', isImage: false })).not.toBe(kindOf({ mimeType: '', fileName: 'a.zip', isImage: false }))
  })
})

describe('통계 화면의 폭과 빈 곳', () => {
  const year = Array.from({ length: 371 }, (_, i) => ({ date: addDays('2025-12-20', i), entries: 0 }))
  const from = (date: string) => year.map((d) => ({ ...d, entries: d.date >= date ? 1 : 0 }))
  it('쓴 지 얼마 안 됐으면 넉 달만, 오래 썼으면 한 해를 그린다. 첫 주는 온전하다', () => {
    expect(year.at(-1)!.date).toBe('2026-12-25')
    expect(recentWeeks(from('2026-12-01')).weeks).toBe(18)
    expect(recentWeeks(from('2026-08-01')).weeks).toBe(27)
    expect(recentWeeks(from('2026-01-05')).weeks).toBe(53)
    expect(recentWeeks(year).weeks).toBe(53)
    const { list, weeks } = recentWeeks(from('2026-12-01'))
    expect(heatWeeks(list)).toHaveLength(weeks)
    expect(heatWeeks(list)[0]!.days.every(Boolean)).toBe(true)
  })
  it('칸은 폭을 채우되 너무 크거나 작지 않다', () => {
    expect([heatCell(1024, 53), heatCell(600, 53), heatCell(1024, 18)]).toEqual([18.8, 14, 22])
    expect(24 + 53 * heatCell(1024, 53)).toBeLessThanOrEqual(1024)
  })
  it('기록한 날, 가장 많이 쓴 날, 가장 많은 요일을 적는다. 하나로 정할 수 없는 요일은 뺀다', () => {
    const daily = [{ date: '2026-12-20', entries: 3 }, { date: '2026-12-21', entries: 0 }, { date: '2026-12-22', entries: 3 }]
    expect(highlights(daily, [0, 1, 4, 0, 0, 0, 0])).toEqual({ days: 2, best: { date: '2026-12-22', entries: 3 }, weekday: 2 })
    expect(highlights([], [2, 2, 0, 0, 0, 0, 0])).toEqual({ days: 0, best: null, weekday: null })
  })
  it('처음 쓴 달보다 앞의 빈 달은 빼되 여섯 달은 둔다', () => {
    const m = (...v: number[]) => v.map((value) => ({ value }))
    expect(trimMonths(m(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 1))).toHaveLength(6)
    expect(trimMonths(m(0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 3, 1))).toHaveLength(9)
    expect(trimMonths(m(1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toHaveLength(12)
    expect(trimMonths(m(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0))).toHaveLength(6)
  })
})
