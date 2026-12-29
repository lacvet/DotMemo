/** 설치 파일이 등록 표와 같은지 본다. 윈도우의 바로가기와 연결 프로그램은 맥에서 켜 볼 수 없어 글로 확인한다 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LCID, toolsNsh } from '../../../src/shared/tools/installer'
import { type ToolDef, TOOLS } from '../../../src/shared/tools/registry'
import { same } from '../../../src/shared/i18n'

const root = join(import.meta.dirname, '../../..')
const read = (p: string): string => readFileSync(join(root, p), 'utf8')
const alone = TOOLS.filter((t) => t.alone)

describe('설치 파일', () => {
  it('build/tools.nsh가 표와 같다', async () => {
    await expect(toolsNsh(TOOLS)).toMatchFileSnapshot(join(root, 'build/tools.nsh'))
  })
  it('도구마다 바로가기를, 파일을 받는 도구는 확장자마다 연결 프로그램을 만들고 모두 지운다', () => {
    const paint: ToolDef = {
      id: 'paint', name: same('시험 도구'), note: same('자르고 "꾸미고"\n$ 표시'), api: {}, commands: [], globalKeys: [], settings: {},
      alone: { command: 'paint', saves: 'pictures', opens: { name: same('시험 파일'), extensions: ['png', 'jpg'] } }
    }
    const inside: ToolDef = { ...paint, id: 'inside' }
    delete inside.alone
    expect(toolsNsh([paint, inside]).split('\n').filter((l) => l.startsWith('  '))).toEqual([
      ...[1042, 1033, 1041, 2052, 1066].map((l) => `  LangString toolTitle_paint ${l} "DotMemo 시험 도구"`),
      ...[1042, 1033, 1041, 2052, 1066].map((l) => `  LangString toolNote_paint ${l} "자르고 $\\"꾸미고$\\" $$ 표시"`),
      ...[1042, 1033, 1041, 2052, 1066].map((l) => `  LangString toolKind_paint ${l} "시험 파일"`),
      '  !insertmacro toolKnown "paint"',
      '  !insertmacro toolKeep "DotMemo 시험 도구"',
      '  !insertmacro toolShortcut "paint"',
      '  !insertmacro toolOpens "paint"',
      '  !insertmacro toolExtension "paint" "png"',
      '  !insertmacro toolExtension "paint" "jpg"',
      '  !insertmacro toolUnShortcut "paint"',
      '  !insertmacro toolUnOpens "paint"',
      '  !insertmacro toolUnExtension "paint" "png"',
      '  !insertmacro toolUnExtension "paint" "jpg"'
    ])
  })
  it('언어마다 이름이 있고, 전에 어느 언어로 만든 바로가기든 그 이름을 이어 쓴다', () => {
    const nsh = read('build/tools.nsh')
    for (const t of alone) {
      const titles = [...nsh.matchAll(new RegExp(`LangString toolTitle_${t.id} (\\d+) (".*")`, 'g'))]
      expect(titles.map((m) => Number(m[1])).toSorted()).toEqual(Object.values(LCID).toSorted())
      for (const m of titles) expect(nsh).toContain(`!insertmacro toolKeep ${m[2]}`)
    }
  })
  it('목록이 부르는 것이 installer.nsh에 모두 있고, 기본 앱을 바꾸는 줄이 없다', () => {
    const nsh = read('build/installer.nsh')
    for (const m of ['toolKnown', 'toolKeep', 'toolShortcut', 'toolOpens', 'toolExtension', 'toolUnShortcut', 'toolUnOpens', 'toolUnExtension']) expect(nsh).toContain(`!macro ${m} `)
    // 확장자의 (기본값)에 적으면 사용자가 쓰던 앱이 바뀐다. OpenWithProgids에만 적는다
    for (const line of nsh.split('\n').filter((l) => /Reg.*Classes\\\./.test(l))) expect(line).toContain('\\OpenWithProgids"')
  })
  it('이 컴퓨터에만 두는 폴더는 앱을 지울 때만 지우고, 버전을 올릴 때는 두고 간다', () => {
    const nsh = read('build/installer.nsh')
    const block = /!macro customUnInstall[\s\S]*?\$\{ifNot\} \$\{isUpdated\}([\s\S]*?)\$\{endIf\}/.exec(nsh)![1]!
    const gone = [...nsh.matchAll(/RMDir \/r "\$LOCALAPPDATA\\SNotion-Desktop\\(\w+)"/g)].map((m) => m[1]!)
    expect(gone.sort()).toEqual(['Clips', 'VideoPreview'])
    for (const name of gone) expect(block).toContain(`SNotion-Desktop\\${name}"`)
  })
  it('바로가기의 아이콘이 설치 폴더에 함께 들어간다', () => {
    expect(read('electron-builder.yml')).toContain("extraResources: [{ from: build/tools, to: tools, filter: ['*.ico'] }]")
  })
  it('맥에서도 받는 확장자를 모두 알리고, 기본 앱은 바꾸지 않는다', () => {
    const lines = read('electron-builder.yml').split('\n').filter((l) => /\{ ext: \[/.test(l))
    for (const l of lines) expect(l).toContain('rank: Alternate')
    const told = lines.flatMap((l) => /ext: \[([^\]]*)\]/.exec(l)![1]!.split(',').map((x) => x.trim()))
    expect(told.toSorted()).toEqual(['md', 'markdown', ...alone.flatMap((t) => t.alone!.opens?.extensions ?? [])].toSorted())
  })
})
