/** S-Notion으로 쓰던 컴퓨터를 DotMemo가 그대로 이어받는지. 윈도우 설치는 맥에서 켜 볼 수 없어 글로 확인한다 (예전 이름) */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { policyPaths } from '../../../src/main/company/policy-file'
import { keychainName, namedDir } from '../../../src/main/platform/old-name'
import { MARK, ours } from '../../../src/main/services/agent-guide/text'
import { APP_NAME, OLD_NAME } from '../../../src/shared/app-name'

const root = mkdtempSync(join(tmpdir(), 'dotmemo-old-name-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
const read = (p: string): string => readFileSync(join(import.meta.dirname, '../../..', p), 'utf8')

describe('열쇠고리의 이름', () => {
  it('처음 쓰는 컴퓨터는 새 이름이고, 그 뒤에 켜도 같다', () => {
    const p = join(root, 'new')
    expect(keychainName(p)).toBe(APP_NAME)
    writeFileSync(join(p, 'Local State'), '{}') // Chromium이 만든다
    expect(keychainName(p)).toBe(APP_NAME)
  })
  it('예전 이름으로 쓰던 컴퓨터는 늘 예전 이름이다', () => {
    const p = join(root, 'old')
    mkdirSync(p)
    writeFileSync(join(p, 'Local State'), '{}')
    expect([keychainName(p), keychainName(p)]).toEqual([OLD_NAME, OLD_NAME])
  })
})

it('저장하던 폴더가 있으면 이어 쓰고, 없거나 새 폴더가 있으면 새 이름을 쓴다', () => {
  const has = (...names: string[]) => (p: string) => names.some((n) => p === join('/p', n))
  expect(namedDir('/p', has())).toBe(join('/p', APP_NAME))
  expect(namedDir('/p', has(OLD_NAME))).toBe(join('/p', OLD_NAME))
  expect(namedDir('/p', has(OLD_NAME, APP_NAME))).toBe(join('/p', APP_NAME))
})

it('회사가 예전 이름의 폴더에 둔 정책도 읽는다', () => {
  const paths = policyPaths({ platform: 'win32', execPath: '/a/DotMemo.exe', portableDir: undefined })
  expect(paths.slice(0, 2)).toEqual([APP_NAME, OLD_NAME].map((n) => `C:\\Program Files\\${n}\\policy.json`))
})

it('예전 이름으로 넣은 AI 안내도 우리가 만든 것으로 안다', () => {
  expect(ours(`앞\n${MARK}`)).toBe(true)
  expect(ours('<!-- S-Notion에서 만든 파일입니다. 고치면 다음에 넣을 때 바뀝니다. -->')).toBe(true)
  expect(ours('사용자가 쓴 글')).toBe(false)
})

describe('설치본을 이어받는 데 바뀌면 안 되는 것', () => {
  const [yml, nsh, main, paths] = ['electron-builder.yml', 'build/installer.nsh', 'src/main/index.ts', 'src/main/db/paths.ts'].map(read) as [string, string, string, string]
  it('앱 ID가 코드와 같고, 설치 번호와 자료 폴더, 프로필 폴더가 그대로다', () => {
    expect(/^appId: (.+)$/m.exec(yml)![1]).toBe(/APP_ID = '(.+)'/.exec(read('src/main/platform/os.ts'))![1])
    // S-Notion 5.30.0 설치 파일에서 읽은 번호
    expect(yml).toMatch(/^ {2}guid: 97b3ffb3-51b9-577b-8787-ffe7665103c0$/m)
    expect(paths).toContain("join(appDataDir, 'SNotion')")
    expect(main).toContain("join(app.getPath('appData'), 'SNotion-Desktop')")
  })
  it('예전 폴더의 이름을 자르는 길이가 맞다', () => {
    expect([...nsh.matchAll(/\$INSTDIR(?: "")? -(\d+)$/gm)].map((m) => Number(m[1]))).toEqual([`\\${OLD_NAME}`.length, `\\${OLD_NAME}`.length])
  })
  it('자동 실행을 옮길 때 예전 앱과 이름만 같은 앱을 모두 찾는다', () => {
    const run = /Function moveRun\n[\s\S]*?FunctionEnd/.exec(nsh)![0]
    expect(run.indexOf('WriteRegStr')).toBeLessThan(run.indexOf('DeleteRegValue')) // 새것을 쓴 뒤에 예전 것을 지운다
    expect([.../StrCpy \$R4 "(.+)"/g[Symbol.matchAll](nsh)].map((m) => m[1])).toEqual(['$INSTDIR\\${APP_EXECUTABLE_FILENAME}', '$oldFolder\\${OLD_EXE}'])
  })
  it('화면으로 설치할 때와 창 없이 설치할 때 모두 예전 폴더를 살핀다', () => {
    for (const m of ['customInstallMode', 'customInit']) expect(new RegExp(`!macro ${m}\\n[\\s\\S]*?!macroend`).exec(nsh)![0]).toContain('Call fromOldName')
  })
})

it('예전 이름이 새 이름으로 바뀌어 적히지 않았다', () => {
  // 이름을 한꺼번에 바꾸는 일이 이어받기를 끊은 적이 있다. 그런 일에 걸리지 않게 나누어 적는다
  const old = ['S', 'Notion'].join('-')
  expect(OLD_NAME).toBe(old)
  const nsh = read('build/installer.nsh')
  expect(nsh).toContain(`!define OLD_NAME "${old}"`)
  expect(nsh).toContain(`!define OLD_EXE "${old}.exe"`)
  expect(nsh.match(/LangString oldRunning .*/g)!.every((l) => l.includes(old) && l.includes(APP_NAME))).toBe(true)
  expect(read('../Docs/readme/README.ko.md')).toContain(`### 예전 이름 ${old}`)
})
