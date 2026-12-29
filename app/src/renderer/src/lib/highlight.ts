/** 강조 표시용 조각. 정규식을 쓰지 않아 특수문자가 있어도 안전하다 */
export function highlight(text: string, terms: readonly string[]): { text: string; hit: boolean }[] {
  const lower = text.toLowerCase()
  const marks = terms.map((t) => t.toLowerCase()).filter(Boolean)
  // 소문자로 바꾸면 길이가 달라지는 글자(İ 등)가 있으면 위치가 어긋나므로 강조하지 않는다
  if (!marks.length || lower.length !== text.length) return [{ text, hit: false }]
  const out: { text: string; hit: boolean }[] = []
  let at = 0
  while (at < text.length) {
    let next = -1
    let len = 0
    for (const m of marks) {
      const i = lower.indexOf(m, at)
      if (i >= 0 && (next < 0 || i < next || (i === next && m.length > len))) {
        next = i
        len = m.length
      }
    }
    if (next < 0) break
    if (next > at) out.push({ text: text.slice(at, next), hit: false })
    out.push({ text: text.slice(next, next + len), hit: true })
    at = next + len
  }
  if (at < text.length) out.push({ text: text.slice(at), hit: false })
  return out
}
