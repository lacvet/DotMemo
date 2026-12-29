import { describe, expect, it } from 'vitest'
import { PACKS } from '../../../build/texts/packs'
import { scanAll } from '../../../build/texts/scan'
import { OTHER_LANGS } from '../../../src/shared/i18n/langs'
import { parse, valuesOf } from '../../../src/shared/i18n/message'
import * as tables from '../../../src/shared/i18n/texts/all'
import type { TextTable } from '../../../src/shared/i18n/texts'

const scans = scanAll('src')
const used = new Set(scans.flatMap((s) => s.used.map((u) => u.key)))
const rows = Object.values(tables as Record<string, TextTable>).flatMap((t) => Object.entries(t))
/** 옮긴 글마다 이상한 것을 모은다 */
const each = (check: (key: string, text: string, lang: string) => string | false | undefined): string[] =>
  rows.flatMap(([key, row]) => OTHER_LANGS.flatMap((l) => { const bad = check(key, row[l] ?? '', l); return bad ? [`${l} ${bad}: ${key} → ${row[l]}`] : [] }))
/** 이름을 키로 쓰는 긴 글(기본 템플릿과 스니펫)은 원문이 키가 아니다 */
const isNamed = (key: string): boolean => key.startsWith('@')
const KOREAN = /[ㄱ-ㅎㅏ-ㅣ가-힣]/
/** 한글 이름의 값({을}, {요일})은 한국어에만 필요한 것이라 다른 언어에서 빠질 수 있다 */
const forAll = (names: string[]): string[] => names.filter((n) => !KOREAN.test(n))
/** 설명서와 변경 내역의 글. `…` 안은 그대로 치는 보기라 언어마다 다르고, 한국어로만 듣는 말은 한국어로 둔다 */
const help = new Set(scans.filter((s) => /settings\/(guide|whats-new)\.ts$/.test(s.file)).flatMap((s) => s.used.map((u) => u.key)))
const said = (key: string, text: string): string => (help.has(key) ? text.replace(/`[^`]*`/g, '``') : text)
const tags = (t: string): string => [...t.matchAll(/<(\/?\w+\/?)>/g)].map((m) => m[1]).sort().join()

describe('다섯 언어의 글', () => {
  it('화면에 쓰는 글마다 네 언어가 모두 있다', () => {
    const have = new Set(rows.map(([k]) => k))
    expect([...used].filter((k) => !have.has(k))).toEqual([])
    expect(each((_, t) => !t.trim() && '빈 글')).toEqual([])
  })
  it('쓰지 않는 글과 두 번 적은 글이 없다', () => {
    expect(rows.map(([k]) => k).filter((k) => !used.has(k))).toEqual([])
    expect(rows.map(([k]) => k).filter((k, i, all) => all.indexOf(k) !== i)).toEqual([])
  })
  it('끼워 넣는 값과 꾸밈이 언어마다 같다', () => {
    expect(each((key, text) => {
      if (isNamed(key)) return false
      if (help.has(key)) return false
      const [want, got] = [valuesOf(parse(key)), valuesOf(parse(text))]
      if (forAll(want).some((n) => !got.includes(n))) return '값이 빠짐'
      if (got.some((n) => !want.includes(n))) return '모르는 값'
      return tags(key) !== tags(text) && '꾸밈이 다름'
    })).toEqual([])
  })
  it('수에 따라 달라지는 글은 갈래를 모두 적는다', () => {
    expect(each((_, text, l) => {
      const kinds = [...text.matchAll(/\{\w+, plural, /g)]
      return kinds.length > 0 && (l !== 'en' || kinds.length !== [...text.matchAll(/\bone \{/g)].length || kinds.length !== [...text.matchAll(/\bother \{/g)].length) && '갈래'
    })).toEqual([])
  })
  it('다른 언어의 글에 한글이 없다', () => {
    expect(each((key, text) => KOREAN.test(said(key, text).replace(/\{[^{}]*\}/g, '')) && !key.includes('한국어') && '한글')).toEqual([])
  })
  it('설명서가 가리키는 명령과 키가 언어마다 같다', () => {
    const marks = (t: string): string => [...new Set(t.replace(/`[^`]*`/g, '').match(/\{\{\w+\}\}|\[\[[^\]]+\]\]/g))].sort().join(' ')
    expect(help.size).toBeGreaterThan(300)
    expect(each((key, text) => {
      if (!help.has(key)) return false
      if ((text.match(/`/g) ?? []).length % 2) return '닫지 않은 백틱'
      return marks(said(key, text)) !== marks(said(key, key)) && `표시 ${marks(key)}`
    })).toEqual([])
  })
  it('템플릿의 변수가 그대로 있다', () => {
    const names = (t: string): string => [...t.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join()
    const odd = rows.filter(([k]) => isNamed(k)).filter(([, r]) => new Set(OTHER_LANGS.map((l) => names(r[l]))).size > 1)
    expect(odd.map(([k]) => k)).toEqual([])
  })
})

describe('글을 읽는 자리', () => {
  it('언어를 알기 전에 읽지 않는다', () => {
    expect(scans.flatMap((s) => s.used.filter((u) => u.early).map((u) => `${s.file}:${u.line} ${u.key}`))).toEqual([])
  })
  it('memo로 감싼 화면도 언어가 바뀌면 다시 그린다', () => {
    expect(scans.flatMap((s) => s.deaf.map((n) => `${s.file}:${n}`))).toEqual([])
  })
  it('글을 쓰는 파일은 모두 어느 창의 묶음에 든다', () => {
    const lost = scans.filter((s) => s.used.length && !Object.values(PACKS).some((p: { from: readonly string[]; not?: readonly string[] }) => p.from.some((x) => s.file.startsWith(x)) && !p.not?.some((x) => s.file.startsWith(x))))
    expect(lost.map((s) => s.file)).toEqual([])
  })
})
