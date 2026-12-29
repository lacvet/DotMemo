/** 표를 Excel의 칸에 나뉘어 들어가는 모양으로 바꾼다. Excel과 Word는 html을, 메모장은 탭으로 나눈 text를 쓴다. */
import { noFormula } from './csv'

/** Excel이 날짜와 수로 읽어야 정렬하고 더할 수 있는 칸 */
const VALUE = /^(?:\d{4}-\d{2}-\d{2}|\d+)$/
const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** 나머지 칸은 글자로 두게 한다. 그러지 않으면 '3-1 도면'의 '3-1'이 날짜가 되고 '=1+1'이 계산된다 */
const TEXT = ` style="mso-number-format:'\\@'"`
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim()
/** 따옴표로 시작하는 칸은 Excel이 다음 따옴표까지 한 칸으로 읽는다 */
const tab = (s: string): string => (s.startsWith('"') ? `"${s.replace(/"/g, '""')}"` : noFormula(s))

/** 첫 줄은 열 이름이다 */
export function tableClip(rows: readonly (readonly string[])[]): { html: string; text: string } {
  const [head = [], ...rest] = rows.map((r) => r.map(flat))
  const line = (cells: string[]): string => `<tr>${cells.join('')}</tr>`
  return {
    html: `<table border="1" cellspacing="0" cellpadding="4"><thead>${line(head.map((c) => `<th>${esc(c)}</th>`))}</thead><tbody>${rest.map((r) => line(r.map((c) => `<td${VALUE.test(c) || !c ? '' : TEXT}>${esc(c)}</td>`))).join('')}</tbody></table>`,
    text: [head, ...rest].map((r) => `${r.map(tab).join('\t')}\r\n`).join('')
  }
}
