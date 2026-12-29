/** 긴 글을 색인에 넣을 조각으로 나눈다. 앞 조각의 끝을 겹쳐 경계에 걸친 말도 한 조각에 온전히 있게 한다 */
export const PIECE = 4000
export const OVERLAP = 64

export interface Piece {
  text: string
  /** 줄마다 시트의 행 번호 */
  rows?: number[]
}

const isHigh = (code: number): boolean => code >= 0xd800 && code <= 0xdbff
const lines = (s: string): number => {
  let n = 0
  for (let i = s.indexOf('\n'); i >= 0; i = s.indexOf('\n', i + 1)) n++
  return n
}

/**
 * 줄을 차례로 받아 PIECE만큼 차면 내보낸다. 통째로 모으지 않아 큰 시트도 메모리를 적게 쓴다.
 * emit이 false를 돌려주면(한도) 거기서 멈추고, 그 뒤의 line과 end도 false다
 */
export function chunker(emit: (piece: Piece) => boolean): { line(text: string, row?: number): boolean; end(): boolean } {
  let held = ''
  let rows: number[] = []
  /** 아직 내보낸 적 없는 글이 있다. 겹친 끝만 남았으면 다시 내보내지 않는다 */
  let fresh = false
  let open = true
  const cut = (): void => {
    let end = PIECE
    if (isHigh(held.charCodeAt(end - 1))) end++
    const out = held.slice(0, end)
    let from = end - OVERLAP
    if (isHigh(held.charCodeAt(from - 1))) from--
    const skipped = lines(held.slice(0, from))
    open = emit({ text: out, ...(rows.length && { rows: rows.slice(0, lines(out) + 1) }) })
    fresh = held.length > end
    held = held.slice(from)
    rows = rows.slice(skipped)
  }
  return {
    line(text, row) {
      if (!open) return false
      if (row !== undefined) rows.push(row)
      const next = text.normalize('NFC')
      held = held || fresh ? `${held}\n${next}` : next
      fresh = true
      while (open && held.length > PIECE) cut()
      return open
    },
    end() {
      if (open && fresh && held) open = emit({ text: held, ...(rows.length && { rows }) })
      held = ''
      rows = []
      fresh = false
      return open
    }
  }
}

/** 글 하나를 조각으로 */
export function pieces(text: string): Piece[] {
  const out: Piece[] = []
  const c = chunker((p) => out.push(p) > 0)
  c.line(text)
  c.end()
  return out
}
