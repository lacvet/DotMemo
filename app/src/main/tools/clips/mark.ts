/** 이 컴퓨터에서 켰다는 표시. 설정의 번호와 같아야 다시 모은다. 'off'는 지우는 중이다 */
import { mkdir, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const FILE = 'on'

/** 표시가 없으면 null. 있는데 읽지 못하면 던진다. 읽지 못한 것을 없는 것으로 보면 켤 때 모은 것을 비운다 */
export const readMark = (dir: string): Promise<string | null> => readFile(join(dir, FILE), 'utf8').catch((e: NodeJS.ErrnoException) => {
  if (e.code === 'ENOENT') return null
  throw e
})
export async function writeMark(dir: string, value: string): Promise<void> {
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, FILE), value, { flush: true })
}
/** 표시를 지우고, 남은 것이 없으면 폴더도 지운다 */
export async function removeMark(dir: string): Promise<void> {
  await rm(join(dir, FILE), { force: true })
  await rmdir(dir).catch(() => {})
}
