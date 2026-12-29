// 모든 테마의 글자와 버튼이 읽기 기준(WCAG 2.2 AA)을 지키는지 확인한다
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync(new URL('../../../src/renderer/src/styles/themes.css', import.meta.url), 'utf8')
const themes = [...css.matchAll(/\[data-theme='([\w-]+)'\] \{(.*?)\n\}/gs)].map((m) => ({ name: m[1]!, v: Object.fromEntries([...m[2]!.matchAll(/--([\w-]+): (#[0-9a-f]{6});/gi)].map((x) => [x[1]!, x[2]!])) }))
const lum = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05) }

test('테마 10개를 모두 읽는다', () => expect(themes).toHaveLength(10))
test.each(themes)('$name: 글자는 4.5:1, 조작 요소의 테두리는 3:1 이상', ({ v }) => {
  for (const bg of ['bg', 'bg-side', 'bg-elev']) {
    for (const fg of ['text', 'faint', 'link', 'danger-text']) expect(ratio(v[fg]!, v[bg]!), `${fg} / ${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(ratio(v['control']!, v[bg]!), `control / ${bg}`).toBeGreaterThanOrEqual(3)
  }
  expect(ratio(v['on-accent']!, v['accent-fill']!), '기본 버튼').toBeGreaterThanOrEqual(4.5)
  expect(ratio(v['on-accent']!, v['accent-fill-hover']!), '기본 버튼에 올렸을 때').toBeGreaterThanOrEqual(4.5)
  expect(ratio('#ffffff', v['danger-fill']!), '위험 버튼').toBeGreaterThanOrEqual(4.5)
})

test('녹화의 빨강: 단추의 흰 글씨는 4.5:1, 표시는 어느 테마의 판에서도 3:1 이상', () => {
  const [, fill, light, dark] = /--rec-fill: (#[0-9a-f]{6}); --rec: light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/.exec(css)!
  expect(ratio('#ffffff', fill!)).toBeGreaterThanOrEqual(4.5)
  for (const m of css.matchAll(/\[data-theme='([\w-]+)'\] \{\n {2}color-scheme: (\w+);/g)) {
    const { v } = themes.find((t) => t.name === m[1])!
    expect(ratio(m[2] === 'dark' ? dark! : light!, v['bg-elev']!), m[1]).toBeGreaterThanOrEqual(3)
  }
})

/** color-mix(in srgb, a n%, b)와 같은 계산 */
const mix = (a: string, n: number, b: string): string =>
  `#${[1, 3, 5].map((i) => Math.round(Number.parseInt(a.slice(i, i + 2), 16) * n + Number.parseInt(b.slice(i, i + 2), 16) * (1 - n)).toString(16).padStart(2, '0')).join('')}`
/** 눈에 다른 정도(OKLab의 거리). 0.02쯤이면 나란히 놓아야 겨우 알아본다 */
const apart = (a: string, b: string): number => {
  const lab = (hex: string): number[] => {
    const [r, g, u] = [1, 3, 5].map((i) => { const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }) as [number, number, number]
    const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * u, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * u, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * u].map(Math.cbrt) as [number, number, number]
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const [x, y] = [lab(a), lab(b)]
  return Math.hypot(...x.map((v, i) => v - y[i]!))
}
/** timeline.module.css의 .clip이 바탕에 섞는 정도. 글자에는 35%를 섞는다 */
const FILL = 0.24
test('동영상 시간 줄: 글, 자막, 확대와 가리기, 소리가 어느 테마에서도 서로 달라 보이고 이름이 읽힌다', () => {
  const colors = [...css.matchAll(/--clip-(\w+): light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)]
  expect(colors.map((m) => m[1])).toEqual(['word', 'caption', 'mark', 'sound'])
  for (const m of css.matchAll(/\[data-theme='([\w-]+)'\] \{\n {2}color-scheme: (\w+);/g)) {
    const { v } = themes.find((t) => t.name === m[1])!
    const clips = colors.map((c) => {
      const color = m[2] === 'dark' ? c[3]! : c[2]!
      return { name: `${m[1]} ${c[1]}`, text: mix(color, 0.35, v['text']!), bg: mix(color, FILL, v['bg-elev']!) }
    })
    for (const c of clips) expect(ratio(c.text, c.bg), c.name).toBeGreaterThanOrEqual(4.5)
    for (const [i, a] of clips.entries()) for (const b of clips.slice(i + 1)) expect(apart(a.bg, b.bg), `${a.name}, ${b.name}`).toBeGreaterThanOrEqual(0.035)
  }
})
// 프로젝트를 만들 때 고르는 색
const menus = readFileSync(new URL('../../../src/renderer/src/features/shell/menus.ts', import.meta.url), 'utf8')
const PROJECT_COLORS = [...menus.matchAll(/value: '(#[0-9A-F]{6})'/gi)].map((m) => m[1]!)
test.each(themes)('$name: 프로젝트 색을 옅게 깐 칸에서도 글자가 읽힌다', ({ v }) => {
  expect(PROJECT_COLORS.length).toBeGreaterThanOrEqual(10)
  const muted = mix(v['text-2']!, 0.82, v['text']!)
  for (const c of PROJECT_COLORS) {
    // 달력의 칸은 11%, 오늘 일정의 다음 차례는 11%와 올렸을 때 18%
    expect(ratio(muted, mix(c, 0.11, v['bg']!)), `시각 / ${c}`).toBeGreaterThanOrEqual(4.5)
    expect(ratio(v['text']!, mix(c, 0.18, v['bg']!)), `이름 / ${c}`).toBeGreaterThanOrEqual(4.5)
  }
})
// 보드의 열은 상태 색 8%, 갤러리의 글 카드는 프로젝트 색 5%(올리면 8%)를 깐다
test.each(themes)('$name: 보드의 열과 갤러리의 카드에서도 글자가 읽힌다', ({ v }) => {
  const muted = mix(v['text-2']!, 0.82, v['text']!)
  for (const c of ['info', 'warning', 'success', 'text-2']) expect(ratio(muted, mix(v[c]!, 0.08, v['bg']!)), `열 / ${c}`).toBeGreaterThanOrEqual(4.5)
  for (const c of [...PROJECT_COLORS, v['text']!]) expect(ratio(muted, mix(c, 0.08, v['bg-elev']!)), `카드 / ${c}`).toBeGreaterThanOrEqual(4.5)
})
test.each(themes)('$name: 달력의 오늘은 강조색 위에서 읽힌다', ({ v }) => expect(ratio(v['bg']!, v['link']!)).toBeGreaterThanOrEqual(4.5))
// 찾기 창에서 고른 줄과 켜 둔 조건은 강조색 14%를 깐다
test.each(themes)('$name: 강조색을 옅게 깐 줄에서도 글자가 읽힌다', ({ v }) => {
  const muted = mix(v['text-2']!, 0.82, v['text']!)
  for (const bg of ['bg', 'bg-elev', 'bg-side']) {
    const soft = mix(v['accent']!, 0.14, v[bg]!)
    for (const [name, fg] of [['글', v['text']!], ...(bg === 'bg-side' ? [] : [['보조 글', muted] as const]), ['찾은 말', mix(v['link']!, 0.7, v['text']!)]] as const) expect(ratio(fg, soft), `${name} / ${bg}`).toBeGreaterThanOrEqual(4.5)
  }
})
// 입력 칸의 안내 글은 --faint(첫 시험이 대비를 지킨다), 분할 단추의 고르지 않은 글은 base.css의 --muted다
const read = (path: string): string => readFileSync(new URL(`../../../src/renderer/src/${path}`, import.meta.url), 'utf8')
const base = read('styles/base.css')
const ui = read('ui/ui.module.css')
const share = (name: string, from: string, to: string): number =>
  Number(new RegExp(`--${name}: color-mix\\(in srgb, var\\(--${from}\\) (\\d+)%, var\\(--${to}\\)\\);`).exec(base)?.[1]) / 100
test.each(themes)('$name: 안내 글의 색과 분할 단추의 글이 읽힌다', ({ v }) => {
  expect(ui).toContain('.input::placeholder { color: var(--faint); }')
  expect(/\.seg button \{[^}]*color: var\(--muted\);/.test(ui), '고르지 않은 분할 단추').toBe(true)
  const muted = mix(v['text-2']!, share('muted', 'text-2', 'text'), v['text']!)
  // 분할 단추의 바탕은 글자색 7%를 깐 것이다
  for (const bg of ['bg', 'bg-elev', 'bg-side']) expect(ratio(muted, mix(v['text']!, 0.07, v[bg]!)), `분할 단추 / ${bg}`).toBeGreaterThanOrEqual(4.5)
})
