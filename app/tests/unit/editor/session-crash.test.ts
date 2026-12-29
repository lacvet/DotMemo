// @vitest-environment happy-dom
/** 앱이 갑자기 끝난 뒤 다시 켜서, 저장하지 못한 내용이 있다는 알림을 보기 전에 같은 기록을 이어 쓸 때 */
import { on } from './harness'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { Core } from '../../../src/main/core'
import { DataPaths } from '../../../src/main/db/paths'
import { openSession } from '../../../src/renderer/src/features/editor/session'
import { queryClient } from '../../../src/renderer/src/lib/queries'

let root: string
let core: Core
const launch = async (): Promise<void> => { core = await Core.open(new DataPaths('', root)) }
beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'snotion-crash-'))
  await launch()
  on('entries', 'get', async (x: string) => core.entries.get(x))
  on('entries', 'saveContent', async (x: string, b: string, c: string) => core.saveContent(x, b, c))
  on('drafts', 'save', async (x: string, t: string, c: string) => core.drafts.save(x, t, c))
  on('drafts', 'clear', async (x: string) => core.drafts.clear(x))
})
afterEach(() => {
  vi.useRealTimers()
  queryClient.clear()
  core.close()
  rmSync(root, { recursive: true, force: true })
})
/** 쉬지 않고 친다. 저장(0.7초 쉬면)보다 초안(2초)이 먼저 남는다 */
async function type(id: string, words: string[]): Promise<void> {
  queryClient.setQueryData(['entry', id], core.entries.get(id))
  const s = openSession(id, core.entries.require(id).content)
  let text = s.content
  s.attach({ read: () => text, write: (t) => void (text = t), composing: () => false })
  for (const w of words) {
    text += ` ${w}`
    s.changed()
    await vi.advanceTimersByTimeAsync(300)
  }
  await vi.advanceTimersByTimeAsync(3000)
  s.detach()
}

test('이어 쓰는 동안 지난번 초안을 덮어쓰지 않고 버전 기록에 남긴다', async () => {
  const id = core.entries.create({ title: '회의', content: '처음' }).id
  core.drafts.save(id, '회의', '처음 저장하지 못한 글')
  core.close()
  await launch()
  expect(core.drafts.pending().map((d) => d.content)).toEqual(['처음 저장하지 못한 글'])
  vi.useFakeTimers()
  await type(id, ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟'])
  expect(core.entries.require(id).content).toBe('처음 하나 둘 셋 넷 다섯 여섯 일곱 여덟')
  expect(core.snapshots.list(id).map((v) => v.content)).toContain('처음 저장하지 못한 글')
  // 이번에 쓰면서 남긴 초안은 버전으로 남기지 않는다
  const count = core.snapshots.list(id).length
  await type(id, ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟'])
  expect(core.snapshots.list(id)).toHaveLength(count)
})

test('저장이 끝나는 순간에는 저장한 본문보다 오래된 초안이 남아 있지 않다', async () => {
  const id = core.entries.create({ title: '회의', content: '처음' }).id
  core.drafts.save(id, '회의', '처음 하나')
  // 저장한 직후, 화면이 초안을 지우라고 하기 전에 앱이 끝났다
  expect(core.saveContent(id, '처음', '처음 하나 둘 셋').state).toBe('saved')
  core.close()
  await launch()
  expect(core.drafts.pending()).toEqual([])
})
test('지난번 초안은 다른 글을 저장해도 확인할 때까지 남는다', async () => {
  const id = core.entries.create({ title: '회의', content: '처음' }).id
  core.drafts.save(id, '회의', '처음 저장하지 못한 글')
  core.close()
  await launch()
  core.saveContent(id, '처음', '처음 짧게')
  expect(core.drafts.pending().map((d) => d.content)).toEqual(['처음 저장하지 못한 글'])
})
test('충돌로 저장하지 못했으면 초안을 지우지 않는다', () => {
  const id = core.entries.create({ title: '회의', content: '처음' }).id
  core.drafts.save(id, '회의', '처음 내 글')
  core.entries.update(id, { content: '처음 남의 글' })
  expect(core.saveContent(id, '처음', '처음 내 글').state).toBe('conflict')
  expect(core.drafts.pending().map((d) => d.content)).toEqual(['처음 내 글'])
})
