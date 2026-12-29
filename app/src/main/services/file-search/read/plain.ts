/** 글 파일(txt, md, csv, log). 큰 파일은 앞부분만 */
import { open } from 'node:fs/promises'
import { wholeHead } from '../../file-text'
import { decodeText } from '../../import-files'
import { placed, type Reader } from './part'

export const PLAIN_MAX = 8 * 1024 * 1024

/** 파일의 글. 큰 파일은 앞부분만 읽고 cut이다 */
export async function readPlainText(file: string): Promise<{ text: string; cut: boolean }> {
  const handle = await open(file, 'r')
  try {
    const { size } = await handle.stat()
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(Math.min(size, PLAIN_MAX)), 0)
    const cut = size > bytesRead
    const head = buffer.subarray(0, bytesRead)
    return { text: decodeText(cut ? wholeHead(head) : head), cut }
  } finally {
    await handle.close()
  }
}

export const readPlain: Reader = async (file, out) => {
  const { text, cut } = await readPlainText(file)
  const chunks = placed(out, { place: 'body' })
  for (const line of text.split(/\r?\n/)) if (!chunks.line(line)) return cut
  chunks.end()
  return cut
}
