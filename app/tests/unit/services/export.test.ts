import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ExportRequest } from '../../../src/shared/types'
import type { Core } from '../../../src/main/core'
import { writeZip, ZipReader } from '../../../src/main/services/data/zip'
import { DocxBuilder } from '../../../src/main/services/export/docx'
import { Exporter, type ExportHost, type OutFile } from '../../../src/main/services/export/entry-files'
import { imageSize } from '../../../src/main/services/export/image-size'
import { readImage, replaceDests, scanLinks } from '../../../src/main/services/export/links'
import { render, type RenderContext } from '../../../src/main/services/export/markdown'
import { safeCss, styleCss } from '../../../src/main/services/export/styles'
import { toDocument } from '../../../src/main/services/export/html'
import { toCopy } from '../../../src/main/services/export/copy'
import { toText } from '../../../src/main/services/export/text'
import { importFiles } from '../../../src/main/services/import-files'
import { fill, openCore, PNG, put, tempDir } from './helpers'

const FIXTURES = join(import.meta.dirname, '../../../../Docs/rewrite/fixtures')
const ctx: RenderContext = { image: () => ({ mime: 'image/png', data: PNG }), wiki: () => undefined, block: () => null }
const page = async (md: string, c = ctx): Promise<string> => toDocument([{ id: 'x', title: '', date: '', body: await render(md, c) }], { title: '시험', styleId: 'default', customCss: '', previewCss: '' })
const html = async (md: string, c = ctx): Promise<string> => /<article>([\s\S]*)<\/article>/.exec(await page(md, c))![1]!
const host: ExportHost = { pdf: async (h) => Buffer.from(h), png: async () => [PNG, PNG], mermaid: async () => null, toPng: async () => null }
async function run(c: Core, req: ExportRequest): Promise<OutFile[]> {
  const out: OutFile[] = []
  await new Exporter(c, host).run(req, async (f) => void out.push(f))
  return out
}
async function docx(md: string, c = ctx): Promise<{ doc: string; all: Record<string, string> }> {
  const path = put(join(tempDir(), 'a.docx'), await new DocxBuilder(host.toPng).build([{ id: 'x', title: '제목', date: '2026-04-13', body: await render(md, c) }], '제목'))
  const zip = await ZipReader.open(path)
  const all: Record<string, string> = {}
  for (const e of zip.entries) all[e.name] = (await zip.read(e)).toString('utf8')
  zip.close()
  return { doc: all['word/document.xml']!, all }
}

describe('링크 찾기', () => {
  it('괄호·공백·백슬래시가 든 경로와 코드 안의 글자를 구분한다', () => {
    const md = '![a](C:\\data\\attachments\\x\\보고서 (최종) v1.png) 그리고 [b](<a b.pdf>)\n`[c](d.png)` [e](f_(1).txt "제목")\n```\n![g](h.png)\n```\n> ~~~\n> [i](j)\n> ~~~\n'
    expect(scanLinks(md, new Set(['보고서 (최종) v1.png'])).map((l) => [l.dest, l.image, l.loose])).toEqual([['C:\\data\\attachments\\x\\보고서 (최종) v1.png', true, true], ['a b.pdf', false, false], ['f_(1).txt', false, false]])
    expect(replaceDests('![a](old.png#snotion-width=30) `[x](old.png)`', new Set(), () => 'new name.png')).toBe('![a](<new name.png>) `[x](old.png)`')
  })
  it('이미지 크기와 정렬 표기 네 가지', () => {
    expect(readImage('a|120x80', 'x.png')).toMatchObject({ alt: 'a', width: 120, height: 80 })
    expect(readImage('a|center|90', 'x.png')).toMatchObject({ alt: 'a', width: 90, align: 'center' })
    expect(readImage('a|invert|center', 'x.png')).toMatchObject({ alt: 'a', align: 'center' })
    expect(readImage('a|invert|300', 'x.png')).toMatchObject({ alt: 'a', width: 300 })
    expect(readImage('invert', 'x.png')).toMatchObject({ alt: 'invert' })
    expect(readImage('a', 'x.png#snotion-width=320')).toMatchObject({ dest: 'x.png', width: 320 })
    expect(readImage('a', 'x.png =200x')).toMatchObject({ dest: 'x.png', width: 200, height: null })
  })
})

describe('보고서 복사', () => {
  it('서식 있는 글에는 구조만 넣고, 일반 글에는 기호를 남기지 않는다', async () => {
    const md = '# 주간 보고서 -- 2026-12-21 ~ 2026-12-27\n\n## 금주 실적\n### 고객 포털\n- 도면 검토 (정서연)\n- 견적 <비교>\n\n### 미분류\n- 전화\n\n## 통계\n- 총 기록 수: **5**개\n\n| 프로젝트 | 기록 수 |\n|---|---|\n| 고객 포털 | 2 |\n\n==강조== [[기록]] [주소](https://example.com) `코드` <span style="color:red">색</span>\n'
    const { html, text } = toCopy(await render(md, ctx))
    expect(html).not.toMatch(/class|style|color|font|id=|snotion/)
    expect(html.replace(/\n/g, '')).toContain('<h1>주간 보고서 -- 2026-12-21 ~ 2026-12-27</h1><h2>금주 실적</h2><h3>고객 포털</h3><ul><li>도면 검토 (정서연)</li><li>견적 &#x3C;비교></li></ul>')
    expect(html).toContain('총 기록 수: <strong>5</strong>개')
    expect(html).toContain('<a href="https://example.com">주소</a>')
    expect(html).toMatch(/<table border="1"[^>]*>\s*<thead>\s*<tr>\s*<th>프로젝트<\/th>/)
    expect(text).toBe('주간 보고서 -- 2026-12-21 ~ 2026-12-27\n======================================\n\n■ 금주 실적\n\n□ 고객 포털\n\n- 도면 검토 (정서연)\n- 견적 <비교>\n\n□ 미분류\n\n- 전화\n\n■ 통계\n\n- 총 기록 수: 5개\n\n프로젝트\t기록 수\n고객 포털\t2\n\n강조 기록 주소 (https://example.com) 코드 색\n')
  })
})

describe('HTML 변환', () => {
  it('구버전 문법을 표시 의도대로 바꾼다', async () => {
    const h = await html('첫 줄\n둘째 줄 ==강조== **"인용"**을 H~2~O\n\n> ⚠️ **WARNING**\n> 조심\n\n> [!TIP]- 접힌 제목\n> 내용\n\n- [x] 끝냄 >2026-04-13\n- [ ]\n\n가격은 $5와 $10, 수식 $a^2$\n')
    expect(h).toContain('첫 줄<br>둘째 줄 <mark>강조</mark> <strong>"인용"</strong>을 H<sub>2</sub>O')
    expect(h).toMatch(/callout-warning">\s*<p class="callout-title">⚠️ 주의<\/p>\s*<p>조심/)
    expect(h).toContain('<p class="callout-title">💡 접힌 제목</p>')
    expect(h).toMatch(/task-list-item done"><input type="checkbox" checked disabled> 끝냄 <span class="due">기한 2026-04-13/)
    expect(h.match(/type="checkbox"/g)).toHaveLength(2)
    expect(h).toContain('가격은 $5와 $10, 수식')
    expect(h).toMatch(/<math[^>]*><semantics>/)
  })
  it('끝낸 날은 기한과 같은 방식으로 뒤에 적고, 끝나지 않은 줄에 남은 날은 뺀다', async () => {
    const h = await html('- [x] **가** ✅ 2026-12-23 @정서연 14:00 >2026-12-25\n  둘째 줄\n- [x] 나 ✅ 2026-12-22\n- [ ] 다 ✅ 2026-12-01 >2026-12-26\n- [x] 앱 ✅ 2026-12-01 이후 일\n\n배포 ✅ 2026-12-23\n')
    expect(h).toMatch(/<strong>가<\/strong> @정서연 14:00 <span class="due">기한 2026-12-25<\/span> <span class="due finished">끝냄 2026-12-23<\/span><br>\s*둘째 줄/)
    expect(h).toMatch(/ 나 <span class="due finished">끝냄 2026-12-22<\/span>/)
    expect(h).toMatch(/ 다 <span class="due">기한 2026-12-26<\/span>\s*</)
    expect(h).toContain('앱 ✅ 2026-12-01 이후 일')
    expect(h).toContain('<p>배포 ✅ 2026-12-23</p>')
  })
  it('본문의 HTML은 허용한 태그와 속성만 남긴다', async () => {
    const evil = [
      '<script>alert(1)</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(1)><circle/></svg>', '<iframe src="https://evil.example"></iframe>', '<a href="javascript:alert(1)">a</a>', '<a href=" jav&#x61;script:alert(1)">b</a>',
      '[c](javascript:alert(1))', '[d](data:text/html,<script>1</script>)', '<div style="background:url(https://evil.example/x);color:red" onclick="x()">e</div>', '<form action="https://evil.example"><button>f</button></form>', '<style>@import "https://evil.example"</style>',
      '<meta http-equiv="refresh" content="0;url=https://evil.example">', '<img src="https://evil.example/p.png" srcset="https://evil.example/q.png">', '![추적](https://evil.example/t.png)', '<details open ontoggle=alert(1)><summary>g</summary>본문</details>', '<math><maction href="javascript:1">h</maction></math>', '<<script>script>alert(1)<</script>/script>', '<base href="https://evil.example">'
    ]
    for (const md of [...evil, evil.join('\n\n'), evil.join('\n')]) {
      const h = await html(md)
      expect(h, md).not.toMatch(/<(script|style|iframe|svg|object|form|button|meta|base|link)\b/i)
      const tags = h.match(/<[a-z][^>]*>/gi) ?? []
      for (const t of tags) {
        expect(t, md).not.toMatch(/\son\w+\s*=/i)
        expect(t, md).not.toMatch(/(?:javascript|vbscript):|data:text/i)
        expect(t, md).not.toMatch(/url\(|srcset/i)
        // 외부 주소는 눌렀을 때만 열리는 링크로만 남는다
        if (/https?:/.test(t)) expect(t, md).toMatch(/^<a href="/)
      }
    }
  })
  it('모든 호환 픽스처가 오류 없이 HTML·TXT·DOCX가 되고 외부 주소를 부르지 않는다', async () => {
    const files = readdirSync(FIXTURES).filter((f) => f.endsWith('.md'))
    expect(files.length).toBeGreaterThan(50)
    for (const f of files) {
      const body = await render(readFileSync(join(FIXTURES, f), 'utf8'), ctx)
      const h = toDocument([{ id: 'x', title: f, date: '2026-04-13', body }], { title: f, styleId: 'default', customCss: '', previewCss: '' })
      expect(h, f).not.toMatch(/(?:src|srcset|poster|action|background)\s*=\s*"(?!data:)/)
      expect(h.replace(/<a [^>]*>/g, ''), f).not.toMatch(/url\(/)
      expect(toText(body), f).not.toMatch(/snotion-(ref|wiki):/)
      expect(h, f).not.toMatch(/snotion-(ref|wiki):/)
      expect((await new DocxBuilder(host.toPng).build([{ id: 'x', title: f, date: '', body }], f)).subarray(0, 2).toString()).toBe('PK')
    }
  })
  it('사용자 CSS에서 외부 주소와 태그를 없앤다', () => {
    expect(safeCss('@import url(https://e.example/a.css); a{background:url("https://e.example/x.png")} b{background:url(data:image/png;base64,AA)} </style><script>1</script>')).toBe(' a{background:none} b{background:url(data:image/png;base64,AA)} <script>1script>')
    expect(styleCss('내 스타일', 'body{color:red}').css).toContain('body{color:red}')
    expect(styleCss('없는 것', '').css).toContain('Malgun Gothic')
    expect(styleCss('dark', '').dark).toBe(true)
  })
})

describe('DOCX', () => {
  it('한글 글꼴, 제목, 목록 번호, 표 정렬, 체크, 이미지 크기, 각주, 수식을 담는다', async () => {
    const { doc, all } = await docx('## 소제목\n\n1. 하나\n2. 둘\n\n글\n\n1. 다시 하나\n\n- [x] 끝\n- [ ] 남음\n\n| 가 | 나 |\n|:--|--:|\n| 1 | 2 |\n| 3 |\n\n![그림|100](a.png)\n\n본문[^1] 수식 $\\frac{a}{b}$ [링크](https://example.com)\n\n[^1]: 각주 글')
    expect(all['word/styles.xml']).toContain('w:eastAsia="Malgun Gothic"')
    expect(doc).toContain('w:val="Heading2"')
    expect(new Set([...doc.matchAll(/<w:numId w:val="(\d+)"/g)].map((m) => m[1])).size).toBe(2)
    expect(doc).toMatch(/<w:jc w:val="right"\/>/)
    expect([doc.includes('☑'), doc.includes('☐')]).toEqual([true, true])
    expect(doc.match(/<w:tc>/g)).toHaveLength(6)
    expect(doc).toContain(`<wp:extent cx="${100 * 9525}" cy="${100 * 9525}"/>`)
    expect(all['word/footnotes.xml']).toContain('각주 글')
    expect(doc).toContain('w:footnoteReference')
    expect(doc).toMatch(/<m:f>.*<m:num>/)
    expect(all['word/_rels/document.xml.rels']).toContain('https://example.com')
  })
})

describe('보고서의 두 단계 목록', () => {
  it('본문에 바로 적은 HTML 상자는 Word에 그림으로 넣고, 그리지 못하면 띄어쓰기를 지켜 글로 넣는다', async () => {
    const box = '<div style="background:#eee">\n교체 전까지\n80% 이하\n</div>'
    const codes: string[] = []
    const draw: RenderContext['draw'] = async (_, code) => { codes.push(code); return { mime: 'image/png', data: PNG } }
    expect((await docx(box, { ...ctx, draw, drawHtml: true })).doc).toContain('<w:drawing>')
    expect(codes).toEqual([box])
    // 링크나 첨부 그림이 든 것, 모양을 정하지 않은 것, 다른 형식은 그대로 둔다
    for (const x of [box.replace('교체', '<a href="https://a.kr">교체</a>'), '<div>교체</div>']) expect((await docx(x, { ...ctx, draw, drawHtml: true })).doc).not.toContain('<w:drawing>')
    expect(await html(box, { ...ctx, draw })).toContain('background: #eee')
    expect(codes).toHaveLength(1)
    const { doc } = await docx(box, { ...ctx, draw: async () => null, drawHtml: true })
    expect(doc).toContain('교체 전까지 80% 이하')
  })
  it('날짜 아래에 적은 글이 Word와 복사한 글에서 한 단계 들어간다', async () => {
    const md = '## 금주 실적\n\n- 2026년 12월 21일\n  - 견적서 받음\n- 회의'
    const { doc } = await docx(md)
    const level = (text: string): string | undefined => /<w:ilvl w:val="(\d)"/.exec(doc.split('<w:p>').find((p) => p.includes(text)) ?? doc.split('<w:p ').find((p) => p.includes(text)) ?? '')?.[1]
    expect(['2026년 12월 21일', '견적서 받음', '회의'].map(level)).toEqual(['0', '1', '0'])
    expect(toCopy(await render(md, ctx))).toMatchObject({ text: expect.stringContaining('- 2026년 12월 21일\n  - 견적서 받음\n- 회의') })
  })
})

describe('파일 링크', () => {
  const SHARE = '[견적서](file://filesrv/영업/견적%20%28최종%29.xlsx)'
  const LOCAL = '[내 파일](file:///C:/Users/kim/견적.xlsx) [맥](file:///Users/kim/a.xlsx) [첨부](a1b2c3d4-0000-0000-0000-000000000000/표.xlsx)'
  it('공유 폴더의 링크는 누를 수 있게 남긴다', async () => {
    expect(await html(SHARE)).toContain('<span class="file">📎 <a href="file://filesrv/영업/견적%20%28최종%29.xlsx">견적서</a></span>')
    expect(await html('[표](\\\\filesrv\\영업\\표.xlsx)')).toContain('<a href="file://filesrv/영업/표.xlsx">표</a>')
    expect(toText(await render(SHARE, ctx))).toContain('📎 견적서 (\\\\filesrv\\영업\\견적 (최종).xlsx)')
    const { doc, all } = await docx(SHARE)
    expect(doc).toContain('견적서')
    expect(all['word/_rels/document.xml.rels']).toContain('Target="file:///\\\\filesrv\\영업\\견적%20(최종).xlsx" TargetMode="External"')
  })
  it('이 컴퓨터에만 있는 파일은 이름만 남기고 경로를 넣지 않는다', async () => {
    const out = [await html(LOCAL), toText(await render(LOCAL, ctx)), ...Object.values((await docx(LOCAL)).all)]
    expect(out[0]).toContain('📎 내 파일')
    for (const s of out) expect(s).not.toMatch(/kim|a1b2c3d4|href="file:|Target="file:/)
  })
  it('본문의 HTML에 든 위험한 주소는 여전히 뺀다', async () => {
    const s = await html('<a href="file:///C:/Windows/a.exe">가</a> <a href="javascript:alert(1)">나</a> <a href="file://filesrv/%2e%2e/a.exe">다</a>')
    expect(s).not.toContain('href')
  })
})

describe('기록 내보내기', () => {
  it('Markdown은 원문을 바꾸지 않고, 첨부를 함께 담으면 상대 경로로 바꾼다', async () => {
    const c = await openCore()
    const { a, project } = fill(c)
    const att = c.attachments.list(a)[0]!
    const body = `본문 ![그림](C:\\Users\\k\\AppData\\Roaming\\SNotion\\attachments\\${a}\\그림 1.png)\r\n\`[예](${att.ref})\` [밖](https://example.com)`
    c.entries.update(a, { content: body })
    const [md] = await run(c, { entryIds: [a], format: 'md' })
    expect(md).toEqual({ name: '2026-04-08_주간 회의.md', data: `# 주간 회의\r\n\r\n${body}` })
    const items = new Exporter(c, host).zipItems({ entryIds: [a], format: 'md', includeAttachments: true, includeFrontMatter: true, folderByProject: true })
    expect(items.map((i) => i.name)).toEqual(['분기 과제/2026-04-08_주간 회의.md', `attachments/${att.ref}`])
    const text = String((items[0] as { data: string }).data)
    expect(text).toContain(`![그림](<../attachments/${a}/그림 1.png>)`)
    expect(text).toContain(`\`[예](${att.ref})\``)
    expect(text).toMatch(/^---\r\ntitle: "주간 회의"\r\ndate: 2026-04-08\r\ncreated: \d{4}-\d\d-\d\dT[\d:]{8}\r\n/)
    expect(project).toBeTruthy()
  })
  it('회의 녹음은 고를 때만 담는다. 본문에 링크한 것은 담는다', async () => {
    const c = await openCore()
    const { a } = fill(c)
    const other = c.attachments.list(a)[0]!
    const name = 'voice_20260408_090000_1b9d6bcd.m4a'
    const v = await c.attachments.addBytes(a, new Uint8Array(300), name, 'audio/mp4')
    expect(c.voices.sounds([a])).toEqual([{ id: v.id, bytes: 300 }])
    expect(c.voices.sounds(null)).toHaveLength(1)
    expect(c.voices.sounds([])).toEqual([])
    const names = (o = {}): string[] => new Exporter(c, host).zipItems({ entryIds: [a], format: 'md', includeAttachments: true, ...o }).slice(1).map((i) => i.name)
    expect(names()).toEqual([`attachments/${other.ref}`])
    expect(names({ includeVoices: true })).toEqual([`attachments/${other.ref}`, `attachments/${v.ref}`])
    // 소리를 지우고 글만 남은 녹음도 따로 센다
    const t = await c.attachments.addBytes(a, new TextEncoder().encode('WEBVTT\n'), 'voice_20260408_090000_1b9d6bcd.vtt', 'text/vtt')
    expect(c.voices.transcripts([a])).toEqual([{ id: t.id, bytes: 7 }])
    expect(c.voices.transcripts(null)).toHaveLength(1)
    c.entries.update(a, { content: `[녹음](${v.ref})` })
    expect(names()).toContain(`attachments/${v.ref}`)
  })
  it('합친 문서 안의 위키링크는 이어지고, 폴더로 나누면 이름이 겹치지 않는다', async () => {
    const c = await openCore()
    const { a, b } = fill(c)
    const [one] = await run(c, { entryIds: [a, b], format: 'html', merge: true })
    expect(one!.data).toContain(`<a href="#entry-${a}">주간 회의</a>`)
    expect(one!.data).toContain(`<article id="entry-${a}">`)
    const twin = c.entries.create({ title: '주간 회의', entryDate: '2026-04-08', content: '같은 이름' }).id
    const twin2 = c.entries.create({ title: '주간 회의', entryDate: '2026-04-08', content: '같은 이름 2' }).id
    expect((await run(c, { entryIds: [a, twin, twin2], format: 'txt', folderByProject: true })).map((f) => f.name)).toEqual(['분기 과제/2026-04-08_주간 회의.txt', '_미분류/2026-04-08_주간 회의.txt', '_미분류/2026-04-08_주간 회의 (2).txt'])
    expect((await run(c, { entryIds: [a], format: 'png' })).map((f) => f.name)).toEqual(['2026-04-08_주간 회의.png', '2026-04-08_주간 회의_2.png'])
  })
  it('본문 첫 제목이 기록 제목과 같으면 한 번만 나온다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '회의', content: '# 회의\n\n본문', entryDate: '2026-04-08' })
    const [h] = await run(c, { entryIds: [e.id], format: 'html' })
    expect(String(h!.data).match(/<h1/g)).toHaveLength(1)
    expect((await run(c, { entryIds: [e.id], format: 'md' }))[0]!.data).toBe('# 회의\n\n본문')
  })
  it('첨부 폴더 밖의 파일은 어떤 표기로도 문서에 들어가지 않는다', async () => {
    const c = await openCore()
    const secret = put(join(tempDir(), 'secret.png'), PNG)
    const e = c.entries.create({ title: '밖', content: `![a](${secret}) ![b](file://${secret}) ![c](../../snotion.db) ![d](../../../etc/hosts)` })
    const [h] = await run(c, { entryIds: [e.id], format: 'html' })
    expect(h!.data).not.toContain('data:image')
    expect(new Exporter(c, host).zipItems({ entryIds: [e.id], format: 'md', includeAttachments: true })).toHaveLength(1)
  })
  it('이미지 크기를 머리글에서 읽는다', () => {
    expect(imageSize(PNG)).toEqual({ width: 1, height: 1 })
    expect(imageSize(Buffer.from('not an image at all, really'))).toBeNull()
  })
})

describe('파일 가져오기', () => {
  it('내보낸 ZIP을 풀어 다시 가져오면 내용, 첨부, 태그, 프로젝트가 돌아온다', async () => {
    const c = await openCore()
    const { a } = fill(c)
    const ref = c.attachments.list(a)[0]!.ref
    c.entries.update(a, { content: `# 주간 회의\n\n첫 줄\n![그림](<${ref}#snotion-width=50>)\n---\n끝`, isPinned: true })
    const dir = tempDir()
    const zip = join(dir, 'out.zip')
    await writeZip(zip, new Exporter(c, host).zipItems({ entryIds: [a], format: 'md', includeAttachments: true, includeFrontMatter: true, folderByProject: true }), null)
    const z = await ZipReader.open(zip)
    for (const e of z.entries) put(join(dir, e.name), await z.read(e))
    z.close()
    const d = await openCore()
    const r = await importFiles(d, [join(dir, '분기 과제/2026-04-08_주간 회의.md')], null)
    expect(r).toMatchObject({ entries: 1, projects: 1, tags: 2, attachments: 1, skipped: 0, warnings: [] })
    const e = d.entries.get(d.entries.list({})[0]!.id)!
    const next = d.attachments.list(e.id)[0]!
    expect(e).toMatchObject({ title: '주간 회의', entryDate: '2026-04-08', isPinned: true, createdAt: expect.any(String) })
    expect(e.tags.map((t) => t.name).sort()).toEqual(['업무/회의', '중요'])
    expect(d.projects.get(e.projectId!)!.name).toBe('분기 과제')
    expect(e.content).toBe(`# 주간 회의\n\n첫 줄\n![그림](<${next.ref}#snotion-width=50>)\n---\n끝`)
    expect(readFileSync(d.attachments.resolvePath(next.ref)!)).toEqual(PNG)
    // 두 번째는 건너뛴다
    expect(await importFiles(d, [join(dir, '분기 과제/2026-04-08_주간 회의.md')], null)).toMatchObject({ entries: 0, skipped: 1 })
  })
  it('UTF-8(BOM), CP949, UTF-16을 읽고 CSV를 표로 바꾼다', async () => {
    const c = await openCore()
    const dir = tempDir()
    // '한글 문서' CP949
    const cp949 = Buffer.from([0xc7, 0xd1, 0xb1, 0xdb, 0x20, 0xb9, 0xae, 0xbc, 0xad])
    const files = [
      put(join(dir, 'cp949.txt'), cp949), put(join(dir, 'bom.txt'), Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('가나다')])),
      put(join(dir, 'u16.txt'), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('라마바', 'utf16le')])),
      put(join(dir, '표.csv'), '이름,메모\r\n"김, 이","여러\n줄 ""인용"""\r\na|b,\r\n'), put(join(dir, '그림.exe'), 'x')
    ]
    const r = await importFiles(c, files, null)
    const by = Object.fromEntries(c.entries.list({}).map((e) => [e.title, c.entries.get(e.id)!.content]))
    expect(by).toEqual({ cp949: '한글 문서', bom: '가나다', u16: '라마바', 표: '| 이름 | 메모 |\n| --- | --- |\n| 김, 이 | 여러<br>줄 "인용" |\n| a\\|b |  |' })
    expect([r.entries, r.skipped, r.warnings.length]).toEqual([4, 1, 1])
  })
  it('본문이 가리키는 폴더 밖의 파일은 첨부하지 않는다', async () => {
    const c = await openCore()
    const root = tempDir()
    put(join(root, 'secret.txt'), '비밀')
    const md = put(join(root, 'notes/a.md'), '---\ntitle: 옵시디언\naliases: [x]\n---\n[밖](../secret.txt) ![안](img/그림%201.png)')
    put(join(root, 'notes/img/그림 1.png'), PNG)
    const r = await importFiles(c, [md], null)
    const e = c.entries.get(c.entries.list({})[0]!.id)!
    expect([r.attachments, r.warnings.length]).toEqual([1, 1])
    expect(e.title).toBe('옵시디언')
    // 모르는 항목이 있는 front matter는 잃지 않는다
    expect(e.content).toContain('aliases: [x]')
    expect(e.content).toContain('[밖](../secret.txt)')
    expect(c.attachments.list(e.id).map((x) => x.fileName)).toEqual(['그림 1.png'])
  })
})
