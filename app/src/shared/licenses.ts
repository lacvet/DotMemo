/** 앱에 든 오픈소스 하나. 빌드(build/licenses)가 모으고 '오픈소스 라이선스' 화면이 보인다 */
import { type Msg, original, tr, trLater } from './i18n'
export interface LicenseItem {
  name: string
  version: string
  /** SPDX 이름. 여럿이면 쉼표로 잇는다 */
  license: string
  text: string
  /** 다른 꾸러미나 파일 안에 들어 있으면 그 이름 */
  inside?: string
  /** 전문이 커서 따로 여는 파일 */
  file?: 'chromium'
}
export interface LicensesApi {
  list(): Promise<LicenseItem[]>
  /** 전문을 글 파일 하나로 저장한다. 취소하면 null */
  save(): Promise<string | null>
  openChromium(): Promise<void>
}
/** app/CLAUDE.md 3절에서 앱에 묶어도 된다고 정한 것과 0BSD(고지도 요구하지 않는다). 다른 것이 딸려 들어오면 빌드가 멈춘다 */
export const ALLOWED = ['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MPL-2.0', 'OFL-1.1', '0BSD']

/** 빌드가 한국어로 적은 이름. 보일 때 화면의 언어로 옮긴다 */
const NAMED = new Map<string, Msg>([
  trLater('동영상 편집'), trLater('그림 편집'), trLater('움직이는 설명서'), trLater('그림 속 글자 읽기'), trLater('회의 녹음 받아쓰기'), trLater('PP-OCR 모델 (PaddleOCR)'), trLater('rrweb에 함께 든 것'), trLater('IBM Plex Sans KR (쓰인 글자만 담고 이름을 바꿈)'),
  trLater('KaTeX 글꼴'), trLater('주아 (Jua) 글꼴'), trLater('검은고딕 (Black Han Sans) 글꼴'), trLater('감자꽃 (Gamja Flower) 글꼴'), trLater('고운바탕 (Gowun Batang) 글꼴')
].map((m) => [original(m), m]))
const shown = (name: string): string => { const m = NAMED.get(name); return m ? tr(m) : name }
export const namedLicenses = (items: readonly LicenseItem[]): LicenseItem[] => items.map((x) => ({ ...x, name: shown(x.name), ...(x.inside && { inside: shown(x.inside) }) }))

/** 이름과 버전이 같으면 하나로 하고 이름 순서로 늘어놓는다 */
export function tidyLicenses(items: readonly LicenseItem[]): LicenseItem[] {
  const byKey = new Map<string, LicenseItem>()
  for (const x of items) {
    const key = `${x.name}@${x.version}@${x.inside ?? ''}`
    if (!byKey.get(key)?.text) byKey.set(key, x)
  }
  return [...byKey.values()].sort(
    (a, b) =>
      a.name.replace(/^@/, '').localeCompare(b.name.replace(/^@/, ''), 'en', {
        sensitivity: 'base'
      }) || a.version.localeCompare(b.version)
  )
}
export function countLicenses(items: readonly LicenseItem[]): [license: string, count: number][] {
  const n = new Map<string, number>()
  for (const x of items) n.set(x.license, (n.get(x.license) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
}
/** 회사에 낼 수 있는 글 파일 */
export function licensesText(items: readonly LicenseItem[], version: string): string {
  const line = '='.repeat(72)
  return [
    tr('DotMemo {version}에 든 오픈소스 ({n}개)', { version, n: items.length }),
    countLicenses(items)
      .map(([l, n]) => `${l} ${n}`)
      .join(', '),
    '',
    ...items.map((x) =>
      [line, `${x.name}${x.version && ` ${x.version}`}  [${x.license}]${x.inside ? tr('  {inside}에 들어 있음', { inside: x.inside }) : ''}`, line, '', x.text.trim(), ''].join('\n')
    )
  ].join('\n')
}
