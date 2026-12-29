/** 어느 시각에 무엇을 어디에 그릴지. 미리 보기와 내보내기가 함께 쓴다. 그리는 법도 파일도 모른다 */
import {
  type Arrow, type Caption, type CaptionStyle, type Clip, type Cover, endOf, FRAME, isCover, isLive, isMedia, mainClips, type MediaClip, type Project, SECOND, sourceTime, type Title,
  type TitleStyle, type TurnKind, type Zoom
} from '../project/model'
import { styleOf, titleStyleOf } from '../project/styles'
import { type Spoken, spokenAt } from './spoken'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}
/** 보이는 부분의 가운데와 배율 */
export interface View {
  x: number
  y: number
  scale: number
}
export interface Take {
  clip: MediaClip
  /** 원본의 시각 */
  at: number
}
export interface Pointer {
  clip: Arrow
  /** 꼬리에서 끝까지 얼마나 뻗었는지. 0에서 1 */
  grow: number
  alpha: number
}
export interface Covering {
  clip: Cover
  alpha: number
}
/** 확대가 함께 키우는 것: 주 영상, 가리기, 화살표 */
export interface Stage {
  take: Take | null
  view: View
  covers: Covering[]
  /** 조각이 시작한 뒤의 시각. 흔들림이 쓴다 */
  since: number
  /** 서서히 나타나거나 사라지느라 검게 덮은 정도. 0이면 그대로 */
  dark: number
  arrows: Pointer[]
}
interface Coming {
  /** 제자리까지 얼마나 왔는지 */
  show: number
  alpha: number
  /** 톡 튀어나올 때의 크기. 다 나오면 1이다 */
  grow: number
  /** 한 글자씩 나올 때 지금까지 나온 글자 수. 다 나왔으면 null */
  typed: number | null
}
export interface Words extends Coming {
  clip: Title
  style: TitleStyle
}
export interface Said extends Coming {
  clip: Caption
  style: CaptionStyle
  /** 말하는 낱말. 강조하지 않으면 null */
  word: Spoken | null
}
export interface Scene {
  stage: Stage
  /** 전환하는 동안 앞 장면. 가리기까지 마친 마지막 장이 멈춰 있어, 잘라 낸 곳이나 가린 곳이 새지 않는다 */
  before: Stage | null
  turn: { kind: TurnKind; k: number } | null
  overs: { take: Take; box: Rect | null; alpha: number }[]
  /** 얹은 것까지 가리는 것. 얹은 것처럼 확대를 따라가지 않는다. 주 영상을 가리는 일은 stage.covers가 따로 한다 */
  tops: Covering[]
  words: Words[]
  caption: Said | null
}
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k
const out = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 3
export const smooth = (k: number): number => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x) }

const ZOOM = 0.6 * SECOND
const WORDS_IN = 0.45 * SECOND
/** 자막은 짧게 보이므로 제목보다 빨리 나타나고 사라진다 */
const SAID_IN = 0.28 * SECOND
const SAID_OUT = 0.18 * SECOND
/** 톡 튀어나오기: 작게 시작해 조금 넘쳤다가 제 크기로 온다 */
const POP = 0.62
const OVER = 1.9
const pop = (k: number): number => { const x = clamp(k, 0, 1) - 1; return POP + (1 - POP) * (1 + (OVER + 1) * x ** 3 + OVER * x ** 2) }
/** 한 글자가 나오는 시간. 긴 글은 조각의 앞쪽 TYPED 안에 다 나오게 빨라진다 */
const LETTER = 0.07 * SECOND
const TYPED = 0.6
const ARROW_IN = 0.35 * SECOND
const LEAVE = 0.25 * SECOND
/** 나타나고 사라지는 데 걸리는 시간. 짧은 조각에서는 그 절반을 넘지 않는다 */
const within = (c: Clip, long: number): number => Math.min(long, c.long / 2)
/** 마지막 장까지 조금은 보인다 */
const leaving = (c: Clip, t: number): number => smooth((endOf(c) - t) / within(c, LEAVE))

export function viewAt(p: Project, t: number): View {
  const all = p.tracks.filter((x) => x.kind === 'mark' && !x.off).flatMap((x) => x.clips).filter((c): c is Zoom => c.kind === 'zoom' && isLive(c, t))
  const z = all.at(-1)
  const rest = { x: p.w / 2, y: p.h / 2, scale: 1 }
  if (!z) return rest
  const ramp = within(z, ZOOM)
  const k = Math.min(smooth((t - z.at) / ramp), smooth((endOf(z) - t) / ramp))
  const scale = lerp(1, z.scale, k)
  const [hw, hh] = [p.w / 2 / scale, p.h / 2 / scale]
  return { x: clamp(lerp(rest.x, z.x, k), hw, p.w - hw), y: clamp(lerp(rest.y, z.y, k), hh, p.h - hh), scale }
}
/** 프로젝트의 자리를 화면의 자리로 */
export const through = (p: Pick<Project, 'w' | 'h'>, v: View, r: Rect): Rect => ({
  x: (r.x - v.x) * v.scale + p.w / 2, y: (r.y - v.y) * v.scale + p.h / 2, w: r.w * v.scale, h: r.h * v.scale
})
/** 화면의 점을 프로젝트의 자리로 */
export const back = (p: Pick<Project, 'w' | 'h'>, v: View, x: number, y: number): { x: number; y: number } => ({
  x: (x - p.w / 2) / v.scale + v.x, y: (y - p.h / 2) / v.scale + v.y
})
/** 비율을 지키며 상자 안에 가득 담는다 */
export function fit(w: number, h: number, box: Rect): Rect {
  if (!w || !h) return box
  const k = Math.min(box.w / w, box.h / h)
  return { x: box.x + (box.w - w * k) / 2, y: box.y + (box.h - h * k) / 2, w: w * k, h: h * k }
}
export const lettersOf = (c: Title | Caption): number => [...c.text.trim(), ...(('note' in c && c.note?.trim()) || '')].length
/** 나타나고 사라지는 모습. enter: 나타나는 데 걸리는 시간 */
function comingOf(c: Title | Caption, motion: Title['motion'], t: number, enter: number, leave: number): Coming {
  const since = t - c.at + FRAME
  const k = since / within(c, enter)
  const show = out(k)
  if (motion === 'fade') return { show: 1, alpha: Math.min(smooth(k), leave), grow: 1, typed: null }
  if (motion === 'pop') return { show: 1, alpha: Math.min(smooth(k * 2), leave), grow: pop(k), typed: null }
  if (motion !== 'type') return { show, alpha: Math.min(show, leave), grow: 1, typed: null }
  const all = lettersOf(c)
  const typed = Math.floor(since / Math.min(LETTER, (c.long * TYPED) / Math.max(1, all)))
  return { show: 1, alpha: Math.min(smooth(since / within(c, Math.min(enter, LEAVE))), leave), grow: 1, typed: typed < all ? typed : null }
}
const wordsAt = (p: Project, c: Title, t: number): Words => ({ clip: c, style: titleStyleOf(p, c), ...comingOf(c, c.motion, t, WORDS_IN, leaving(c, t)) })
/** 움직임을 정하지 않은 자막은 바로 보이고 바로 사라진다 */
function saidAt(p: Project, c: Caption | undefined, t: number): Said | null {
  if (!c) return null
  const style = styleOf(p, c)
  const word = spokenAt(c, p.styles?.word, t)
  if (!style.motion) return { clip: c, style, word, show: 1, alpha: 1, grow: 1, typed: null }
  return { clip: c, style, word, ...comingOf(c, style.motion, t, SAID_IN, smooth((endOf(c) - t) / within(c, SAID_OUT))) }
}
const lives = (p: Project, kind: Project['tracks'][number]['kind'], t: number): Clip[] =>
  p.tracks.filter((x) => x.kind === kind && !x.off).flatMap((x) => x.clips.filter((c) => isLive(c, t)))
/** 단색 가리기를 먼저 그린다. 흐림을 먼저 하면 가릴 것이 번져 옆에 남는다. 비추기는 맨 나중이다 */
const COVER_ORDER = { hide: 0, mosaic: 1, blur: 2, spot: 3 }
const coversAt = (p: Project, t: number): Covering[] => lives(p, 'mark', t).filter((c): c is Cover => c.kind === 'spot' || isCover(c))
  // 가리기는 서서히 나타나지 않는다. 첫 장부터 다 가린다
  .map((c) => ({ clip: c, alpha: c.kind === 'spot' ? Math.min(smooth((t - c.at + FRAME) / within(c, LEAVE)), leaving(c, t)) : 1 }))
  .sort((a, b) => COVER_ORDER[a.clip.kind] - COVER_ORDER[b.clip.kind])
/** 서서히 나타나고 사라지는 조각이 얼마나 보이는지. 정하지 않은 쪽은 long만큼 걸린다. 첫 장부터 조금은 보인다 */
function shownAt(c: MediaClip, t: number, long: number): number {
  const [rise, fall] = [c.rise ?? within(c, long), c.fall ?? within(c, long)]
  return Math.min(rise ? smooth((t - c.at + FRAME) / rise) : 1, fall ? smooth((endOf(c) - t) / fall) : 1)
}

function stageAt(p: Project, t: number): Stage {
  const main = p.tracks.find((x) => x.kind === 'main')!
  const clip = main.off ? undefined : mainClips(p).find((c) => isLive(c, t))
  return {
    take: clip ? { clip, at: sourceTime(clip, t) } : null,
    view: viewAt(p, t),
    covers: coversAt(p, t),
    since: clip ? t - clip.at : 0,
    dark: clip ? 1 - shownAt(clip, t, 0) : 0,
    arrows: lives(p, 'text', t).filter((c): c is Arrow => c.kind === 'arrow')
      .map((c) => ({ clip: c, grow: out((t - c.at + FRAME) / within(c, ARROW_IN)), alpha: leaving(c, t) }))
  }
}
export function sceneAt(p: Project, t: number): Scene {
  const stage = stageAt(p, t)
  const enter = stage.take?.clip.enter
  const since = stage.take ? t - stage.take.clip.at : 0
  const turning = !!enter && since < enter.long && stage.take!.clip.at > 0
  return {
    stage,
    before: turning ? stageAt(p, stage.take!.clip.at - FRAME) : null,
    turn: turning ? { kind: enter.kind, k: since / enter.long } : null,
    overs: p.tracks.filter((x) => x.kind === 'over' && !x.off).toReversed()
      .flatMap((x) => x.clips.filter((c): c is MediaClip => isMedia(c) && isLive(c, t)))
      .map((c) => ({ take: { clip: c, at: sourceTime(c, t) }, box: c.box ?? null, alpha: shownAt(c, t, LEAVE) })),
    tops: coversAt(p, t).filter((x) => x.clip.top),
    words: lives(p, 'text', t).filter((c): c is Title => c.kind === 'title' || c.kind === 'end').map((c) => wordsAt(p, c, t)),
    caption: saidAt(p, lives(p, 'caption', t)[0] as Caption | undefined, t)
  }
}
/**
 * 멈춰서 고치는 동안의 프로젝트. 고른 글, 화살표, 확대는 다 나타난 모습으로 보인다.
 * 넣자마자 멈춘 자리는 나타나는 움직임의 첫 장이라, 그대로 그리면 넣은 것이 보이지 않는다
 */
export function wholeOf(p: Project, id: string | null, t: number): Project {
  if (id === null) return p
  const track = p.tracks.find((x) => x.clips.some((c) => c.id === id && !isMedia(c) && isLive(c, t)))
  if (!track) return p
  // 자막은 움직임만 뺀다. 길이를 늘이면 말하는 낱말의 때가 밀린다
  const still = (c: Clip): Clip => (c.kind === 'caption' ? { ...c, style: { ...styleOf(p, c), motion: undefined } } : {
    ...c, at: c.at - SECOND, long: c.long + 2 * SECOND, ...('motion' in c && { motion: undefined })
  }) as Clip
  return { ...p, tracks: p.tracks.map((x) => (x === track ? { ...x, clips: x.clips.map((c) => (c.id === id ? still(c) : c)) } : x)) }
}
/** 움직임 줄이기에서 트는 장면. 멈춘 장면과 만든 영상은 고른 모양 그대로다 */
export const calmed = (s: Scene): Scene => (s.caption?.word ? { ...s, caption: { ...s.caption, word: { ...s.caption.word, calm: true } } } : s)
/** 이 장면을 그리는 데 필요한 원본의 장 */
export const takesOf = (s: Scene): Take[] => [s.before?.take, s.stage.take, ...s.overs.map((o) => o.take)].filter((x): x is Take => !!x)
/** 곧 필요해질 조각. 이어 붙인 자리에서 멈칫하지 않게 미리 푼다 */
export function soonOf(p: Project, t: number, ahead: number): MediaClip[] {
  return p.tracks.filter((x) => !x.off && x.kind !== 'sound').flatMap((x) => x.clips.filter((c): c is MediaClip => isMedia(c) && c.at > t && c.at <= t + ahead))
}
