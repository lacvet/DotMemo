import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { aiApi } from '../../../../src/main/services/ai/api'
import { mergeRules } from '../../../../src/shared/company'
import { openCore, tempDir } from '../helpers'

const home = vi.hoisted(() => ({ dir: '' }))
vi.mock('electron', () => ({ app: { getPath: () => home.dir }, safeStorage: {} }))

/** 화면은 이 답으로 ‘AI로 일정 만들기’를 보일지 정한다 */
describe('AI를 이어 두었는지', () => {
  const make = async (off: ('ai')[] = []) => {
    home.dir = tempDir()
    const core = await openCore()
    const rules = { ...mergeRules([], { on: false, hosts: [] }), off }
    return aiApi({ core, rules: () => rules, announce: () => {}, onLock: () => {}, readPicture: async () => null }).api.ai
  }
  const connect = (): void => writeFileSync(join(home.dir, 'ai.json'), JSON.stringify({ url: 'http://127.0.0.1:1', model: 'm' }))

  it('잇지 않았으면 아니고, 이었으면 맞다', async () => {
    const ai = await make()
    expect(await ai.ready()).toBe(false)
    connect()
    expect(await ai.ready()).toBe(true)
  })

  it('회사 정책이 AI를 껐으면 아니다', async () => {
    const ai = await make(['ai'])
    connect()
    expect(await ai.ready()).toBe(false)
  })
})
