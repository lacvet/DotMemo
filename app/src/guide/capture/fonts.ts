/** 설명서에 쓰인 글자만 담은 글꼴. 회사 PC에 이 글꼴이 없어도 앱과 같은 글자로 보인다 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import fontverter from 'fontverter'
import subsetFont from 'subset-font'
import { APP } from './places'

/** 글꼴의 라이선스(OFL)는 글자를 덜어 낸 글꼴에 원래 이름을 쓰지 못하게 한다. 길이가 같아야 파일 안의 이름도 바꿀 수 있다 */
export const FAMILY = { from: 'IBM Plex Sans KR', to: 'SNotion Guide KR' } as const
const FILE_NAME = { from: 'IBMPlexSansKR', to: 'SNotionHelpKR' } as const
const WEIGHTS = ['Regular', 'Medium', 'SemiBold', 'Bold'] as const

/** 앱의 @font-face를 설명서의 글꼴 이름으로. 앱의 글꼴이 아니면 null */
export function fontRef(face: string): string | null {
  const weight = new RegExp(`${FILE_NAME.from}-(\\w+)`).exec(face)?.[1]
  return weight ? `guide-font:${weight}` : null
}

/** 같은 길이의 이름으로 바꾼다. 저작권 표시는 그대로 둔다 */
function rename(font: Buffer): Buffer {
  const out = Buffer.from(font)
  for (const { from, to } of [FAMILY, FILE_NAME])
    for (const encode of [(s: string) => Buffer.from(s, 'latin1'), (s: string) => Buffer.from(s, 'utf16le').swap16()]) {
      const [a, b] = [encode(from), encode(to)]
      for (let i = out.indexOf(a); i >= 0; i = out.indexOf(a, i + b.length)) b.copy(out, i)
    }
  return out
}

/** 굵기마다 woff2(base64) */
export async function fontsFor(text: string): Promise<Record<string, string>> {
  const letters = [...new Set(text)].filter((c) => c >= ' ').sort().join('')
  const made = await Promise.all(WEIGHTS.map(async (w) => {
    const all = readFileSync(join(APP, 'src/renderer/src/assets/fonts', `${FILE_NAME.from}-${w}.woff2`))
    const small = await subsetFont(all, letters, { targetFormat: 'sfnt' })
    return [w, (await fontverter.convert(rename(small), 'woff2')).toString('base64')] as const
  }))
  return Object.fromEntries(made)
}
