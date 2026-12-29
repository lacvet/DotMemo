/**
 * 고치기, 영구 삭제, 따로 지우기, 늦은 도착, 도중에 끄기, 맞추는 도중에 지우고 고치기를 무작위로 섞는다.
 * 되살아난 기록에서 아무도 따로 지우지 않은 첨부와 알림이 빠지지 않고, 끝내 모두 같아야 한다.
 * 지운 컴퓨터가 보지 못한 첨부가 있으면 본문을 고치지 않았어도 기록이 남아야 한다.
 * 따로 지운 것은 돌아올 수도 있다. 되찾은 것을 모르는 컴퓨터가 지웠으면 살린 쪽을 남긴다. 돌아오지 않아야 하는 경우는 revived-parts.test.ts가 본다.
 * 일지는 지운 뒤 같은 id로 다시 만들기도 한다. 어느 때의 첨부가 남는지는 revived-ties.test.ts가 보고, 여기서는 모두 같은지만 본다.
 * 더 많이 돌리려면 RUNS=300 SEED=1000 npx vitest run revived-random
 */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { todayId } from '../../../src/main/repos/entries'
import { attach, later, link, type Pc, settle, team, view, waiting, write } from './team'
import { tempDir } from '../services/helpers'

const RUNS = Number(process.env['RUNS'] ?? 12)
const SEED = Number(process.env['SEED'] ?? 0)
const NAMES = ['가', '나']

function random(seed: number): () => number {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const titles = (p: Pc, id: string): string[] => p.core.db.all<{ title: string }>('SELECT title FROM reminders WHERE entry_id = ? ORDER BY title', [id]).map((r) => r.title)
/** 방금 바뀐 폴더에 없는 파일은 저장하는 중으로 보고 기다린다. 진짜 시계를 따르므로 폴더의 시각을 옮긴다 */
const sync = async (p: Pc): Promise<unknown> => {
  const root = p.core.paths.attachments
  const old = Date.now() / 1000 - 600
  for (const d of existsSync(root) ? readdirSync(root) : []) utimesSync(join(root, d), old, old)
  return p.sync()
}
/** 클라우드 드라이브처럼 컴퓨터마다 폴더의 사본을 본다. from이 올린 것이 to에 도착한다 */
const deliver = (from: Pc, to: Pc): void => {
  if (from === to || from.folder.root === to.folder.root) return
  const [src, into] = [from, to].map((p) => join(p.folder.root, 'devices', from.folder.device)) as [string, string]
  rmSync(into, { recursive: true, force: true })
  mkdirSync(into, { recursive: true })
  cpSync(src, into, { recursive: true })
}
/** 날짜가 있어야 일지로 본다 */
const journal = (p: Pc, content: string): string => {
  const id = write(p, { id: todayId('2026-01-05'), title: '일지', content })
  p.core.db.run("UPDATE entries SET entry_date = '2026-01-05' WHERE id = ?", [id])
  return id
}
async function start(count: number, apart: boolean, tied: boolean): Promise<{ pcs: Pc[]; ids: string[] }> {
  const pcs = await team(['a', 'b', 'c'].slice(0, count))
  const { core } = pcs[0]!
  const ids = [0, 1].map((i) => write(pcs[0]!, { title: `기록 ${i}`, content: '글' }))
  ids.push(journal(pcs[0]!, '글'))
  for (const id of ids) for (const name of NAMES) {
    attach(pcs[0]!, id, `${id}${name}`, `${name}.txt`)
    core.reminders.create({ entryId: id, title: name, remindAt: '2030-01-01T09:00:00Z' })
  }
  if (tied) core.entries.update(ids[1]!, { parentId: ids[0]! })
  await settle(...pcs)
  if (!apart) return { pcs, ids }
  const own: Pc[] = []
  for (const p of pcs) {
    const dir = join(tempDir(), 'copy')
    cpSync(p.folder.root, dir, { recursive: true })
    own.push(await link(p.name, p.core, dir, p.folder.device, false))
  }
  return { pcs: own, ids }
}

it.each(Array.from({ length: RUNS }, (_, i) => SEED + i))('무작위 %i', async (seed) => {
  const r = random(seed)
  const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length)]!
  // 다른 무작위 수의 차례를 바꾸지 않으려고 씨앗으로 정한다
  const { pcs, ids } = await start(r() < 0.4 ? 2 : 3, r() < 0.6, seed % 2 === 1)
  const removed = new Set<string>()
  const log: string[] = []
  /** 나중에 붙인 첨부. 값이 참이면 그것이 있는 컴퓨터가 기록을 지웠다 */
  const added = new Map<string, boolean>()
  /** 다시 만든 일지에 쓴 글. 그 글을 본 컴퓨터가 지우면 뺀다 */
  const fresh = new Set<string>()
  const purge = (p: Pc, id: string): void => {
    for (const a of p.core.attachments.list(id)) if (added.has(`${id} ${a.fileName}`)) added.set(`${id} ${a.fileName}`, true)
    const text = p.core.entries.get(id)?.content ?? ''
    for (const t of fresh) if (text.includes(t)) fresh.delete(t)
    p.core.entries.remove([id])
    p.core.purge([id])
  }
  for (let steps = 4 + Math.floor(r() * 9); steps > 0; steps--) {
    const [p, id, x] = [pick(pcs), pick(ids), r()]
    const { core } = p
    const entry = core.entries.get(id)
    const say = (what: string): void => { log.push(`${p.name} ${what} ${ids.indexOf(id)}`) }
    if (r() < 0.12 && entry) {
      const name = `더함 ${p.name}${steps}.txt`
      attach(p, id, `${id}${name}`, name)
      added.set(`${id} ${name}`, false)
      say('첨부 더함')
    } else if (x < 0.4 && !entry && id === ids[2]) {
      journal(p, `새 글 ${steps}.`)
      fresh.add(`새 글 ${steps}.`)
      // 같은 이름이면 받은 쪽에 다른 이름을 붙이므로 컴퓨터마다 이름이 다르다
      attach(p, id, `새 첨부 ${steps}`, `새 ${p.name}${steps}.txt`)
      say('다시 만듦')
    } else if (x < 0.2 && entry) {
      core.entries.update(id, { content: `${entry.content}\n${p.name}${steps}` })
      say('고침')
    } else if (x >= 0.2 && x < 0.4 && entry) {
      purge(p, id)
      say('영구 삭제')
    } else if (x >= 0.4 && x < 0.48 && entry) {
      const file = core.attachments.list(id)[0]
      if (!file) continue
      core.attachments.remove(file.id)
      removed.add(`${id} ${file.fileName}`)
      say(`${file.fileName} 지움`)
    } else if (x >= 0.48 && x < 0.53) {
      const m = core.db.get<{ id: string; title: string }>('SELECT id, title FROM reminders WHERE entry_id = ?', [id])
      if (!m) continue
      core.reminders.remove(m.id)
      removed.add(`${id} ${m.title}`)
      say(`알림 ${m.title} 지움`)
    } else if (x >= 0.53 && x < 0.63) {
      later(pick([1, 3, 12]))
      log.push('며칠 뒤')
    } else if (x >= 0.63 && x < 0.72) {
      let n = 0
      const at = 1 + Math.floor(r() * 25)
      const act = pick(['멈춤', '지움', '고침'] as const)
      p.stop = () => {
        if (++n < at) return false
        if (act === '멈춤') return true
        const now = n === at && core.entries.get(id)
        if (now && act === '고침') core.entries.update(id, { content: `${now.content}\n${p.name}${steps}` })
        else if (now) purge(p, id)
        return false
      }
      await sync(p).catch(() => {})
      p.stop = () => false
      say(`맞추다 ${at}번째에 ${act}`)
    } else if (x >= 0.72) {
      for (const q of pcs) if (r() < 0.5) deliver(q, p)
      await sync(p)
      log.push(`${p.name} 맞춤`)
    }
  }
  for (let i = 0; i < pcs.length + 3; i++) {
    for (const p of pcs) {
      for (const q of pcs) deliver(q, p)
      await sync(p)
    }
    if (i === 1) later(1)
  }
  const story = log.join(', ')
  const parent = (p: Pc): unknown => p.core.db.get('SELECT parent_id FROM entries WHERE id = ?', [ids[1]!])
  for (const id of ids) {
    const [first] = pcs as [Pc]
    const isAlive = !!first.core.entries.get(id)
    for (const p of pcs) {
      expect(p.core.entries.get(id)?.content, story).toBe(first.core.entries.get(id)?.content)
      expect(parent(p), story).toEqual(parent(first))
      expect([view(p, id), titles(p, id)], story).toEqual([view(first, id), titles(first, id)])
    }
    if (id === ids[2]) continue
    for (const [key, isSeen] of added) {
      const name = key.slice(id.length + 1)
      if (key.startsWith(id) && !isSeen && !removed.has(key)) expect(view(first, id), story).toContain(`${name}=${id}${name}`)
    }
    const kept = (name: string): boolean => isAlive && !removed.has(`${id} ${name}`)
    expect(view(first, id), story).toEqual(isAlive ? expect.arrayContaining(NAMES.filter((n) => kept(`${n}.txt`)).map((n) => `${n}.txt=${id}${n}`)) : [])
    expect(titles(first, id), story).toEqual(isAlive ? expect.arrayContaining(NAMES.filter(kept)) : [])
  }
  // 다시 만든 일지에 쓴 글은 그 일지나 충돌 사본에 남는다
  for (const p of pcs) for (const t of fresh) expect(p.core.db.all<{ content: string }>('SELECT content FROM entries').map((e) => e.content).join('\n'), story).toContain(t)
  for (const p of pcs) expect([((await sync(p)) as { sent: number }).sent, waiting(p)], story).toEqual([0, 0])
}, 30_000)
