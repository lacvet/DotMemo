import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { headText, wholeHead } from '../../../src/main/services/file-text'

const dir = mkdtempSync(join(tmpdir(), 'snotion-text-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))
const file = (data: string | Buffer): string => { const f = join(dir, 'a.txt'); writeFileSync(f, data); return f }

describe('글 파일의 앞부분', () => {
  it('짧은 파일은 그대로, 긴 파일은 줄 끝에서 자른다', async () => {
    expect(await headText(file('품목,수량\n상자,3\n'))).toEqual({ text: '품목,수량\n상자,3\n', more: false })
    expect(await headText(file('가나\n다라\n마바'), 16)).toEqual({ text: '가나\n다라', more: true })
    expect(await headText(file(''))).toEqual({ text: '', more: false })
  })
  it('줄 끝이 없으면 덜 읽힌 글자만 뺀다', async () => {
    const all = '가나다라'
    for (const [max, want] of [[6, '가나'], [7, '가나'], [8, '가나'], [9, '가나다']] as const) {
      expect((await headText(file(all), max)).text, `${max}`).toBe(want)
    }
    expect(wholeHead(Buffer.from('abc')).toString()).toBe('abc')
  })
  it('엑셀이 남기는 CP949와 UTF-16도 읽는다', async () => {
    expect((await headText(file(Buffer.from([0xc7, 0xb0, 0xb8, 0xf1, 0x2c, 0x31, 0x0a])))).text).toBe('품목,1\n')
    const wide = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('품목\n수량', 'utf16le')])
    expect((await headText(file(wide))).text).toBe('품목\n수량')
    expect((await headText(file(wide), 9)).text).toBe('품목\n')
  })
})
