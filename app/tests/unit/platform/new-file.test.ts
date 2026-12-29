import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { newFile, plainName } from '../../../src/main/platform/new-file'

let dir: string
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-new-')) })
afterEach(() => rmSync(dir, { recursive: true, force: true }))
const bytes = (s: string): Uint8Array => new TextEncoder().encode(s)

describe('새 파일', () => {
  it('폴더를 만들어 쓰고, 이름이 겹치면 번호를 붙여 앞의 것을 덮지 않는다', async () => {
    const to = join(dir, '그림', 'DotMemo')
    const made = [await newFile(to, 'a.png', bytes('1')), await newFile(to, 'a.png', bytes('2')), await newFile(to, 'a.png', (p) => writeFile(p, '3'))]
    expect(made).toEqual(['a.png', 'a (2).png', 'a (3).png'].map((n) => join(to, n)))
    expect(made.map((p) => readFileSync(p, 'utf8'))).toEqual(['1', '2', '3'])
    expect(readdirSync(to)).toHaveLength(3)
  })
  it('한꺼번에 여럿을 써도 하나도 사라지지 않는다', async () => {
    const made = await Promise.all(Array.from({ length: 12 }, (_, i) => newFile(dir, 'a.png', bytes(String(i)))))
    expect(new Set(made).size).toBe(12)
    expect(made.map((p) => Number(readFileSync(p, 'utf8'))).sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i))
  })
  it('쓰다가 그만두면 아무것도 남기지 않는다', async () => {
    const stop = async (p: string): Promise<void> => {
      await writeFile(p, '반쯤')
      throw new Error('그만둠')
    }
    await expect(newFile(dir, 'a.png', stop)).rejects.toThrow('그만둠')
    expect(readdirSync(dir)).toEqual([])
  })
  it('폴더를 벗어나는 이름과 쓸 수 없는 글자를 뺀다', async () => {
    expect(['../../밖.png', 'a:b*c?.png', '..', '.png', '점으로 끝나는. .png', '회의 1차.mp4', 'NUL.png'].map(plainName)).toEqual(['밖.png', 'a b c.png', 'DotMemo', 'png', '점으로 끝나는.png', '회의 1차.mp4', 'NUL_.png'])
    mkdirSync(join(dir, 'in'))
    writeFileSync(join(dir, 'x.png'), '앞')
    expect(await newFile(join(dir, 'in'), '../x.png', bytes('뒤'))).toBe(join(dir, 'in', 'x.png'))
    expect(readFileSync(join(dir, 'x.png'), 'utf8')).toBe('앞')
  })
})
