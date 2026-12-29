/** 버전을 적은 곳들이 서로 맞는지 본다. 규칙은 Docs/VERSIONING.md에 있다 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { version } from '../../package.json'
import { EARLIER, named, OLD_RELEASES } from '../../src/renderer/src/features/settings/changelog'
import { WHATS_NEW } from '../../src/renderer/src/features/settings/whats-new'

const APP = join(import.meta.dirname, '../..')
const NUMBER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
/** 미리 써 보는 버전은 beta와 rc만, 점 뒤의 숫자로 센다 */
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-(beta|rc)\.[1-9]\d*)?$/
const core = version.split('-')[0]!
/** 앞의 것이 더 새것이면 양수 */
const compare = (a: string, b: string): number => {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  return x![0]! - y![0]! || x![1]! - y![1]! || x![2]! - y![2]!
}
const falling = (list: readonly string[]): string[] => list.filter((v, i) => i > 0 && compare(list[i - 1]!, v) <= 0)
const log = readFileSync(join(APP, '../CHANGELOG.md'), 'utf8')
const [english, korean] = log.split('\n## 한국어\n')

describe('버전 표기', () => {
  it('package.json은 숫자 셋이고, 미리 써 보는 버전만 -beta.1이나 -rc.1을 붙인다', () => {
    expect(version).toMatch(VERSION)
    expect(['1.3', 'v1.3.0', '1.03.0', '1.3.0.0', '1.3.0-beta1', '1.3.0-alpha.1', '1.3.0+5'].filter((v) => VERSION.test(v))).toEqual([])
    expect(['1.3.0', '1.10.0', '2.0.0-beta.10', '2.0.0-rc.1'].filter((v) => !VERSION.test(v))).toEqual([])
  })
  it('새로운 기능의 맨 위, 움직이는 설명서, 변경 이력의 맨 위가 같은 버전이다', () => {
    expect(WHATS_NEW[0]!.version).toBe(core)
    expect(/"version":"([^"]+)"/.exec(readFileSync(join(APP, 'src/renderer/public/moving-guide.html'), 'utf8'))?.[1]).toBe(core)
    expect(/^## \[(\d[^\]]*)\]/m.exec(english!)?.[1]).toBe(core)
  })
  it('변경 이력은 새것이 위이고, 영어와 한국어에 같은 버전이 있다', () => {
    const list = [...english!.matchAll(/^## \[([^\]]+)\]/gm)].map((m) => m[1]!)
    expect(list[0]).toBe('Unreleased')
    const numbers = list.slice(1)
    expect(numbers.filter((v) => !NUMBER.test(v))).toEqual([])
    expect(falling(numbers)).toEqual([])
    expect([...korean!.matchAll(/^### (\d\S*)/gm)].map((m) => m[1])).toEqual(numbers)
  })
  it('앱에 적은 이력은 같은 버전이 두 번 나오지 않고, 순서가 거꾸로인 곳은 1.0.0 앞의 5.34.1뿐이다', () => {
    const list = [...WHATS_NEW, ...EARLIER].map((r) => r.version)
    expect(list.filter((v, i) => list.indexOf(v) !== i)).toEqual([])
    expect(falling(list)).toEqual(['5.34.1'])
    expect(WHATS_NEW.length).toBeLessThanOrEqual(5)
  })
  it('S-Notion이던 때의 번호에는 옛 이름을 붙여 DotMemo의 번호와 구별한다', () => {
    const shown = [...EARLIER, ...OLD_RELEASES].map((r) => named(r).version)
    expect(shown).toContain('5.34.0')
    expect(shown).toContain('S-Notion 5.33.0')
    expect(shown).toContain('S-Notion 1.3')
    expect(shown.filter((v) => /^[1-4]\./.test(v) && !NUMBER.test(v))).toEqual([])
    expect(new Set(shown).size).toBe(shown.length)
  })
})
