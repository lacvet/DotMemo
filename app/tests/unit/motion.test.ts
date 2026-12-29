/** 움직임의 공통 규칙: 줄이기와 끄기, 옮기는 거리, 시간을 적는 곳이 하나인지 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { EASE, framesFor, motionOf, shift, TIME, within } from '../../src/renderer/src/lib/motion'

const root = resolve(import.meta.dirname, '../../src/renderer/src')
const css = readFileSync(join(root, 'styles/motion.css'), 'utf8')

describe('움직임을 얼마나 보일지', () => {
  it('끄기가 가장 먼저고, 운영체제가 줄이라고 하면 기본도 줄인다', () => {
    expect([motionOf('normal', false), motionOf('normal', true), motionOf(undefined, false)]).toEqual(['normal', 'less', 'normal'])
    expect([motionOf('less', false), motionOf('off', false), motionOf('off', true)]).toEqual(['less', 'off', 'off'])
  })
  it('줄이면 자리와 크기를 빼고 옅기만 남긴다', () => {
    const frames = [{ opacity: 0, translate: '0 8px', scale: '0.9' }, { opacity: 1, translate: '0 0', scale: '1' }]
    expect(framesFor('normal', frames)).toEqual(frames)
    expect(framesFor('less', frames)).toEqual([{ opacity: 0 }, { opacity: 1 }])
    expect(framesFor('less', [{ translate: '0 8px' }, { translate: '0 0' }])).toBeNull()
    expect(framesFor('off', frames)).toBeNull()
  })
})
describe('옮겨 간 거리', () => {
  const at = (left: number, top: number): { left: number; top: number; width: number; height: number } => ({ left, top, width: 100, height: 30 })
  it('제자리면 없고, 멀면 날아가지 않는다', () => {
    expect(shift(at(0, 0), at(0.4, 0.2))).toBeNull()
    expect(shift(at(0, 34), at(0, 0))).toEqual({ x: 0, y: 34 })
    expect(shift(at(0, 0), at(0, 2000))).toBe('far')
  })
  it('상자가 함께 옮겨 가면 안의 줄은 따로 옮기지 않는다', () => {
    expect(within({ x: 0, y: 40 }, { x: 0, y: 40 })).toBeNull()
    expect(within({ x: 0, y: 74 }, { x: 0, y: 40 })).toEqual({ x: 0, y: 34 })
    // 안의 줄은 제자리인데 상자가 옮겨 갔으면, 상자가 옮긴 만큼 되돌려 제자리로 보인다
    expect(within(null, { x: 0, y: 40 })).toEqual({ x: 0, y: -40 })
    expect(within('far', { x: 0, y: 40 })).toBe('far')
    expect(within({ x: 0, y: 40 }, 'far')).toBeNull()
    expect(within({ x: 0, y: 40 }, null)).toEqual({ x: 0, y: 40 })
  })
})
describe('시간과 곡선은 한 곳에 적는다', () => {
  it('motion.css와 lib/motion.ts의 값이 같다', () => {
    const px = (name: string): number => Number(new RegExp(`--t-${name}: (\\d+)ms`).exec(css)![1])
    expect(Object.fromEntries(Object.keys(TIME).map((k) => [k, px(k)]))).toEqual(TIME)
    expect(/--ease: ([^;]+);/.exec(css)![1]).toBe(EASE)
  })
  it('나갈 때는 들어올 때보다 짧고, 가장 긴 것도 0.3초다', () => {
    expect(TIME.leave).toBeLessThan(TIME.small)
    expect(Math.max(...Object.values(TIME))).toBeLessThanOrEqual(300)
  })
  it('다른 CSS에는 시간과 @keyframes를 따로 적지 않는다', () => {
    const files = (readdirSync(root, { recursive: true }) as string[]).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.css') && f !== 'styles/motion.css' && !f.startsWith('features/tools/'))
    const own = files.flatMap((f) => [...readFileSync(join(root, f), 'utf8').matchAll(/@keyframes [\w-]+|(?:transition|animation)[\w-]*:[^;}]*\b\d*\.?\d+m?s\b[^;}]*/g)].map((m) => `${f}: ${m[0]}`))
    // 폭을 바꾸는 손잡이는 지나가기만 할 때 보이지 않게 조금 늦춘다
    expect(own).toEqual(['features/shell/shell.module.css: transition: opacity var(--t-small) var(--ease) 80ms'])
  })
})
