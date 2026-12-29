/**
 * 전환. 하나에 한 줄이고, 그래픽 카드로 그리는 법(GLSL)과 2D로 그리는 법을 함께 적는다. k는 0에서 1이다.
 * 앞뒤 장면은 가리기까지 마친 그림이라, 어떻게 옮기거나 늘여도 가린 것이 나오지 않는다.
 *
 * 뒤집기, 흐려지기, 격자, 접기, 빛 번짐, 물결은 gl-transitions 3.9.0(MIT)의 SimpleFlip과 Fold(nwoeanhinnogaehr), DefocusBlur(Sergey Kosarevsky),
 * SquaresWipe와 Ripple(gre), Overexposure(Ben Zhang)를 고쳐 썼다. 고지는 설정의 '라이선스'에 있다
 */
import type { TurnKind } from '../../project/model'
import { smooth } from '../scene'
import { haze, Scratch } from './haze'
import type { Pen } from './pad'
import { type Msg, trLater } from '../../../../../../../shared/i18n'

export interface Turn {
  name: Msg
  /** vec4 mixed(vec2 p): p는 왼쪽 위가 0,0이다. was(p)와 now(p)로 앞뒤 장면을 읽고 k와 ratio(가로/세로)를 쓴다 */
  glsl: string
  draw(g: Pen, k: number, was: OffscreenCanvas, now: OffscreenCanvas): void
  /** 섞기 전에 두 장면을 흐릴 너비. 화면의 높이에 견준 것이다 */
  haze?(k: number): number
  /** 그래픽 카드가 없으면 똑같이 그리지 못해 이것으로 그린다 */
  instead?: TurnKind
}
const HAZE = 0.03
const whole = (g: Pen, c: OffscreenCanvas): void => g.drawImage(c, 0, 0)
/** 이 자리를 어둡게 한다. light: 남길 밝기 */
const shade = (g: Pen, light: number, x: number, w: number, h: number): void => {
  g.fillStyle = `rgb(0 0 0 / ${1 - light})`
  g.fillRect(x, 0, w, h)
}
/** 가로로 놓을 격자의 칸 */
const COLUMNS = 16
const scratch = new Scratch()
export const TURNS: Record<TurnKind, Turn> = {
  fade: {
    name: trLater('서서히@@전환'),
    glsl: 'return mix(was(p), now(p), k);',
    draw(g, k, was, now) {
      whole(g, was)
      g.globalAlpha = k
      whole(g, now)
    }
  },
  black: {
    name: trLater('검은 화면'),
    glsl: 'return vec4((k < .5 ? was(p) : now(p)).rgb * abs(k * 2. - 1.), 1.);',
    draw(g, k, was, now) {
      whole(g, k < 0.5 ? was : now)
      g.fillStyle = `rgb(0 0 0 / ${1 - Math.abs(k * 2 - 1)})`
      g.fillRect(0, 0, was.width, was.height)
    }
  },
  push: {
    name: trLater('밀어내기'),
    glsl: 'float x = p.x + ease(k); return x < 1. ? was(vec2(x, p.y)) : now(vec2(x - 1., p.y));',
    draw(g, k, was, now) {
      const x = -was.width * smooth(k)
      g.drawImage(was, x, 0)
      g.drawImage(now, x + was.width, 0)
    }
  },
  wipe: {
    name: trLater('닦아내기'),
    glsl: 'return p.x < ease(k) ? now(p) : was(p);',
    draw(g, k, was, now) {
      whole(g, was)
      g.beginPath()
      g.rect(0, 0, was.width * smooth(k), was.height)
      g.clip()
      whole(g, now)
    }
  },
  circle: {
    name: trLater('원 열기'),
    glsl: 'vec2 d = (p - .5) * vec2(ratio, 1.); return length(d) < ease(k) * length(vec2(ratio, 1.)) * .51 ? now(p) : was(p);',
    draw(g, k, was, now) {
      whole(g, was)
      g.beginPath()
      g.arc(was.width / 2, was.height / 2, smooth(k) * Math.hypot(was.width, was.height) * 0.51, 0, 7)
      g.clip()
      whole(g, now)
    }
  },
  zoom: {
    name: trLater('다가가기'),
    glsl: 'vec2 q = (p - .5) / (1. + ease(k) * .6) + .5; return mix(was(q), now(p), ease(clamp((k - .3) / .7, 0., 1.)));',
    draw(g, k, was, now) {
      const s = 1 + smooth(k) * 0.6
      const [w, h] = [was.width * s, was.height * s]
      g.drawImage(was, (was.width - w) / 2, (was.height - h) / 2, w, h)
      g.globalAlpha = smooth((k - 0.3) / 0.7)
      whole(g, now)
    }
  },
  flip: {
    name: trLater('뒤집기'),
    glsl: `float e = ease(k), w = abs(1. - 2. * e), x = (p.x - .5) / max(w, .0001) + .5; if (abs(x - .5) > .5) return vec4(0, 0, 0, 1);
  return vec4((e < .5 ? was(vec2(x, p.y)) : now(vec2(x, p.y))).rgb * mix(.4, 1., w), 1);`,
    draw(g, k, was, now) {
      const e = smooth(k)
      const w = was.width * Math.abs(1 - 2 * e)
      const x = (was.width - w) / 2
      g.fillStyle = '#000'
      g.fillRect(0, 0, was.width, was.height)
      g.drawImage(e < 0.5 ? was : now, x, 0, w, was.height)
      shade(g, 0.4 + (0.6 * w) / was.width, x, w, was.height)
    }
  },
  soft: {
    name: trLater('흐려지기'),
    haze: (k) => Math.sin(Math.PI * k) * HAZE,
    glsl: 'return mix(was(p), now(p), ease(clamp((k - .25) * 2., 0., 1.)));',
    draw(g, k, was, now) {
      const sigma = Math.sin(Math.PI * k) * HAZE * was.height
      const m = smooth((k - 0.25) * 2)
      for (const [c, alpha] of [[was, 1], [now, m]] as const) {
        if (c === was ? m === 1 : !m) continue
        g.globalAlpha = alpha
        if (sigma < 0.3) whole(g, c)
        else haze(g, c, sigma, scratch)
      }
    }
  },
  grid: {
    name: trLater('격자'),
    glsl: `vec2 n = vec2(${COLUMNS}., floor(${COLUMNS}. / ratio + .5)), c = (floor(p * n) + .5) / n, q = abs(fract(p * n) - .5);
  float r = ease(clamp(k * 2.4 - (c.x + c.y) * .7, 0., 1.)); return max(q.x, q.y) < r * .5 ? now(p) : was(p);`,
    draw(g, k, was, now) {
      whole(g, was)
      const [nx, ny] = [COLUMNS, Math.floor((COLUMNS * was.height) / was.width + 0.5)]
      const [w, h] = [was.width / nx, was.height / ny]
      g.beginPath()
      for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
        const r = smooth(k * 2.4 - ((x + 0.5) / nx + (y + 0.5) / ny) * 0.7)
        if (r) g.rect((x + 0.5 - r / 2) * w, (y + 0.5 - r / 2) * h, w * r, h * r)
      }
      g.clip()
      whole(g, now)
    }
  },
  fold: {
    name: trLater('접기@@전환'),
    glsl: `float e = ease(k); return p.x < e ? vec4(now(vec2(p.x / max(e, .0001), p.y)).rgb * mix(.45, 1., e), 1)
  : vec4(was(vec2((p.x - e) / max(1. - e, .0001), p.y)).rgb * mix(1., .45, e), 1);`,
    draw(g, k, was, now) {
      const e = smooth(k)
      const [w, h] = [was.width * e, was.height]
      g.drawImage(now, 0, 0, w, h)
      shade(g, 0.45 + 0.55 * e, 0, w, h)
      g.drawImage(was, w, 0, was.width - w, h)
      shade(g, 1 - 0.55 * e, w, was.width - w, h)
    }
  },
  flash: {
    name: trLater('빛 번짐'),
    glsl: 'float s = sin(3.14159 * k) * .9; return vec4(min(was(p).rgb * (1. - k + s) + now(p).rgb * (k + s), 1.), 1);',
    draw(g, k, was, now) {
      const s = Math.sin(Math.PI * k) * 0.9
      g.fillStyle = '#000'
      g.fillRect(0, 0, was.width, was.height)
      g.globalCompositeOperation = 'lighter'
      // 한 번에 온전한 밝기까지만 더할 수 있어 나눠 더한다
      for (const [c, light] of [[was, 1 - k + s], [now, k + s]] as const) {
        for (let left = light; left > 0; left -= 1) {
          g.globalAlpha = Math.min(1, left)
          whole(g, c)
        }
      }
    }
  },
  ripple: {
    name: trLater('물결'),
    glsl: `vec2 d = (p - .5) * vec2(ratio, 1.); float far = length(d), s = sin(3.14159 * k);
  vec2 q = p + (far > 0. ? d / far : d) / vec2(ratio, 1.) * sin(far * 42. - k * 26.) * .022 * s; return mix(was(q), now(q), ease(clamp((k - .2) / .6, 0., 1.)));`,
    instead: 'fade',
    draw(g, k, was, now) {
      whole(g, was)
      g.globalAlpha = smooth((k - 0.2) / 0.6)
      whole(g, now)
    }
  }
}
/** 이 컴퓨터에서 다르게 그려지는 전환 */
export const differs = (kind: TurnKind, gpu: boolean): boolean => !gpu && !!TURNS[kind].instead
