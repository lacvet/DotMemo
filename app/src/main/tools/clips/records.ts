/** 모은 것의 파일 이름과 담는 꼴. 한 건은 길이 4바이트와 암호로 바꾼 것이다. 무엇을 적고 지울지는 store가 정한다 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { localDate } from '../../../shared/text'
import { type Clip, CLIP_LIMITS } from '../../../shared/tools/clips'
import type { Vault } from './vault'

export const PINS = 'pins.clips'
export const RECORDS = /^(?:pins|\d{4}-\d{2}-\d{2})\.clips$/
/** 이 폴더에서 우리가 지워도 되는 것 */
export const OURS = /^(?:key|(?:pins|\d{4}-\d{2}-\d{2})\.clips|[0-9a-f-]{36}\.pic)(?:\.tmp)?$/
/** 날짜 파일과 그 임시 파일. 이름만으로 그날을 안다 */
const DATED = /^(\d{4})-(\d{2})-(\d{2})\.clips(?:\.tmp)?$/
const day = (at: number): string => localDate(new Date(at))
export const fileOf = (c: Clip): string => (c.pinned ? PINS : `${day(c.at)}.clips`)
export const picName = (id: string): string => `${id}.pic`
/** 정리는 하지 못해도 여는 것을 막지 않는다. 다음에 열 때 다시 한다 */
export const later = (e: unknown): void => console.warn(`[clips] tidy: ${(e as NodeJS.ErrnoException).code ?? (e as Error).name}`)

export const sized = (data: Buffer): Buffer => {
  const head = Buffer.alloc(4)
  head.writeUInt32LE(data.length)
  return Buffer.concat([head, data])
}

/** 그날이 다 지난 날짜 파일 */
export function pastDay(name: string, cutoff: number): boolean {
  const m = DATED.exec(name)
  return !!m && new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + 1).getTime() <= cutoff
}

/** 기간, 개수, 그림의 합계를 넘은 것. 오래된 것부터다. 고정한 것은 두고 센다. items는 새것부터다 */
export function overdue(items: readonly Clip[], cutoff: number, imageBytes: number): Set<string> {
  const gone = new Set<string>()
  let kept = 0
  for (const c of items) {
    if (c.pinned) continue
    if (c.at < cutoff || kept >= CLIP_LIMITS.items) gone.add(c.id)
    else kept++
  }
  let bytes = items.reduce((n, c) => n + (gone.has(c.id) ? 0 : (c.picture?.bytes ?? 0)), 0)
  for (let i = items.length - 1; i >= 0 && bytes > imageBytes; i--) {
    const c = items[i]!
    if (c.pinned || !c.picture || gone.has(c.id)) continue
    gone.add(c.id)
    bytes -= c.picture.bytes
  }
  return gone
}

export async function namesIn(dir: string): Promise<string[]> {
  try {
    return await readdir(dir)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
}

/** 모은 것의 파일을 모두 읽는다. 그사이 없어진 것 말고 하나라도 읽지 못하면 던진다 */
export async function readRecords(dir: string, names: readonly string[]): Promise<Map<string, Buffer>> {
  const read = new Map<string, Buffer>()
  for (const name of names.filter((n) => RECORDS.test(n))) {
    try {
      read.set(name, await readFile(join(dir, name)))
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    }
  }
  return read
}

/** 읽은 것을 푼다. broken은 잘리거나 깨졌거나 겹친 것이 있어 다시 적을 파일이다 */
export function decode(vault: Vault, records: ReadonlyMap<string, Buffer>): { found: Map<string, Clip>; broken: Set<string> } {
  const found = new Map<string, Clip>()
  const from = new Map<string, string>()
  const broken = new Set<string>()
  for (const [name, data] of records) {
    let at = 0
    while (at < data.length) {
      const length = at + 4 <= data.length ? data.readUInt32LE(at) : -1
      if (length < 0 || at + 4 + length > data.length) { broken.add(name); break }
      try {
        const clip = JSON.parse(vault.open(data.subarray(at + 4, at + 4 + length), name).toString()) as Clip
        // 옮기다가 꺼지면 두 파일에 있다. 고정한 쪽, 아니면 새 쪽을 남기고 다른 파일은 다시 적는다
        const had = found.get(clip.id)
        if (!had || name === PINS || (!had.pinned && clip.at > had.at)) {
          if (had) broken.add(from.get(clip.id)!)
          found.set(clip.id, clip)
          from.set(clip.id, name)
        } else broken.add(name)
      } catch {
        broken.add(name)
      }
      at += 4 + length
    }
    if (!data.length) broken.add(name)
  }
  return { found, broken }
}
