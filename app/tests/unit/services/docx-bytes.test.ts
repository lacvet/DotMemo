/** Word 본문을 만드는 코드를 옮겨도 만든 파일이 한 바이트도 달라지지 않는지 본다. 값은 옮기기 전의 코드로 적었다 */
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ZipReader } from '../../../src/main/services/data/zip'
import { DocxBuilder } from '../../../src/main/services/export/docx'
import { render, type RenderContext } from '../../../src/main/services/export/markdown'
import { PNG, put, tempDir } from './helpers'

const ctx: RenderContext = { image: () => ({ mime: 'image/png', data: PNG }), wiki: () => undefined, block: () => null }
const NOTES: Record<string, string> = {
  table: '## 표\n\n| 품목 | 수량 | 비고 |\n|:--|--:|:-:|\n| 육각 볼트 M8 | 1,200 | **급함** |\n| 와셔 | 3 |\n\n<table><tr><th rowspan="2">가</th><td colspan="2">나</td></tr><tr><td>다</td><td><table><tr><td>안쪽</td></tr></table></td></tr></table>\n',
  list: '1. 하나\n2. 둘\n   - 안쪽 점\n     1. 더 안쪽\n\n글\n\n3. 셋부터\n\n- [x] 끝냄 >2026-12-20\n- [ ] 남음 @정서연\n\n  이어지는 문단\n\n> [!TIP] 도움말\n> - 인용 속 목록\n\n<details><summary>접은 것</summary>\n\n속 글\n\n</details>\n',
  image: '# 그림\n\n![그림|100](a.png)\n\n<p align="center"><img src="a.png" width="40" alt="가운데"></p>\n\n문장 속 ![작은|20](a.png) 그림\n\n| 그림 |\n|---|\n| ![칸|900](a.png) |\n',
  footnote: '본문[^1]과 둘째[^둘] 각주, [바깥](https://example.com/a) [안](#제목) [공유](file:///\\\\filesrv\\영업\\견적.xlsx)\n\n## 제목\n\n[^1]: 첫 각주 **굵게**\n[^둘]: 둘째 각주\n\n    - 각주 속 목록\n',
  math: '수식 $a^2 + \\frac{b}{c}$ 뒤의 글\n\n$$\n\\sum_{i=1}^{n} x_i = \\sqrt{y}\n$$\n\n```js\nconst a = 1\n\tif (a) return\n```\n\n---\n\n==강조== ~~지움~~ H~2~O x^2^ <span style="color:#ff0000">색</span> <kbd>Ctrl</kbd>\n'
}
const PARTS = ['word/document.xml', 'word/footnotes.xml', 'word/numbering.xml', 'word/styles.xml']

/** 바깥 링크의 관계 번호는 만들 때마다 무작위라, 나온 차례로 바꾼다 */
function settle(xml: string): string {
  const seen = new Map<string, number>()
  return xml.replace(/r:(id|embed)="([^"]*)"/g, (_, attr: string, id: string) => {
    if (!seen.has(id)) seen.set(id, seen.size + 1)
    return `r:${attr}="R${seen.get(id)}"`
  })
}

async function digest(names: string[]): Promise<Record<string, string>> {
  const entries = []
  for (const name of names) entries.push({ id: name, title: `${name} 기록`, date: '2026-12-26', body: await render(NOTES[name]!, ctx) })
  const path = put(join(tempDir(), 'a.docx'), await new DocxBuilder(async () => null).build(entries, '시험'))
  const zip = await ZipReader.open(path)
  const out: Record<string, string> = {}
  for (const part of PARTS) {
    const e = zip.entries.find((x) => x.name === part)!
    out[part.slice(5, -4)] = createHash('sha256').update(settle((await zip.read(e)).toString('utf8'))).digest('hex').slice(0, 16)
  }
  zip.close()
  return out
}

describe('Word 본문의 바이트', () => {
  it('표, 목록, 그림, 각주, 수식이 든 기록 다섯', async () => {
    const got: Record<string, Record<string, string>> = {}
    for (const name of Object.keys(NOTES)) got[name] = await digest([name])
    got['all'] = await digest(Object.keys(NOTES))
    expect(got).toMatchInlineSnapshot(`
      {
        "all": {
          "document": "583efdee48480623",
          "footnotes": "e509a1cf0a46d849",
          "numbering": "3091ea075404ecff",
          "styles": "5103b3d4c6d04585",
        },
        "footnote": {
          "document": "2ad85702ecd00e38",
          "footnotes": "662a29ef6d15916d",
          "numbering": "5736b84881091e23",
          "styles": "5103b3d4c6d04585",
        },
        "image": {
          "document": "1c20c9a0b8ef3f6a",
          "footnotes": "774ce254f01cde10",
          "numbering": "805a1aa1e744da8e",
          "styles": "5103b3d4c6d04585",
        },
        "list": {
          "document": "31d593d66e712148",
          "footnotes": "774ce254f01cde10",
          "numbering": "3091ea075404ecff",
          "styles": "5103b3d4c6d04585",
        },
        "math": {
          "document": "ea2319b6177cbe12",
          "footnotes": "774ce254f01cde10",
          "numbering": "805a1aa1e744da8e",
          "styles": "5103b3d4c6d04585",
        },
        "table": {
          "document": "515773488d4286d6",
          "footnotes": "774ce254f01cde10",
          "numbering": "805a1aa1e744da8e",
          "styles": "5103b3d4c6d04585",
        },
      }
    `)
  })
})
