/** 남의 문서(회사 양식)에 넣을 때의 본문 조각: 글꼴, 폭, 머리글, 각주 */
import { join } from 'node:path'
import { Document, Packer } from 'docx'
import { describe, expect, it } from 'vitest'
import { ZipReader } from '../../../src/main/services/data/zip'
import { DocxParts, type PartsOptions } from '../../../src/main/services/export/docx-parts'
import { render, type RenderContext } from '../../../src/main/services/export/markdown'
import { PNG, put, tempDir } from './helpers'

const ctx: RenderContext = { image: () => ({ mime: 'image/png', data: PNG }), wiki: () => undefined, block: () => null }
const NOTE = '## 결정\n\n[위로](#결정) 본문[^1] **굵게** `코드`\n\n| 가 | 나 |\n|---|---|\n| 1 | 2 |\n\n![그림|900](a.png)\n\n- [ ] 남음\n\n[^1]: 첫 각주 **굵게**\n\n    - 각주 속 목록\n'

async function made(options: PartsOptions, note = NOTE, context = ctx): Promise<{ doc: string; footnotes: number }> {
  const parts = new DocxParts(async () => null, options)
  const body = await render(note, context)
  await parts.collectNotes(body)
  const children = await parts.blocks(body.children, { indent: 0 })
  const path = put(join(tempDir(), 'a.docx'), await Packer.toBuffer(new Document({ footnotes: parts.footnotes, numbering: { config: parts.listStyles() }, sections: [{ children }] })))
  const zip = await ZipReader.open(path)
  const doc = (await zip.read(zip.entries.find((e) => e.name === 'word/document.xml')!)).toString('utf8')
  zip.close()
  return { doc, footnotes: Object.keys(parts.footnotes).length }
}
const words = (xml: string): string => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('')

describe('Word 본문 조각의 옵션', () => {
  it('비우면 제목 스타일, 책갈피, Word의 각주를 쓴다', async () => {
    const { doc, footnotes } = await made({})
    expect(doc).toContain('<w:pStyle w:val="Heading2"/>')
    expect(doc).toContain('<w:bookmarkStart')
    expect(doc).toContain('<w:footnoteReference')
    expect(doc).toContain('w:anchor="결정"')
    expect(footnotes).toBe(1)
  })
  it('문서 안 링크의 목적지는 책갈피의 이름과 같다', async () => {
    // 여러 기록을 함께 내보내면 제목의 id에 앞말이 붙고, 링크의 주소는 %로 바뀌어 온다
    const note = '## 결정 사항\n\n## 결정 사항\n\n## 100% 확인\n\n[하나](#결정-사항) [둘](#결정-사항-1) [셋](#100%-확인)\n'
    const { doc } = await made({}, note, { ...ctx, prefix: 'e1-' })
    const names = [...doc.matchAll(/<w:bookmarkStart w:name="([^"]*)"/g)].map((m) => m[1])
    expect([...doc.matchAll(/w:anchor="([^"]*)"/g)].map((m) => m[1])).toEqual(['e1-결정-사항', 'e1-결정-사항-1', 'e1-100%-확인'])
    expect(names).toEqual(['e1-결정-사항', 'e1-결정-사항-1', 'e1-100%-확인'])
  })
  it('양식에 넣을 때는 굵은 문단과 그 자리의 (주: …)를 쓴다', async () => {
    const { doc, footnotes } = await made({ headings: 'bold', footnotes: 'inline' })
    expect(doc).not.toMatch(/Heading\d|bookmarkStart|footnoteReference|w:anchor/)
    expect(footnotes).toBe(0)
    expect(words(doc)).toContain('위로 본문 (주: 첫 각주 굵게 각주 속 목록) 굵게')
  })
  it('글꼴과 크기는 모든 글에 얹고, 코드의 글꼴은 그대로 둔다', async () => {
    const { doc } = await made({ run: { font: { eastAsia: 'Batang', ascii: 'Batang' }, size: 18 } })
    const runs = [...doc.matchAll(/<w:r>(?:(?!<\/w:r>).)*<w:t[^>]*>([^<]*)<\/w:t>/gs)]
    for (const [xml, text] of runs.map((m) => [m[0], m[1]!] as const)) {
      if (text === '코드') expect(xml).toContain('w:eastAsia="Malgun Gothic"')
      else if (!text.startsWith('☐')) expect(xml, text).toContain('w:eastAsia="Batang"')
    }
    expect(runs.length).toBeGreaterThan(6)
  })
  it('표와 그림은 칸의 폭을 넘지 않는다', async () => {
    const { doc } = await made({ width: 3000 })
    expect(Math.max(...[...doc.matchAll(/<w:gridCol w:w="(\d+)"/g)].map((m) => Number(m[1])))).toBeLessThan(3000)
    // 3000dxa는 200px이고 1px은 9525 EMU다
    expect(Number(/<wp:extent cx="(\d+)"/.exec(doc)![1])).toBeLessThanOrEqual(200 * 9525)
  })
})
