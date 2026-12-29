import { expect, test } from 'vitest'
import { mayFrameGo } from '../../../src/main/platform/frames'

const PDF = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai'
const APP = 'file:///app/renderer/index.html'

test('틀은 첨부 파일과 앱이 만든 화면으로만 옮긴다', () => {
  for (const url of ['snotion-file://local/a/b.pdf', 'blob:file:///1', 'about:blank']) expect(mayFrameGo(url, APP), url).toBe(true)
  for (const url of ['https://example.com/', 'http://127.0.0.1/', 'file:///etc/hosts', 'data:text/html,1', 'chrome://settings', 'javascript:1']) expect(mayFrameGo(url, APP), url).toBe(false)
})
test('PDF 보기는 자기 안에서만 옮긴다', () => {
  expect(mayFrameGo(`${PDF}/16d1afc5`, `${PDF}/index.html`)).toBe(true)
  expect(mayFrameGo(`${PDF}/index.html`, APP)).toBe(false)
  expect(mayFrameGo(`${PDF}/index.html`, undefined)).toBe(false)
  expect(mayFrameGo('https://example.com/', `${PDF}/index.html`)).toBe(false)
  expect(mayFrameGo('chrome-extension://abcdefghijklmnopabcdefghijklmnop/x', `${PDF}/index.html`)).toBe(false)
  expect(mayFrameGo(`${PDF}.example.com/`, `${PDF}/index.html`)).toBe(false)
})
