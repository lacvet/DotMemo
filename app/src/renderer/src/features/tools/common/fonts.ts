/** 그림의 글 레이어와 영상의 글에 쓰는 글꼴. 작업자는 화면이 읽은 글꼴을 모르므로 앱에 든 파일을 따로 읽는다 */
import bold from '../../../assets/fonts/IBMPlexSansKR-Bold.woff2?url'
import semibold from '../../../assets/fonts/IBMPlexSansKR-SemiBold.woff2?url'

/** lib/app-font.ts의 이름과 같다. 그 파일은 화면에서만 돈다 */
const NAME = 'IBM Plex Sans KR'
let loaded: Promise<void> | null = null

/** 주석이 쓰는 굵기만 읽는다. 읽지 못하면 컴퓨터에 있는 글꼴로 쓴다 */
export function loadFonts(family: string): Promise<void> {
  if (!family.includes(NAME)) return Promise.resolve()
  loaded ??= Promise.all([[semibold, '600'], [bold, '700']].map(async ([url, weight]) => {
    const face = new FontFace(NAME, `url("${new URL(url!, import.meta.url).href}")`, { weight: weight! })
    ;(self as unknown as { fonts: FontFaceSet }).fonts.add(await face.load())
  })).then(() => {}, (e: unknown) => console.warn('글 레이어의 글꼴을 읽지 못했습니다', e))
  return loaded
}
