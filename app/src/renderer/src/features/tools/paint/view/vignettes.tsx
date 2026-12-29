/** 바로 하기 넷이 무엇을 하는지 보이는 작은 그림. 색은 테마의 변수만 쓴다 */
import type { ReactElement } from 'react'
import s from './quick.module.css'

const SIZE = '0 0 96 60'
const Page = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }): ReactElement => <rect className={s.sheet} x={x} y={y} width={w} height={h} rx="3" />
const Lines = ({ x, y, w }: { x: number; y: number; w: number }): ReactElement => (
  <path className={s.ink} d={`M${x} ${y}h${w}M${x} ${y + 6}h${w * 0.8}M${x} ${y + 12}h${w * 0.6}`} />
)

const cut = (
  <svg viewBox={SIZE} aria-hidden="true">
    <g className={s.checks}>{[0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4, 5, 6].map((c) => (r + c) % 2 ? null : <rect key={`${r}${c}`} x={20 + c * 8} y={10 + r * 8} width="8" height="8" />))}</g>
    <g className={s.lift}>
      <path className={s.solid} d="M36 24h20v16a6 6 0 0 1-6 6h-8a6 6 0 0 1-6-6z" />
      <path className={s.rim} d="M56 28h4a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4h-4" />
      <path className={s.steam} d="M42 20c-2-3 2-4 0-7M50 20c-2-3 2-4 0-7" />
    </g>
  </svg>
)
const quad = (
  <svg viewBox={SIZE} aria-hidden="true">
    <path className={s.faint} d="M22 13 70 6 82 53 12 46z" />
    <g className={s.straighten}><Page x={31} y={12} w={34} h={36} /><Lines x={37} y={21} w={22} /></g>
    <g className={s.dots}><circle cx="22" cy="13" r="2.5" /><circle cx="70" cy="6" r="2.5" /><circle cx="82" cy="53" r="2.5" /><circle cx="12" cy="46" r="2.5" /></g>
  </svg>
)
const join = (
  <svg viewBox={SIZE} aria-hidden="true">
    <g className={s.fromLeft}><Page x={16} y={13} w={31} h={34} /><path className={s.hill} d="M16 41l9-11 7 7 6-5 9 9v3a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3z" /></g>
    <g className={s.fromRight}><Page x={49} y={13} w={31} h={34} /><path className={s.hill} d="M49 41l9-9 6 5 7-7 9 11v3a3 3 0 0 1-3 3H52a3 3 0 0 1-3-3z" /></g>
  </svg>
)
const cover = (
  <svg viewBox={SIZE} aria-hidden="true">
    <Page x={20} y={8} w={56} h={44} />
    <path className={s.ink} d="M27 17h42M27 39h34M27 45h22" />
    <rect className={s.bar} x="26" y="23" width="36" height="9" rx="1.5" />
  </svg>
)
export const VIGNETTES: Record<string, ReactElement> = { cut, quad, join, cover }
