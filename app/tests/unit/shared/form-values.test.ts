/** 빈칸에 들어갈 글 고르기. 본보기 양식의 이름이 다섯 언어의 회의록, 보고서와 맞는지도 본다 */
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { allTexts } from '../../../build/texts'
import { formInfo, openForm } from '../../../src/main/services/office/form/open'
import { sampleForm } from '../../../src/main/services/office/form/sample'
import { baseOf, headKey } from '../../../src/shared/form/names'
import type { FormBlank } from '../../../src/shared/form/types'
import { type FormSource, formSources, formValues } from '../../../src/shared/form/values'
import { setTexts, tr } from '../../../src/shared/i18n'
import { type Lang, LANGS } from '../../../src/shared/i18n/langs'
import { MEETING_BODY } from '../../../src/shared/meeting'
import { put, tempDir } from '../services/helpers'

const texts = allTexts()
const speak = (lang: Lang): void => setTexts(lang, lang === 'ko' ? {} : Object.fromEntries(Object.entries(texts).map(([k, row]) => [k, row[lang]!])))
afterEach(() => speak('ko'))

const NOW = new Date(2026, 11, 24, 10, 30)
const entry = (content: string, o: Partial<FormSource> = {}): FormSource =>
  ({ kind: 'entry', title: '단가 회의', content, date: '2026-12-23', startTime: '14:00', endTime: '15:30', author: '김가온', now: NOW, ...o })
const blank = (name: string, o: Partial<FormBlank> = {}): FormBlank => ({ name, count: 1, plain: false, ...o })
const values = (source: FormSource, ...names: string[]): ReturnType<typeof formValues> => formValues(source, names.map((n) => {
  const at = n.lastIndexOf('.')
  return at > 0 ? blank(n, { list: n.slice(0, at), field: 'text' }) : blank(n)
}))
const text = (t: string): object => ({ value: { text: t } })
const md = (m: string): object => ({ value: { markdown: m } })

describe('앱이 아는 이름', () => {
  it('제목, 날짜, 시간, 작성자, 주차', () => {
    const v = values(entry(''), '제목', '날짜', '날짜_한글', '요일', '연도', '월', '일', '시간', '시작', '끝', '기간', '작성자', '사용자', '오늘', '월주차', '이번주', '주차')
    expect(Object.values(v).map((x) => (x.value as { text: string }).text)).toEqual(
      ['단가 회의', '2026-12-23', '2026년 12월 23일', '수요일', '2026', '12', '23', '14:00~15:30', '14:00', '15:30', '2026-12-23', '김가온', '김가온', '2026-12-24', '12월 4주차', '2026-12-21 ~ 2026-12-27', '52주차'])
    expect(values(entry('', { week: 7 }), '주차')['주차']).toMatchObject(text('7주차'))
    expect(v['제목']).toMatchObject({ from: 'base', base: 'title', name: '제목' })
  })
  it('다른 언어의 이름도 알아보고, 그 언어의 화면에서는 그 언어로 채운다', () => {
    expect(values(entry(''), 'TITLE')['TITLE']).toMatchObject(text('단가 회의'))
    expect([baseOf('タイトル'), baseOf('正文'), baseOf('Người viết'), baseOf('회의명')]).toEqual(['title', 'body', 'author', null])
    speak('en')
    const v = values(entry(''), 'Weekday', '요일')
    expect(v['Weekday']).toMatchObject(text('Wednesday'))
    expect(v['요일']).toMatchObject(text('수요일'))
  })
  it('값이 없으면 다음 차례로 간다', () => {
    const v = values(entry('시간: 오후 두 시\n', { startTime: null, endTime: null }), '시간', '프로젝트', '태그', '상태', '본문')
    expect(v['시간']).toMatchObject({ from: 'line', ...text('오후 두 시') })
    expect([v['프로젝트']!.from, v['태그']!.from, v['상태']!.from]).toEqual(['none', 'none', 'none'])
    expect(v['본문']).toMatchObject(md('시간: 오후 두 시'))
    expect(values(entry('## 논의\n\n- \n'), '본문')['본문']!.from).toBe('none')
  })
})

describe('속성, 이름: 값 줄, 머리글', () => {
  const content = '**참석자:** 김가온, 이나래\n- 장소： 2층 회의실\n문서: [[단가표]] 참고\n14: 00\n\n## 1. 논의\n\n- 단가\n- \n\n### 세부\n\n- 볼트\n\n## 결정 사항:\n\n합친다\n\n```md\n## 논의\n코드 속: 값\n```\n\n## 고객사\n\n머리글의 글\n\n## 논의\n\n더\n'
  it('줄은 첫 머리글 앞에서만 찾고, 머리글은 번호와 부호를 빼고 견주며, 같은 것은 이어 붙인다', () => {
    const v = values(entry(content, { props: [{ name: '고객사', value: '가온상사' }] }), '참석자', '장소', '문서', '14', '논의', '결정사항', '고객사', '코드 속', '세부')
    expect(v['참석자']).toMatchObject({ from: 'line', name: '참석자', ...text('김가온, 이나래') })
    expect(v['장소']).toMatchObject(text('2층 회의실'))
    expect(v['문서']).toMatchObject(md('[[단가표]] 참고'))
    expect(v['14']!.from).toBe('none')
    expect(v['논의']).toMatchObject({ from: 'head', name: '논의', ...md('- 단가\n\n### 세부\n\n- 볼트\n\n더') })
    expect(v['결정사항']).toMatchObject(md('합친다\n\n```md\n## 논의\n코드 속: 값\n```'))
    expect(v['고객사']).toMatchObject({ from: 'prop', ...text('가온상사') })
    expect(v['코드 속']!.from).toBe('none')
    expect(v['세부']).toMatchObject(md('- 볼트'))
    expect([headKey('가. 결정 사항'), headKey('(2) 결정-사항'), headKey('2.1 결정 사항')]).toEqual(['결정사항', '결정사항', '결정사항'])
  })
  it('목록은 할 일의 맡긴 사람, 시간, 기한, 완료를 나눈다. 빈 줄은 세지 않는다', () => {
    const todo = '## 할 일\n\n- [ ] 견적 **비교** @김_대리 14:00-15:00 (매주 금) >2026-12-25\n- [x] 포장 시험 ✅ 2026-12-20\n  - [ ] 결과 적기\n- [ ] \n1. 번호 줄 >2026-12-30\n그냥 글\n'
    expect(values(entry(todo), '할 일.내용')['할 일.내용']).toEqual({ from: 'head', name: '할 일', rows: [
      { text: '견적 비교', person: '김 대리', time: '14:00~15:00', due: '2026-12-25', done: '' },
      { text: '포장 시험', person: '', time: '', due: '', done: '✓' },
      { text: '결과 적기', person: '', time: '', due: '', done: '' },
      { text: '번호 줄' }
    ] })
    expect(values(entry('## 할 일\n\n- [ ] \n'), '할 일.내용')['할 일.내용']).toEqual({ from: 'none', name: '할 일', rows: [] })
  })
  it('정해 둔 것이 있으면 그것을 쓰고, 이번 기록에 없으면 처음처럼 고른다', () => {
    const s = entry(content)
    const pick = (p: Parameters<typeof formValues>[2], name = '회의명') => formValues(s, [blank(name)], p)[name]!
    expect(pick({})).toEqual({ from: 'none' })
    expect(pick({ 회의명: { name: '제목' } })).toMatchObject({ from: 'base', base: 'title' })
    expect(pick({ 회의명: { name: '참석자' } })).toMatchObject({ from: 'line' })
    expect(pick({ 회의명: { head: '고객사' } })).toMatchObject({ from: 'head', ...md('머리글의 글') })
    expect(pick({ 회의명: { text: '품질팀' } })).toEqual({ from: 'typed', value: { text: '품질팀' } })
    expect(pick({ 논의: { head: '없음' } }, '논의')).toMatchObject({ from: 'head', name: '논의' })
    expect(formSources(s).filter((x) => x.from !== 'base').map((x) => `${x.from}:${x.name}`)).toEqual(
      ['line:참석자', 'line:장소', 'line:문서', 'head:논의', 'head:세부', 'head:결정 사항:', 'head:고객사'])
  })
})

describe.each(LANGS.map((l) => l.id))('%s 화면의 본보기 양식', (lang) => {
  const names = async (kind: 'meeting' | 'weekly'): Promise<FormBlank[]> => {
    const file = put(join(tempDir(), 'a.docx'), await sampleForm(kind))
    return formInfo(file, await openForm(file)).blanks
  }
  it('새 회의의 본문을 모두 채운다. 참석자가 비었으면 그 칸만 빈다', async () => {
    speak(lang)
    const body = tr(MEETING_BODY).replace(/^(.*)\n/, '$1 A, B\n').replaceAll('- \n', '- 하나\n').replace('- [ ] \n', '- [ ] 일 @c >2026-12-30\n')
    const blanks = await names('meeting')
    const got = formValues(entry(body), blanks)
    expect(blanks.filter((b) => got[b.name]!.from === 'none').map((b) => b.name)).toEqual([])
    expect(got[blanks[2]!.name]).toMatchObject(text('A, B'))
    const fresh = formValues(entry(tr(MEETING_BODY)), blanks)
    expect(blanks.filter((b) => fresh[b.name]!.from === 'none').length).toBe(blanks.length - 2)
  })
  it('주간 보고서를 모두 채운다', async () => {
    speak(lang)
    const report = `# T\n\n## ${tr('금주 실적')}\n\n### P\n- a\n\n## ${tr('차주 계획')}\n\n- b\n\n## ${tr('이슈')}\n\n- c\n`
    const s = entry(report, { kind: 'report', title: 'T', date: '2026-12-21', to: '2026-12-27', startTime: null, endTime: null })
    const blanks = await names('weekly')
    const got = formValues(s, blanks)
    expect(blanks.map((b) => `${b.name}:${got[b.name]!.from}`)).toEqual(['base', 'base', 'head', 'head', 'head'].map((f, i) => `${blanks[i]!.name}:${f}`))
    expect(got[blanks[0]!.name]).toMatchObject(text('2026-12-21 ~ 2026-12-27'))
    expect(got[blanks[2]!.name]).toMatchObject(md('### P\n- a'))
    expect(values(s, tr('본문'), tr('날짜'))[tr('날짜')]).toMatchObject(text('2026-12-21'))
    // 제목 줄은 머리글로 세지 않는다
    expect(formSources(s).filter((x) => x.from === 'head').map((x) => x.name)).not.toContain('T')
  })
})
