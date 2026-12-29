/** 이어 하기 파일 `Speech/jobs/<녹음>.jsonl`(계획 7절). 깨졌거나 반만 적혀도 앞의 것은 살린다 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { JobFiles } from '../../../../src/main/tools/common/speech/job-file'
import { tempDir } from '../../services/helpers'

const HEAD = { voice: 'v1', entry: 'e1', data: '/data', order: 5, total: 120 }
const make = () => {
  const dir = join(tempDir(), 'jobs')
  const again = (): JobFiles => new JobFiles(() => dir, () => '/data')
  return { jobs: again(), again, dir, file: join(dir, 'v1.jsonl') }
}
const piece = (from: number, to: number) => ({ from, to, words: [{ start: from + 1, end: from + 2, text: '가' }] })

describe('이어 하기 파일', () => {
  it('없으면 비어 있고, 폴더를 만들지 않는다', () => {
    const { jobs, dir } = make()
    expect(jobs.list()).toEqual([])
    expect(existsSync(dir)).toBe(false)
  })
  it('조각을 차례로 적고 읽는다. 상태는 마지막에 적은 것이다', () => {
    const { jobs } = make()
    jobs.create(HEAD)
    jobs.add('v1', piece(0, 27))
    jobs.add('v1', { from: 27, to: 54, gap: 'quiet' })
    expect(jobs.get('v1')).toMatchObject({ ...HEAD, at: 54, paused: false, fail: null, rows: [{ to: 27 }, { gap: 'quiet' }] })
    jobs.mark('v1', { paused: true })
    jobs.mark('v1', { fail: 'gave-up' })
    expect(jobs.get('v1')).toMatchObject({ paused: true, fail: 'gave-up' })
    jobs.mark('v1', { paused: false, fail: null })
    expect(jobs.get('v1')).toMatchObject({ paused: false, fail: null, at: 54 })
  })
  it('죽으면서 반만 적힌 마지막 줄은 버리고, 다시 켠 뒤 이어 적어도 읽힌다', () => {
    const { jobs, again, file } = make()
    jobs.create(HEAD)
    jobs.add('v1', piece(0, 27))
    appendFileSync(file, '{"from":27,"to":5')
    const next = again()
    expect(next.get('v1')).toMatchObject({ at: 27, rows: [{ to: 27 }] })
    next.add('v1', piece(27, 55))
    expect(next.get('v1')).toMatchObject({ at: 55, rows: [{ to: 27 }, { to: 55 }] })
    expect(again().get('v1')).toMatchObject({ at: 55, rows: [{ to: 27 }, { to: 55 }] })
  })
  it('가운데가 깨졌으면 끊긴 데까지만 살린다. 거기부터 다시 받아쓴다', () => {
    const { jobs, again, file } = make()
    jobs.create(HEAD)
    jobs.add('v1', piece(0, 27))
    appendFileSync(file, '\u0000\u0000\n')
    jobs.add('v1', piece(54, 80))
    expect(jobs.get('v1')).toMatchObject({ at: 27 })
    expect(again().get('v1')).toMatchObject({ at: 27 })
    expect(again().get('v1')!.rows).toHaveLength(1)
  })
  it('데이터 폴더가 바뀌면 다시 읽는다', () => {
    const { dir } = make()
    let data = '/data'
    const jobs = new JobFiles(() => dir, () => data)
    jobs.create(HEAD)
    data = '/other'
    expect(jobs.list()).toEqual([])
    data = '/data'
    expect(jobs.list()).toHaveLength(1)
  })
  it('첫 줄이 깨졌거나 다른 것이면 없는 것으로 치고 지운다', () => {
    const { again, dir, file } = make()
    mkdirSync(dir, { recursive: true })
    for (const text of ['', '{"v":1,"voi', '[1,2]\n', '{"v":9}\n']) {
      writeFileSync(file, text)
      expect(again().list()).toEqual([])
      expect(existsSync(file)).toBe(false)
    }
  })
  it('다른 데이터 폴더의 것은 건드리지 않고 보이지 않는다', () => {
    const { jobs, dir } = make()
    jobs.create(HEAD)
    const elsewhere = new JobFiles(() => dir, () => '/other')
    expect(elsewhere.list()).toEqual([])
    expect(jobs.list()).toHaveLength(1)
  })
  it('맡긴 차례로 보이고, 지우면 없어진다', () => {
    const { jobs } = make()
    jobs.create({ ...HEAD, voice: 'b', order: 2 })
    jobs.create({ ...HEAD, voice: 'a', order: 9 })
    expect(jobs.list().map((j) => j.voice)).toEqual(['b', 'a'])
    jobs.remove('b')
    jobs.remove('b')
    expect(jobs.list().map((j) => j.voice)).toEqual(['a'])
    expect(() => jobs.create({ ...HEAD, voice: '../x' })).toThrow()
    expect(jobs.get('../x')).toBeNull()
  })
  it('이 컴퓨터에서 잰 것과 거절당한 것을 적어 둔다. 깨졌으면 처음부터다', () => {
    const { jobs, dir } = make()
    expect(jobs.memo()).toEqual({})
    jobs.note({ ratio: 1.5 })
    jobs.note({ refused: 100 })
    expect(jobs.memo()).toEqual({ ratio: 1.5, refused: 100 })
    jobs.note({ refused: undefined })
    expect(jobs.memo()).toEqual({ ratio: 1.5 })
    writeFileSync(join(dir, '..', 'state.json'), '{')
    expect(jobs.memo()).toEqual({})
    expect(readFileSync(join(dir, '..', 'state.json'), 'utf8')).toBe('{')
  })
})
