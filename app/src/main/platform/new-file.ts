/** 저장 폴더에 새 파일을 만든다. 있는 파일은 덮어쓰지 않는다. Electron에 의존하지 않는다 */
import { randomUUID } from 'node:crypto'
import { access, link, mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import type { Writing } from '../tools/common/host'

const exists = (p: string): Promise<boolean> => access(p).then(() => true, () => false)
/** 파일 이름에 쓸 수 없는 글자를 뺀다. 폴더를 벗어나지 못한다 */
export function plainName(name: string): string {
  const ext = extname(name).replace(/[^.\p{L}\p{N}]/gu, '')
  const base = basename(name, extname(name)).replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 120)
  // 윈도우가 장치 이름으로 쓰는 것은 파일로 만들 수 없다
  return `${/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(base) ? `${base}_` : base || 'DotMemo'}${ext}`
}
export const put = async (path: string, data: Writing): Promise<void> => (typeof data === 'function' ? data(path) : writeFile(path, data))

/** 그 이름이 비어 있으면 붙인다 */
async function take(part: string, to: string): Promise<boolean> {
  try {
    // 이름만 하나 더 붙인다. 그 이름이 있으면 실패하므로 덮어쓸 일이 없다
    await link(part, to)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST' || (await exists(to))) return false
    // 이름을 더 붙일 수 없는 디스크(exFAT, 공유 폴더)
    await rename(part, to)
    return true
  }
  await rm(part, { force: true })
  return true
}
/** 임시 자리에 다 쓴 뒤 이름을 붙인다. 같은 이름이 있으면 번호를 붙인다. 만든 파일의 자리를 돌려준다 */
export async function newFile(dir: string, name: string, data: Writing): Promise<string> {
  await mkdir(dir, { recursive: true })
  const plain = plainName(name)
  const ext = extname(plain)
  const base = basename(plain, ext)
  const part = join(dir, `.${randomUUID()}.part`)
  try {
    await put(part, data)
    for (let i = 1; ; i++) {
      const to = join(dir, i === 1 ? plain : `${base} (${i})${ext}`)
      if (await take(part, to)) return to
    }
  } catch (e) {
    await rm(part, { force: true })
    throw e
  }
}
