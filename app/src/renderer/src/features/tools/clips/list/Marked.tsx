/** 찾은 말에 바탕을 칠한다. 글자는 textContent로만 넣는다 */
import type { ReactElement } from 'react'

export function Marked({ text, q }: { text: string; q: string }): ReactElement {
  const needle = q.trim().toLowerCase()
  const at = needle ? text.toLowerCase().indexOf(needle) : -1
  if (at < 0) return <>{text}</>
  return <>{text.slice(0, at)}<mark>{text.slice(at, at + needle.length)}</mark>{text.slice(at + needle.length)}</>
}
