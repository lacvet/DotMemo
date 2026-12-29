/** 찍는 키를 잡고 놓는 때와, 찍은 것이 디스크에 남는 것 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Core } from '../../../../src/main/core'
import { forget, timings } from '../../../../src/main/tools/common/timing'
import { OPEN_STEPS, SHOT_KEY } from '../../../../src/shared/tools/steps'
import { openCore } from '../../services/helpers'
import { rigOf } from './rig'

let dir: string
let core: Core
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-steps-'))
  core = await openCore(dir)
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))
const held = (keys: Map<string, unknown>): boolean => keys.has(SHOT_KEY)

async function recording() {
  const rig = rigOf(core)
  await rig.service.start()
  rig.press()
  await rig.develop()
  return rig
}

describe('찍기', () => {
  it('누를 때마다 한 단계가 디스크에 남고, 켠 때 번호를 적는다', async () => {
    const rig = await recording()
    await new Promise((r) => setTimeout(r, 200))
    rig.press()
    await rig.develop()
    const id = rig.service.recorder.using!
    expect(core.settings.get(OPEN_STEPS)).toBe(id)
    const doc = await core.stepDrafts.read(id)
    expect(doc.steps.map((s) => s.shot?.at)).toEqual([{ x: 100, y: 100 }, { x: 100, y: 100 }])
    expect((await core.stepDrafts.picture(id, doc.steps[0]!.shot!.id)).byteLength).toBeGreaterThan(0)
  })
  it('누르고 다 적기까지 걸린 시간을 숫자로만 남긴다', async () => {
    forget()
    await recording()
    expect(timings()).toEqual({ 'step.saved': [expect.any(Number)] })
  })
  it.each([[true, 1], [false, 0]])('고리가 그림에 들지 않으면 누르자마자, 들 수 있으면 다 읽은 뒤에 보인다 (%s)', async (unseen, at) => {
    const rig = rigOf(core)
    rig.eye.unseen = unseen
    await rig.service.start()
    const rings = (): number => rig.windows.filter((w) => w.page === 'ring').length
    rig.press()
    expect(rings()).toBe(at)
    await expect.poll(rings).toBe(1)
  })
  it('막대 위를 누른 것은 찍지 않고, 적지 않은 것은 여섯 장까지만 들고 나머지는 센다', async () => {
    const rig = rigOf(core)
    await rig.service.start()
    rig.cursor = { x: 10, y: 10 }
    rig.press()
    expect(rig.service.recorder.state().pending).toBe(0)
    rig.cursor = { x: 500, y: 500 }
    for (let i = 0; i < 9; i++) rig.press()
    expect(rig.service.recorder.state()).toMatchObject({ pending: 6, missed: 3 })
    // 다 읽고 화면을 기다리는 동안에도 한 장은 한 장으로 센다
    await new Promise((r) => setTimeout(r, 5))
    expect(rig.service.recorder.state().pending).toBe(6)
    expect(await rig.develop()).toBe(6)
  })
})

describe('찍는 키는', () => {
  it('찍는 중에만 잡고, 멈추거나 끝내면 놓는다', async () => {
    const rig = rigOf(core)
    expect(held(rig.keys)).toBe(false)
    await rig.service.start()
    expect(held(rig.keys)).toBe(true)
    rig.service.recorder.pause()
    expect(held(rig.keys)).toBe(false)
    await rig.service.recorder.goOn()
    expect(held(rig.keys)).toBe(true)
    rig.press()
    await rig.develop()
    await rig.service.recorder.finish()
    expect(held(rig.keys)).toBe(false)
    expect(rig.windows.map((w) => w.page)).toContain('editor')
  })
  it('잠그면 놓고 풀어도 스스로 다시 잡지 않는다', async () => {
    const rig = await recording()
    await rig.lock(false)
    expect(held(rig.keys)).toBe(false)
    await rig.lock(true)
    expect(rig.bar().visible).toBe(false)
    expect(held(rig.keys)).toBe(false)
  })
  it('앱을 끝낼 때 놓고, 읽고 있던 것까지 적는다', async () => {
    const rig = await recording()
    await new Promise((r) => setTimeout(r, 200))
    rig.press()
    const id = rig.service.recorder.using!
    const quitting = rig.quit('quit')
    expect(held(rig.keys)).toBe(false)
    await rig.develop()
    await quitting
    expect((await core.stepDrafts.read(id)).steps).toHaveLength(2)
  })
  it('막대를 닫거나 죽으면 놓는다', async () => {
    for (const end of ['ask', 'crash'] as const) {
      const rig = rigOf(core)
      await rig.service.start()
      expect(held(rig.keys), end).toBe(true)
      if (end === 'ask') rig.bar().ask()
      else rig.bar().crash()
      expect(held(rig.keys), end).toBe(false)
    }
  })
  it('하나도 찍지 않고 끝내면 초안을 남기지 않는다', async () => {
    const rig = rigOf(core)
    await rig.service.start()
    await rig.service.recorder.finish()
    expect(held(rig.keys)).toBe(false)
    expect(await core.stepDrafts.list()).toEqual([])
    expect(core.settings.get(OPEN_STEPS) ?? '').toBe('')
  })
})

describe('끝내지 못한 것', () => {
  it('앱이 꺼진 뒤에 켜면 묻고, 이어 찍으면 그 뒤에 붙는다', async () => {
    const before = await recording()
    const id = before.service.recorder.using!
    await before.quit('quit')
    // 꺼졌다가 다시 켠 것
    const rig = rigOf(core)
    expect(await rig.service.resume()).toBe(true)
    expect(rig.service.recorder.state()).toMatchObject({ phase: 'left', count: 1, left: { id, count: 1 } })
    expect(held(rig.keys)).toBe(false)
    await rig.service.recorder.goOn()
    rig.press()
    await rig.develop()
    expect((await core.stepDrafts.read(id)).steps).toHaveLength(2)
  })
  it('새로 시작하면 앞의 것은 목록에 남는다', async () => {
    const before = await recording()
    const id = before.service.recorder.using!
    await before.quit('quit')
    const rig = rigOf(core)
    await rig.service.resume()
    await rig.service.recorder.fresh()
    expect(rig.service.recorder.using).not.toBe(id)
    expect((await rig.service.list()).map((x) => [x.id, x.count])).toEqual([[id, 1]])
  })
})
