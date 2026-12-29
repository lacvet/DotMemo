/** 글 파일의 앞부분을 읽는다. 파일이 몇 GB여도 읽는 양은 같다 */
import { open } from 'node:fs/promises'
import type { FileText } from '../../shared/types'
import { decodeText } from './import-files'

const MAX_BYTES = 256 * 1024

/** 글자 가운데에서 자르지 않는다. 줄 끝이 있으면 거기까지, 없으면 덜 읽힌 마지막 글자만 뺀다 */
export function wholeHead(b: Buffer): Buffer {
  const wide = (b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)
  if (wide) return b.subarray(0, b.length - (b.length % 2))
  const line = b.lastIndexOf(0x0a)
  if (line > 0) return b.subarray(0, line)
  let at = b.length - 1
  while (at > 0 && at > b.length - 4 && (b[at]! & 0xc0) === 0x80) at--
  const lead = b[at] ?? 0
  const need = lead >= 0xf0 ? 4 : lead >= 0xe0 ? 3 : lead >= 0xc0 ? 2 : 1
  return need > b.length - at ? b.subarray(0, at) : b
}
export async function headText(file: string, max = MAX_BYTES): Promise<FileText> {
  const h = await open(file, 'r')
  try {
    const { size } = await h.stat()
    const { buffer, bytesRead } = await h.read(Buffer.alloc(Math.min(size, max)), 0)
    const more = size > bytesRead
    return { text: decodeText(more ? wholeHead(buffer.subarray(0, bytesRead)) : buffer.subarray(0, bytesRead)), more }
  } finally {
    await h.close()
  }
}
