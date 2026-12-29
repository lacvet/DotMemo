/** 말하는 낱말: 때의 어림, 드러나는 정도, 색, 줄에 걸친 자리, 3판으로 적히는지와 예전 버전이 여는지 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { piecesOf, inkOf } from '../../../../src/renderer/src/features/tools/video/engine/draw/word'
import { calmed, sceneAt, wholeOf } from '../../../../src/renderer/src/features/tools/video/engine/scene'
import { spokenAt, startsOf, wordsOf } from '../../../../src/renderer/src/features/tools/video/engine/spoken'
import { type Project, WORD_WAYS } from '../../../../src/renderer/src/features/tools/video/project/model'
import { PRESETS, WORD_COLORS, WORD_NAMES } from '../../../../src/renderer/src/features/tools/video/project/presets'
import { isStyled, setShared, setWord } from '../../../../src/renderer/src/features/tools/video/project/styles'
import { Projects } from '../../../../src/main/tools/video/projects'
import { lowestOf, readProject, writeProject } from '../../../../src/shared/tools/video-project'
import { Projects as OldProjects } from './old/projects-5.18'
import { readProject as oldRead } from './old/video-project-5.18'
import { caption, F, film, having, on, S } from './kit'

const say = (text = '가나 다라마 바', long = 3): Project => having(film(10), caption(1, long, text))
const spoken = (p: Project, t: number) => sceneAt(p, t).caption!.word

describe('낱말의 때', () => {
  it('자막의 길이를 글자 수로 나눈다. 낱말마다 한 글자만큼 쉰다', () => {
    expect(startsOf(['가나', '다라마', '바'])).toEqual([0, 3 / 9, 7 / 9, 1])
    expect(wordsOf(' 가나\n다라  마 ')).toEqual(['가나', '다라', '마'])
  })
  it('첫 장부터 마지막 장까지 앞에서 뒤로, 빠짐없이 한 낱말씩 드러난다', () => {
    const p = setWord(say(), { how: 'color' })
    const all = Array.from({ length: 90 }, (_, i) => spoken(p, S + i * F)!)
    expect(all.map((x) => x.at)).toEqual(all.map((x) => x.at).toSorted((a, b) => a - b))
    expect(new Set(all.map((x) => x.at))).toEqual(new Set([0, 1, 2]))
    expect(all.every((x) => x.k > 0 && x.k <= 1)).toBe(true)
    // 다음 낱말로 넘어가고 다섯 장 안에 다 옮겨 온다
    const at = all.findIndex((x) => x.at === 1)
    expect(all[at]!.k).toBeLessThan(0.3)
    expect(all[at + 4]!.k).toBe(1)
    expect(sceneAt(p, 4 * S).caption).toBeNull()
  })
  it('낱말이 장의 수보다 많아도, 낱말이 없어도 어긋나지 않는다', () => {
    const many = setWord(having(film(10), { ...caption(0, 0, Array.from({ length: 50 }, () => '가').join(' ')), long: 5 * F }), { how: 'sofar' })
    const seen = Array.from({ length: 5 }, (_, i) => spoken(many, i * F)!)
    expect(seen.every((x) => x.at >= 0 && x.at < 50 && x.k > 0 && x.k <= 1)).toBe(true)
    expect(spokenAt({ at: 0, long: S, text: '  ' }, { how: 'color' }, 0)).toBeNull()
  })
  it('자막의 첫 장부터 첫 낱말이 온전히 드러나고, 다음 낱말부터 옮겨 간다', () => {
    const c = { at: S, long: 2 * S, text: '물건을 고릅니다' }
    expect(spokenAt(c, { how: 'plate' }, S)).toMatchObject({ at: 0, k: 1 })
    const next = Math.ceil(startsOf(wordsOf(c.text))[1]! * c.long) + S
    expect(spokenAt(c, { how: 'plate' }, next)!.at).toBe(1)
    expect(spokenAt(c, { how: 'plate' }, next)!.k).toBeLessThan(0.5)
    expect(spokenAt(c, { how: 'plate' }, next + S / 5)!.k).toBe(1)
  })
  it('강조하지 않으면 아무것도 더하지 않는다', () => {
    expect(spoken(say(), 2 * S)).toBeNull()
  })
  it('멈춰서 고른 자막도 같은 낱말이 드러난다. 움직임만 빠진다', () => {
    const p = setWord(setShared(say(), 'caption', { motion: 'pop' }), { how: 'plate' })
    const id = on(p, 'caption')[0]!.id
    for (const t of [S, 2 * S, 3 * S, 4 * S - F]) {
      expect(sceneAt(wholeOf(p, id, t), t).caption).toMatchObject({ alpha: 1, grow: 1, word: spoken(p, t)! })
    }
  })
  it('움직임 줄이기는 낱말과 때를 바꾸지 않고, 강조하지 않은 장면은 그대로 준다', () => {
    const p = setWord(say(), { how: 'grow' })
    expect(calmed(sceneAt(p, 2 * S)).caption!.word).toEqual({ ...spoken(p, 2 * S), calm: true })
    const plain = sceneAt(say(), 2 * S)
    expect(calmed(plain)).toBe(plain)
  })
})
describe('낱말의 자리와 색', () => {
  it('줄을 나눈 자리와 상관없이 낱말의 차례가 맞고, 넘쳐서 끊긴 낱말은 한 낱말이다', () => {
    const got = piecesOf(['가나 다라', '마바사아', '자차 카'], ['가나', '다라', '마바사아자차', '카'])
    expect(got.map((x) => [x.word, x.line, x.from, x.text])).toEqual([[0, 0, 0, '가나'], [1, 0, 3, '다라'], [2, 1, 0, '마바사아'], [2, 2, 0, '자차'], [3, 2, 3, '카']])
  })
  it('어느 견본에서도 낱말의 색이 글자색과 뚜렷이 다르고, 짙은 글씨에는 짙은 색을 쓴다', () => {
    for (const { name, style } of PRESETS) for (const { value } of WORD_COLORS) {
      const base = [1, 3, 5].map((i) => Number.parseInt((style.color ?? '#ffffff').slice(i, i + 2), 16))
      expect(Math.hypot(...inkOf(style, value).map((x, i) => x - base[i]!)), `${name} ${value}`).toBeGreaterThan(70)
    }
    expect(inkOf({}, '#ffe45c')).toEqual([255, 228, 92])
    expect(inkOf({ color: '#1d2238' }, '#ffe45c')).toEqual([180, 83, 9])
    expect(inkOf({ color: '#ffe45c' }, '#ffe45c')).toEqual([255, 255, 255])
  })
  it('고르는 이름이 모양마다 하나씩 있다', () => {
    expect(WORD_NAMES.map((x) => x.how)).toEqual([undefined, ...WORD_WAYS])
  })
})
describe('3판', () => {
  let dir: string
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'snotion-words-')) })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))
  const stored = (p: Project): { project: string; long: number; places: Record<string, never> } => ({ project: writeProject(p), long: 1, places: {} })

  it('모양을 고르면 3판이고, 없음으로 돌리면 전의 판이다', () => {
    const [plain, styled] = [say(), setShared(say(), 'caption', { back: 'band' })]
    for (const how of WORD_WAYS) expect(lowestOf(setWord(plain, { how }))).toBe(3)
    expect(writeProject(setWord(setWord(plain, { how: 'color' }), null))).toBe(writeProject(plain))
    expect(lowestOf(setWord(setWord(styled, { how: 'color', color: '#7ee8c7' }), null))).toBe(2)
    const p = setWord(styled, { how: 'plate', color: '#7ee8c7' })
    expect(readProject(writeProject(p))).toEqual({ ...p, v: 3 })
    expect(setWord(p, { how: 'plate', color: '#7ee8c7' })).toBe(p)
    expect(isStyled(setWord(plain, { how: 'color' }), 'caption')).toBe(true)
    // 2판의 칸으로는 담지 못한다. 2판이라고 적혔으면 새 버전의 것이라고 알린다
    expect(() => readProject(JSON.stringify({ ...p, v: 2 }))).toThrow('더 새로운 버전')
  })
  it('5.18.1과 5.18.2는 3판을 열지 않고 새 버전의 것이라고 알린다. 쓰지 않았으면 그대로 연다', () => {
    expect(() => oldRead(writeProject(setWord(say(), { how: 'grow' })))).toThrow('더 새로운 버전')
    expect(() => oldRead(readFileSync(join(import.meta.dirname, 'project-v3.json'), 'utf8'))).toThrow('더 새로운 버전')
    for (const p of [say(), setShared(say(), 'caption', { back: 'band' })]) expect(oldRead(writeProject(p))).toEqual({ ...p, v: lowestOf(p) })
  })
  it('5.18.2가 3판을 열어 보아도 파일은 그대로이고, 남겨 둔 2판으로 되돌려 열지 않는다', async () => {
    let now = 1_000_000_000_000
    const [mine, old] = [new Projects(() => dir, () => now), new OldProjects(() => dir, () => now)]
    const id = mine.begin()
    await mine.save(id, stored(setShared(say(), 'caption', { back: 'band' })))
    now += 6 * 60_000
    await mine.save(id, stored(setWord(say(), { how: 'color' })))
    const file = join(dir, id, 'project.json')
    const [before, names] = [readFileSync(file, 'utf8'), readdirSync(join(dir, id))]
    expect(names.some((n) => n.startsWith('copy-'))).toBe(true)
    await expect(old.open(id)).rejects.toThrow('더 새로운 버전')
    expect(await old.list()).toMatchObject([{ id, state: 'newer' }])
    expect(readFileSync(file, 'utf8')).toBe(before)
    expect(readdirSync(join(dir, id))).toEqual(names)
    expect(existsSync(file)).toBe(true)
    expect((await mine.open(id)).at).toBeNull()
  })
})
