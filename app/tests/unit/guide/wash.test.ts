/** 녹화한 화면을 어디서나 열리게 고치기, 같은 글을 한 번만 담기 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, it, vi } from 'vitest'
import { fontsFor } from '../../../src/guide/capture/fonts'
import { css, wash } from '../../../src/guide/capture/wash'
import type { Reel } from '../../../src/guide/format'
import { shelve, unshelve } from '../../../src/guide/shelf'

it('초점의 모습은 녹화한 표시로 그린다', () => {
  expect(css('a:focus-visible{x:1}')).toBe('a[data-guide-focus="visible"]{x:1}')
  expect(css('a:focus-within b{x:1}')).toBe('a:is([data-guide-focus],:has([data-guide-focus])) b{x:1}')
  expect(css('a:focus,b:focus:hover{x:1}')).toBe('a[data-guide-focus],b[data-guide-focus]:hover{x:1}')
})
it('앱의 글꼴은 이름만 남기고, 담지 않을 글꼴은 뺀다', () => {
  const app = "@font-face{font-family:IBM Plex Sans KR;font-weight:700;src:url(./IBMPlexSansKR-Bold-CrLarPoe.woff2)format(\"woff2\")}"
  expect(css(`${app}@font-face{font-family:KaTeX_Main;src:url(./K.woff2)}p{font-family:"IBM Plex Sans KR"}`)).toBe(
    '@font-face{font-family:SNotion Guide KR;font-weight:700;src: url("guide-font:Bold") format("woff2")}p{font-family:"SNotion Guide KR"}')
})
it('CSS 파일과 그림은 안에 담고, 앱을 켠 경로는 지우고, 글은 건드리지 않는다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'snotion-wash-'))
  try {
    writeFileSync(join(dir, 'a.css'), 'b:focus{background:var(--x);background-clip:padding-box}')
    const link = { type: 2, tagName: 'link', attributes: { rel: 'stylesheet', crossorigin: '', href: pathToFileURL(join(dir, 'a.css')).href } }
    const image = { tagName: 'img', attributes: { src: 'snotion-file://a/그림' } }
    const events = [
      { type: 4, timestamp: 0, data: { href: 'file:///somewhere/index.html', width: 1200 } },
      { type: 2, timestamp: 0, data: { node: { childNodes: [link, image, { textContent: 'IBM Plex Sans KR :focus' }] } } }
    ]
    const picture = vi.fn(async (url: string) => `data:${url.length}`)
    const [meta, full] = await wash(events, picture)
    expect(meta!.data).toEqual({ href: 'about:blank', width: 1200 })
    expect(full!.data).toEqual({ node: { childNodes: [
      { type: 2, tagName: 'link', attributes: { crossorigin: '', _cssText: 'b[data-guide-focus]{background:var(--x);background-clip:padding-box}' } },
      { tagName: 'img', attributes: { src: 'data:19' } }, { textContent: 'IBM Plex Sans KR :focus' }
    ] } })
    expect(picture).toHaveBeenCalledTimes(1)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
it('영상은 보이던 장면의 그림으로 바꾸고, 영상 파일은 담지 않는다', async () => {
  const src = 'snotion-file://media/%ED%99%94%EB%A9%B4.mp4'
  const video = { type: 2, tagName: 'video', attributes: { src, 'aria-label': '찍은 영상', rr_mediaState: 'paused', rr_mediaMuted: false, 'data-guide-drawn': 'data:장면' } }
  const picture = vi.fn(async () => 'data:틀림')
  const events = [
    { type: 2, timestamp: 0, data: { node: { childNodes: [video] } } },
    { type: 3, timestamp: 1, data: { source: 0, attributes: [{ id: 9, attributes: { src } }, { id: 9, attributes: { 'data-guide-drawn': 'data:다음' } }] } }
  ]
  const [full, change] = await wash(events, picture)
  expect(full!.data).toEqual({ node: { childNodes: [
    { type: 2, tagName: 'img', attributes: { 'aria-label': '찍은 영상', alt: '', 'data-guide-video': '', src: 'data:장면' } }
  ] } })
  expect(change!.data).toEqual({ source: 0, attributes: [{ id: 9, attributes: {} }, { id: 9, attributes: { src: 'data:다음' } }] })
  expect(picture).not.toHaveBeenCalled()
  expect(css('.a video{x:1}')).toBe('.a :is(video,img[data-guide-video]){x:1}')
})
it('긴 글은 장을 넘어 한 번만 담고 그대로 푼다', () => {
  const [a, b] = ['a', 'b'].map((c) => c.repeat(5000)) as [string, string]
  const reel = (...texts: string[]): Reel => ({ '사무실 PC': texts.map((t, i) => ({ type: 3, timestamp: i, data: { t } })) })
  const reels = { one: reel(a, '짧은 글', b), two: reel(b, a) }
  const { reels: packed, shared } = shelve(reels)
  expect(shared).toEqual([a, b])
  expect(packed['two']!.length).toBeLessThan(200)
  expect(Object.fromEntries(Object.entries(packed).map(([id, x]) => [id, unshelve(x, shared)]))).toEqual(reels)
})
it('글꼴은 쓰인 글자만 담아 작고, 바꾼 이름을 쓴다', async () => {
  const fonts = await fontsFor('가나다 abc')
  expect(Object.keys(fonts)).toEqual(['Regular', 'Medium', 'SemiBold', 'Bold'])
  for (const f of Object.values(fonts)) {
    expect(Buffer.from(f, 'base64').subarray(0, 4).toString()).toBe('wOF2')
    expect(f.length).toBeLessThan(20_000)
  }
})
