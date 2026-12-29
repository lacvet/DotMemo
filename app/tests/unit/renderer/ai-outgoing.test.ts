/** AI로 보내기 전의 개인정보 확인: 제목도 본문과 같이 본다 */
import { describe, expect, it } from 'vitest'
import { type Check, outgoing } from '../../../src/renderer/src/features/ai/outgoing'
import { inspect, maskPrivate } from '../../../src/shared/privacy'
import type { PrivacyKind } from '../../../src/shared/privacy-kinds'

/** 화면의 확인과 같게, 넘겨받은 글에서 찾은 것만 가린다 */
const check: Check = async (texts) => {
  const found = inspect([{ title: '', parts: texts }])
  const kinds = new Set(Object.keys(found.counts) as PrivacyKind[])
  return (t) => maskPrivate(t, kinds)
}
const part = { title: '900101-1234568 면담', text: '내용에는 번호가 없다' }

describe('보낼 글', () => {
  it('제목에만 있는 번호도 가린다. 본문은 그대로라 가렸다고 치지 않는다', async () => {
    const got = await outgoing([part, { ...part, text: '받아쓴 글' }], check)
    expect(got!.parts.map((p) => p.title).join()).not.toContain('1234568')
    expect(got!.masked).toBe(false)
  })
  it('본문의 번호를 가리면 알리고, 그만두면 보내지 않는다', async () => {
    expect((await outgoing([{ title: '면담', text: '900101-1234568' }], check))!.masked).toBe(true)
    expect(await outgoing([part], async () => null)).toBeNull()
  })
})
