import type { FileHandle } from 'node:fs/promises'
import type { Bytes } from '../../../shared/tools/video'
import { tr } from '../../../shared/i18n'

/** 한 번에 읽을 수 있는 크기. 창이 큰 수를 적어 메모리를 다 쓰지 못하게 한다 */
const MOST = 16 * 1024 * 1024

/** 파일의 한 구간. 파일이 거기서 끝나면 있는 데까지 준다 */
export async function readAt(file: Pick<FileHandle, 'read'>, from: number, to: number): Promise<Bytes> {
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to - from > MOST) throw new Error(tr('읽을 자리가 올바르지 않습니다.'))
  const out = new Uint8Array(to - from)
  let done = 0
  while (done < out.byteLength) {
    const { bytesRead } = await file.read(out, done, out.byteLength - done, from + done)
    if (!bytesRead) break
    done += bytesRead
  }
  return done === out.byteLength ? out : out.slice(0, done)
}
