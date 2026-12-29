/** 검토에서 찾은 것: 새 초안을 지우는 목록, 만드는 동안의 다른 일, 끝내기 겹침 */
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Core } from '../../../../src/main/core'
import type { StepDoc } from '../../../../src/shared/tools/steps'
import { openCore } from '../../services/helpers'
import { png, type Rig, rigOf } from './rig'

let dir: string
let core: Core
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-steps-'))
  core = await openCore(dir)
})
afterEach(() => {
  vi.useRealTimers()
  rmSync(dir, { recursive: true, force: true })
})
const folders = (): string[] => (existsSync(core.paths.stepDrafts) ? readdirSync(core.paths.stepDrafts) : [])

async function edited(rig: Rig = rigOf(core)): Promise<StepDoc> {
  await rig.service.start()
  rig.press()
  await rig.develop()
  await rig.service.recorder.finish()
  return rig.service.editing.inbox().doc!
}
/** 기록을 만드는 도중에 붙들어 둔다 */
async function making(rig: Rig) {
  const doc = await edited(rig)
  await rig.service.editing.made(0, png(1), null)
  let release = (): void => {}
  rig.flush = () => new Promise<string | null>((r) => { release = () => r(null) })
  const done = rig.service.editing.make({ title: '마감', to: null, steps: [{ text: '', picture: 0 }] })
  await new Promise((r) => setTimeout(r, 5))
  return { doc, done, release: () => release() }
}

describe('1. 막 만든 초안', () => {
  it('목록을 읽는 것은 빈 초안을 지우지 않는다', async () => {
    const doc = await core.stepDrafts.create(null)
    expect(await core.stepDrafts.list()).toEqual([])
    expect(folders()).toContain(doc.id)
  })
  it('찍은 그림을 적는 중에 읽어도 남는다', async () => {
    const doc = await core.stepDrafts.create(null)
    const put = core.stepDrafts.putShot(doc.id, '11111111-1111-4111-8111-111111111111', png(1), png(2))
    await core.stepDrafts.list()
    await put
    expect(folders()).toContain(doc.id)
  })
  it('비었는지는 쓰던 것이 끝난 뒤에 다시 보고 지운다', async () => {
    const doc = await core.stepDrafts.create(null)
    const shot = { id: '22222222-2222-4222-8222-222222222222', width: 10, height: 10, scale: 1, at: null }
    const written = core.stepDrafts.write({ ...doc, steps: [{ id: '33333333-3333-4333-8333-333333333333', text: '', shot, view: 'all', crop: null, marks: 'ring' }] })
    await Promise.all([written, core.stepDrafts.dropIfEmpty(doc.id)])
    expect((await core.stepDrafts.read(doc.id)).steps).toHaveLength(1)
    const empty = await core.stepDrafts.create(null)
    await core.stepDrafts.dropIfEmpty(empty.id)
    expect(folders()).not.toContain(empty.id)
  })
  it('빈 초안은 도구를 켤 때 한 번 치운다', async () => {
    const empty = await core.stepDrafts.create(null)
    const rig = rigOf(core)
    await rig.service.swept
    expect(folders()).not.toContain(empty.id)
  })
})

describe('2~4. 만드는 동안', () => {
  it('창을 닫고 다른 절차를 연 것은 만들기가 끝나도 비우지 않는다', async () => {
    const rig = rigOf(core)
    const { done, release } = await making(rig)
    const other = await core.stepDrafts.create(null)
    other.title = '다른 것'
    await core.stepDrafts.write(other)
    rig.service.editing.close()
    await rig.service.editing.show(other)
    release()
    await done
    expect(rig.service.editing.using).toBe(other.id)
    expect(rig.service.editing.open).toBe(true)
  })
  it('만드는 초안은 창이 닫혀도 쓰는 것이라 버리거나 열지 못하고, 창의 다른 일도 막는다', async () => {
    const rig = rigOf(core)
    const { doc, done, release } = await making(rig)
    const { editing } = rig.service
    expect(() => editing.more()).toThrow()
    await expect(editing.save(doc, {})).rejects.toThrow()
    await expect(editing.drop()).rejects.toThrow()
    editing.close()
    expect(editing.using).toBe(doc.id)
    await expect(rig.service.toss(doc.id)).rejects.toThrow()
    await expect(rig.service.open(doc.id)).rejects.toThrow()
    release()
    await done
    expect(folders()).not.toContain(doc.id)
  })
  it('끝낼 때와 데이터 폴더를 옮길 때 만들기를 기다린다', async () => {
    for (const why of ['quit', 'move'] as const) {
      const rig = rigOf(core)
      const { done, release } = await making(rig)
      rig.service.editing.close()
      let settled = false
      const rest = rig.quit(why).then(() => { settled = true })
      await new Promise((r) => setTimeout(r, 30))
      expect(settled, why).toBe(false)
      release()
      await Promise.all([done, rest])
    }
  })
})

describe('더 찍는 동안', () => {
  it('다듬기 창이 저장하지 못한다. 찍은 단계를 덮어쓰지 않는다', async () => {
    const rig = rigOf(core)
    const doc = await edited(rig)
    const { editing } = rig.service
    editing.more()
    await expect(editing.save(doc, {})).rejects.toThrow()
    await expect(editing.drop()).rejects.toThrow()
  })
})

describe('5. 붙일 때', () => {
  it('제목이 없어도 제목 줄을 두어 앞의 번호 목록과 이어지지 않는다', async () => {
    const note = core.entries.create({ title: '절차', content: '1. 앞의 것' })
    const rig = rigOf(core)
    await edited(rig)
    await rig.service.editing.made(0, png(1), null)
    await rig.service.editing.make({ title: '', to: note.id, steps: [{ text: '하나', picture: 0 }] })
    expect(core.entries.require(note.id).content).toMatch(/^1\. 앞의 것\n\n## \d{4}-\d\d-\d\d 절차\n\n1\. 하나/)
  })
})

describe('6. 끝내기', () => {
  it('거듭 눌러도, 그만두기와 겹쳐도 다듬기 창은 한 번 연다', async () => {
    const rig = rigOf(core)
    await rig.service.start()
    rig.press()
    const { recorder, editing } = rig.service
    const show = vi.spyOn(editing, 'show')
    const all = Promise.all([recorder.finish(), recorder.finish(), recorder.leave()])
    await rig.develop()
    await all
    expect(show).toHaveBeenCalledTimes(1)
    expect(rig.windows.filter((w) => w.page === 'editor')).toHaveLength(1)
  })
  it('화면이 답하지 않아 버린 장은 몇 장인지 알린다', async () => {
    const rig = rigOf(core)
    await rig.service.start()
    rig.press()
    await new Promise((r) => setTimeout(r, 200))
    rig.press()
    await new Promise((r) => setTimeout(r, 5))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const done = rig.service.recorder.finish()
    await vi.advanceTimersByTimeAsync(20_000)
    await done
    expect(rig.told).toContain('2장을 적지 못했습니다.')
  })
  it('기다리다 그만둔 뒤에 늦게 끝난 장은 다듬기 창이 적은 글을 덮지 않는다', async () => {
    const rig = rigOf(core)
    const { recorder, editing } = rig.service
    await rig.service.start()
    rig.press()
    await rig.develop()
    rig.press()
    await new Promise((r) => setTimeout(r, 5))
    const raw = recorder.raw()!
    const real = core.stepDrafts.putShot.bind(core.stepDrafts)
    let release = (): void => {}
    vi.spyOn(core.stepDrafts, 'putShot').mockImplementation(async (...a) => {
      await new Promise<void>((r) => { release = r })
      await real(...a)
    })
    const late = recorder.put(raw.id, png(1), png(100))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const done = recorder.finish()
    await vi.advanceTimersByTimeAsync(20_000)
    await done
    vi.useRealTimers()
    const doc = editing.inbox().doc!
    await editing.save({ ...doc, title: '고친 제목' }, {})
    release()
    await late
    const after = await core.stepDrafts.read(doc.id)
    expect([after.title, after.steps.length]).toEqual(['고친 제목', 1])
  })
})

describe('만들다 실패했을 때', () => {
  it('창을 닫았으면 까닭과 초안이 남은 것을 알린다', async () => {
    const rig = rigOf(core)
    const doc = await edited(rig)
    await rig.service.editing.made(0, png(1), null)
    let release = (): void => {}
    rig.flush = () => new Promise<string | null>((r) => { release = () => r('저장 실패') })
    const done = rig.service.editing.make({ title: '마감', to: null, steps: [{ text: '', picture: 0 }] })
    const failed = expect(done).rejects.toThrow('저장 실패')
    await new Promise((r) => setTimeout(r, 5))
    rig.service.editing.close()
    release()
    await failed
    expect(rig.told.join()).toMatch(/만들지 못했습니다.*끝내지 않은 절차.*저장 실패/)
    expect(folders()).toContain(doc.id)
  })
})
