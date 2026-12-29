/** 목록: 거르기, 찾기, 차례, 화면에 보낼 것 */
import { describe, expect, it } from 'vitest'
import { cells, listClips } from '../../../../src/shared/clips/find'
import type { Clip } from '../../../../src/shared/tools/clips'

const NOON = new Date(2026, 11, 26, 12).getTime()
const DAY = 86_400_000
const clip = (id: string, more: Partial<Clip> = {}): Clip => ({ id, at: NOON, kind: 'text', text: id, ...more })
const hidden = [{ id: 'h', at: NOON - 1000, until: NOON + 60_000, text: 'Zebra!Pass74#' }]
const list = (clips: Clip[], q = '', kind: Parameters<typeof listClips>[2] = 'all', h = hidden) => listClips(clips, h, kind, { q, now: NOON })
const ids = (r: ReturnType<typeof list>): string[] => r.rows.map((x) => x.id)

describe('목록', () => {
  const clips = [
    clip('new', { at: NOON, text: 'Unit price 하반기 단가' }),
    clip('old', { at: NOON - DAY, text: '어제 적은 메모' }),
    clip('link', { at: NOON - 2000, kind: 'link', text: 'https://intra.example/a' }),
    clip('pin', { at: NOON - 3 * DAY, pinned: true, name: '계좌 안내', text: '입금 계좌' })
  ]
  it('고정한 것이 앞이고, 나머지는 새것부터다. 숨긴 것은 시각의 자리에 낀다', () => {
    expect(ids(list(clips))).toEqual(['pin', 'new', 'h', 'link', 'old'])
    expect(list(clips).total).toBe(5)
  })
  it('숨긴 것의 글은 보내지 않고 길이와 지우는 때만 보낸다', () => {
    const row = list(clips).rows.find((r) => r.id === 'h')!
    expect(row).toEqual({ id: 'h', at: NOON - 1000, kind: 'hidden', head: '', length: 13, until: NOON + 60_000 })
    expect(JSON.stringify(list(clips))).not.toContain('Zebra')
  })
  it('시간이 지난 숨긴 것은 없다', () => {
    expect(ids(list(clips, '', 'all', [{ ...hidden[0]!, until: NOON }]))).not.toContain('h')
  })
  it('글과 이름으로 찾는다. 큰 글자와 작은 글자를 가리지 않고, 숨긴 글은 찾지 않는다', () => {
    expect(ids(list(clips, 'unit PRICE'))).toEqual(['new'])
    expect(ids(list(clips, '계좌 안내'))).toEqual(['pin'])
    expect(ids(list(clips, 'zebra'))).toEqual([])
    expect(list(clips, 'zebra').total).toBe(5)
  })
  it('어제, 오늘, 날짜를 적으면 그날 것이다. 고정한 것도 복사한 날로 찾는다', () => {
    expect(ids(list(clips, '어제'))).toEqual(['old'])
    expect(ids(list(clips, ' 오늘 '))).toEqual(['new', 'link'])
    expect(ids(list(clips, '2026-12-23'))).toEqual(['pin'])
    expect(ids(list(clips, '12월 23일'))).toEqual(['pin'])
  })
  it('종류로 거른다. 거르면 숨긴 것은 빠진다', () => {
    expect(ids(list(clips, '', 'link'))).toEqual(['link'])
    expect(ids(list(clips, '', 'pin'))).toEqual(['pin'])
    expect(ids(list(clips, '', 'text'))).toEqual(['pin', 'new', 'old'])
    expect(ids(list(clips, '', 'image'))).toEqual([])
  })
  it('긴 글은 앞부분만 보낸다. 표는 크기, 그림은 크기를 보낸다', () => {
    const long = clip('long', { text: 'ㄱ'.repeat(5000) })
    const table = clip('table', { at: NOON - 1, kind: 'table', text: '품명\t수량\n"두 줄\n칸"\t3\n' })
    const image = clip('image', { at: NOON - 2, kind: 'image', text: '', picture: { width: 1280, height: 720, bytes: 10, hash: 'x' }, masked: true })
    const [a, b, c] = list([long, table, image], '', 'all', []).rows
    expect([a!.head.length, a!.length]).toEqual([200, 5000])
    expect(b!.table).toEqual({ rows: 2, cols: 2 })
    expect([c!.picture, c!.masked, 'hash' in c!]).toEqual([{ width: 1280, height: 720 }, true, false])
  })
  it('300개, 각 2천 자를 한 글자 칠 때 16ms 안에 찾는다', () => {
    const many = Array.from({ length: 300 }, (_, i) => clip(String(i), { at: NOON - i, text: `메모 ${i} ${'abcdefghij'.repeat(200)}` }))
    list(many, 'zz', 'all', [])
    const from = performance.now()
    for (const q of ['메', '메모', '메모 2', '메모 29', '메모 299']) list(many, q, 'all', [])
    expect((performance.now() - from) / 5).toBeLessThan(16)
  })
})

describe('표의 칸', () => {
  it('탭과 줄로 나누고, 따옴표로 감싼 칸의 줄바꿈과 따옴표를 푼다', () => {
    expect(cells('a\tb\n1\t2\n')).toEqual([['a', 'b'], ['1', '2']])
    expect(cells('a\r\n"x\ny"\t"he said ""hi"""\r\n')).toEqual([['a'], ['x\ny', 'he said "hi"']])
    expect(cells('5" pipe\t"unclosed')).toEqual([['5" pipe', '"unclosed']])
  })
})
