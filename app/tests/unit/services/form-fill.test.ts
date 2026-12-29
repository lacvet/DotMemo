/** 양식 채우기: 값 넣기, 남겨야 할 것, 열지 않는 양식 */
import { linkSync, readFileSync, statSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { writeZip } from '../../../src/main/services/data/zip'
import { fillForm } from '../../../src/main/services/office/form/fill'
import { formInfo, openForm } from '../../../src/main/services/office/form/open'
import { sampleForm } from '../../../src/main/services/office/form/sample'
import { sameFile } from '../../../src/main/services/forms'
import { FormRefused } from '../../../src/main/services/office/guard'
import { filled, host, makeForm, p, paragraphs, r, tbl, tc, tr } from './form-helpers'
import { put, tempDir } from './helpers'

const text = (value: string): { text: string } => ({ text: value })
const md = (value: string): { markdown: string } => ({ markdown: value })

describe('양식 채우기', () => {
  it('넣은 글 속의 {{ }}와 번호표 글자는 다시 읽지 않는다', async () => {
    const form = await makeForm({ body: p(r('{{제목}}')) + p(r('{{날짜}}')) + p(r('앞 {{본문}} 뒤')) })
    const all = await filled(form, { values: { 제목: text('{{날짜}} \ue000b2\ue001 <&>'), 날짜: text('2026-12-24'), 본문: md('**{{제목}}**') } })
    expect(paragraphs(all['word/document.xml']!)).toEqual(['{{날짜}} b2 <&>', '2026-12-24', '앞 {{제목}} 뒤'])
  })
  it('머리글, 바닥글, 콘텐츠 컨트롤을 채우고 빈칸의 글꼴을 남긴다. .dotx는 문서로 바뀐다', async () => {
    const font = '<w:rFonts w:ascii="Batang" w:hAnsi="Batang" w:eastAsia="Batang"/><w:sz w:val="28"/>'
    const control = `<w:sdt><w:sdtPr><w:showingPlcHdr/><w:text/></w:sdtPr><w:sdtContent>${p(r('{{부서}}', font))}</w:sdtContent></w:sdt>`
    const form = await makeForm({ template: true, body: p(r('{{제목}}', font)) + control + p(r('{{논의}}', font)), header: p(r('{{제목}} 보고')), footer: p(r('{{논의}}')) })
    const all = await filled(form, { values: { 제목: text('단가 회의'), 부서: md('**품질팀**'), 논의: md('- 하나\n- 둘') } })
    expect(all['[Content_Types].xml']).toContain('wordprocessingml.document.main+xml')
    expect(all['[Content_Types].xml']).not.toContain('template.main')
    expect(paragraphs(all['word/header1.xml']!)).toEqual(['단가 회의 보고'])
    expect(paragraphs(all['word/footer1.xml']!).join()).toMatch(/하나[\s\S]*둘/)
    const doc = all['word/document.xml']!
    expect(paragraphs(doc)).toEqual(['단가 회의', '품질팀', '하나', '둘'])
    expect(doc).not.toContain('showingPlcHdr')
    // 제목, 부서, 목록의 두 줄이 모두 빈칸의 글꼴과 크기다
    expect(doc.match(/w:eastAsia="Batang"/g)!.length).toBeGreaterThanOrEqual(4)
    expect(doc.match(/<w:sz w:val="28"\/>/g)!.length).toBeGreaterThanOrEqual(4)
    expect(all['word/numbering.xml']).toContain('w:val="bullet"')
  })
  it('본문의 표, 그림, 머리글, 각주를 양식에 맞게 넣고, 표 칸은 문단으로 끝난다', async () => {
    const form = await makeForm({ body: tbl(tr(tc(p(r('{{내용}}')), 3000))) })
    const all = await filled(form, { values: { 내용: md('## 정한 것\n\n본문[^1]\n\n![그림|900](a.png)\n\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n\n[^1]: 덧붙임') } })
    const doc = all['word/document.xml']!
    expect(doc).not.toMatch(/Heading|footnoteReference|bookmarkStart/)
    expect(paragraphs(doc)).toContain('본문 (주: 덧붙임)')
    // 칸의 안쪽 폭 2780dxa는 185px이다
    expect(Number(/<wp:extent cx="(\d+)"/.exec(doc)![1])).toBeLessThanOrEqual(185 * 9525)
    expect(doc).toMatch(/<\/w:tbl><w:p[ />]/)
    expect(Object.keys(all).some((n) => n.startsWith('word/media/'))).toBe(true)
  })
  it('문장 가운데에는 글로 바꿔 넣고, 빈 값은 문단을 남긴다', async () => {
    const form = await makeForm({ body: p(r('결과: {{논의}}')) + p(r('{{없음}}')) })
    const all = await filled(form, { values: { 논의: md('## 결정\n\n**둘**로 [나눔](https://example.com)') } })
    expect(paragraphs(all['word/document.xml']!)).toEqual(['결과: ■ 결정\n\n둘로 나눔 (https://example.com)', ''])
  })
  it('목록 빈칸의 줄을 늘리고, 표 밖의 것은 줄을 바꿔 잇는다', async () => {
    const form = await makeForm({ body: tbl(tr(tc(p(r('{{할 일.번호}}'))), tc(p(r('{{할 일.내용}}'))))) + p(r('{{할 일.담당}}')) })
    const rows = [{ text: '견적 비교', person: '김가온' }, { text: '포장 시험', person: '이나래' }]
    const all = await filled(form, { lists: { '할 일': rows } })
    expect(paragraphs(all['word/document.xml']!)).toEqual(['1', '견적 비교', '2', '포장 시험', '김가온\n이나래'])
    const none = await filled(form, {})
    expect(paragraphs(none['word/document.xml']!)).toEqual(['', '', ''])
  })
  it('되풀이한 줄의 글은 XML 글자를 바꾸어 적고, 적은 글을 다시 읽지 않는다. 줄 바꿈과 탭을 남긴다', async () => {
    const cell = tc(`<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="default">{{할 일.내용}}</w:t></w:r></w:p>`)
    const form = await makeForm({ body: tbl(tr(cell, tc(p(r('{{날짜}}'))), tc(p(r('{{논의}}'))))) })
    const rows = [{ text: '<w:p>&amp; "w14:paraId=" {{날짜}} \ue000b1\ue001\u0007' }, { text: ' 둘째 w14:paraId="x"\r\n\t셋째\n\n' }]
    const all = await filled(form, { lists: { '할 일': rows }, values: { 날짜: text('2026-12-24'), 논의: md('**굵게**') } })
    const doc = all['word/document.xml']!
    expect(paragraphs(doc).map((x) => x.replace(/&quot;/g, '"'))).toEqual(['<w:p>&amp; "w14:paraId=" {{날짜}} b1', '2026-12-24', '굵게', ' 둘째 w14:paraId="x"\n    셋째', '2026-12-24', '굵게'])
    expect(doc.match(/<w:b\/>/g)!.length).toBeGreaterThanOrEqual(2)
  })
  it('되풀이한 줄의 콘텐츠 컨트롤은 안내 글 표시와 데이터 연결을 남기지 않는다. 빈칸이 없는 컨트롤은 그대로다', async () => {
    const control = (pr: string, content: string): string => `<w:sdt><w:sdtPr><w:id w:val="5"/>${pr}</w:sdtPr><w:sdtContent>${content}</w:sdtContent></w:sdt>`
    const stale = '<w:showingPlcHdr/><w:dataBinding w:xpath="/a" w:storeItemID="{x}"></w:dataBinding><w:text/>'
    const row = tr(tc(control(stale, p(r('{{할 일.내용}}')))), tc(p(control(stale, r('{{할 일.담당}}')))), tc(control('<w:showingPlcHdr/>', p(r('누르세요')))))
    const form = await makeForm({ body: tbl(row) + control('<w:showingPlcHdr/>', p(r('여기도'))) })
    const doc = (await filled(form, { lists: { '할 일': [{ text: '견적', person: '김가온' }, { text: '시험' }] } }))['word/document.xml']!
    expect(paragraphs(doc)).toEqual(['견적', '김가온', '누르세요', '시험', '', '누르세요', '여기도'])
    expect(doc).not.toContain('dataBinding')
    // 빈칸이 없는 컨트롤의 것만 남는다: 두 줄의 셋째 칸과 표 밖
    expect(doc.match(/showingPlcHdr/g)).toHaveLength(3)
  })
  it('레이블과 손대지 않은 파일의 바이트, 양식 파일의 바이트와 시각은 그대로다', async () => {
    const label = '<?xml version="1.0" encoding="utf-8" standalone="yes"?><clbl:labelList xmlns:clbl="http://schemas.microsoft.com/office/2020/mipLabelMetadata"><clbl:label id="{a}" enabled="1"></clbl:label></clbl:labelList>'
    const form = await makeForm({ body: p(r('{{제목}}')), extra: { 'docMetadata/LabelInfo.xml': label } })
    const before = readFileSync(form)
    const time = statSync(form).mtimeMs
    const all = await filled(form, { values: { 제목: text('새 글') } })
    expect(all['docMetadata/LabelInfo.xml']).toBe(label)
    expect(readFileSync(form).equals(before)).toBe(true)
    expect(statSync(form).mtimeMs).toBe(time)
  })
  it('빈칸은 같은 이름을 하나로 묶어 처음 나온 차례로 알린다', async () => {
    const form = await makeForm({ header: p(r('{{Title}}')), body: p(r('{{제목}}')) + p(r('{{ title }} {{할 일.내용}}')) })
    expect(formInfo(form, await openForm(form)).blanks).toEqual([
      { name: 'Title', count: 2, plain: true },
      { name: '제목', count: 1, plain: false },
      { name: '할 일.내용', count: 1, plain: true, list: '할 일', field: 'text' }
    ])
  })
  it('본보기 양식 둘은 빈칸이 읽히고 채워진다', async () => {
    for (const [kind, names] of [['meeting', ['제목', '날짜', '참석자', '논의', '결정 사항', '할 일.번호', '할 일.내용', '할 일.담당', '할 일.기한']], ['weekly', ['기간', '작성자', '금주 실적', '차주 계획', '이슈']]] as const) {
      const file = put(join(tempDir(), 'a.docx'), await sampleForm(kind))
      expect(formInfo(file, await openForm(file)).blanks.map((b) => b.name)).toEqual(names)
      await filled(file, { values: Object.fromEntries(names.map((n) => [n, md(`- ${n}`)])) })
    }
  })
  it('할 일 300개와 문단 3,000개를 2초 안에 채운다', async () => {
    const form = await makeForm({ body: tbl(tr(...['번호', '내용', '담당', '기한'].map((f) => tc(p(r(`{{할 일.${f}}}`)))))) + p(r('그대로 두는 문단')).repeat(3000) + p(r('{{논의}}')) })
    const rows = Array.from({ length: 300 }, (_, i) => ({ text: `일 ${i}`, person: '담당', due: '2026-12-31' }))
    const open = await openForm(form)
    const start = performance.now()
    await fillForm(open, { values: { 논의: md('- 하나') }, lists: { '할 일': rows } }, host)
    expect(performance.now() - start).toBeLessThan(2000)
  }, 20_000)
  it('목록이 1,000줄이어도 주 프로세스를 오래 붙잡지 않는다', async () => {
    const form = await openForm(put(join(tempDir(), 'a.docx'), await sampleForm('meeting')))
    const rows = Array.from({ length: 1000 }, (_, i) => ({ text: `일 ${i}`, person: '담당', due: '2026-12-31' }))
    let last = performance.now()
    let longest = 0
    const tick = setInterval(() => {
      longest = Math.max(longest, performance.now() - last)
      last = performance.now()
    }, 5)
    const start = performance.now()
    await fillForm(form, { values: { 제목: text('회의'), 논의: md('- 하나') }, lists: { '할 일': rows } }, host)
    const end = performance.now()
    clearInterval(tick)
    longest = Math.max(longest, end - last)
    console.log(`1,000줄: ${Math.round(end - start)}ms, 가장 긴 멈춤 ${Math.round(longest)}ms`)
    // 줄마다 번호표를 두던 때는 한 번에 1초 넘게 멈췄다
    expect(longest).toBeLessThan(700)
  }, 30_000)
})

describe('열지 않는 양식', () => {
  const problem = async (path: string): Promise<string> => openForm(path).then(() => 'opened', (e: unknown) => (e instanceof FormRefused ? e.problem : String(e)))
  it('매크로, 암호, 잠겼거나 깨진 것, 서명, 큰 것, 문서 형식 선언', async () => {
    const dir = tempDir()
    const body = p(r('{{a}}'))
    expect(await problem(await makeForm({ body, name: 'a.docm' }))).toBe('macro')
    expect(await problem(await makeForm({ body, extra: { 'word/vbaProject.bin': 'x' } }))).toBe('macro')
    expect(await problem(await makeForm({ body, extra: { '_xmlsignatures/sig1.xml': '<a/>' } }))).toBe('signed')
    expect(await problem(put(join(dir, 'lock.docx'), Buffer.from('d0cf11e0a1b11ae1000000', 'hex')))).toBe('encrypted')
    expect(await problem(put(join(dir, 'seal.docx'), '문서 보안이 잠근 파일'))).toBe('unreadable')
    expect(await problem(join(dir, '없음.docx'))).toBe('missing')
    expect(await problem(put(join(dir, 'big.docx'), Buffer.alloc(20 * 1024 * 1024 + 1)))).toBe('big')
    expect(await problem(await makeForm({ body, extra: { 'word/x.xml': '<!DOCTYPE a><a/>' } }))).toBe('unreadable')
    expect(await problem(await makeForm({ body: p(r('{{a}}'.repeat(2001))) }))).toBe('big')
    const bare = join(dir, 'bare.docx')
    await writeZip(bare, [{ name: 'a.txt', data: 'x' }], null)
    expect(await problem(bare)).toBe('unreadable')
    expect(await problem(await makeForm({ body }))).toBe('opened')
  })
  it('양식과 같은 파일은 다른 경로로 적어도 알아본다', async () => {
    const form = await makeForm({ body: p(r('a')) })
    const other = join(tempDir(), 'link.docx')
    linkSync(form, other)
    const soft = join(tempDir(), 'soft.docx')
    symlinkSync(form, soft)
    for (const x of [form, form.toUpperCase(), other, soft]) expect(await sameFile(x, form), x).toBe(true)
    expect(await sameFile(join(tempDir(), '새.docx'), form)).toBe(false)
  })
})
