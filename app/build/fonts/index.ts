/**
 * 화면 글꼴의 압축(woff2)을 빌드할 때 풀어 넣는다.
 * 브라우저는 글꼴을 화면이 도는 스레드에서 푼다. 글꼴 넷을 푸는 데 M1 Max에서 78ms가 걸려 켤 때마다 첫 화면이 그만큼 늦었다.
 * 풀어 두면 18ms다. 글꼴의 모양과 이름은 그대로다. 저장소에는 압축한 것을 두고, 개발 서버도 그것을 쓴다.
 */
import fontverter from 'fontverter'
import type { Plugin } from 'vite'

/** 켤 때마다 읽는 글꼴. KaTeX처럼 쓸 때만 읽는 것은 압축한 채로 둔다 */
const APP_FONT = /IBMPlexSansKR-[^/]*\.woff2$/

/** 스타일시트에서 글꼴 파일의 이름과 형식을 바꾼다. 가리키는 곳이 없으면 null */
export function pointTo(css: string, from: string, to: string): string | null {
  const name = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const src = new RegExp(`(url\\(["']?[^"')]*)${name}(["']?\\))\\s*format\\((["']?)woff2\\3\\)`, 'g')
  const out = css.replace(src, (_, before: string, after: string) => `${before}${to}${after} format("truetype")`)
  return out === css ? null : out
}

/** 작업자는 화면의 글꼴을 쓰지 못해 코드에서 주소로 따로 읽는다. 그 주소도 푼 파일을 가리키게 한다. 가리키는 곳이 없으면 null */
export const renameIn = (code: string, from: string, to: string): string | null => (code.includes(from) ? code.replaceAll(from, to) : null)

const text = (source: string | Uint8Array): string => (typeof source === 'string' ? source : Buffer.from(source).toString('utf8'))
export function openFonts(): Plugin {
  return {
    name: 'snotion-open-fonts',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const fonts = Object.keys(bundle).filter((f) => APP_FONT.test(f))
      if (!fonts.length) this.error('화면 글꼴을 찾지 못했습니다.')
      for (const file of fonts) {
        const packed = bundle[file]!
        if (packed.type !== 'asset') continue
        const to = file.replace(/woff2$/, 'ttf')
        const [from, into] = [file.split('/').at(-1)!, to.split('/').at(-1)!]
        let used = 0
        for (const x of Object.values(bundle)) {
          if (x.type === 'chunk') x.code = renameIn(x.code, from, into) ?? x.code
          else if (/\.m?js$/.test(x.fileName)) x.source = renameIn(text(x.source), from, into) ?? x.source
          else if (x.fileName.endsWith('.css')) {
            const next = pointTo(text(x.source), from, into)
            if (next === null) continue
            x.source = next
            used++
          }
        }
        // 이름만 바뀌고 가리키는 곳이 남으면 화면이 글꼴 없이 뜬다
        if (!used) this.error(`${file}을 쓰는 스타일시트를 찾지 못했습니다.`)
        this.emitFile({ type: 'asset', fileName: to, source: await fontverter.convert(Buffer.from(packed.source as Uint8Array), 'sfnt') })
        delete bundle[file]
      }
    }
  }
}
