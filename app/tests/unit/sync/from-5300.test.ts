/**
 * 회사 PC에 깔린 5.30.0(그때 이름은 S-Notion)과 지금 버전을 함께 쓴다. 한 대만 먼저 올린 동안의 맞추기와, 같은 자료 폴더를 이어받는 것을 본다.
 * 5.30.0은 git에서 꺼내 실제로 돌린다. 이력이 없는 곳에서는 건너뛴다
 */
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { SyncEngine } from '../../../src/main/services/sync/engine'
import { SyncFolder } from '../../../src/main/services/sync/folder'
import { SyncStore } from '../../../src/main/services/sync/store'
import { readSpans, SPAN_SCOPE } from '../../../src/shared/span'
import { checkout, has } from '../services/old'

const NOW = { Core, DataPaths, SyncEngine, SyncFolder, SyncStore }
type Code = typeof NOW
const OLD = '88303649'
let old: Promise<Code> | undefined
const oldCode = (): Promise<Code> => (old ??= (async () => {
  const dir = checkout(OLD)
  const at = <T>(path: string): Promise<T> => import(/* @vite-ignore */ join(dir, 'src/main', path)) as Promise<T>
  const [core, paths, engine, folder, store] = await Promise.all([
    at<typeof import('../../../src/main/core')>('core.ts'), at<typeof import('../../../src/main/db/paths')>('db/paths.ts'),
    at<typeof import('../../../src/main/services/sync/engine')>('services/sync/engine.ts'),
    at<typeof import('../../../src/main/services/sync/folder')>('services/sync/folder.ts'), at<typeof import('../../../src/main/services/sync/store')>('services/sync/store.ts')
  ])
  return { Core: core.Core, DataPaths: paths.DataPaths, SyncEngine: engine.SyncEngine, SyncFolder: folder.SyncFolder, SyncStore: store.SyncStore }
})())

let root: string
let clock: number
const open = new Set<{ close(): void }>()
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'dotmemo-5300-')); clock = Date.now() - 3_600_000 })
afterEach(() => {
  for (const c of open) c.close()
  open.clear()
  rmSync(root, { recursive: true, force: true })
})

/** id를 주면 전에 쓰던 자료 폴더와 컴퓨터 번호를 그대로 이어받는다 */
async function pc(name: string, code: Code = NOW, id = '') {
  const core = await code.Core.open(new code.DataPaths('', join(root, name)))
  open.add(core)
  const me = id || randomUUID().replaceAll('-', '').slice(0, 12)
  const store = new code.SyncStore(core)
  const folder = new code.SyncFolder(join(root, 'shared'), me)
  const engine = new code.SyncEngine(core, store, folder, { name, platform: 'test', flush: async () => {}, now: () => new Date((clock += 1000)) })
  const mark = await folder.create()
  if (!id) store.setup('t')
  return {
    core, id: me, sync: () => engine.run(mark), close: () => { open.delete(core); core.close() },
    /** 휴지통까지 모두. 맞춘 뒤에 두 컴퓨터가 같아야 한다 */
    all: () => ({
      entries: core.db.all('SELECT id, title, content, entry_date, start_time, end_time, status, is_pinned, project_id, deleted_at IS NOT NULL AS gone FROM entries ORDER BY id'),
      projects: core.db.all('SELECT id, name, color FROM projects ORDER BY id'),
      views: core.db.all('SELECT id, name, scope, config FROM saved_views ORDER BY id').map((v) => ({ ...v, config: JSON.parse(String(v['config'])) as unknown }))
    })
  }
}
type Pc = Awaited<ReturnType<typeof pc>>
async function settle(...all: Pc[]): Promise<void> {
  for (let i = 0; i < 4; i++) for (const p of all) await p.sync()
  for (const p of all.slice(1)) expect(p.all()).toEqual(all[0]!.all())
}
const span = (p: Pc, name: string, to: string): unknown => p.core.views.save({ id: 'trip', scope: SPAN_SCOPE, type: 'list', sortOrder: 0, name, config: { span: { from: '2027-01-04', to, color: '#3B82F6', memo: '' } } } as never)
const spans = (p: Pc): string[] => readSpans(p.core.views.list(SPAN_SCOPE)).map((s) => `${s.title} ${s.from} ${s.to}`)
/** 5.31.0부터 넣는 서식 */
const STYLED = '<span style="font-size:1.25em">**큰 글자**</span> 뒤의 글\n\n- [ ] 견적서 >2027-01-15\n'

describe.skipIf(!has(OLD))('5.30.0과 함께', () => {
  it('한 대만 올린 동안: 5.30.0이 모르는 일정과 서식도 5.30.0을 거쳐 그대로 돌아온다', async () => {
    const [a, b] = [await pc('a', await oldCode()), await pc('b')]
    const id = b.core.entries.create({ title: '서식', content: STYLED }).id
    span(b, '출장', '2027-01-06')
    await settle(b, a)
    // 5.30.0에서 다른 줄을 고치고 연차를 넣는다
    a.core.entries.update(id, { content: `${STYLED}\n회사에서 덧붙인 줄\n` })
    a.core.views.save({ id: 'v5-leave:2027-01-08', scope: 'leave', type: 'list', sortOrder: 0, name: '', config: { leave: { date: '2027-01-08', kind: 'am' } } } as never)
    await settle(a, b)
    expect(b.core.entries.get(id)!.content).toBe(`${STYLED}\n회사에서 덧붙인 줄\n`)
    expect(spans(b)).toEqual(['출장 2027-01-04 2027-01-06'])
    span(b, '출장(부산)', '2027-01-07')
    await settle(b, a)
    expect(spans(b)).toEqual(['출장(부산) 2027-01-04 2027-01-07'])
    expect(b.core.views.list('leave')).toHaveLength(1)
  }, 60_000)

  it('5.30.0의 자료 폴더를 새 버전이 이어받고, 5.30.0으로 되돌아가도 그대로다', async () => {
    const was = await oldCode()
    const [a, b] = [await pc('a', was), await pc('b')]
    const p = a.core.projects.create({ name: '사무실 이전', color: '#D9822B' })
    for (let i = 0; i < 40; i++) a.core.entries.create({ title: `기록 ${i}`, content: `글 ${i}\n`, projectId: p.id, ...(i % 5 === 0 && { startTime: '10:00', endTime: '11:00' }) })
    a.core.entries.remove([a.core.entries.create({ title: '휴지통', content: '지운 글' }).id])
    await settle(a, b)
    const before = a.all()
    expect(before.entries).toHaveLength(41)
    a.close()
    const next = await pc('a', NOW, a.id)
    expect(next.all()).toEqual(before)
    next.core.entries.create({ title: '올린 뒤', content: STYLED })
    span(next, '교육', '2027-01-05')
    await settle(next, b)
    expect(b.all().entries).toHaveLength(42)
    const after = next.all()
    next.close()
    const back = await pc('a', was, a.id)
    expect(back.all()).toEqual(after)
    back.core.entries.create({ title: '되돌린 뒤', content: '글' })
    await settle(back, b)
    expect(b.all().entries).toHaveLength(43)
    expect(spans(b)).toEqual(['교육 2027-01-04 2027-01-05'])
  }, 60_000)

  it.each([1, 2, 3, 4, 5, 6])('마구 고치고 지워도 두 컴퓨터가 같아지고 쓴 줄이 남는다 (씨앗 %i)', async (seed) => {
    let n = seed * 7919
    const pick = (most: number): number => (n = (n * 48271) % 2147483647) % most
    const [a, b] = [await pc('a', await oldCode()), await pc('b')]
    const lines = new Map<string, Set<string>>()
    for (let step = 0; step < 60; step++) {
      const p = pick(2) ? a : b
      const live = p.core.db.all('SELECT id FROM entries WHERE deleted_at IS NULL ORDER BY id').map((e) => String(e['id']))
      const what = pick(10)
      if (what < 3 || !live.length) {
        const e = p.core.entries.create({ title: `기록 ${step}`, content: `- 첫 줄 ${step}\n` })
        lines.set(e.id, new Set([`- 첫 줄 ${step}`]))
      } else {
        const id = live[pick(live.length)]!
        if (what < 8) {
          p.core.entries.update(id, { content: `${p.core.entries.get(id)!.content}- 줄 ${step}\n` })
          // 다른 컴퓨터가 이미 지운 기록일 수 있다
          lines.get(id)?.add(`- 줄 ${step}`)
        } else if (what === 8) p.core.entries.update(id, { status: 'Done' })
        else { p.core.entries.remove([id]); lines.delete(id) }
      }
      if (!pick(4)) await p.sync()
    }
    await settle(a, b)
    // 지우지 않은 기록에 쓴 줄은 그 기록이나 충돌 사본 가운데 하나에 있다
    const text = b.all().entries.map((e) => String(e['content'])).join('\n')
    for (const set of lines.values()) for (const line of set) expect(text).toContain(`${line}\n`)
  }, 60_000)
})
