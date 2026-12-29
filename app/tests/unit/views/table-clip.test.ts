/** 정리를 표로 복사했을 때 Excel의 칸에 나뉘어 들어가는 모양 */
import { describe, expect, it } from 'vitest'
import { parseTsv } from '../../../src/renderer/src/features/views/model/sheet'
import { tableClip } from '../../../src/renderer/src/features/views/model/table-clip'

describe('표로 복사', () => {
  const rows = [['프로젝트', '내용', '날짜', '횟수'], ['새 포장', '=1+1 <확인> & 끝', '2026-11-05', '1'], ['', '"큰" 상자\t3-1\n도면', '2026-12-01', '12']]
  it('줄마다 칸 수가 같고, 다시 붙여 넣으면 같은 칸으로 나뉜다', () => {
    const { text } = tableClip(rows)
    expect(parseTsv(text)).toEqual([rows[0], ['새 포장', "'=1+1 <확인> & 끝", '2026-11-05', '1'], ['', '"큰" 상자 3-1 도면', '2026-12-01', '12']])
  })
  it('글은 글자로 두고, 날짜와 수만 Excel이 읽게 한다', () => {
    const { html } = tableClip(rows)
    const cells = [...html.matchAll(/<td([^>]*)>([^<]*)<\/td>/g)].map((m) => [m[2], m[1]!.includes("mso-number-format:'\\@'")])
    expect(cells).toEqual([['새 포장', true], ['=1+1 &lt;확인&gt; &amp; 끝', true], ['2026-11-05', false], ['1', false], ['', false], ['"큰" 상자 3-1 도면', true], ['2026-12-01', false], ['12', false]])
    expect(html.match(/<tr>/g)).toHaveLength(3)
    expect(html).toContain('<thead><tr><th>프로젝트</th><th>내용</th>')
  })
})
