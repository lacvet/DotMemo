import { expect, it } from 'vitest'
import { drawKind, styled } from '../../../src/shared/draw-code'

it('SVG는 언어를 html이나 xml로 적었어도 그림으로 그린다', () => {
  const svg = '<svg viewBox="0 0 10 10"><rect width="10" height="10"/></svg>'
  for (const lang of ['svg', 'html', 'xml', '']) expect(drawKind(lang, svg)).toBe('svg')
  expect(drawKind('svg', `<?xml version="1.0"?>\n<!-- 그림 -->\n${svg}`)).toBe('svg')
  expect(drawKind('js', svg)).toBeNull()
  expect(drawKind('svg', '')).toBeNull()
})
it('모양을 정한 HTML만 그리고, 설명하려고 적은 조각은 글로 둔다', () => {
  for (const html of ['<div style="display:flex">A</div>', '<style>.a{color:red}</style><p class="a">A</p>', '<p>앞</p><svg></svg>', '<html><body>A</body></html>', "<td style='border: 1px solid'>A</td>"]) {
    expect(drawKind('html', html)).toBe('html')
    expect(styled(html)).toBe(true)
  }
  for (const code of ['<div class="card">A</div>', '<b>굵게</b>', '<p style="color: red">A</p>', 'const a = 1']) expect(drawKind('html', code)).toBeNull()
  expect(drawKind('js', 'a.innerHTML = `<style>`')).toBeNull()
})
