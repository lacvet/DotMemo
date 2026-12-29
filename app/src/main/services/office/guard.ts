/** 양식을 열기 전의 검사: 매크로, 암호, 문서 보안, 전자 서명, 크기. 파일은 읽기만 한다 */
import { open, stat } from 'node:fs/promises'
import { extname } from 'node:path'
import type { FormProblem } from '../../../shared/form/types'
import { ZipReader } from '../data/zip'

export class FormRefused extends Error {
  constructor(readonly problem: FormProblem, cause?: unknown) {
    super(problem, { cause })
  }
}

export const LIMITS = { file: 20 * 1024 ** 2, part: 30 * 1024 ** 2, total: 200 * 1024 ** 2, blanks: 2000 }
/** 암호를 건 .docx와 예전 .doc이 함께 쓰는 그릇의 앞 8바이트 */
const COMPOUND = 'd0cf11e0a1b11ae1'
export interface Part { name: string; data: Buffer }

async function firstBytes(path: string): Promise<string> {
  const file = await open(path, 'r')
  try {
    const { buffer, bytesRead } = await file.read(Buffer.alloc(8), 0, 8, 0)
    return buffer.subarray(0, bytesRead).toString('hex')
  } finally {
    await file.close()
  }
}

/** 열어도 되는 양식이면 그 안의 파일을 모두 읽어 돌려준다. 아니면 FormRefused */
export async function readForm(path: string): Promise<{ parts: Part[]; modified: number }> {
  const ext = extname(path).toLowerCase()
  const info = await stat(path).catch((e: unknown) => { throw new FormRefused('missing', e) })
  if (!info.isFile()) throw new FormRefused('missing')
  if (ext === '.docm' || ext === '.dotm') throw new FormRefused('macro')
  if (info.size > LIMITS.file) throw new FormRefused('big')
  const head = await firstBytes(path).catch((e: unknown) => { throw new FormRefused('unreadable', e) })
  if (head === COMPOUND) throw new FormRefused('encrypted')
  const zip = await ZipReader.open(path).catch((e: unknown) => { throw new FormRefused('unreadable', e) })
  try {
    if (zip.entries.some((e) => /(^|\/)vbaProject\.bin$/i.test(e.name))) throw new FormRefused('macro')
    if (zip.entries.some((e) => /^_xmlsignatures\//i.test(e.name))) throw new FormRefused('signed')
    if (zip.totalSize > LIMITS.total || zip.entries.some((e) => /\.(xml|rels)$/i.test(e.name) && e.size > LIMITS.part)) throw new FormRefused('big')
    if (!zip.find('word/document.xml') || !zip.find('[Content_Types].xml')) throw new FormRefused('unreadable')
    const parts: Part[] = []
    for (const entry of zip.entries) {
      const data = await zip.read(entry).catch((e: unknown) => { throw new FormRefused('unreadable', e) })
      if (/\.(xml|rels)$/i.test(entry.name)) {
        // UTF-16으로 쓴 XML과 문서 형식 선언은 Word가 만들지 않는다
        const start = data.subarray(0, 4096)
        if (start[0] === 0xff || start[0] === 0xfe || start.includes('<!DOCTYPE')) throw new FormRefused('unreadable')
        if (entry.name === '[Content_Types].xml' && data.includes('macroEnabled')) throw new FormRefused('macro')
      }
      parts.push({ name: entry.name, data })
    }
    return { parts, modified: info.mtimeMs }
  } finally {
    zip.close()
  }
}
