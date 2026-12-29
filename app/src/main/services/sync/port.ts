/** 폴더 치우기(tidy.ts)와 컴퓨터 빼기(release.ts)가 맞추기의 본체(engine.ts)에서 쓰는 것과, 둘이 함께 쓰는 읽기 */
import type { Core } from '../../core'
import { Latest, type SyncFolder, type Wire } from './folder'
import type { Fields } from './merge'
import type { SyncStore } from './store'

export interface SyncPort {
  readonly core: Core
  readonly store: SyncStore
  readonly folder: SyncFolder
  now(): string
  /** 다른 일에 차례를 넘긴다. 멈춰 달라는 요청이 있었으면 SyncStopped로 끝난다 */
  breathe(): Promise<void>
  /** 첨부의 파일이 이 컴퓨터에 있는 자리 */
  locate(id: string): string | null
  /** 받은 첨부를 이 컴퓨터에 놓을 자리가 있는지 */
  canPlace(w: Wire): boolean
}

/** 다른 일에 차례를 넘기기 전에 한 번에 다루는 수 */
export const CHUNK = 100

/** 첨부의 요약값과 크기. 파일이 없는 첨부면 null */
export const fileOf = (f: Fields | null | undefined): { sha: string; size: number } | null =>
  typeof f?.['sha'] === 'string' ? { sha: f['sha'], size: Number(f['size']) } : null

/**
 * 목록(head.json)에 오르지 않은 묶음. 올리다 꺼졌거나 목록만 늦게 오면 생긴다.
 * 목록의 마지막보다 앞의 것은 다시 묶고 나서 곧 지울 예전 묶음이므로 빼고 본다
 */
export const unlisted = async (folder: SyncFolder, device: string, live: number[]): Promise<number[]> =>
  [...(await folder.batches(device))].filter((n) => n > Math.max(0, ...live)).sort((a, b) => a - b)

/**
 * 컴퓨터 하나가 알리고 있는 묶음 하나. 덜 도착해 읽지 못하면 wires가 null이다. 목록이 없는 컴퓨터는 읽지 못하는 0번 묶음으로 친다.
 * late: 아직 목록에 오르지 않았다. 새로 잇는 컴퓨터는 이것이 아니라 목록에 있는 예전 판을 받는다
 */
export interface Listed { device: string; seq: number; wires: Wire[] | null; late: boolean }
/** 이 컴퓨터를 포함해 폴더에 있는 컴퓨터들의 묶음을 차례로 읽는다 */
export async function* listed({ folder, breathe }: SyncPort, skip = new Set<string>()): AsyncGenerator<Listed> {
  const { list, present } = await folder.peers()
  const own = await folder.head()
  const all = own ? [...list, { device: folder.device, head: own }] : list
  for (const device of present) if (!skip.has(device) && !all.some((p) => p.device === device)) yield { device, seq: 0, wires: null, late: false }
  for (const { device, head } of all) {
    if (skip.has(device)) continue
    const late = device === folder.device ? [] : await unlisted(folder, device, head.live)
    for (const seq of [...head.live, ...late]) {
      yield { device, seq, wires: await folder.readBatch(device, seq), late: late.includes(seq) }
      await breathe()
    }
  }
}

// ── 기다리는 첨부 ──
/** 알림은 받았지만 파일이 없거나 놓을 수 없어 아직 적지 못한 첨부와, 그것을 올린 컴퓨터 */
export interface Waiting { w: Wire; device: string }
export const waitingFor = ({ core }: Pick<SyncPort, 'core'>): Waiting[] =>
  core.db.all<{ item: string }>('SELECT item FROM sync_waiting').map((r) => {
    const { device, ...w } = JSON.parse(r.item) as Wire & { device: string }
    return { w, device }
  })
/** 새로 읽은 것을 기다리던 것과 합쳐, 다른 판에 밀려나지 않은 것과 그것을 올린 컴퓨터. only: 이 컴퓨터가 올린 것만 */
export function gather(port: Pick<SyncPort, 'core'>, fresh: Waiting[], only?: string): Map<Wire, string> {
  const latest = new Latest<Wire>()
  const from = new Map<Wire, string>()
  for (const { w, device } of [...waitingFor(port), ...fresh]) if (latest.add(w)) from.set(w, device)
  return new Map(latest.all().map((w) => [w, from.get(w)!] as const).filter(([, device]) => !only || device === only))
}
export function wait({ core }: Pick<SyncPort, 'core'>, { w, device }: Waiting): void {
  core.db.run('INSERT OR REPLACE INTO sync_waiting (kind,id,item) VALUES (?,?,?)', [w.kind, w.id, JSON.stringify({ ...w, device })])
}
export function arrived({ core }: Pick<SyncPort, 'core'>, w: Pick<Wire, 'kind' | 'id'>): void {
  core.db.run('DELETE FROM sync_waiting WHERE kind = ? AND id = ?', [w.kind, w.id])
}
