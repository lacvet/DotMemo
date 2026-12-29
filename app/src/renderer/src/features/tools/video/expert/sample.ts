/**
 * 판에 놓는 작은 그림. 실제로 그리는 합성기로 그려 고른 뒤의 모습과 같다.
 * 재생 자리의 장면 한 장을 뽑아 두고, 그 위에 넣을 것만 바꿔 그린다. 가리기까지 마친 장면이라 가린 것이 작은 그림으로 새지 않는다
 */
import { useEffect, useRef, useState } from 'react'
import { ArtBox } from '../engine/draw/art'
import { canvasPainter } from '../engine/draw/canvas'
import { drawScene, type Picture } from '../engine/draw/painter'
import { sceneAt } from '../engine/scene'
import { kindOf, type NewClip } from '../project/edits'
import { fresh } from '../project/fresh'
import { type CaptionStyle, type Clip, longOf, type MediaClip, type Project, SECOND, type TurnKind, type WordStyle } from '../project/model'
import { FRAME } from '../project/time'
import { engine } from '../state/screen'
import { headAt, shown, useHead, useProject, useVideo } from '../state/store'
import { tr } from '../../../../../../shared/i18n'

export const WIDE = 224
export const HIGH = 126
/** 재생 자리가 이만큼 멈춰 있으면 새로 뽑는다 (ms) */
const REST = 350
export type Shots = Readonly<Record<string, Picture>>
/** 아직 뽑아 보지 않았다. 뽑아 보았는데 없는 것은 빈 묶음이다 */
export const UNSHOT: Shots = {}

async function shoot(t: number, wordless: boolean): Promise<Picture | null> {
  try {
    const image = await createImageBitmap(new Blob([await engine().ask('still', t, WIDE * 2, 'image/jpeg', wordless)]))
    return { image, w: image.width, h: image.height, still: true }
  } catch {
    // 원본을 찾지 못했으면 빈 그림으로 둔다. 까닭은 미리 보기가 알린다
    return null
  }
}
/** 이름마다 시각을 주면 그 장면을 뽑아 준다. 틀고 있는 동안에는 뽑아 둔 것이 없을 때만 뽑는다 */
export function useShots(times: Readonly<Record<string, number>>, wordless = false): Shots {
  const [shots, setShots] = useState<Shots>(UNSHOT)
  const tried = useRef(false)
  const p = useVideo((x) => x.history?.now.project)
  const playing = useVideo((x) => x.playing)
  const key = JSON.stringify(times)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 프로젝트나 시각이 바뀌면 다시 뽑는다. times는 key로 견준다
  useEffect(() => {
    if (!p || !longOf(p)) {
      setShots((x) => (x === UNSHOT ? {} : x))
      return
    }
    if (playing && Object.keys(shots).length) return
    let off = false
    const timer = setTimeout(async () => {
      const got: Record<string, Picture> = {}
      for (const [name, t] of Object.entries(times)) {
        const one = await shoot(Math.max(0, Math.min(t, longOf(p) - FRAME)), wordless)
        if (off) return
        if (one) got[name] = one
      }
      tried.current = true
      setShots(got)
    }, tried.current ? REST : 0)
    return () => {
      off = true
      clearTimeout(timer)
    }
  }, [p, key, playing])
  return shots
}
/** 재생 자리의 장면. 멈춘 뒤에만 바뀐다. wordless: 자막과 제목을 뺀다 */
export function useHere(wordless = false): Shots {
  const p = useProject()
  const [t, setT] = useState(headAt)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const off = useHead.subscribe(() => {
      clearTimeout(timer)
      timer = setTimeout(() => setT(headAt()), 120)
    })
    return () => { clearTimeout(timer); off() }
  }, [])
  return useShots({ now: Math.min(t, Math.max(0, longOf(p) - FRAME)) }, wordless)
}

const media = (source: string, at: number, long: number, more: Partial<MediaClip> = {}): MediaClip =>
  ({ kind: 'media', id: source, source, at, from: 0, long, speed: 1, gain: 1, fadeIn: 0, fadeOut: 0, ...more })
/** 보기에 놓은 것의 길이 */
export const LONG = 4 * SECOND
/** 보기로 쓰는 프로젝트. 실제 프로젝트와 화면의 크기가 같다. 말하는 낱말의 모양은 그것을 고르는 보기에만 둔다 */
const stage = (main: MediaClip[], items: NewClip[] = [], word?: WordStyle): Project => {
  const { w, h, styles: all } = shown() ?? { w: 1920, h: 1080 }
  const styles = (all || word) && { ...all, word }
  const extra = items.map((c, i) => ({ id: `t${i}`, kind: kindOf(c) ?? 'over', name: '', clips: [{ ...c, id: `i${i}` } as Clip] }))
  return { v: 1, name: '', w, h, seq: 1, sources: [], tracks: [...extra, { id: 'main', kind: 'main', name: '', clips: main }], ...(styles && { styles }) }
}
export interface Sample {
  p: Project
  /** 멈춰 있을 때의 시각과, 움직일 때의 처음과 끝 */
  rest: number
  from: number
  to: number
  /** 이 부분만 크게 보인다. 0에서 1 */
  crop?: { x: number; y: number; w: number }
}
export const ofItem = (item: NewClip, o: Partial<Sample> = {}, word?: WordStyle): Sample =>
  ({ p: stage([media('now', 0, LONG)], [{ ...item, at: 0, long: LONG } as NewClip], word), rest: LONG / 2, from: 0, to: 1.2 * SECOND, ...o })
/** 자막의 견본. 화면의 아래 가운데만 크게 본다 */
export const ofCaption = (style: CaptionStyle, o: Partial<Sample> = {}, word?: WordStyle): Sample =>
  ofItem({ ...fresh(shown()!, 'caption', 0), kind: 'caption', text: tr('이렇게 보여요'), style }, { crop: { x: 0.35, y: 0.7, w: 0.3 }, ...o }, word)
export const ofLook = (more: Partial<MediaClip>): Sample => ({ p: stage([media('now', 0, LONG, more)]), rest: LONG / 3, from: 0, to: 1.2 * SECOND })
export const ofTurn = (kind: TurnKind): Sample => ({
  p: stage([media('a', 0, SECOND), media('b', SECOND, 2 * SECOND, { enter: { kind, long: SECOND } })]), rest: 1.42 * SECOND, from: 0.92 * SECOND, to: 2.1 * SECOND
})

/** 크기마다 하나씩 */
const kits = new Map<string, { painter: ReturnType<typeof canvasPainter>; art: ArtBox }>()
/** 한 번에 하나씩 그려 옮긴다. 타일이 스무 개여도 캔버스는 크기마다 하나다 */
export function paintSample(to: HTMLCanvasElement, { p, crop }: Sample, t: number, shots: Shots): void {
  const k = crop ? 1 / crop.w : 1
  const size = `${p.w}x${p.h}@${k}`
  let kit = kits.get(size)
  if (!kit) {
    const wide = Math.round(Math.min(WIDE, (HIGH * p.w) / p.h) * k)
    kit = { painter: canvasPainter(new OffscreenCanvas(wide, Math.round((wide * p.h) / p.w))), art: new ArtBox(p, getComputedStyle(document.body).fontFamily) }
    kits.set(size, kit)
  }
  const { painter, art } = kit
  drawScene(painter, art, p, sceneAt(p, t), (x) => shots[x.clip.source] ?? null)
  const g = to.getContext('2d')!
  g.clearRect(0, 0, to.width, to.height)
  g.imageSmoothingQuality = 'high'
  const { width: w, height: h } = painter.canvas
  const [sx, sy, sw] = crop ? [crop.x * w, crop.y * h, crop.w * w] : [0, 0, w]
  const sh = (sw * h) / w
  // 세로로 긴 영상도 찌그러지지 않게 가득 채운다
  const by = Math.max(to.width / sw, to.height / sh)
  const [cw, ch] = [to.width / by, to.height / by]
  g.drawImage(painter.canvas, sx + (sw - cw) / 2, sy + (sh - ch) / 2, cw, ch, 0, 0, to.width, to.height)
}
/** 판을 닫으면 놓는다 */
export function dropSamples(): void {
  for (const { painter } of kits.values()) painter.close()
  kits.clear()
}
