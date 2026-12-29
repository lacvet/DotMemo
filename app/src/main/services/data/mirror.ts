/** 완성된 백업 파일을 다른 폴더에 그대로 복사한다 */
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { readdir, rm, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { tmpOf } from './backup'
import { ensureSpace, moveFile, syncFile } from './files'
import { findParts, isSplitPath, removeParts, splitBase } from './split'
import { tr } from '../../../shared/i18n'

/**
 * 복사했으면 true. 이름과 크기가 같은 파일이 이미 있으면 건너뛴다(force면 다시 쓴다).
 * 덜 복사된 파일이 백업으로 보이지 않게 임시 이름으로 쓰고 크기를 확인한 뒤 이름을 바꾼다.
 */
export async function copyBackup(path: string, dir: string, o: { force?: boolean; signal?: AbortSignal } = {}): Promise<boolean> {
  const split = isSplitPath(path)
  const manifest = `${splitBase(path)}.manifest`
  // 옮기다 꺼지면 덜 된 것이 온전한 백업으로 보인다. 조각의 수를 적은 목록부터 놓고, 목록이 없으면 마지막 조각부터 놓아 앞이 비게 한다
  const parts = split ? (await findParts(path)).parts : [path]
  const files = split && existsSync(manifest) ? [manifest, ...parts] : parts.reverse()
  const jobs = await Promise.all(files.map(async (from) => ({ from, to: join(dir, basename(from)), size: (await stat(from)).size })))
  const has = await Promise.all(jobs.map(async (j) => (await stat(j.to).catch(() => null))?.size === j.size))
  if (!o.force && has.every(Boolean)) return false
  await ensureSpace(dir, jobs.reduce((n, j) => n + j.size, 0))
  try {
    for (const j of jobs) {
      await pipeline(createReadStream(j.from, { highWaterMark: 1 << 20 }), createWriteStream(tmpOf(j.to)), { signal: o.signal })
      await syncFile(tmpOf(j.to)).catch(() => {}) // 네트워크 폴더에는 이 기능이 없을 수 있다
      if ((await stat(tmpOf(j.to))).size !== j.size) throw new Error(tr('파일이 덜 복사되었습니다: {basename}', { basename: basename(j.to) }))
    }
    if (split) await removeParts(join(dir, basename(path)))
    for (const j of jobs) await moveFile(tmpOf(j.to), j.to)
    return true
  } finally {
    for (const j of jobs) await rm(tmpOf(j.to), { force: true }).catch(() => {})
  }
}
/** 복사하다 꺼져서 남은 임시 파일을 지운다 */
export async function removeLeftovers(dir: string): Promise<void> {
  for (const f of await readdir(dir)) if (/^\..+\.\d+\.tmp$/.test(f)) await rm(join(dir, f), { force: true })
}
