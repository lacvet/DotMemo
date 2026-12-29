/** 붙일 이름을 고른 뒤 같은 이름의 파일이 생겨도(함께 베끼는 것) 덮어쓰거나 지우지 않는다 */
import * as fs from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { openCore, PNG } from './helpers'

vi.mock('node:fs', async (original) => {
  const real = await original<typeof fs>()
  return { ...real, existsSync: vi.fn(real.existsSync), openSync: vi.fn(real.openSync), writeFileSync: vi.fn(real.writeFileSync) }
})
const real = await vi.importActual<typeof fs>('node:fs')

/** 이름을 고를 때는 없었던 것처럼 보이는, 남이 먼저 만든 파일 */
async function taken(): Promise<{ add(): string; theirs: string; dir: string }> {
  const c = await openCore()
  const e = c.entries.create({ title: '회의', entryDate: '2026-04-08' })
  const dir = join(c.paths.attachments, e.id)
  const theirs = join(dir, '글.vtt')
  real.mkdirSync(dir, { recursive: true })
  real.writeFileSync(theirs, '남의 것')
  vi.mocked(fs.existsSync).mockImplementationOnce(() => false)
  return { add: () => c.attachments.addBytes(e.id, PNG, '글.vtt', 'text/vtt').fileName, theirs, dir }
}

// 쓰이지 않고 남은 한 번짜리 흉내가 다음 시험에 가지 않게 한다
afterEach(() => { for (const f of [fs.existsSync, fs.openSync, fs.writeFileSync]) vi.mocked(f).mockReset() })

describe('바이트를 붙일 때', () => {
  it('그 사이에 생긴 같은 이름의 파일은 두고 다음 이름을 쓴다', async () => {
    const x = await taken()
    expect(x.add()).toBe('글_1.vtt')
    expect(real.readFileSync(x.theirs, 'utf8')).toBe('남의 것')
    expect(real.readFileSync(join(x.dir, '글_1.vtt'))).toEqual(PNG)
  })
  it('파일을 만들지 못하면 남의 파일을 지우지 않는다', async () => {
    const x = await taken()
    vi.mocked(fs.openSync).mockImplementationOnce(() => { throw Object.assign(new Error('denied'), { code: 'EPERM' }) })
    vi.mocked(fs.writeFileSync).mockImplementationOnce(() => { throw Object.assign(new Error('denied'), { code: 'EPERM' }) })
    expect(x.add).toThrow('denied')
    expect(real.readFileSync(x.theirs, 'utf8')).toBe('남의 것')
  })
  it('쓰다가 실패하면 내가 만든 파일은 남기지 않는다', async () => {
    const c = await openCore()
    const e = c.entries.create({ title: '회의', entryDate: '2026-04-08' })
    vi.mocked(fs.writeFileSync).mockImplementationOnce((to) => {
      real.writeFileSync(to, 'x')
      throw Object.assign(new Error('full'), { code: 'ENOSPC' })
    })
    expect(() => c.attachments.addBytes(e.id, PNG, '글.vtt', 'text/vtt')).toThrow('full')
    expect(real.readdirSync(join(c.paths.attachments, e.id))).toEqual([])
  })
})
