/** 빠른 메모를 본문에 넣는 형식. 구버전과 같다 */
export const captureBody = (text: string, time: string): string => `> ⚡ ${time}\n\n${text}`

/** 기존 본문은 한 글자도 바꾸지 않고 끝에만 덧붙인다. 줄바꿈 방식도 본문을 따른다 */
export const appendCapture = (content: string, text: string, time: string): string => appendText(content, captureBody(text, time))
export function appendText(content: string, text: string): string {
  const eol = content.includes('\r\n') ? '\r\n' : '\n'
  const add = text.replace(/\r?\n/g, eol)
  if (!content.trim()) return content + add
  return content + eol.repeat(/(\r?\n){2}$/.test(content) ? 0 : /\r?\n$/.test(content) ? 1 : 2) + add
}
/** 줄 앞의 글머리. '12. 24. 송년회'처럼 날짜로 시작하는 줄이 있어, 번호는 체크 상자가 붙었을 때만 뗀다 */
export const BULLET = /^\s*(?:[-*+]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+\[[ xX]\]\s+)/
/** 첫 줄 앞 40자를 제목으로 쓴다 */
export function captureTitle(text: string): string {
  const line = text.split(/\r?\n/).find((l) => l.trim())?.trim() ?? ''
  const title = BULLET.test(line) ? line.replace(BULLET, '') : line.replace(/^(#{1,6}\s+|>\s*)/, '')
  const chars = [...title]
  return chars.length > 40 ? `${chars.slice(0, 40).join('')}…` : title
}
