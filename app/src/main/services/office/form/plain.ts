/** 글만 받는 자리에 적히는 글. 저장하는 쪽과 화면의 미리 보기가 함께 쓴다. `docx`를 불러오지 않는다 */
import { type HRoot } from '../../export/hast'
import { toText } from '../../export/text'

// XML에 적을 수 없는 글자와 번호표 글자
const BAD = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ue000\ue001\ufffe\uffff]/g
export const clean = (text: string): string => text.replace(BAD, '')
/** 줄로 나눈다. 탭은 빈칸 네 칸이 된다 */
export const split = (text: string): string[] => clean(text).replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n').map((t) => t.replace(/\t/g, '    '))

/** 본문의 Markdown을 꾸밈 없는 글로. body는 Markdown → HTML 트리 */
export const plainText = async (markdown: string, body: (markdown: string) => Promise<HRoot>): Promise<string> =>
  split(toText(await body(clean(markdown)))).join('\n')
