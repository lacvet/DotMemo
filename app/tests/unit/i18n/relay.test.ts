import { afterEach, expect, it, vi } from 'vitest'
import { lang, setTexts, tr } from '../../../src/shared/i18n'
import { shareTexts } from '../../../src/shared/i18n/relay'

afterEach(() => { setTexts('ko'); vi.unstubAllGlobals() })

it('창의 글을 만들 때와 언어가 바뀔 때 보내고, 끝낸 뒤에는 보내지 않는다', () => {
  const sent: unknown[] = []
  const quiet = shareTexts({ postMessage: (m) => sent.push(m) })
  // 한국어는 원문이 곧 글이라 보낼 것이 없다
  expect(sent).toEqual([])
  setTexts('en', { 열기: 'Open' })
  expect(sent).toEqual([{ $texts: { lang: 'en', texts: { 열기: 'Open' } } }])
  quiet()
  setTexts('ja', { 열기: '開く' })
  expect(sent).toHaveLength(1)
  // 다른 언어일 때 만든 작업자는 바로 받는다
  shareTexts({ postMessage: (m) => sent.push(m) })()
  expect(sent[1]).toEqual({ $texts: { lang: 'ja', texts: { 열기: '開く' } } })
})

it('작업자는 받은 글로 답하고, 글을 건넨 말은 일로 넘기지 않는다', async () => {
  let hear!: (e: unknown) => void
  vi.stubGlobal('addEventListener', (_: string, cb: typeof hear) => { hear = cb })
  await import('../../../src/shared/i18n/worker-texts')
  const stop = vi.fn()
  hear({ data: { id: 1, part: 'layers' }, stopImmediatePropagation: stop })
  hear({ data: null, stopImmediatePropagation: stop })
  expect(stop).not.toHaveBeenCalled()
  hear({ data: { $texts: { lang: 'vi', texts: { 열기: 'Mở' } } }, stopImmediatePropagation: stop })
  expect(stop).toHaveBeenCalledOnce()
  expect([lang(), tr('열기')]).toEqual(['vi', 'Mở'])
})
