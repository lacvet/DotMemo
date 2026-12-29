/** 그래픽 카드로 그리는 합성기. 모두 텍스처에 그린 뒤 캔버스로 옮긴다. 텍스처의 첫 줄이 화면의 맨 위다 */
import type { Rect } from '../scene'
import { BLUR, FILL, FINISH, MOSAIC, PICTURE, SHADOW, SPOT, turning, VERTEX } from './glsl'
import type { Painter, Picture } from './painter'
import { GLOW, type Shade } from './shade'
import { TURNS } from './turns'
import { tr } from '../../../../../../../shared/i18n'

interface Program {
  bind(at: Rect | null, flip?: boolean): void
  set(name: string, ...v: number[]): void
}
interface Sheet {
  tex: WebGLTexture
  buffer: WebGLFramebuffer
  w: number
  h: number
}
const colorOf = (hex: string): number[] => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255)

/** 그래픽 카드가 없거나 소프트웨어로 흉내 내면 null */
export function webglPainter(canvas: OffscreenCanvas): Painter | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  if (!gl) return null
  const programs = new Map<string, Program>()
  const choose = gl.useProgram.bind(gl)
  const shader = (type: number, source: string): WebGLShader => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? tr('셰이더'))
    return s
  }
  const program = (source: string): Program => {
    const old = programs.get(source)
    if (old) return old
    const p = gl.createProgram()!
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, source))
    gl.linkProgram(p)
    const places = new Map<string, WebGLUniformLocation | null>()
    const place = (name: string): WebGLUniformLocation | null => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(p, name))
      return places.get(name)!
    }
    const made: Program = {
      bind(at, flip = false) {
        choose(p)
        const [w, h] = [canvas.width, canvas.height]
        gl.uniform4f(place('at'), ...((at ? [at.x / w, at.y / h, at.w / w, at.h / h] : [0, 0, 1, 1]) as [number, number, number, number]))
        gl.uniform1f(place('flip'), flip ? -1 : 1)
      },
      set(name, ...v) {
        const at = place(name)
        if (v.length === 1) gl.uniform1f(at, v[0]!)
        else if (v.length === 2) gl.uniform2f(at, v[0]!, v[1]!)
        else if (v.length === 3) gl.uniform3f(at, v[0]!, v[1]!, v[2]!)
        else gl.uniform4f(at, v[0]!, v[1]!, v[2]!, v[3]!)
      }
    }
    programs.set(source, made)
    return made
  }
  const texture = (small: number): WebGLTexture => {
    const t = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, small], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  const sheets: (Sheet | null)[] = [null, null, null]
  /** 캔버스의 크기가 바뀌면 다시 만든다 */
  const sheet = (i: number): Sheet => {
    const [w, h] = [canvas.width, canvas.height]
    const old = sheets[i]
    if (old && old.w === w && old.h === h) return old
    const tex = old?.tex ?? texture(gl.LINEAR)
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    const buffer = old?.buffer ?? gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    sheets[i] = { tex, buffer, w, h }
    return sheets[i]!
  }
  const live = texture(gl.LINEAR)
  const mips = texture(gl.LINEAR_MIPMAP_LINEAR)
  /** 바뀌지 않는 그림은 한 번만 올린다 */
  const stills = new Map<object, WebGLTexture>()
  let on: Sheet
  const quad = (): void => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  const upload = (p: Pick<Picture, 'image' | 'still'>): void => {
    const old = p.still ? stills.get(p.image) : live
    if (old) gl.bindTexture(gl.TEXTURE_2D, old)
    if (old && p.still) return
    if (!old) {
      stills.set(p.image, texture(gl.LINEAR))
      if (stills.size > 40) {
        const [k, t] = stills.entries().next().value!
        gl.deleteTexture(t)
        stills.delete(k)
      }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.image as TexImageSource)
  }
  const place = (p: Pick<Picture, 'image' | 'still'>, at: Rect, c: Shade | null, alpha: number, round = 0): void => {
    upload(p)
    const g = program(PICTURE)
    g.bind(at)
    g.set('alpha', alpha)
    g.set('shaded', c ? 1 : 0)
    if (c) {
      g.set('look', c.light, c.contrast, c.color)
      g.set('tone', c.gray, c.sepia)
      g.set('warm', ...c.warm)
    }
    g.set('radius', round)
    if (round) g.set('size', at.w, at.h)
    quad()
  }
  /** 지금까지 그린 것에서 이 자리를 떼어 단계마다 절반으로 줄여 둔다 */
  const lift = (r: Rect): void => {
    gl.bindTexture(gl.TEXTURE_2D, mips)
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, r.x, r.y, r.w, r.h, 0)
    gl.generateMipmap(gl.TEXTURE_2D)
  }
  /** 묶어 둔 버퍼의 이 자리를 흐린다. 줄여 둔 그림을 읽어 넓게 흐려도 거칠지 않다 */
  const blur = (r: Rect, sigma: number): void => {
    lift(r)
    const g = program(BLUR)
    g.bind(r)
    g.set('sigma', sigma)
    g.set('size', r.w, r.h)
    quad()
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  return {
    name: 'webgl2', canvas,
    load: () => Promise.resolve(),
    into(layer) {
      on = sheet(layer === null ? 2 : layer)
      gl.bindFramebuffer(gl.FRAMEBUFFER, on.buffer)
      gl.viewport(0, 0, on.w, on.h)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
    },
    picture: place,
    fill(at, color, alpha = 1) {
      const g = program(FILL)
      g.bind(at)
      g.set('color', ...colorOf(color), alpha)
      quad()
    },
    blur,
    mosaic(r, cell) {
      lift(r)
      const g = program(MOSAIC)
      g.bind(r)
      g.set('cells', Math.max(1, Math.round(r.w / cell)), Math.max(1, Math.round(r.h / cell)))
      g.set('lod', Math.max(0, Math.log2(cell)))
      quad()
    },
    shadow(at, round, sigma, alpha) {
      const far = sigma * 3
      const g = program(SHADOW)
      g.bind({ x: at.x - far, y: at.y - far, w: at.w + far * 2, h: at.h + far * 2 })
      g.set('size', at.w, at.h)
      g.set('radius', round)
      g.set('sigma', sigma)
      g.set('alpha', alpha)
      quad()
    },
    finish(f) {
      const [w, h] = [canvas.width, canvas.height]
      const small = GLOW * (Math.min(w, h) / 1080)
      lift({ x: 0, y: 0, w, h })
      const g = program(FINISH)
      g.bind(null)
      g.set('size', w, h)
      g.set('move', f.x / w, f.y / h)
      g.set('zoom', f.zoom)
      g.set('split', f.split / w)
      g.set('sharp', f.sharp)
      g.set('glow', f.glow)
      g.set('sigma', small)
      g.set('dim', f.edge)
      quad()
    },
    spot(at, radius, alpha) {
      const g = program(SPOT)
      g.bind(null)
      g.set('box', at.x, at.y, at.w, at.h)
      g.set('size', canvas.width, canvas.height)
      g.set('radius', radius)
      g.set('alpha', alpha)
      quad()
    },
    art: (a, x, y, alpha, grow = 1) =>
      place({ image: a, still: true }, { x: x + (a.width * (1 - grow)) / 2, y: y + (a.height * (1 - grow)) / 2, w: a.width * grow, h: a.height * grow }, null, alpha),
    turn(kind, k) {
      const [a, b] = [sheet(0), sheet(1)]
      const sigma = (TURNS[kind].haze?.(k) ?? 0) * canvas.height
      if (sigma > 0.3) for (const s of [a, b]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, s.buffer)
        blur({ x: 0, y: 0, w: s.w, h: s.h }, sigma)
      }
      const g = program(turning(TURNS[kind].glsl))
      gl.bindFramebuffer(gl.FRAMEBUFFER, on.buffer)
      g.bind(null)
      const p = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram
      gl.uniform1i(gl.getUniformLocation(p, 'a'), 0)
      gl.uniform1i(gl.getUniformLocation(p, 'b'), 1)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, b.tex)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, a.tex)
      g.set('k', k)
      g.set('ratio', canvas.width / canvas.height)
      quad()
    },
    show() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.bindTexture(gl.TEXTURE_2D, on.tex)
      const g = program(PICTURE)
      g.bind(null, true)
      g.set('alpha', 1)
      g.set('shaded', 0)
      g.set('radius', 0)
      quad()
    },
    close() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
