/** 재생기 시험에 쓰는 작은 장 */
import type { Track } from '../../../src/guide/format'

export const track = (o: Partial<Track> = {}): Track => ({
  id: 'one', title: '첫 장', length: 10_000, size: [1200, 750],
  scenes: [{ at: 0, say: '‘저장’을 누릅니다.' }, { at: 4000, say: '끝났습니다.' }],
  moves: [[0, 0, 100, 100], [1000, 1000, 300, 200]], presses: [[2000, 2180, [280, 190, 40, 20]]],
  views: [], carries: [], carets: [], keys: [], names: [], typing: [], ...o
})
