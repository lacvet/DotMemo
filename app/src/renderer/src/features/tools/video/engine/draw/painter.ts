/** 합성기의 모양과, 한 장면을 그리는 차례. 합성기는 두 벌(webgl, canvas)이고 차례는 여기 하나뿐이다 */
import type { Fx, Project, TurnKind } from '../../project/model'
import { type Covering, fit, type Rect, type Scene, type Stage, type Take, through } from '../scene'
import type { Art, ArtBox } from './art'
import { type Finish, finishOf, type Shade, shadeOf } from './shade'

/** 그릴 그림 한 장. still이면 바뀌지 않으므로 한 번 올려 두고 다시 쓴다 */
export interface Picture {
  image: VideoFrame | ImageBitmap | OffscreenCanvas
  w: number
  h: number
  still: boolean
}
/** 자리와 크기는 모두 캔버스의 점이다 */
export interface Painter {
  readonly name: string
  readonly canvas: OffscreenCanvas
  /** 그리기 전에 영상 장을 옮겨 둔다. 옮겨 담을 필요가 없는 쪽은 그대로 둔다 */
  load(all: Picture[]): Promise<void>
  /** 여기부터 그린다. 0과 1은 전환에 쓰는 앞뒤 장면이고, null은 내보일 곳이다. 검게 지운다 */
  into(layer: 0 | 1 | null): void
  /** round: 모서리의 반지름 */
  picture(p: Picture, at: Rect, shade: Shade | null, alpha: number, round?: number): void
  /** 둥근 상자의 그림자 */
  shadow(at: Rect, round: number, sigma: number, alpha: number): void
  fill(at: Rect, color: string, alpha?: number): void
  /** 흐림과 모자이크의 자리는 캔버스 안의 정수다. 밖으로 나가면 바깥의 빈 점이 섞여 가린 것이 테두리로 비친다 */
  blur(at: Rect, sigma: number): void
  mosaic(at: Rect, cell: number): void
  /** 이 둘레만 두고 어둡게 한다 */
  spot(at: Rect, radius: number, alpha: number): void
  /** grow: 가운데를 두고 키우거나 줄인다 */
  art(a: Art, x: number, y: number, alpha: number, grow?: number): void
  /** 지금까지 그린 것에 효과를 건다. 길이는 캔버스의 점이다 */
  finish(f: Finish): void
  /** 앞뒤 장면을 섞어 내보일 곳에 그린다 */
  turn(kind: TurnKind, k: number): void
  show(): void
  close(): void
}
export const HIDE = '#1c1b22'
/** 흐림과 모자이크의 세기. 프로젝트의 점으로 센다 */
const SIGMA = 18
const CELL = 26
const RADIUS = 18
/** 그림자의 짙기, 번진 정도, 아래로 내려온 거리 */
const SHADOW = { alpha: 0.7, sigma: 22, down: 10 }

/** 점의 가운데에 걸친 자리까지 다 덮게 바깥으로 넓힌다. 조금이라도 남으면 가린 글자의 끝이 보인다 */
export const cover = (r: Rect): Rect => {
  const [x, y] = [Math.floor(r.x), Math.floor(r.y)]
  return { x, y, w: Math.ceil(r.x + r.w) - x, h: Math.ceil(r.y + r.h) - y }
}
/** 캔버스 안에 든 것만. 한 점도 들지 않으면 null */
export const inside = (r: Rect, c: { width: number; height: number }): Rect | null => {
  const [x, y] = [Math.max(0, r.x), Math.max(0, r.y)]
  const [w, h] = [Math.min(c.width, r.x + r.w) - x, Math.min(c.height, r.y + r.h) - y]
  return w < 1 || h < 1 ? null : { x, y, w, h }
}
/** 100이면 짧은 쪽이 반원이 된다 */
export const roundOf = (fx: Fx | undefined, at: Rect): number => ((fx?.round ?? 0) / 100) * (Math.min(at.w, at.h) / 2)
export type Find = (t: Take) => Picture | null

export function drawScene(g: Painter, art: ArtBox, p: Pick<Project, 'w' | 'h'>, s: Scene, find: Find): void {
  const k = g.canvas.width / p.w
  const whole = { x: 0, y: 0, w: p.w, h: p.h }
  const scaled = (r: Rect): Rect => ({ x: r.x * k, y: r.y * k, w: r.w * k, h: r.h * k })
  const unit = Math.min(p.w, p.h) / 1080
  const black = (alpha: number): void => { if (alpha > 0) g.fill({ x: 0, y: 0, w: g.canvas.width, h: g.canvas.height }, '#000000', alpha) }
  /** z: 흐림과 모자이크의 세기에 곱할 배율 */
  const hide = (all: readonly Covering[], place: (r: Rect) => Rect, z: number): void => {
    for (const { clip: c, alpha } of all) {
      const at = place(c)
      if (c.kind === 'hide') g.fill(cover(at), HIDE)
      else if (c.kind === 'spot') g.spot(at, RADIUS * z, alpha)
      else {
        const r = inside(cover(at), g.canvas)
        if (r && c.kind === 'blur') g.blur(r, SIGMA * z)
        else if (r) g.mosaic(r, CELL * z)
      }
    }
  }
  const stage = (st: Stage): void => {
    const place = (r: Rect): Rect => scaled(through(p, st.view, r))
    const shot = st.take && find(st.take)
    if (shot) g.picture(shot, place(fit(shot.w, shot.h, whole)), shadeOf(st.take!.clip), 1)
    const z = k * st.view.scale
    hide(st.covers, place, z)
    // 옆의 점을 읽거나 그림을 옮기는 효과는 가린 뒤에 건다. 가리기 전에 걸면 가린 것이 상자 밖으로 나온다
    const f = st.take && finishOf(st.take.clip, st.since, p)
    if (f) g.finish({ ...f, split: f.split * k, x: f.x * k, y: f.y * k })
    black(st.dark)
    for (const a of st.arrows) {
      const drawn = art.arrow(a, z)
      const at = place({ x: drawn.x, y: drawn.y, w: 0, h: 0 })
      g.art(drawn.art, at.x, at.y, a.alpha)
    }
  }
  if (s.before && s.turn) {
    g.into(0)
    stage(s.before)
    g.into(1)
    stage(s.stage)
    g.into(null)
    g.turn(s.turn.kind, s.turn.k)
  } else {
    g.into(null)
    stage(s.stage)
  }
  for (const o of s.overs) {
    const shot = find(o.take)
    if (!shot) continue
    const at = scaled(o.box ?? fit(shot.w, shot.h, whole))
    const { fx } = o.take.clip
    const round = roundOf(fx, at)
    if (fx?.shadow) g.shadow({ ...at, y: at.y + SHADOW.down * unit * k }, round, SHADOW.sigma * unit * k, (fx.shadow / 100) * SHADOW.alpha * o.alpha)
    g.picture(shot, at, shadeOf(o.take.clip), o.alpha, round)
  }
  // 얹은 것까지 가린다. 비추기는 주 영상에서 이미 어둡게 했다
  hide(s.tops.filter((x) => x.clip.kind !== 'spot'), scaled, k)
  for (const w of s.words) {
    if (w.clip.kind === 'end') g.fill({ x: 0, y: 0, w: g.canvas.width, h: g.canvas.height }, '#0c0c18', 0.66 * w.alpha)
    const drawn = art.words(w.clip, k, w.typed, w.style)
    // 제목은 옆에서 들어오고, 마무리 글과 '떠오르기'는 아래에서 올라온다
    const up = w.clip.kind === 'end' || w.clip.motion === 'rise'
    g.art(drawn.art, drawn.x * k - (up ? 0 : 60 * k * (1 - w.show)), drawn.y * k + (up ? (w.clip.motion === 'rise' ? 70 : 30) * k * (1 - w.show) : 0), w.alpha, w.grow)
  }
  if (s.caption?.clip.text.trim()) {
    const { clip, style, word, typed, show, alpha, grow } = s.caption
    const drawn = art.caption(clip.text, k, style, typed, word)
    // 위에 놓은 자막은 위에서 내려온다
    const from = (style.place === 'top' ? -34 : 34) * unit * k * (1 - show)
    g.art(drawn.art, drawn.x * k, drawn.y * k + from, alpha, grow)
  }
  g.show()
}
