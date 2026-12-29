/**
 * 동영상 프로젝트의 모양. 간단 모드와 전문가 모드가 같은 것을 다룬다.
 * 시각은 모두 1초를 9만으로 나눈 정수다. 24, 25, 29.97, 30, 60장이 모두 나누어떨어져, 나누고 붙이기를 거듭해도 밀리지 않는다.
 * 시간 줄의 자리(at)와 길이(long)는 늘 한 장(FRAME)의 배수다. 내보내는 장과 어긋나지 않아, 가리기가 한 장 늦게 시작하는 일이 없다.
 * 원본 파일의 자리는 여기에 없다. 주 프로세스만 안다.
 *
 * 판은 셋이다. 1판은 5.18.0이 읽고 쓴다. 2판은 5.18.1이 더한 것(전환 여섯, 효과, 서서히, 글의 모양과 움직임, 말할 때 줄이기, 얹은 것까지 가리기)을 담는다.
 * 3판은 5.19.0이 더한 것(말하는 낱말의 모양)을 담는다.
 * 모양을 바꿀 때의 규칙. 앱을 되돌린 사람이 칸을 잃거나 멀쩡한 프로젝트를 상한 것으로 보지 않게 한다.
 * 1. 나간 판의 칸은 그 버전이 그대로 그리는 것뿐이다. 칸, 조각의 갈래, 고를 수 있는 값을 하나라도 더하거나 뜻을 바꾸면 VERSION을 올린다.
 *    더할 칸을 앞 판에 미리 적어 두지 않는다. 앞 버전은 그것을 그리지 못하므로, 여는 데는 문제가 없고 만든 영상에서만 말없이 빠진다.
 * 2. 올릴 때는 판마다의 모양을 아래에 따로 둔다. 앞 판의 견본(tests/unit/tools/video/project-v1.json부터)은 고치지 않는다.
 * 3. 쓸 때는 writeProject로 적는다. 그 프로젝트를 담을 수 있는 가장 낮은 판으로 적으므로, 새 기능을 쓰지 않은 프로젝트는 앞 버전의 앱에서도 열린다.
 */
import * as v from 'valibot'
import { tr } from '../i18n'

export const SECOND = 90_000
/** 내보내는 영상의 한 장. 1초에 30장 */
export const FRAME = SECOND / 30
export const VERSION = 3

const whole = (least = 0) => v.pipe(v.number(), v.safeInteger(), v.minValue(least))
const real = (least: number, most: number) => v.pipe(v.number(), v.finite(), v.minValue(least), v.maxValue(most))
const id = v.pipe(v.string(), v.minLength(1), v.maxLength(64))
/** 글 하나에 쓸 수 있는 글자 수 */
export const MOST_WORDS = 2000
const text = v.pipe(v.string(), v.maxLength(MOST_WORDS))
/** 자리와 크기의 한도 (프로젝트의 점). 넘으면 저장할 수 없으므로 고치는 쪽(edits의 change)이 지킨다 */
export const FAR = 20_000
const spot = real(-FAR, FAR)
const size = real(1, FAR)
const time = { id, at: whole(), long: whole(FRAME) }
const box = { x: spot, y: spot, w: size, h: size }

/** 서서히, 검은 화면, 밀어내기, 닦아내기, 원 열기, 다가가기 */
const TURNS_1 = ['fade', 'black', 'push', 'wipe', 'circle', 'zoom'] as const
/** 뒤집기, 흐려지기, 격자, 접기, 빛 번짐, 물결 */
export const TURN_KINDS = [...TURNS_1, 'flip', 'soft', 'grid', 'fold', 'flash', 'ripple'] as const
export type TurnKind = (typeof TURN_KINDS)[number]
export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4] as const
/** 앞 조각에서 넘어오는 전환 */
const enter = <const K extends readonly string[]>(kinds: K) => v.optional(v.strictObject({ kind: v.picklist(kinds), long: whole(FRAME) }))
const media1 = {
  ...time,
  kind: v.literal('media' as const),
  source: id,
  /** 원본에서 시작하는 때 */
  from: whole(),
  speed: real(0.25, 4),
  /** 소리의 크기. 1이 원래 크기다 */
  gain: real(0, 2),
  fadeIn: whole(),
  fadeOut: whole(),
  /** 밝기, 대비, 짙기. -100부터 100 */
  look: v.optional(v.strictObject({ light: real(-100, 100), contrast: real(-100, 100), color: real(-100, 100) })),
  enter: enter(TURNS_1),
  /** 화면 위에 얹은 영상과 그림의 자리. 없으면 화면에 맞춘다 */
  box: v.optional(v.strictObject(box))
}
const much = v.optional(real(0, 100))
const media2 = {
  ...media1,
  enter: enter(TURN_KINDS),
  /**
   * 효과. 없는 칸은 0이다. warm: 색 온도(-100은 차갑게, 100은 따뜻하게) · gray: 흑백 · sepia: 세피아 · sharp: 선명하게 · glow: 빛 번짐 ·
   * edge: 가장자리 어둡게 · split: 어긋난 색 · shake: 흔들림 · round: 둥근 모서리 · shadow: 그림자(뒤의 둘은 얹은 것에만)
   */
  fx: v.optional(v.strictObject({
    warm: v.optional(real(-100, 100)), gray: much, sepia: much, sharp: much, glow: much, edge: much, split: much, shake: much, round: much, shadow: much
  })),
  /** 그림이 서서히 나타나고 사라지는 길이. 소리는 fadeIn과 fadeOut이 따로 맡는다 */
  rise: v.optional(whole(FRAME)),
  fall: v.optional(whole(FRAME))
}
const caption1 = { ...time, kind: v.literal('caption' as const), text }
/** 제목(왼쪽 아래)과 마무리 글(가운데) */
const title1 = { ...time, kind: v.picklist(['title', 'end'] as const), text, note: v.optional(text) }
/** 글이 나타나는 움직임: 서서히, 떠오르기, 톡 튀어나오기, 한 글자씩. 없으면 제목은 옆에서 들어오고 자막은 바로 보인다 */
export const MOTIONS = ['fade', 'rise', 'pop', 'type'] as const
export type Motion = (typeof MOTIONS)[number]
/** 앱에 든 글씨체: 둥근, 굵은 제목, 손글씨, 명조. 없으면 앱의 고딕이다 */
export const FACES = ['round', 'heavy', 'hand', 'serif'] as const
export type Face = (typeof FACES)[number]
/** 글의 바탕: 윤곽선, 그림자, 화면 폭의 띠, 없음. 없으면 둥근 판이다 */
export const BACKS = ['outline', 'shadow', 'band', 'none'] as const
export type Back = (typeof BACKS)[number]
const hue = v.optional(v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/)))
/** 없는 칸은 5.18.0의 모양 그대로다 */
const letters = {
  face: v.optional(v.picklist(FACES)),
  /** 이 PC에 깔린 글꼴의 이름. 있으면 face보다 먼저다. 그 글꼴이 없는 PC에서는 앱의 고딕으로 그린다 */
  local: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(120))),
  weight: v.optional(v.picklist(['light', 'bold'] as const)),
  color: hue,
  /** 바탕의 색: 판, 띠, 윤곽선, 그림자 */
  under: hue
}
const captionStyle = v.strictObject({
  ...letters,
  /** 글자 크기의 배율 */
  size: v.optional(real(0.5, 2.5)),
  back: v.optional(v.picklist(BACKS)),
  /** 화면의 위나 가운데. 없으면 아래다 */
  place: v.optional(v.picklist(['top', 'middle'] as const)),
  motion: v.optional(v.picklist(MOTIONS))
})
const titleStyle = v.strictObject(letters)
/** 말하는 낱말을 드러내는 방법: 글자의 색, 낱말 뒤의 판, 조금 크게, 말한 데까지 색 */
export const WORD_WAYS = ['color', 'plate', 'grow', 'sofar'] as const
export type WordWay = (typeof WORD_WAYS)[number]
/** 낱말의 때는 여기에 없다. 자막의 길이를 글자 수로 나누어 어림한다(engine/spoken.ts) */
const wordStyle = v.strictObject({ how: v.picklist(WORD_WAYS), color: hue })
export type WordStyle = v.InferOutput<typeof wordStyle>
export type CaptionStyle = v.InferOutput<typeof captionStyle>
export type TitleStyle = v.InferOutput<typeof titleStyle>
/** style: 이것만 다르게 한 모양. 없으면 프로젝트의 styles를 따른다 */
const caption2 = { ...caption1, style: v.optional(captionStyle) }
const title2 = { ...title1, motion: v.optional(v.picklist(MOTIONS)), style: v.optional(titleStyle) }
/** 끝(x, y)을 가리키는 화살표. 글은 꼬리에 붙는다 */
const arrow = v.strictObject({ ...time, kind: v.literal('arrow'), text, x: spot, y: spot, tailX: spot, tailY: spot })
const zoom = v.strictObject({ ...time, kind: v.literal('zoom'), x: spot, y: spot, scale: real(1, 5) })
const cover1 = { ...time, kind: v.picklist(['hide', 'blur', 'mosaic', 'spot'] as const), ...box }
/** top: 주 영상뿐 아니라 그 위에 얹은 것까지 가린다 */
const cover2 = { ...cover1, top: v.optional(v.literal(true)) }
const clip1 = v.variant('kind', [v.strictObject(media1), v.strictObject(caption1), v.strictObject(title1), arrow, zoom, v.strictObject(cover1)])
const clip2 = v.variant('kind', [v.strictObject(media2), v.strictObject(caption2), v.strictObject(title2), arrow, zoom, v.strictObject(cover2)])
export type Clip = v.InferOutput<typeof clip2>
type Of<K extends Clip['kind']> = Extract<Clip, { kind: K }>
export type MediaClip = Of<'media'>
export type Caption = Of<'caption'>
export type Title = Extract<Clip, { kind: 'title' | 'end' }>
export type Arrow = Of<'arrow'>
export type Zoom = Of<'zoom'>
export type Cover = Extract<Clip, { kind: 'hide' | 'blur' | 'mosaic' | 'spot' }>
export type Look = NonNullable<MediaClip['look']>
export type Fx = NonNullable<MediaClip['fx']>

/** main: 빈틈없이 이어지는 영상 · over: 위에 얹는 영상과 그림 · sound: 소리 · text: 제목과 화살표 · mark: 확대와 가리기 */
export const TRACK_KINDS = ['caption', 'text', 'mark', 'over', 'main', 'sound'] as const
const track1 = {
  id,
  kind: v.picklist(TRACK_KINDS),
  name: v.pipe(v.string(), v.maxLength(60)),
  /** 보이지 않거나 들리지 않게 했다 */
  off: v.optional(v.boolean()),
  /** 배경음처럼, 영상을 잘라도 함께 잘리지 않고 제자리에 있다 */
  loose: v.optional(v.boolean()),
  clips: v.array(clip1)
}
/** duck: 다른 줄에서 말소리가 나는 동안 이 줄의 소리를 줄인다 */
const track2 = { ...track1, clips: v.array(clip2), duck: v.optional(v.boolean()) }
const track = v.strictObject(track2)
export type Track = v.InferOutput<typeof track>
export type TrackKind = Track['kind']

const source = v.strictObject({
  id,
  kind: v.picklist(['video', 'sound', 'image']),
  name: v.pipe(v.string(), v.maxLength(300)),
  /** 그림이면 0 */
  long: whole(),
  w: whole(),
  h: whole(),
  /** 소리가 들어 있다 */
  sound: v.boolean()
})
export type Source = v.InferOutput<typeof source>

const project1 = {
  v: v.literal(1 as number),
  name: v.pipe(v.string(), v.maxLength(200)),
  /** 화면의 크기. 자리와 크기는 모두 이 점으로 적는다 */
  w: v.pipe(v.number(), v.integer(), v.minValue(16), v.maxValue(4096)),
  h: v.pipe(v.number(), v.integer(), v.minValue(16), v.maxValue(4096)),
  /** 다음에 만들 조각의 번호 */
  seq: whole(),
  sources: v.array(source),
  /** 위에 보이는 것부터 */
  tracks: v.array(v.strictObject(track1))
}
const first = v.strictObject(project1)
const styles2 = { caption: v.optional(captionStyle), title: v.optional(titleStyle) }
const second = v.strictObject({
  ...project1,
  v: v.literal(2 as number),
  tracks: v.array(track),
  /** 모든 자막과, 모든 제목과 마무리 글의 모양 */
  styles: v.optional(v.strictObject(styles2))
})
const third = v.strictObject({
  ...second.entries,
  v: v.literal(3 as number),
  /** word: 말하는 낱말의 모양. 자막마다 따로 두지 않고 모든 자막에 하나다. 없으면 강조하지 않는다 */
  styles: v.optional(v.strictObject({ ...styles2, word: v.optional(wordStyle) }))
})
const SHAPES = [first, second, third] as const
/** v는 읽은 파일의 판이다. 쓸 때 writeProject가 다시 정하므로 화면과 엔진은 보지 않는다 */
export type Project = v.InferOutput<typeof third>

/** 새 판의 앱이 만든 것. 상한 것이 아니므로 앞서 남긴 것으로 되돌려 열지 않는다 */
export class NewerProject extends Error {
  constructor() {
    super(tr('더 새로운 버전에서 만든 프로젝트입니다. 앱을 업데이트한 뒤 여세요.'))
  }
}
/** 모양은 온전한데 모르는 칸이나 갈래가 들었다. 판을 올리지 않고 무엇을 더한 앱이 만든 것이다 */
const isUnknown = (x: v.BaseIssue<unknown>): boolean => (x.type === 'strict_object' && x.expected === 'never') || x.type === 'variant' || x.type === 'picklist'

/** 읽을 수 없으면 까닭을 던진다. 새 판의 앱이 만든 것은 잘못 읽지 않고 그렇다고 알린다 */
export function readProject(json: string): Project {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    throw new Error(tr('프로젝트 파일이 상했습니다.'))
  }
  const made = (raw as { v?: unknown } | null)?.v
  if (typeof made === 'number' && made > VERSION) throw new NewerProject()
  // 뒤의 판은 앞 판에 칸을 더하기만 했다. 앞 판에서 읽은 것을 그대로 쓴다
  const got = v.safeParse(SHAPES[(made as number) - 1] ?? third, raw)
  if (!got.success && got.issues.every(isUnknown)) throw new NewerProject()
  if (!got.success) throw new Error(tr('프로젝트 파일이 상했습니다.'))
  return got.output
}
/** 이 프로젝트를 담을 수 있는 가장 낮은 판. 5.18.0의 모양에 맞으면 1, 5.18.1의 모양에 맞으면 2다 */
export const lowestOf = (p: Project): number => [1, 2].find((n) => v.is(SHAPES[n - 1]!, { ...p, v: n })) ?? VERSION
/** 파일에 적을 글 */
export const writeProject = (p: Project): string => JSON.stringify({ ...p, v: lowestOf(p) })
export const isMedia = (c: Clip): c is MediaClip => c.kind === 'media'
/** 가운데 끊긴 곳이 생기면 감춘 것이 드러난다 */
export const isCover = (c: Clip): c is Cover => c.kind === 'hide' || c.kind === 'blur' || c.kind === 'mosaic'
