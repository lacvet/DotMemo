import { describe, expect, it } from 'vitest'
import { type ToolDef, TOOLS } from '../../../../src/shared/tools/registry'
import { same } from '../../../../src/shared/i18n'

Object.assign(globalThis, { window: { snotion: { platform: 'win32' } } })
const { isAlone, keyOf, shortName, startOf, waysOf, whenOf } = await import('../../../../src/renderer/src/features/tools/home/model')

const command = (id: string, name: string, ...call: [string, ...string[]]): ToolDef['commands'][number] => ({ id, name: same(name), category: 'tool', shortcut: '', call })
const tool: ToolDef = {
  id: 'rec', name: same('화면 녹화'), note: same(''), api: { start: true, stop: true },
  commands: [command('files', '녹화한 파일', 'stop'), command('rec', '화면 녹화', 'start', 'again'), command('rec_region', '영역 녹화', 'start', 'region')],
  globalKeys: [{ setting: 'v5_tool_rec_key', name: same(''), note: same(''), command: 'rec' }], settings: {}
}
const alone = { ...tool, alone: { command: 'rec', saves: 'videos' } } as ToolDef

describe("'도구' 화면의 카드", () => {
  it('표에 적힌 명령으로 켜고, 적지 않았으면 첫 명령으로 켠다', () => {
    expect([startOf(alone).id, startOf(tool).id]).toEqual(['rec', 'files'])
    expect(waysOf(alone).map((c) => c.id)).toEqual(['files', 'rec_region'])
  })
  it('따로 켰다는 말은 켜는 명령과 같은 이름을 부를 때만 한다', () => {
    expect(alone.commands.map((c) => isAlone(alone, c))).toEqual([false, true, true])
    expect(tool.commands.some((c) => isAlone(tool, c))).toBe(false)
  })
  it('도구 이름과 같은 끝말을 뺀다', () => {
    expect(alone.commands.map((c) => shortName(alone, c))).toEqual(['녹화한 파일', '화면', '영역'])
    // 표의 도구마다 짧은 이름이 서로 달라야 무엇인지 안다
    for (const t of TOOLS) {
      const names = waysOf(t).map((c) => shortName(t, c))
      expect([names.every(Boolean), new Set(names).size]).toEqual([true, names.length])
    }
  })
  it('켜는 명령의 단축키만 적고, 비웠으면 적지 않는다', () => {
    expect([keyOf(alone, { v5_tool_rec_key: 'Ctrl+Alt+R' }), keyOf(alone, { v5_tool_rec_key: '' }), keyOf(tool, { v5_tool_rec_key: 'Ctrl+Alt+R' })])
      .toEqual(['Ctrl+Alt+R', null, null])
  })
  it('켜 둔 동안에만 듣는 단축키는 켜 두었을 때만 적는다', () => {
    const held = { ...alone, globalKeys: [{ ...tool.globalKeys[0]!, held: true }], resume: { setting: 'v5_tool_rec_on', call: 'resume' } } as ToolDef
    const settings = { v5_tool_rec_key: 'Ctrl+Alt+R' }
    expect([keyOf(held, settings), keyOf(held, { ...settings, v5_tool_rec_on: 'x' })]).toEqual([null, 'Ctrl+Alt+R'])
  })
  it('오늘 것은 시각을, 지난 것은 날짜를 적는다', () => {
    const today = new Date()
    today.setHours(0, 0, 1)
    expect(whenOf(today.toISOString())).toMatch(/^(방금|\d+분 전|(오[전후]|[AP]M) \d+:\d\d)$/)
    expect(whenOf(new Date(Date.now() - 40 * 864e5).toISOString())).toMatch(/^(\d+년 )?\d+월 \d+일$/)
  })
})
