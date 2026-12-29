/** 설치 파일과 맥 앱이 다섯 언어를 담는지 본다. 설치 파일은 자주 만들지 않으므로 설정의 글로 확인한다 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../../../src/shared/i18n/langs'

const root = join(import.meta.dirname, '../../..')
const yml = readFileSync(join(root, 'electron-builder.yml'), 'utf8')
const list = (name: string): string[] => new RegExp(`^\\s*${name}: \\[([^\\]]*)\\]`, 'm').exec(yml)![1]!.split(',').map((x) => x.trim())
const locales = LANGS.map((l) => l.locale)

describe('설치 파일의 언어', () => {
  it('Chromium의 언어 파일을 언어마다 넣는다', () => {
    const packed = list('electronLanguages')
    expect(locales.filter((l) => !packed.some((p) => l === p || l.startsWith(`${p}-`)))).toEqual([])
    expect(packed).toHaveLength(LANGS.length)
  })
  it('윈도우 설치 화면이 다섯 언어를 알고, 모르는 언어에서는 영어다', () => {
    expect(list('installerLanguages').toSorted()).toEqual(locales.map((l) => l.replace('-', '_')).toSorted())
    expect(list('installerLanguages')[0]).toBe('en_US')
  })
  it('macOS가 묻는 글이 언어마다 있다', () => {
    const dirs = readdirSync(join(root, 'build/mac')).filter((d) => !d.startsWith('.'))
    expect(dirs.toSorted()).toEqual(locales.map((l) => (l === 'zh-CN' ? 'zh_CN' : l.split('-')[0]!) + '.lproj').toSorted())
    const asked = [...yml.matchAll(/^ {4}(NS\w+UsageDescription): (.+)$/gm)]
    expect(asked.length).toBeGreaterThan(1)
    const kinds = [...yml.matchAll(/\{ ext: \[[^\]]*\], name: (\w+)/g)].map((m) => m[1]!).filter((n) => n !== 'Markdown')
    for (const d of dirs) {
      const said = new Map([...readFileSync(join(root, 'build/mac', d, 'InfoPlist.strings'), 'utf8').matchAll(/^"([^"]+)" = "([^"]+)";$/gm)].map((m) => [m[1]!, m[2]!]))
      expect([...said.keys()].toSorted()).toEqual([...asked.map((m) => m[1]!), ...kinds].toSorted())
      if (d === 'en.lproj') for (const m of asked) expect(said.get(m[1]!)).toBe(m[2])
    }
  })
})
