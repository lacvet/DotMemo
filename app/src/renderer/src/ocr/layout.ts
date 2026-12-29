/** 그림을 나누고, 조각을 줄로 놓고, 모델의 답을 글로 바꾸는 셈. 화면 요소를 쓰지 않아 단위 시험이 그대로 부른다 */

/** 4절 '그림을 읽는 방법'의 값. 바꾸면 실험 폴더의 run.sh로 다시 잰다 */
export const CFG = { width: 2560, area: 1e6, over: 96, squeeze: 0.8, min: 0.8, pad: 16, lineHeight: 48, lineMin: 16, lineMax: 3200 }

/** 넓은 그림만 줄인다 */
export function fitSize(width: number, height: number): { w: number; h: number } {
  const k = Math.min(1, CFG.width / width)
  return { w: Math.max(1, Math.round(width * k)), h: Math.max(1, Math.round(height * k)) }
}

export interface Band {
  y: number
  h: number
  /** 줄의 가운데가 [from, to)에 있으면 이 띠의 것이다. 겹친 곳의 줄은 한 번만 센다 */
  from: number
  to: number
}
/** 높이가 큰 그림은 가로 띠로 나눈다. 띠는 조금씩 겹친다 */
export function bands(w: number, h: number): Band[] {
  const band = Math.min(1024, Math.max(384, Math.round(CFG.area / w)))
  if (h <= band * 1.25) return [{ y: 0, h, from: -Infinity, to: Infinity }]
  const out: Band[] = []
  for (let y = 0; ; y += band - CFG.over) {
    const last = y + band >= h
    out.push({ y, h: Math.min(band, h - y), from: y ? y + CFG.over / 2 : -Infinity, to: last ? Infinity : y + band - CFG.over / 2 })
    if (last) return out
  }
}

/** 줄 찾기 모델은 크기를 32의 배수로 찌그러뜨린다. 여백을 더해 미리 배수에 맞춘다(16에서 47까지) */
export const padded = (n: number): number => Math.ceil((n + 2 * CFG.pad) / 32) * 32

/** 네 점은 왼쪽 위, 오른쪽 위, 오른쪽 아래, 왼쪽 아래다 */
export type Quad = [number, number][]
const middle = (box: Quad): number => (box[0]![1] + box[2]![1]) / 2
const tall = (box: Quad): number => box[3]![1] - box[0]![1]

/** 높이의 가운데가 겹치는 조각을 한 행으로 보고 왼쪽부터 놓는다 */
export function rows<T extends { box: Quad }>(list: readonly T[]): (T & { first: boolean })[] {
  const out: { mid: number; tall: number; list: T[] }[] = []
  for (const f of [...list].sort((a, z) => middle(a.box) - middle(z.box))) {
    const row = out.at(-1)
    if (row && Math.abs(middle(f.box) - row.mid) < Math.min(tall(f.box), row.tall) / 2) row.list.push(f)
    else out.push({ mid: middle(f.box), tall: tall(f.box), list: [f] })
  }
  return out.flatMap((row) => row.list.sort((a, z) => a.box[0]![0] - z.box[0]![0]).map((f, i) => ({ ...f, first: i === 0 })))
}

/** 줄 하나를 모델에 넣는 크기. 세로로 긴 조각은 눕힌다 */
export function lineSize(width: number, height: number): { w: number; turned: boolean } {
  const turned = width < height
  const [along, across] = turned ? [height, width] : [width, height]
  return { w: Math.min(CFG.lineMax, Math.max(CFG.lineMin, Math.round(((CFG.lineHeight * along) / across) * CFG.squeeze))), turned }
}

/** RGBA를 모델이 받는 BGR 평면으로. 값은 -1에서 1 */
export function planes(px: Uint8ClampedArray, n: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    out[i] = px[i * 4 + 2]! / 127.5 - 1
    out[n + i] = px[i * 4 + 1]! / 127.5 - 1
    out[2 * n + i] = px[i * 4]! / 127.5 - 1
  }
  return out
}

/** 모델이 낸 [steps, size]의 확률을 글로. keys의 마지막은 빈칸이고, 0번은 '없음'이다. mean은 글자들의 확신의 평균 */
export function decode(d: Float32Array | ArrayLike<number>, steps: number, size: number, keys: readonly string[]): { text: string; mean: number } {
  const space = keys.length
  let text = ''
  let sum = 0
  let n = 0
  let last = 0
  for (let a = 0; a < steps; a++) {
    const q = a * size
    let best = 0
    for (let b = 1; b < size; b++) if (d[q + b]! > d[q + best]!) best = b
    if (best && best !== last) {
      text += keys[best - 1] ?? ''
      sum += d[q + best]!
      n++
    } else if (!best && d[q + space]! > 1e-3 && !text.endsWith(' ') && isSecond(d, q, size, space)) {
      // 모델이 빈칸을 자주 놓친다. '없음' 다음으로 빈칸이 그럴듯하면 넣는다
      text += ' '
    }
    last = best
  }
  return { text: text.replace(/\s+/g, ' ').trim(), mean: n ? sum / n : 0 }
}
/** '없음'을 빼고 이 자리에서 가장 그럴듯한 것이 space다 */
function isSecond(d: ArrayLike<number>, q: number, size: number, space: number): boolean {
  for (let b = 1; b < size; b++) if (b !== space && d[q + b]! > d[q + space]!) return false
  return true
}

/** 확신이 낮거나 글자와 숫자가 둘보다 적은 조각은 버린다. 무늬를 글자로 읽은 것이다 */
export const readable = (line: { text: string; mean: number }): boolean => line.mean >= CFG.min && (line.text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2

export interface Read { text: string; mean: number }
const EASTERN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u
/** 한자나 가나가 있다 */
export const eastern = (text: string): boolean => EASTERN.test(text)
/** 글자가 차지할 폭을 줄 높이로 센 어림 */
function widthOf(text: string): number {
  let n = 0
  for (const c of text) n += /[\p{Script=Hangul}，。、：（）]/u.test(c) || eastern(c) ? 0.92 : c === ' ' ? 0.28 : /[A-Z0-9%@—–]/.test(c) ? 0.6 : /[il.,:;'|!·()[\]-]/.test(c) ? 0.3 : 0.52
  return n
}
/**
 * 한국어 모델이 제대로 읽지 못한 줄. 확신이 낮거나, 줄의 길이에 견주어 글자가 너무 적다.
 * 이 모델은 모르는 한자와 가나를 말없이 빼고 숫자만 자신 있게 읽는다('仓库A'를 'A'로).
 * 한국어와 영어 줄의 채움은 가장 작은 것이 0.79였고, 빼먹은 줄은 거의 0.6 아래였다
 */
export const doubtful = (read: Read, w: number, h: number): boolean =>
  read.mean < 0.9 || widthOf(read.text) < (0.6 * Math.max(w, h)) / Math.max(1, Math.min(w, h))

/** 줄인 그림의 네 점을 [x, y, 폭, 높이] 천분율로 */
export function permille(box: Quad, w: number, h: number): number[] {
  const at = (v: number, size: number): number => Math.min(1000, Math.max(0, Math.round((v / size) * 1000)))
  const xs = box.map((p) => p[0])
  const ys = box.map((p) => p[1])
  const x = at(Math.min(...xs), w)
  const y = at(Math.min(...ys), h)
  return [x, y, at(Math.max(...xs), w) - x, at(Math.max(...ys), h) - y]
}
