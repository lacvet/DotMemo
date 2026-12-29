/** 다른 앱의 표시로 적은 날짜를 보고서에서 읽는 말로 바꾼다. 화면, 복사, Word가 같은 글을 쓴다 */
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { ZipReader } from '../../../src/main/services/data/zip'
import { toCopy } from '../../../src/main/services/export/copy'
import { DocxBuilder } from '../../../src/main/services/export/docx'
import { render } from '../../../src/main/services/export/markdown'
import { SAVED_REPORT } from '../../../src/shared/review'
import { report } from '../../../src/main/services/stats/report'
import { openCore, put, tempDir } from './helpers'

const part = (md: string, title: string): string[] => (md.split(`\n## ${title}\n`)[1] ?? '없음').split('\n## ')[0]!.split('\n').filter(Boolean)

it('📅·⏳·🛫 날짜를 괄호 안의 말로 옮기고, 기록의 본문은 그대로 둔다', async () => {
  const c = await openCore()
  const p = c.projects.create({ name: '행사' })
  const body = [
    '- [ ] 초안 쓰기 📅 2026-12-25', '- [ ] 검토 부탁 @박_과장 ⏳ 2026-12-26 📅 2026-12-29 >2026-12-28', '- [x] 장소 예약 📅 2026-12-22 ✅ 2026-12-22', '- [ ] 📅 2026-12-30',
    '', '## 이슈', '- 납기가 빠듯하다 📅 2026-12-31'
  ].join('\n')
  const e = c.entries.create({ title: '준비', entryDate: '2026-12-21', projectId: p.id, content: body })
  const md = report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')
  expect(part(md, '진행 중')).toEqual(['- 초안 쓰기 (행사, 마감 12월 25일(금))', '- 검토 부탁 (행사, 박 과장, 기한 12월 28일(월), 예정 12월 26일(토), 마감 12월 29일(화))', '- 📅 2026-12-30 (행사)'])
  expect(part(md, '차주 계획')).toEqual(['- 검토 부탁 (행사, 박 과장, 12월 28일(월), 예정 12월 26일(토), 마감 12월 29일(화))'])
  expect(part(md, '금주 실적')).toEqual(['### 행사', '- 장소 예약'])
  expect(part(md, '이슈')).toEqual(['- 납기가 빠듯하다 (행사, 마감 12월 31일(목))'])
  expect(c.entries.get(e.id)!.content).toBe(body)
  const month = report(c.db, 'monthly', '2026-12-01', {}, '2026-12-23')
  expect(part(month, '할 일')).toContain('- 남음: 검토 부탁 (박 과장, 기한 12월 28일(월), 예정 12월 26일(토), 마감 12월 29일(화))')

  const ctx = { image: () => null, wiki: () => undefined, block: () => null } as unknown as Parameters<typeof render>[1]
  const { text, html } = toCopy(await render(md, ctx))
  const file = put(join(tempDir(), 'a.docx'), await new DocxBuilder(async () => null).build([{ id: 'x', title: '보고서', date: '2026-12-23', body: await render(md, ctx) }], '보고서'))
  const zip = await ZipReader.open(file)
  const word = (await zip.read(zip.entries.find((x) => x.name === 'word/document.xml')!)).toString('utf8').replace(/<[^>]+>/g, '')
  zip.close()
  for (const out of [text, html, word]) {
    expect(out).toContain('초안 쓰기 (행사, 마감 12월 25일(금))')
    expect(out).not.toContain('📅 2026-12-25')
  }
})

it('주차를 주면 주간 보고서의 제목 끝에 적고, 주지 않으면 글이 그대로다', async () => {
  const c = await openCore()
  expect(report(c.db, 'weekly', '2026-12-23', {}, '2026-12-23')).toMatch(/^# 주간 보고서 -- 2026-12-21 ~ 2026-12-27\n/)
  const md = report(c.db, 'weekly', '2026-12-23', { week: 52 }, '2026-12-23')
  expect(md).toMatch(/^# 주간 보고서 -- 2026-12-21 ~ 2026-12-27 \(52주차\)\n/)
  // 저장해 둔 보고서로 알아보는 것은 그대로다
  expect(SAVED_REPORT.test(md)).toBe(true)
  expect(report(c.db, 'monthly', '2026-12-01', { week: 52 }, '2026-12-23')).not.toContain('52주차')
})
it('템플릿의 {{주차}}는 정한 기준을 따른다. 처음 값은 지금까지와 같은 ISO다', async () => {
  const c = await openCore()
  const t = c.templates.save({ name: '주차', content: '{{주차}} {{월주차}}' })
  const monday = new Date(2027, 0, 4, 9)
  expect(c.templates.render(t.id, null, monday)).toBe('1주차 1월 2주차')
  expect(c.templates.render(t.id, null, new Date(2026, 3, 5))).toBe('14주차 4월 1주차')
  c.settings.setMany({ v5_week_basis: 'jan1' })
  expect(c.templates.render(t.id, null, monday)).toBe('2주차 1월 2주차')
  c.settings.setMany({ v5_week_basis: 'company', v5_week_firsts: '2026-01-12' })
  expect(c.templates.render(t.id, null, new Date(2026, 11, 23))).toBe('50주차 12월 4주차')
})
