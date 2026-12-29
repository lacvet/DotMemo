/** 분할 백업. 형식은 구버전과 같다: 이름.zip.part001… + 이름.zip.manifest */
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { open, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { ensureSpace, moveFile, type ProgressFn, syncFile } from './files'
import { listed, tr } from '../../../shared/i18n'

const PART = /\.part(\d{3,})$/i
const MANIFEST = /\.manifest$/i
export const isSplitPath = (p: string): boolean => PART.test(p) || MANIFEST.test(p)
export const splitBase = (p: string): string => p.replace(PART, '').replace(MANIFEST, '')

export async function splitFile(source: string, base: string, chunkSize: number): Promise<string[]> {
  const total = (await stat(source)).size
  const parts: { path: string; size: number }[] = []
  const tmp = (p: string): string => `${p}.tmp`
  const manifest = `${base}.manifest`
  const placed: string[] = []
  try {
    for (let at = 0; at < total; at += chunkSize) {
      const path = `${base}.part${String(parts.length + 1).padStart(3, '0')}`
      const size = Math.min(chunkSize, total - at)
      parts.push({ path, size })
      await pipeline(createReadStream(source, { start: at, end: at + size - 1 }), createWriteStream(tmp(path)))
      await syncFile(tmp(path))
    }
    // 조각이 몇 개인지 먼저 적는다. 이름을 바꾸다 꺼지면 앞의 조각만 있는 백업이 온전한 것으로 보인다
    await writeFile(tmp(manifest), JSON.stringify({
      original_name: basename(base), total_size: total, chunk_size: chunkSize, part_count: parts.length, created_at: new Date().toISOString(),
      parts: parts.map((p, i) => ({ index: i + 1, filename: basename(p.path), size: p.size }))
    }, null, 2))
    await syncFile(tmp(manifest))
    for (const path of [manifest, ...parts.map((p) => p.path)]) {
      await moveFile(tmp(path), path)
      placed.push(path)
    }
    // 같은 이름으로 더 많이 나눴던 예전 조각이 섞이면 복원할 수 없다
    for (const [n, path] of await partFiles(base)) if (n > parts.length) await rm(path, { force: true })
  } catch (e) {
    for (const p of [...placed, tmp(manifest), ...parts.map((x) => tmp(x.path))]) await rm(p, { force: true })
    throw e
  }
  return parts.map((p) => p.path)
}

/** 같은 백업의 조각: 번호 → 경로 */
async function partFiles(base: string): Promise<Map<number, string>> {
  const name = basename(base).normalize('NFC').toLowerCase()
  const found = new Map<number, string>()
  for (const f of await readdir(dirname(base))) {
    const m = PART.exec(f)
    if (m && f.replace(PART, '').normalize('NFC').toLowerCase() === name) found.set(Number(m[1]), join(dirname(base), f))
  }
  return found
}
/** 조각이 모자라도 남은 것을 모두 지운다 */
export async function removeParts(path: string): Promise<void> {
  const base = splitBase(path)
  for (const p of [...(await partFiles(base)).values(), `${base}.manifest`]) await rm(p, { force: true })
}

/** 조각 하나(또는 .manifest)만 받아도 같은 폴더의 나머지를 찾아 순서대로 반환한다. 빠진 조각이 있으면 알린다. */
export async function findParts(path: string): Promise<{ parts: string[]; size: number }> {
  const base = splitBase(path)
  const found = await partFiles(base)
  let count = Math.max(0, ...found.keys())
  let total: number | null = null
  if (existsSync(`${base}.manifest`)) {
    try {
      const m = JSON.parse((await readFile(`${base}.manifest`, 'utf8')).replace(/^\uFEFF/, '')) as { part_count?: number; total_size?: number }
      count = Math.max(count, m.part_count ?? 0)
      total = m.total_size ?? null
    } catch {
      /* 목록 파일이 깨졌어도 조각이 모두 있으면 합칠 수 있다 */
    }
  }
  if (!count) throw new Error(tr('분할 백업의 조각 파일(.part001 …)을 찾을 수 없습니다.'))
  const missing = Array.from({ length: count }, (_, i) => i + 1).filter((i) => !found.has(i))
  if (missing.length) throw new Error(tr('분할 백업의 {missing}번째 조각이 없습니다. 모든 조각을 같은 폴더에 두고 다시 시도하세요.', { missing: listed(missing.map(String)) }))
  const parts = Array.from({ length: count }, (_, i) => found.get(i + 1)!)
  let size = 0
  for (const p of parts) size += (await stat(p)).size
  if (total !== null && total !== size) throw new Error(tr('분할 백업의 크기가 목록과 다릅니다. 조각 파일이 덜 복사되었는지 확인하세요.'))
  return { parts, size }
}

export async function joinParts(path: string, target: string, progress: ProgressFn): Promise<void> {
  const { parts, size } = await findParts(path)
  await ensureSpace(dirname(target), size)
  const out = await open(target, 'wx')
  let done = 0
  try {
    for (const [i, p] of parts.entries()) {
      progress(Math.round((100 * done) / Math.max(1, size)), tr('조각 합치는 중 {n}/{n2}', { n: i + 1, n2: parts.length }))
      for await (const c of createReadStream(p, { highWaterMark: 1 << 20 })) {
        await out.write(c as Buffer)
        done += (c as Buffer).length
      }
    }
  } finally {
    await out.close()
  }
}
