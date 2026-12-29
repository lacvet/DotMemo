/**
 * 글 묶음을 창과 언어로 나누는 Vite 플러그인.
 * `virtual:texts`는 `loadPack(pack, lang)` 하나를 내놓는다. 고른 언어의, 그 창이 쓰는 글만 읽는다.
 */
import { resolve } from 'node:path'
import type { Plugin } from 'vite'
import * as tables from '../../src/shared/i18n/texts/all.ts'
import { OTHER_LANGS } from '../../src/shared/i18n/langs.ts'
import type { TextTable } from '../../src/shared/i18n/texts'
import { keysOf, type Pack, PACKS } from './packs.ts'
import { type Scan, scanAll } from './scan.ts'

const ID = 'virtual:texts'
export const allTexts = (): Record<string, Readonly<Record<string, string>>> => Object.assign({}, ...Object.values(tables as Record<string, TextTable>))

export function textsPlugin(packs: readonly Pack[], src = resolve('src')): Plugin {
  let scans: Scan[] | null = null
  const all = allTexts()
  return {
    name: 'snotion-texts',
    buildStart: () => { scans = null },
    resolveId: (id) => (id === ID || id.startsWith(`${ID}/`) ? `\0${id}` : null),
    load(id) {
      if (!id.startsWith(`\0${ID}`)) return null
      const [, pack, lang] = id.slice(1).split('/') as [string, Pack | undefined, string | undefined]
      if (!pack) {
        const rows = packs.flatMap((p) => OTHER_LANGS.map((l) => `${JSON.stringify(`${p}/${l}`)}: () => import(${JSON.stringify(`${ID}/${p}/${l}`)})`))
        return `const packs = { ${rows.join(', ')} }\nexport const loadPack = async (pack, lang) => (await packs[pack + '/' + lang]()).default`
      }
      scans ??= scanAll(src)
      const texts = Object.fromEntries(keysOf(pack, scans).flatMap((k) => { const text = all[k]?.[lang!]; return text === undefined ? [] : [[k, text]] }))
      // 큰 객체는 코드로 적는 것보다 JSON으로 읽는 편이 빠르다
      return `export default JSON.parse(${JSON.stringify(JSON.stringify(texts))})`
    }
  }
}
export { PACKS }
