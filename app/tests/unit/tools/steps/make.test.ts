/** 다듬은 절차를 기록으로 만들고, 초안을 지우고 남기는 것 */
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { bodyOf } from '../../../../src/main/tools/steps/make'
import type { StepDoc } from '../../../../src/shared/tools/steps'
import { openCore } from '../../services/helpers'
import { png, rigOf } from './rig'

let dir: string
let core: Core
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-steps-'))
  core = await openCore(dir)
})
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(dir, { recursive: true, force: true })
})

/** 두 장 찍고 끝내 다듬기 창까지 간다 */
async function edited() {
  const rig = rigOf(core)
  await rig.service.start()
  for (let i = 0; i < 2; i++) {
    if (i) await new Promise((r) => setTimeout(r, 200))
    rig.press()
    await rig.develop()
  }
  await rig.service.recorder.finish()
  const doc = rig.service.editing.inbox().doc!
  return { rig, doc, editing: rig.service.editing }
}
async function pictures(editing: Awaited<ReturnType<typeof edited>>['editing']): Promise<void> {
  await editing.made(0, png(1), Uint8Array.from([9, 9]))
  await editing.made(1, png(2), null)
}
const steps = (doc: StepDoc, texts: string[]) => doc.steps.map((_, i) => ({ text: texts[i] ?? '', picture: i }))
const attached = (): string[] => (existsSync(core.paths.attachments) ? readdirSync(core.paths.attachments, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.png')) : [])

describe('본문', () => {
  it('번호 목록에 글과 그림을 넣고, 둘째 줄은 번호의 폭만큼 들여 쓴다', () => {
    const picture = { ref: 'snotion://a/1.png' } as never
    const body = bodyOf([{ text: '연다\n\n둘째 줄', picture }, ...Array.from({ length: 8 }, () => ({ text: '가', picture: null })), { text: '', picture }])
    expect(body.startsWith('1. 연다\n\n   둘째 줄\n\n   ![1단계](snotion://a/1.png)\n\n2. 가')).toBe(true)
    expect(body.endsWith('10. ![10단계](snotion://a/1.png)')).toBe(true)
  })
})

describe('기록 만들기', () => {
  it('새 기록에 그림을 붙이고, 그런 뒤에만 초안을 지운다', async () => {
    const { rig, doc, editing } = await edited()
    await pictures(editing)
    const place = await editing.make({ title: '월말 마감', to: null, steps: steps(doc, ['첫째', '둘째']) })
    const e = core.entries.require(place.id)
    expect(e.title).toBe('월말 마감')
    expect(e.content).toMatch(/^1\. 첫째\n\n {3}!\[1단계\]\(.+steps_\d{8}_\d{6}_01\.png\)\n\n2\. 둘째/)
    expect(core.attachments.list(place.id)).toHaveLength(2)
    expect(await core.stepDrafts.list()).toEqual([])
    expect(rig.shown).toContainEqual(['open_entry', place.id])
  })
  it('다른 기록에는 제목을 앞에 두고 끝에 붙인다', async () => {
    const note = core.entries.create({ title: '인수인계', content: '앞글' })
    const { doc, editing } = await edited()
    await pictures(editing)
    await editing.make({ title: '마감', to: note.id, steps: steps(doc, ['하나', '둘']) })
    expect(core.entries.require(note.id).content).toMatch(/^앞글\n\n## 마감\n\n1\. 하나/)
  })
  it('편집을 막은 기록에는 넣지 않고 초안을 남긴다', async () => {
    const note = core.entries.create({ title: '확정', content: '그대로' })
    core.entries.update(note.id, { isLocked: true })
    const { doc, editing } = await edited()
    await pictures(editing)
    await expect(editing.make({ title: '', to: note.id, steps: steps(doc, []) })).rejects.toThrow()
    expect(core.entries.require(note.id).content).toBe('그대로')
    expect(attached()).toEqual([])
    expect((await core.stepDrafts.read(doc.id)).steps).toHaveLength(2)
  })
  it('중간에 실패하면 새 기록도 첨부 파일도 남기지 않고 초안은 그대로다', async () => {
    const before = core.entries.list().length
    const { doc, editing } = await edited()
    await pictures(editing)
    vi.spyOn(core.entries, 'update').mockImplementation(() => { throw new Error('실패') })
    await expect(editing.make({ title: '마감', to: null, steps: steps(doc, []) })).rejects.toThrow('실패')
    expect(core.entries.list()).toHaveLength(before)
    expect(attached()).toEqual([])
    expect((await core.stepDrafts.read(doc.id)).steps).toHaveLength(2)
  })
})

describe('초안', () => {
  it('화면에서 온 모르는 모양은 저장하지 않는다', async () => {
    const { doc, editing } = await edited()
    await expect(editing.save({ ...doc, v: 2 }, {})).rejects.toThrow()
    await expect(editing.save({ ...doc, id: '../x' }, {})).rejects.toThrow()
    expect((await core.stepDrafts.read(doc.id)).steps).toHaveLength(2)
  })
  it('처음 열 때 뺀 단계의 그림만 지우고 다른 파일은 둔다', async () => {
    const { doc } = await edited()
    const keep = doc.steps[1]!.shot!.id
    const gone = doc.steps[0]!.shot!.id
    const own = join(core.paths.stepDrafts, doc.id, '메모.txt')
    writeFileSync(own, 'x')
    await core.stepDrafts.tidy({ ...doc, steps: [doc.steps[1]!] })
    const left = readdirSync(join(core.paths.stepDrafts, doc.id))
    expect(left.some((f) => f.startsWith(gone))).toBe(false)
    expect(left.filter((f) => f.startsWith(keep))).toHaveLength(2)
    expect(left).toContain('메모.txt')
  })
  it('깨진 초안은 그림이 있으면 목록에 남겨 버릴 수 있다', async () => {
    const { rig, doc } = await edited()
    rig.service.editing.close()
    writeFileSync(join(core.paths.stepDrafts, doc.id, 'doc.json'), '{')
    expect(await rig.service.list()).toMatchObject([{ id: doc.id, broken: true, count: 2 }])
    await rig.service.toss(doc.id)
    expect(await rig.service.list()).toEqual([])
  })
  it('다듬고 있는 것은 버리지 못한다', async () => {
    const { rig, doc } = await edited()
    await expect(rig.service.toss(doc.id)).rejects.toThrow()
    expect((await core.stepDrafts.read(doc.id)).steps).toHaveLength(2)
  })
})
