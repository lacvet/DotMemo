/** 얹은 것과 가리기의 크기. 한도를 넘으면 그 뒤로 고친 것이 하나도 저장되지 않는다 */
import { expect, it } from 'vitest'
import { addMedia, change } from '../../../../src/renderer/src/features/tools/video/project/edits'
import { clipOf, FAR, type MediaClip, type Project, readProject, writeProject } from '../../../../src/renderer/src/features/tools/video/project/model'
import { boxOf, mostTimes, scaled, sized, stretch } from '../../../../src/renderer/src/features/tools/video/view/boxes'
import { cover, film, having, on, piece, S, video } from './kit'

const kept = (p: Project): Project => readProject(writeProject(p))
/** w×h 그림을 얹은 프로젝트와 그 조각의 번호 */
function over(w: number, h: number): { p: Project; id: string; box: () => ReturnType<typeof boxOf> } {
  const source = video('긴그림', 60 * S, { kind: 'image', w, h, sound: false })
  const made = addMedia({ ...film(5), sources: [...film(5).sources, source] }, 'over', { ...piece(source.id, 0, 2 * S), at: 0 })
  const id = made.ids[0]!
  return { p: made.project, id, box: () => boxOf(clipOf(made.project, id) as MediaClip, source, made.project) }
}
it('아주 긴 그림을 어떻게 키우고 줄여도 저장되고 다시 열린다', () => {
  for (const [w, h] of [[1000, 8000], [300, 20_000], [20_000, 10], [1920, 1080]] as const) {
    const { p, id, box } = over(w, h)
    const b = box()
    const all = [
      ...[5, 100, 140, 200, 5000].map((v) => sized(b, (v / 100) * p.w)),
      ...([[9000, 9000], [-9000, -9000], [90_000, 0]] as const).flatMap(([dx, dy]) => [scaled(b, 1, 1, dx, dy), scaled(b, -1, -1, dx, dy)]),
      { ...b, x: -90_000 }
    ]
    for (const x of all) {
      const q = change(p, id, { box: x })
      expect(kept(q), `${w}×${h} ${JSON.stringify(x)}`).toEqual(q)
    }
  }
})
it('한도에 닿아도 비율과 가운데를 지킨다', () => {
  const { p, box } = over(1000, 8000)
  const b = box()
  const big = sized(b, 2 * p.w)
  expect(big.h).toBe(FAR)
  expect(big.w / big.h).toBeCloseTo(b.w / b.h, 3)
  expect(big.x + big.w / 2).toBeCloseTo(b.x + b.w / 2, 0)
  expect(scaled(b, 1, 1, 90_000, 90_000).h).toBe(FAR)
  expect(b.w * mostTimes(b)).toBeCloseTo(big.w, 0)
})
it('가리기와 화살표를 거듭 멀리 끌어도 저장된다', () => {
  let p = having(film(5), cover(0, 2), { kind: 'arrow', at: 0, long: S, text: '', x: 10, y: 10, tailX: 50, tailY: 50 })
  const [hide, arrow] = [on(p, 'mark')[0]!.id, p.tracks.flatMap((t) => t.clips).find((c) => c.kind === 'arrow')!.id]
  for (let i = 0; i < 5; i++) {
    const c = clipOf(p, hide) as unknown as { x: number; y: number; w: number; h: number }
    p = change(change(p, hide, stretch(c, -1, 1, -9000, 9000)), arrow, { x: -9000 * i, tailY: 9000 * i })
  }
  expect(kept(p)).toEqual(p)
})
