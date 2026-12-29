/** 폴더 하나를 함께 쓰는 여러 컴퓨터. 치우기와 빼기 시험이 함께 쓴다 */
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { expect } from 'vitest'
import type { Core } from '../../../src/main/core'
import type { SyncLoss } from '../../../src/shared/types'
import { SyncEngine, type SyncResult } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import type { Released } from '../../../src/main/services/sync/release'
import { SyncStore } from '../../../src/main/services/sync/store'
import { openCore, tempDir } from '../services/helpers'

const DAY = 86_400_000
let clock = Date.parse('2026-01-05T03:00:00Z')
/** 날이 지난다 */
export const later = (days: number): void => { clock += days * DAY }

export interface Pc {
  name: string
  core: Core
  store: SyncStore
  folder: SyncFolder
  mark: string
  /** 앱을 끝내려고 멈출 때인지 */
  stop: () => boolean
  engine(): SyncEngine
  sync(): Promise<SyncResult>
  /** 맞춘 뒤에 뺀다. 뺄 수 없으면 그 까닭을 글자로 돌려준다 */
  release(p: { folder: SyncFolder } | string, agreed?: string[]): Promise<string | Exclude<Released, { why: string }>>
}
export async function link(name: string, core: Core, shared: string, device = randomUUID().replaceAll('-', '').slice(0, 12), fresh = true): Promise<Pc> {
  const store = new SyncStore(core)
  if (fresh) store.setup('t')
  const folder = new SyncFolder(shared, device)
  const mark = await folder.create()
  const pc: Pc = {
    name, core, store, folder, mark, stop: () => false,
    engine: () => new SyncEngine(core, store, pc.folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)), stopped: () => pc.stop() }),
    sync: () => pc.engine().run(mark),
    async release(p, agreed) {
      const e = pc.engine()
      await e.run(mark)
      const r = await e.release(typeof p === 'string' ? p : p.folder.device, agreed)
      return r && 'why' in r ? r.why : r
    }
  }
  return pc
}
export async function team(names: string[], shared = join(tempDir(), 'shared')): Promise<Pc[]> {
  const out: Pc[] = []
  for (const name of names) out.push(await link(name, await openCore(), shared))
  return out
}
export const settle = async (...pcs: Pc[]): Promise<void> => { for (let i = 0; i < 3; i++) for (const p of pcs) await p.sync() }
/** 날마다 켜서 맞춘다 */
export const days = async (n: number, ...pcs: Pc[]): Promise<void> => {
  for (let i = 0; i < n; i++) {
    later(1)
    for (const p of pcs) await p.sync()
  }
}
/** 새 기록. 만든 때도 이 시계를 따른다. 진짜 시계로 적으면 아직 오지 않은 날에 만든 것이 된다 */
export const write = (p: Pc, d: { id?: string; title: string; content: string }): string => {
  const { id } = p.core.entries.create(d)
  p.core.db.run('UPDATE entries SET created_at = ? WHERE id = ?', [new Date((clock += 1000)).toISOString(), id])
  return id
}
export const shaOf = (text: string): string => createHash('sha256').update(text).digest('hex')
export const attach = (p: Pc, entry: string, text: string, name = '표.xlsx'): string => p.core.attachments.addBytes(entry, Buffer.from(text), name, '').id
export const fileIn = (p: Pc, entry: string, name = '표.xlsx'): string => p.core.attachments.resolvePath(name, entry)!
export const save = (f: string, text: string): void => {
  writeFileSync(f, text)
  const t = Date.now() / 1000 - 60 - Math.random() * 30
  utimesSync(f, t, t)
}
/** 폴더에서 이 컴퓨터의 자리 */
export const home = (p: Pc, ...more: string[]): string => join(p.folder.root, 'devices', p.folder.device, ...more)
export const slot = (p: Pc, text: string): string => home(p, 'files', shaOf(text).slice(0, 2), shaOf(text))
export const inSlot = (p: Pc, ...texts: string[]): boolean[] => texts.map((t) => existsSync(slot(p, t)))
export const view = (p: Pc, entry: string): string[] => p.core.attachments.list(entry).map((a) => {
  const f = p.core.attachments.resolvePath(a.filePath, a.entryId)
  return `${a.fileName}=${f && readFileSync(f, 'utf8')}`
}).sort()
export const waiting = (p: Pc): number => p.core.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM sync_waiting')!.n
export const devices = (p: Pc): string[] => readdirSync(join(p.folder.root, 'devices')).sort()
/** 첨부 하나를 맞춘 뒤 첫째 컴퓨터에서 고쳐 저장했다 */
export async function edited(names: string[]): Promise<{ pcs: Pc[]; entry: string }> {
  const pcs = await team(names)
  const entry = pcs[0]!.core.entries.create({ title: '회의', content: '[표](표.xlsx)' }).id
  attach(pcs[0]!, entry, '처음')
  await settle(...pcs)
  save(fileIn(pcs[0]!, entry), '고침')
  await settle(...pcs)
  return { pcs, entry }
}

export const batches = (p: Pc): string[] => (existsSync(home(p, 'items')) ? readdirSync(home(p, 'items')) : []).filter((n) => n.endsWith('.gz')).sort()
/** 묶음을 n개 더 올리고 목록은 적지 못한 채 앱이 꺼진다 */
export async function cutOff(p: Pc, n: number): Promise<void> {
  const before = new Set(batches(p))
  p.stop = () => batches(p).filter((x) => !before.has(x)).length >= n
  await expect(p.sync()).rejects.toThrow()
  p.stop = () => false
}
/** 새로 이은 컴퓨터가 무엇을 받는지 */
export async function fresh(a: Pc, ...more: Pc[]): Promise<Pc> {
  const d = await link('d', await openCore(), a.folder.root)
  await settle(d, a, ...more)
  return d
}
export type Loss = { loss: SyncLoss }

const tree = (root: string, dir = root): string[] =>
  !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((x) => {
    const path = join(dir, x.name)
    return x.isDirectory() ? tree(root, path) : `${relative(root, path)} ${shaOf(readFileSync(path, 'latin1'))}`
  }).sort()
/** 이 컴퓨터의 DB와 첨부, 폴더의 모든 파일 */
export function snapshot(p: Pc): Record<string, unknown> {
  const { db, paths } = p.core
  const tables = db.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%_fts%'").map((t) => t.name)
  return { ...Object.fromEntries(tables.map((t) => [t, db.all(`SELECT * FROM "${t}"`).map((r) => JSON.stringify(r)).sort()])), files: tree(paths.attachments), shared: tree(p.folder.root) }
}
