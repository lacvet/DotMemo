/** 파일 안에 담긴 자료를 꺼낸다. 화면은 장을 열 때 푼다 */
import type { Edition, Reel } from '../format'
import { BLOCK, unshelve } from '../shelf'

export interface License { name: string; text: string }

const block = (id: string): string => document.getElementById(id)!.textContent
const read = <T,>(id: string): T => JSON.parse(block(id)) as T
const bytes = (base64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
const text = (base64: string): Promise<string> =>
  new Response(new Blob([bytes(base64)]).stream().pipeThrough(new DecompressionStream('gzip'))).text()

export const edition = (): Edition => read<Edition>(BLOCK.edition)
export const licenses = (): License[] => read<License[]>(BLOCK.licenses)

const fonts = read<Record<string, string>>(BLOCK.fonts)
const WEIGHTS: Readonly<Record<string, string>> = { Regular: '400', Medium: '500', SemiBold: '600', Bold: '700' }
/** 재생기의 글도 앱과 같은 글꼴로 쓴다 */
export function loadFonts(family: string): void {
  for (const [weight, data] of Object.entries(fonts)) document.fonts.add(new FontFace(family, bytes(data), { weight: WEIGHTS[weight]! }))
}

let shared: Promise<string[]> | undefined
const ready = new Map<string, Promise<Reel>>()
export function reel(id: string): Promise<Reel> {
  // 앱의 CSS에는 글꼴의 이름만 적혀 있다(capture/wash.ts)
  shared ??= text(block(BLOCK.shared)).then((s) => (JSON.parse(s) as string[]).map((x) =>
    x.replace(/guide-font:(\w+)/g, (_, w: string) => `data:font/woff2;base64,${fonts[w]!}`)))
  let r = ready.get(id)
  if (!r) {
    r = Promise.all([text(block(BLOCK.reel(id))), shared]).then(([a, b]) => unshelve(a, b))
    ready.set(id, r)
  }
  return r
}
