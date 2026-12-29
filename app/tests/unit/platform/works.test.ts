import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MOST, Works } from '../../../src/main/platform/works'

let dir: string
let clock: number
const changed = vi.fn()
const onError = vi.fn()
const open = (): Works => new Works(join(dir, 'works.json'), { now: () => new Date(clock += 1000), changed, onError })
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'snotion-works-'))
  clock = Date.UTC(2026, 11, 25)
  vi.clearAllMocks()
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('최근 작업', () => {
  it('새것이 앞에 오고, 같은 것은 하나만 남고, 다시 켜도 그대로다', () => {
    const w = open()
    w.keep('paint', { key: '1', title: '가', note: '100×50' })
    w.keep('capture', { key: '1', title: '나' })
    w.keep('paint', { key: '1', title: '가 고침' })
    expect(w.list().map((x) => [x.tool, x.title])).toEqual([['paint', '가 고침'], ['capture', '나']])
    expect(open().list()).toEqual(w.list())
    expect(changed).toHaveBeenCalledTimes(3)
    w.drop('paint', '1')
    w.drop('paint', '없음')
    expect(changed).toHaveBeenCalledTimes(4)
    expect(open().list().map((x) => x.tool)).toEqual(['capture'])
  })
  it('도구를 적으면 그 도구의 것만 새것부터 준다', () => {
    const w = open()
    for (const [tool, title] of [['paint', '가'], ['capture', '나'], ['paint', '다']] as const) w.keep(tool, { key: title, title })
    expect([w.list('paint').map((x) => x.title), w.list('없음')]).toEqual([['다', '가'], []])
  })
  it('가리키던 파일이 없으면 그렇다고 알린다', () => {
    const w = open()
    const path = join(dir, 'a.png')
    writeFileSync(path, 'x')
    w.keep('capture', { key: path, title: 'a.png', path })
    expect(w.list()[0]!.lost).toBe(false)
    rmSync(path)
    expect(w.list()[0]!.lost).toBe(true)
  })
  it('오래된 것부터 빠지고, 깨진 파일이면 비운 채로 다시 적는다', () => {
    const w = open()
    for (let i = 0; i < MOST + 5; i++) w.keep('capture', { key: String(i), title: String(i) })
    expect([w.list().length, w.list()[0]!.key]).toEqual([MOST, String(MOST + 4)])
    writeFileSync(join(dir, 'works.json'), '{"깨짐')
    const again = open()
    expect(again.list()).toEqual([])
    expect(onError).toHaveBeenCalledTimes(1)
    writeFileSync(join(dir, 'works.json'), JSON.stringify([{ tool: 'paint' }, null, 3, { tool: 'paint', key: 'k', title: 't', at: 'x', path: 5 }, { tool: 'paint', key: 'k', title: 't', at: 'x' }]))
    expect(open().list()).toHaveLength(1)
    again.keep('paint', { key: '2', title: '새것' })
    expect(JSON.parse(readFileSync(join(dir, 'works.json'), 'utf8'))).toHaveLength(1)
  })
})
