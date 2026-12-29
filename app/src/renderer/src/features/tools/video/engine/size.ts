import type { Project } from '../project/model'

/** 만들 영상의 크기. 프로젝트보다 크게는 만들지 않는다 */
export function sizeOf(p: Pick<Project, 'w' | 'h'>, lines: number): { w: number; h: number } {
  const k = Math.min(1, lines / Math.min(p.w, p.h))
  const even = (n: number): number => Math.max(16, Math.round((n * k) / 2) * 2)
  return { w: even(p.w), h: even(p.h) }
}
