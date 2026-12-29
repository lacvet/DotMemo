/** PDF: 쪽마다 조각. PDFium을 부르는 곳은 여기뿐이고, PDF를 만났을 때만 읽는다 */
import { readFile, stat } from 'node:fs/promises'
import type { PDFiumLibrary } from '@hyzyla/pdfium'
import wasm from '@hyzyla/pdfium/pdfium.wasm?asset'
import { placed, type Reader, ReadFailure } from './part'

/** PDFium은 파일을 통째로 메모리에 올린다 */
export const PDF_MAX = 50 * 1024 * 1024
/** 권한 값의 복사 비트. 꺼져 있으면 글을 다른 파일로 빼내지 않는다 */
const COPY = 16

let library: Promise<PDFiumLibrary> | null = null
const load = (): Promise<PDFiumLibrary> =>
  (library ??= (async () => (await import('@hyzyla/pdfium')).PDFiumLibrary.init({ wasmBinary: await readFile(wasm) }))())

interface Permissions { module: { _FPDF_GetDocPermissions(document: number): number } }

/** 줄 바꿈이 아닌 제어 문자와 U+FFFE를 지운다 */
const clean = (text: string): string => text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\ufffe]/g, '')

export const readPdf: Reader = async (file, out) => {
  if ((await stat(file)).size > PDF_MAX) throw new ReadFailure('big')
  const bytes = await readFile(file)
  if (!bytes.length) throw new ReadFailure('broken')
  const pdfium = await load()
  const document = await pdfium.loadDocument(bytes).catch((e: unknown) => {
    throw new ReadFailure(/password/i.test(String(e)) ? 'locked' : 'broken', e)
  })
  try {
    const at = (document as unknown as { documentIdx: number }).documentIdx
    if (!((pdfium as unknown as Permissions).module._FPDF_GetDocPermissions(at) & COPY)) throw new ReadFailure('sealed')
    for (let i = 0; i < document.getPageCount(); i++) {
      const page = document.getPage(i)
      let text: string
      try {
        text = clean(page.getText())
      } finally {
        page.close()
      }
      const chunks = placed(out, { place: 'page', no: i + 1 })
      if (text.trim() && !(chunks.line(text) && chunks.end())) return
    }
  } catch (e) {
    throw e instanceof ReadFailure ? e : new ReadFailure('broken', e)
  } finally {
    document.destroy()
  }
}
