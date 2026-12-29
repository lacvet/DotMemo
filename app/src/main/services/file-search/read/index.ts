/** 종류마다 읽는 함수. 파일 하나에서 가져오는 글의 양은 여기서 막는다 */
import { type FileKind, isOldFormat } from '../../../../shared/file-search'
import { readCaptions } from './captions'
import { readDocx } from './docx'
import { type Out, type Reader, ReadFailure } from './part'
import { readPdf } from './pdf'
import { readPlain } from './plain'
import { readPptx } from './pptx'
import { readXlsx } from './xlsx'

export { type Out, type Part, ReadFailure } from './part'

/** 파일 하나에서 가져오는 글자 수 */
export const MAX_CHARS = 2_000_000

export type DocumentKind = Exclude<FileKind, 'image'>
const READERS: Readonly<Record<DocumentKind, Reader>> = { pdf: readPdf, docx: readDocx, xlsx: readXlsx, pptx: readPptx, plain: readPlain, cue: readCaptions }

/** 문서를 읽어 조각을 차례로 준다. 읽지 못하면 ReadFailure, cut은 앞부분만 읽은 것이다 */
export async function readDocument(kind: DocumentKind, file: string, out: Out, max = MAX_CHARS): Promise<{ cut: boolean; chars: number }> {
  if (isOldFormat(file)) throw new ReadFailure('old')
  let chars = 0
  let full = false
  const cut = await READERS[kind](file, (part) => {
    if (full) return false
    if (chars + part.text.length > max) {
      full = true
      const text = part.text.slice(0, max - chars)
      chars += text.length
      if (text) out({ ...part, text, ...(part.rows && { rows: part.rows.slice(0, text.split('\n').length) }) })
      return false
    }
    chars += part.text.length
    return out(part)
  })
  return { cut: full || cut === true, chars }
}
