/** 자막에서 찾아 바꾸기: 찾는 자리, 하나씩, 모두, 되돌리기 */
import { describe, expect, it } from 'vitest'
import { afterSwap, captionClips, findWords, swapAll, swapOne } from '../../../../src/renderer/src/features/tools/video/project/edits'
import { begin, push, undo } from '../../../../src/renderer/src/features/tools/video/project/history'
import { faults, MOST_WORDS, type Project } from '../../../../src/renderer/src/features/tools/video/project/model'
import { caption, film, having, title } from './kit'

const three = (): Project => having(film(12), caption(4, 2, '결재는 결재함에서'), caption(0, 2, 'ERP 결재'), caption(8, 2, '다음\n주까지'), title(0, 2, '결재 방법'))
const texts = (p: Project): string[] => captionClips(p).map((c) => c.text)
const spots = (p: Project, q: string): [number, number][] => { const ids = captionClips(p).map((c) => c.id); return findWords(p, q).map((h) => [ids.indexOf(h.id), h.at]) }

describe('찾기', () => {
  it('앞의 자막부터 차례로, 한 자막에서 여러 번 찾는다. 제목은 보지 않는다', () => {
    expect(spots(three(), '결재')).toEqual([[0, 4], [1, 0], [1, 4]])
  })
  it('대소문자를 가리지 않고, 띄어쓰기는 줄바꿈과도 맞고, 부호는 그대로 찾는다', () => {
    expect(spots(three(), 'erp')).toEqual([[0, 0]])
    expect(spots(three(), '다음 주')).toEqual([[2, 0]])
    const p = having(film(3), caption(0, 1, 'a.b (1+1) [가] $& \\ x|y'))
    for (const q of ['.', '(1+1)', '[가]', '$&', '\\', 'x|y', '*']) expect(findWords(p, q), q).toHaveLength(q === '*' ? 0 : 1)
  })
  it('빈 말로는 찾지도 바꾸지도 않는다', () => {
    const p = three()
    for (const q of ['', '  ']) expect([findWords(p, q), swapAll(p, q, 'x')]).toEqual([[], p])
  })
})
describe('바꾸기', () => {
  it('하나만 바꾸고 다음 자리를 가리킨다. 바꿔 넣은 말에 찾을 말이 있어도 건너뛴다', () => {
    const p = three()
    const [, hit] = findWords(p, '결재')
    const next = swapOne(p, hit!, '전자결재')
    expect(texts(next)).toEqual(['ERP 결재', '전자결재는 결재함에서', '다음\n주까지'])
    expect(findWords(next, '결재')[afterSwap(next, '결재', hit!, '전자결재', 4 * 90_000)]).toMatchObject({ at: 6 })
    const last = findWords(next, '결재').at(-1)!
    const done = swapOne(next, last, '문서')
    expect(texts(done)[1]).toBe('전자결재는 문서함에서')
    expect(afterSwap(done, '결재', last, '문서', 4 * 90_000)).toBe(0)
  })
  it('모두 바꾸고, 되돌리기 한 번으로 돌아온다. 바뀌지 않은 자막과 줄은 같은 객체다', () => {
    const p = three()
    const next = swapAll(p, '결재', '승인')
    expect(texts(next)).toEqual(['ERP 승인', '승인는 승인함에서', '다음\n주까지'])
    expect(captionClips(next)[2]).toBe(captionClips(p)[2])
    expect(next.tracks.filter((t, i) => t !== p.tracks[i]).map((t) => t.kind)).toEqual(['caption'])
    expect(undo(push(begin(p), next, '모두 바꾸기')).now.project).toBe(p)
    expect(swapAll(p, '없는 말', 'x')).toBe(p)
    expect(swapAll(p, '결재', '결재')).toBe(p)
  })
  it('바꿀 말의 $와 부호를 글자 그대로 넣는다', () => {
    expect(texts(swapAll(three(), '결재', '$&$1'))[0]).toBe('ERP $&$1')
  })
  it('다 지워진 자막은 남기지 않고, 길이의 한도를 넘지 않는다', () => {
    const p = having(film(12), caption(0, 1, '음'), caption(2, 1, '음 그리고'))
    expect(texts(swapAll(p, '음', ''))).toEqual([' 그리고'])
    const long = having(film(3), caption(0, 1, '가'.repeat(MOST_WORDS)))
    const next = swapAll(long, '가', '나나')
    expect(texts(next)[0]).toHaveLength(MOST_WORDS)
    expect(faults(next)).toEqual([])
  })
})
