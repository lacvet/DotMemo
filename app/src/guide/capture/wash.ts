/** 녹화한 화면을 어디서나 열리게 고친다: 그림은 안에 담고, 글꼴은 이름으로 바꾸고, 실제 경로를 지운다 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Recorded } from '../format'
import { FAMILY, fontRef } from './fonts'
import { DRAWN } from './tape'

/** 값이 CSS인 자리(rrweb의 이름) */
const CSS_KEYS = new Set(['_cssText', 'rule', 'replace', 'replaceSync'])
/** 녹화한 영상의 주소. 영상은 담지 않고 보이던 장면만 그림으로 담는다(tape.ts) */
const FILM = /^snotion-file:\/\/media\//
/** 첨부한 그림과 앱에 든 그림(아이콘) */
export const PICTURE = /(?:snotion-file:(?!\/\/media\/)|file:(?=[^\s"'\\)]*\.(?:png|svg|webp|jpg)))\/\/[^\s"'\\)]+/g

/** 재생할 때는 초점이 없으므로, 초점의 모습은 녹화할 때 붙인 표시(stage.ts)로 그린다 */
export function css(text: string): string {
  return text
    .replace(/@font-face\s*\{[^}]*\}/g, (face) => {
      const ref = fontRef(face)
      return ref ? face.replace(/src:[^;}]*/, `src: url("${ref}") format("woff2")`) : ''
    })
    .replaceAll(FAMILY.from, FAMILY.to)
    .replace(/(^|[\s>+~,(}])(canvas|video)(?=[\s{,.:>[)])/g, '$1:is($2,img[data-guide-$2])')
    .replaceAll(':focus-visible', '[data-guide-focus="visible"]')
    .replaceAll(':focus-within', ':is([data-guide-focus],:has([data-guide-focus]))')
    .replace(/:focus(?![-\w])/g, '[data-guide-focus]')
}

interface Element { tagName: string; attributes: Record<string, unknown> }
const isSheet = (v: object): v is Element => 'tagName' in v && v.tagName === 'link' && /^file:.*\.css$/.test(String((v as Element).attributes['href']))
/** 앱의 CSS 파일을 안에 담는다. rrweb는 _cssText가 있는 link를 style로 되살린다 */
function inline(link: Element): Element {
  const { href, rel: _rel, ...rest } = link.attributes
  return { ...link, attributes: { ...rest, _cssText: readFileSync(fileURLToPath(String(href)), 'utf8') } }
}

/** 캔버스와 영상은 그린 그림을 보이는 그림 요소로 바꾼다(tape.ts) */
const isDrawn = (v: object): v is Element => 'tagName' in v && (v.tagName === 'canvas' || v.tagName === 'video')
/** 틀고 멈춘 상태는 그림에 없는 일이라 남겨 두면 되살리기가 멈춘다 */
const still = (e: Element): Element => {
  const own = Object.entries(e.attributes).filter(([k]) => !k.startsWith('rr_media'))
  return { ...e, tagName: 'img', attributes: { ...Object.fromEntries(own), alt: '', [`data-guide-${e.tagName}`]: '' } }
}
const formOf = (v: object): object => (isSheet(v) ? inline(v) : isDrawn(v) ? still(v) : v)
const isFilm = (v: unknown): boolean => typeof v === 'string' && FILM.test(v)

/** blob 주소는 그 창에서만 읽힌다. 담아 둔 그림(tape.ts의 held)이 이어서 src가 된다 */
const isBlob = (x: unknown): boolean => typeof x === 'string' && x.startsWith('blob:')
function map(v: unknown, change: (s: string, key: string) => string, key = ''): unknown {
  if (typeof v === 'string') return change(v, key)
  if (Array.isArray(v)) return v.map((x) => map(x, change, key))
  if (v && typeof v === 'object') {
    const kept = Object.entries(formOf(v)).filter(([k, x]) => !(k === 'src' && (isFilm(x) || isBlob(x))))
    return Object.fromEntries(kept.map(([k, x]) => [k === DRAWN ? 'src' : k, map(x, change, k)]))
  }
  return v
}

/** picture: 앱 안의 그림 주소를 data URL로 바꾼다 */
export async function wash(events: readonly Recorded[], picture: (url: string) => Promise<string>): Promise<Recorded[]> {
  const urls = [...new Set(JSON.stringify(events).match(PICTURE) ?? [])]
  const pictures = new Map(await Promise.all(urls.map(async (u) => [u, await picture(u)] as const)))
  return map(events, (s, key) => {
    if (CSS_KEYS.has(key)) return css(s)
    if (key === 'style') return s.replaceAll(FAMILY.from, FAMILY.to)
    // 앱을 켠 폴더의 경로
    if (key === 'href' && s.startsWith('file:')) return 'about:blank'
    return s.replace(PICTURE, (u) => pictures.get(u)!)
  }) as Recorded[]
}
