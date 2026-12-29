/** 가짜 도구를 넣어 표와 문지기가 맡은 일을 하는지 본다 */
import { describe, expect, it, vi } from 'vitest'
import { type Gate, missingTools, toolApi, type ToolModule } from '../../../src/main/tools'
import type { ToolHost } from '../../../src/main/tools/common/host'
import { API_SHAPE } from '../../../src/shared/api'
import { COMMANDS } from '../../../src/shared/commands'
import { DEFAULT_SETTINGS } from '../../../src/shared/settings'
import { apiShapeOf, commandsOf, dirKey, firstKey, globalKeysOf, settingsOf, toolCallOf, TOOLS, type ToolDef } from '../../../src/shared/tools/registry'
import { same } from '../../../src/shared/i18n'

const fake: ToolDef = {
  id: 'fake', name: same('시험 도구'), note: same(''), policy: 'capture', api: { start: true, stop: true },
  commands: [{ id: 'fake_start', name: same('시험 시작'), category: 'tool', shortcut: 'Ctrl+Alt+9', call: ['start', 'now'] }],
  globalKeys: [{ setting: 'v5_tool_fake', name: same('시험'), note: same(''), command: 'fake_start' }], settings: { v5_tool_fake: 'a' }
}
const twin: ToolDef = { ...fake, id: 'twin', commands: [], globalKeys: [], settings: { v5_tool_twin: 'b' } }
const code = (create: ToolModule['create']): { load: ReturnType<typeof vi.fn<() => Promise<ToolModule>>>; map: Record<string, () => Promise<ToolModule>> } => {
  const load = vi.fn(async (): Promise<ToolModule> => ({ create }))
  return { load, map: { './fake/index.ts': load } }
}

const host = {} as ToolHost
const gate = (blocked: Gate['blocked'] = () => null): Gate => ({ blocked, host: () => host })
type Call = (...args: unknown[]) => Promise<unknown>
/** 메뉴나 단축키처럼 부른 창이 없이 부른다 */
const callOf = (api: ReturnType<typeof toolApi>, tool: string, name: string): Call => api[tool]![name]!.bind(undefined) as Call

describe('등록 표', () => {
  it('IPC 이름, 명령, 설정으로 편다', () => {
    expect(apiShapeOf([fake, twin])).toEqual({ fake: { start: true, stop: true }, twin: { start: true, stop: true } })
    expect(settingsOf([fake, twin])).toEqual({ v5_tool_fake: 'a', v5_tool_twin: 'b' })
    expect(commandsOf([fake, twin]).map((c) => c.id)).toEqual(['fake_start'])
    expect([apiShapeOf([]), settingsOf([]), commandsOf([])]).toEqual([{}, {}, []])
  })
  it('명령과 전역 단축키는 있는 이름만 가리킨다', () => {
    expect(toolCallOf('fake_start', [fake])).toEqual({ tool: fake, method: 'start', args: ['now'] })
    expect(toolCallOf('settings')).toBeNull()
    for (const t of TOOLS) {
      for (const c of t.commands) if (c.call !== 'page') expect(t.api).toHaveProperty(c.call[0])
      for (const name of [...(t.whenLocked ?? []), ...(t.resume ? [t.resume.call] : [])]) expect(t.api).toHaveProperty(name)
      // 본문에 넣고(insert), 그사이 본문이 바뀌었으면 원래 기록의 끝에 적는다(mention). 녹음은 본문에 넣는 것이 없고, 절차 기록은 다듬은 뒤에 끝에 붙인다
      for (const c of t.commands.filter((x) => x.slash)) expect(t.api, c.id).toMatchObject({ insert: true, ...(!['voice', 'steps'].includes(t.id) && { mention: true }) })
    }
    for (const k of globalKeysOf(TOOLS)) {
      expect(toolCallOf(k.command)).not.toBeNull()
      expect(DEFAULT_SETTINGS).toHaveProperty(k.setting)
    }
  })
  it('표의 도구는 모두 폴더가 있고, 이름이 앱의 것과 겹치지 않는다', async () => {
    expect(missingTools()).toEqual([])
    for (const t of TOOLS) expect(API_SHAPE).toHaveProperty(t.id, t.api)
    expect(new Set(COMMANDS.map((c) => c.id)).size).toBe(COMMANDS.length)
    expect(Object.keys(API_SHAPE).filter((k) => k.startsWith('tool'))).toEqual([])
    expect(Object.keys(DEFAULT_SETTINGS).filter((k) => k.startsWith('v5_tool_')).sort()).toEqual(Object.keys(settingsOf(TOOLS)).sort())
  })
  it('따로 쓰는 도구는 있는 명령을 부르고, 같은 파일을 두 도구가 받지 않는다', () => {
    const alone = TOOLS.flatMap((t) => (t.alone ? [{ t, alone: t.alone }] : []))
    expect(alone.length).toBeGreaterThan(0)
    for (const { t, alone: a } of alone) {
      expect(t.commands.map((c) => c.id)).toContain(a.command)
      // 파일로 저장하지 않는 도구(절차 기록)는 저장 폴더가 없다
      if (a.saves) expect(DEFAULT_SETTINGS).toMatchObject({ [dirKey(t.id)]: '', [firstKey(t.id)]: '' })
    }
    const kinds = alone.flatMap((x) => x.alone.opens?.extensions ?? [])
    expect(kinds).toEqual([...new Set(kinds)].map((x) => x.replace(/^\./, '').toLowerCase()))
    expect(alone.filter((x) => x.alone.edits === 'picture').length).toBeLessThanOrEqual(1)
  })
  it('폴더를 빠뜨리면 알려 준다', () => expect(missingTools([fake, twin], code(() => ({})).map)).toEqual(['twin']))
})
describe('문지기', () => {
  it('처음 부를 때 한 번만 읽고, 표에 적은 이름만 내놓는다', async () => {
    const { load, map } = code(() => ({ start: (x) => `시작 ${String(x)}`, stop: () => '끝', secret: () => 'x' }))
    const api = toolApi(gate(), [fake], map)
    expect([Object.keys(api['fake']!), load.mock.calls.length]).toEqual([['start', 'stop'], 0])
    expect(await Promise.all([callOf(api, 'fake', 'start')(1), callOf(api, 'fake', 'stop')()])).toEqual(['시작 1', '끝'])
    expect(load).toHaveBeenCalledTimes(1)
  })
  it('막힌 도구는 코드도 읽지 않고 까닭을 알린다. 풀리면 바로 쓴다', async () => {
    const { load, map } = code(() => ({ start: () => 'ok' }))
    let why: string | null = '회사 정책으로 껐습니다.'
    const api = toolApi(gate((t) => (t.policy === 'capture' ? why : null)), [fake], map)
    await expect(callOf(api, 'fake', 'start')()).rejects.toThrow('회사 정책으로 껐습니다.')
    expect(load).not.toHaveBeenCalled()
    why = null
    expect(await callOf(api, 'fake', 'start')()).toBe('ok')
  })
  it('읽지 못하면 그 도구만 실패하고 다음에 다시 읽는다', async () => {
    const load = vi.fn<() => Promise<ToolModule>>().mockRejectedValueOnce(new Error('읽지 못함')).mockResolvedValue({ create: () => ({ start: () => 'ok' }) })
    const api = toolApi(gate(), [fake], { './fake/index.ts': load })
    await expect(callOf(api, 'fake', 'start')()).rejects.toThrow('읽지 못함')
    expect(await callOf(api, 'fake', 'start')()).toBe('ok')
  })
})
