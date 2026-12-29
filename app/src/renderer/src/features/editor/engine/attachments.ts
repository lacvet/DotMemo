import { isFileLink } from '../../../../../shared/file-link'

/** 구버전 첨부 링크 스캐너. Windows 경로는 공백·백슬래시 때문에 표준 문법으로는 링크가 아니다 (명세 2.5) */
export interface AttachmentLink {
  start: number
  end: number
  image: boolean
  label: string
  dest: string
  file: string
}
const WIN_DEST = /\]\(((?:[A-Za-z]:[\\/]|\\\\)[^\r\n]*)/g
const SIZE_FRAGMENT = /#snotion-width=(\d+)$/i
const SIZE_LEGACY = /\s+=(\d+)x(\d*)$/

export const baseName = (dest: string): string => dest.replace(SIZE_FRAGMENT, '').replace(SIZE_LEGACY, '').split(/[\\/]/).pop()!
function balanced(s: string): boolean {
  let d = 0
  for (const c of s) {
    if (c === '(') d++
    else if (c === ')' && --d < 0) return false
  }
  return d === 0
}
export function scanAttachmentLinks(line: string, known: ReadonlySet<string> = new Set()): AttachmentLink[] {
  const out: AttachmentLink[] = []
  WIN_DEST.lastIndex = 0
  for (let m: RegExpExecArray | null; (m = WIN_DEST.exec(line)); ) {
    const rest = m[1]!
    const cands: string[] = []
    for (let i = rest.indexOf(')'); i >= 0; i = rest.indexOf(')', i + 1)) cands.push(rest.slice(0, i))
    const dest =
      cands.find((d) => known.has(baseName(d))) ??
      cands.find((d) => balanced(d) && /\.[A-Za-z0-9]{1,10}$/.test(baseName(d))) ??
      cands.find(balanced) ??
      cands[0]
    if (dest === undefined) continue
    let depth = 1
    let open = m.index - 1
    for (; open >= 0; open--) {
      if (line[open] === ']') depth++
      else if (line[open] === '[' && --depth === 0) break
    }
    if (open < 0) continue
    const image = line[open - 1] === '!'
    const end = m.index + 2 + dest.length + 1
    out.push({ start: image ? open - 1 : open, end, image, label: line.slice(open + 1, m.index), dest, file: baseName(dest) })
    WIN_DEST.lastIndex = end
  }
  return out
}

export interface ImageAttrs {
  alt: string
  dest: string
  width: number | null
  height: number | null
  align: 'center' | 'right' | null
  /** 어두운 화면에서 색을 뒤집는다 */
  invert: boolean
}
/** 크기·정렬 표기 네 가지(#snotion-width, |300x200, |center, ' =300x')와 |invert를 읽는다. |invert는 구버전이 정렬을 읽을 수 있게 정렬 앞에 온다 */
export function readImage(label: string, dest: string): ImageAttrs {
  let width: number | null = null
  let height: number | null = null
  let align: ImageAttrs['align'] = null
  let alt = label
  let m = SIZE_FRAGMENT.exec(dest)
  if (m) {
    width = Number(m[1])
    dest = dest.slice(0, m.index)
  } else if ((m = SIZE_LEGACY.exec(dest))) {
    width = Number(m[1])
    height = m[2] ? Number(m[2]) : null
    dest = dest.slice(0, m.index)
  }
  if ((m = /\|(\d+)(?:x(\d+))?$/.exec(alt))) {
    width ??= Number(m[1])
    height ??= m[2] ? Number(m[2]) : null
    alt = alt.slice(0, m.index)
  }
  if ((m = /\|(center|right)$/i.exec(alt))) {
    align = m[1]!.toLowerCase() as ImageAttrs['align']
    alt = alt.slice(0, m.index)
  }
  const invert = /\|invert$/i.test(alt)
  if (invert) alt = alt.slice(0, -'|invert'.length)
  return { alt, dest, width, height, align, invert }
}

/** 공백·괄호가 있으면 꺾쇠로 감싼다. Windows 경로는 구버전 표기 그대로 둔다 */
export function writeDest(dest: string): string {
  if (/^(?:[A-Za-z]:[\\/]|\\\\)/.test(dest) || !/[\s()<>]/.test(dest)) return dest
  return `<${dest.replace(/[<>]/g, (c) => encodeURIComponent(c))}>`
}
/** 웹 주소가 아니라 첨부 파일을 가리키는 참조인가. 밖에 있는 파일의 file: 주소는 웹 주소처럼 링크로 다룬다 */
export function isFileRef(dest: string): boolean {
  if (/^file:/i.test(dest)) return !isFileLink(dest)
  if (/^(?:[A-Za-z]:[\\/]|\\\\)/i.test(dest)) return true
  return !/^(?:[a-z][a-z0-9+.-]*:|[#/.]|www\.)/i.test(dest) && /^[^/\\]+[\\/].*[^/\\]+\.[A-Za-z0-9]{1,10}$/.test(dest)
}
export const isImageName = (name: string): boolean => /\.(?:jpe?g|png|gif|bmp|webp|svg|avif)$/i.test(name)
