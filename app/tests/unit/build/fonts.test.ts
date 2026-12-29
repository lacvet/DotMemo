/** 빌드할 때 화면 글꼴의 압축을 풀어 넣는다 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import fontverter from 'fontverter'
import { expect, it } from 'vitest'
import { openFonts, pointTo, renameIn } from '../../../build/fonts'

const css = "@font-face{font-family:A;src:url(./A-Regular-x1.woff2) format(\"woff2\")}@font-face{font-family:B;src:url('./B-x2.woff2') format('woff2')}"

it('가리키는 파일과 형식을 함께 바꾸고 다른 글꼴은 그대로 둔다', () => {
  expect(pointTo(css, 'A-Regular-x1.woff2', 'A-Regular-x1.ttf')).toBe(css.replace('A-Regular-x1.woff2) format("woff2")', 'A-Regular-x1.ttf) format("truetype")'))
  expect(pointTo(css, 'B-x2.woff2', 'B-x2.ttf')).toContain("url('./B-x2.ttf') format(\"truetype\")")
  expect(pointTo(css, 'C.woff2', 'C.ttf')).toBeNull()
  // 점은 아무 글자가 아니라 점이다
  expect(pointTo(css, 'A.Regular-x1.woff2', 'C.ttf')).toBeNull()
})

it('푼 글꼴은 표준 글꼴 파일이고, 다시 압축해도 글자 모양의 표가 모두 있다', async () => {
  const dir = resolve(import.meta.dirname, '../../../src/renderer/src/assets/fonts')
  const files = readdirSync(dir).filter((f) => /^IBMPlexSansKR-.*\.woff2$/.test(f))
  expect(files).toHaveLength(4)
  const open = await fontverter.convert(readFileSync(join(dir, files[0]!)), 'sfnt')
  expect(open.readUInt32BE(0)).toBe(0x00010000)
  const tables = Array.from({ length: open.readUInt16BE(4) }, (_, i) => open.toString('latin1', 12 + i * 16, 16 + i * 16))
  expect(tables).toEqual(expect.arrayContaining(['cmap', 'glyf', 'loca', 'hmtx', 'name', 'GPOS', 'GSUB']))
})

it('작업자의 코드가 가리키는 주소도 푼 파일로 바꾼다. 지운 파일을 가리키면 글이 컴퓨터의 글꼴로 그려진다', async () => {
  expect(renameIn('new URL("A-x1.woff2", self.location.href)', 'A-x1.woff2', 'A-x1.ttf')).toBe('new URL("A-x1.ttf", self.location.href)')
  const dir = resolve(import.meta.dirname, '../../../src/renderer/src/assets/fonts')
  const name = 'assets/IBMPlexSansKR-Bold-x1.woff2'
  const bundle: Record<string, { type: string; fileName: string; source?: string | Uint8Array; code?: string }> = {
    [name]: { type: 'asset', fileName: name, source: readFileSync(join(dir, 'IBMPlexSansKR-Bold.woff2')) },
    'a.css': { type: 'asset', fileName: 'a.css', source: '@font-face{src:url(./IBMPlexSansKR-Bold-x1.woff2) format("woff2")}' },
    'worker.js': { type: 'asset', fileName: 'worker.js', source: Buffer.from('f("IBMPlexSansKR-Bold-x1.woff2")') },
    'index.js': { type: 'chunk', fileName: 'index.js', code: 'g(`IBMPlexSansKR-Bold-x1.woff2`)' }
  }
  const made: string[] = []
  const plugin = openFonts().generateBundle as unknown as (this: object, options: object, bundle: object) => Promise<void>
  await plugin.call({ emitFile: (f: { fileName: string }) => made.push(f.fileName), error: (m: string) => { throw new Error(m) } }, {}, bundle)
  expect(made).toEqual(['assets/IBMPlexSansKR-Bold-x1.ttf'])
  expect(Object.keys(bundle)).not.toContain(name)
  for (const x of Object.values(bundle)) expect(String(x.code ?? x.source)).not.toContain('woff2"')
  expect([bundle['worker.js']!.source, bundle['index.js']!.code]).toEqual(['f("IBMPlexSansKR-Bold-x1.ttf")', 'g(`IBMPlexSansKR-Bold-x1.ttf`)'])
})
