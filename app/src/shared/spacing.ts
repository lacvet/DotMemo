/** 띄어쓰기가 달라도 같은 말로 보기. 찾기에만 쓴다. 본문을 바꾸거나 링크를 잇는 곳에서는 쓰지 않는다 */

/** 빈칸을 뺀 말. 한글이 든 세 글자 이상만 느슨하게 찾는다. 두 글자는 '가 시'처럼 엉뚱한 것이 걸린다 */
export function squeeze(text: string): string | null {
  const s = text.replaceAll(' ', '')
  return /[가-힣]/.test(s) && [...s].length >= 3 ? s : null
}
/** 글에 실제로 적힌 모양('견적서검토' → '견적서 검토'). 줄이 바뀐 곳은 잇지 않는다. 없으면 null */
export function written(text: string, term: string): string | null {
  const at = text.toLowerCase().indexOf(term.toLowerCase())
  if (at >= 0) return term
  const s = squeeze(term)
  return s && (new RegExp([...s].map((c) => c.replace(/[.*+?^${}()|[\]\\]/, '\\$&')).join(' *'), 'i').exec(text)?.[0] ?? null)
}
