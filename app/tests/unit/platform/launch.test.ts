import { describe, expect, it } from 'vitest'
import { argsOf, baseArgs, byTool, launchOf, toolFor } from '../../../src/main/platform/launch'
import type { ToolDef } from '../../../src/shared/tools/registry'
import { same } from '../../../src/shared/i18n'

const base = { note: same(''), api: {}, globalKeys: [], settings: {} }
const cmd = (id: string): ToolDef['commands'][number] => ({ id, name: same(id), category: 'tool', shortcut: '', call: ['start'] })
const shot: ToolDef = { ...base, id: 'shot', name: same('캡처'), commands: [cmd('shot')], alone: { command: 'shot', saves: 'pictures' } }
const paint: ToolDef = { ...base, id: 'paint', name: same('그림'), commands: [cmd('paint')], alone: { command: 'paint', saves: 'pictures', opens: { name: same('그림'), extensions: ['png', 'jpg'] } } }
const inside: ToolDef = { ...base, id: 'inside', name: same('안에서만'), commands: [cmd('inside')] }
const all = [shot, paint, inside]
const read = (...args: string[]) => launchOf(['/앱/DotMemo', ...args], '/작업', all)

describe('실행 인자', () => {
  it('도구와 그 도구가 받는 파일만 고른다', () => {
    expect(read('--tool=paint', '가 나.PNG', '/밖/b.jpg', '메모.md', 'c.exe')).toEqual({ tool: paint, unknown: null, files: ['/작업/가 나.PNG', '/밖/b.jpg'] })
    // 크로미움이 앞에 제 것을 더해도 찾는다
    expect(read('--allow-file-access-from-files', '--tool=shot')).toMatchObject({ tool: shot, files: [] })
    expect(read('--tool=shot', 'a.png').files).toEqual([])
  })
  it('모르는 도구와 따로 쓰지 않는 도구는 켜지 않는다', () => {
    for (const name of ['none', 'inside', '', '../paint', 'PAINT']) expect(read(`--tool=${name}`)).toMatchObject({ tool: null, unknown: name })
    expect(read()).toEqual({ tool: null, unknown: null, files: [] })
    expect(read('--tool', 'paint')).toMatchObject({ tool: null, unknown: null })
  })
  it('도구를 적지 않으면 문서와 도구의 파일을 모두 받는다', () => {
    expect(read('메모.md', 'a.png', '--hidden', 'b.zip')).toEqual({ tool: null, unknown: null, files: ['/작업/메모.md', '/작업/a.png'] })
  })
})
describe('파일을 받는 도구', () => {
  it('확장자로 나누고, 받을 곳이 없으면 뺀다', () => {
    expect([toolFor('/a/B.JPG', all)?.id, toolFor('/a/png', all), toolFor('/a/b.md', all)]).toEqual(['paint', null, null])
    expect([...byTool(['a.md', 'b.png', 'c.exe', 'd.jpg', 'e.txt'], all)]).toEqual([[null, ['a.md', 'e.txt']], [paint, ['b.png', 'd.jpg']]])
  })
})
describe('다시 켤 때의 인자', () => {
  it('도구로 켰던 앱도 기록 창으로 다시 켜진다', () => {
    expect(baseArgs(['/앱 폴더', '--tool=shot', 'a.png', '메모.md'], false, all)).toEqual(['/앱 폴더', '메모.md'])
  })
  it('끝내는 동안 온 것으로 켤 때는 앞서 연 것을 빼고 그것만 더한다', () => {
    const late = read('--tool=paint', 'b.png')
    expect([...baseArgs(['/앱 폴더', '메모.md'], true, all), ...argsOf(late)]).toEqual(['/앱 폴더', '--tool=paint', '/작업/b.png'])
    expect(argsOf(read())).toEqual([])
  })
})
