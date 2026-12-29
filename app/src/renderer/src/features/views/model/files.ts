/** 첨부 파일 종류 */
import type { Attachment } from '../../../../../shared/types'
import { type Msg, same, trLater } from '../../../../../shared/i18n'

export type Kind = 'image' | 'pdf' | 'doc' | 'media' | 'etc'
export const KIND_LABEL: Record<Kind, Msg> = { image: trLater('이미지'), pdf: same('PDF'), doc: trLater('문서'), media: trLater('영상·소리'), etc: trLater('기타') }
type File = Pick<Attachment, 'mimeType' | 'fileName' | 'isImage'>
/** 그림이 없는 파일의 종류를 글로 적는다. 확장자가 없거나 길면 적지 않는다 */
export function extOf(name: string): string {
  const ext = /\.([\p{L}\p{N}]{1,5})$/u.exec(name)?.[1] ?? ''
  return ext.toUpperCase()
}
/** 종류를 알아보게 하는 색. 이름을 함께 적으므로 색으로만 알리지 않는다 */
export function toneOf(a: File): string {
  const ext = extOf(a.fileName)
  if (/^(XLSX?|CSV|ODS)$/.test(ext)) return 'var(--success)'
  if (kindOf(a) === 'pdf' || /^(PPTX?|ODP)$/.test(ext)) return 'var(--danger)'
  return kindOf(a) === 'doc' ? 'var(--info)' : 'var(--text-2)'
}
export function kindOf(a: File): Kind {
  const ext = a.fileName.slice(a.fileName.lastIndexOf('.') + 1).toLowerCase()
  if (a.isImage || a.mimeType.startsWith('image/')) return 'image'
  if (a.mimeType === 'application/pdf' || ext === 'pdf') return 'pdf'
  if (/^(video|audio)\//.test(a.mimeType)) return 'media'
  if (a.mimeType.startsWith('text/') || /^(docx?|xlsx?|pptx?|hwpx?|odt|ods|odp|rtf|md|txt|csv|json)$/.test(ext)) return 'doc'
  return 'etc'
}
