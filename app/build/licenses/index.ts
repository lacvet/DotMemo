/**
 * 빌드할 때 오픈소스의 이름과 라이선스 전문을 모은다.
 * Vite가 묶은 꾸러미를 licenses.json에 적고, Vite가 보지 못하는 것은 여기서 함께 넣는다.
 * 전문이 없거나 허락하지 않은 라이선스가 있으면 빌드를 멈춘다.
 */
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { GUIDE_LICENSES } from '../../src/guide/licenses/list'
import { ALLOWED, type LicenseItem } from '../../src/shared/licenses'

export const FILE = 'licenses.json'
// 빌드 설정은 묶여서 다른 자리에서 돌므로 파일 위치 대신 실행한 폴더를 쓴다
const APP = resolve('.')
/** 코드를 옮겨 쓴 것의 전문은 옮긴 코드 옆에 둔다 */
const PAINT = 'src/renderer/src/features/tools/paint/vendor'
const read = (file: string): string => readFileSync(join(APP, file), 'utf8').trim()

/** Vite가 적는 모양 */
export interface ViteLicense {
  name: string
  version: string
  identifier?: string
  text?: string
}

/** pnpm은 꾸러미가 기대는 것을 맨 위에 두지 않는다. 기대는 꾸러미에서 찾는다 */
function pkg(name: string, from?: string): { dir: string; version: string; license: string } {
  const find = (n: string, base: string): string => {
    const dir = createRequire(base).resolve.paths(n)!.map((p) => join(p, n)).find((d) => existsSync(join(d, 'package.json')))
    if (dir) return dir
    throw new Error(`${n} 꾸러미를 찾지 못했습니다.`)
  }
  const top = join(APP, 'package.json')
  // 이어진 폴더(symlink)의 실제 자리에서 찾아야 그 꾸러미가 쓰는 판이 나온다
  const dir = from ? find(name, createRequire(top).resolve(from)) : find(name, top)
  const j = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { version: string; license: string }
  return { dir, version: j.version, license: j.license }
}

const NOTICE: readonly (readonly [RegExp, string])[] = [
  [/BSD 3-Clause/i, 'BSD-3-Clause'],
  [/ISC License/i, 'ISC'],
  [/MIT License/i, 'MIT']
]
/** 'THIRD_PARTY_NOTICES'를 이름마다 나눈다. 이름 아래에 -가 같은 길이로 그어져 있다 */
export function splitNotices(text: string, inside: string): LicenseItem[] {
  const parts = text.split(/^(\S[^\n]*)\n(-{3,})$/m)
  const out: LicenseItem[] = []
  for (let i = 1; i < parts.length; i += 3) {
    const body = parts[i + 2]!.trim()
    const version = /release (\d[\w.]*\w)/.exec(body)?.[1] ?? ''
    out.push({ name: parts[i]!.trim(), version, license: NOTICE.find(([r]) => r.test(body))?.[1] ?? '', text: body, inside })
  }
  return out
}

/** '@@ 이름 | 버전 | 라이선스' 줄 아래에 그 전문이 있는 파일을 나눈다 */
export function splitMarked(text: string, inside: string): LicenseItem[] {
  const parts = text.split(/^@@ (.*) \| (.*) \| (.*)$/m)
  const out: LicenseItem[] = []
  for (let i = 1; i < parts.length; i += 4) out.push({ name: parts[i]!.trim(), version: parts[i + 1]!.trim(), license: parts[i + 2]!.trim(), text: parts[i + 3]!.trim(), inside })
  return out
}

/** 묶음을 만들 때 이미 합쳐져 있거나 꾸러미가 아니어서 Vite가 세지 못하는 것 */
export function extraLicenses(): LicenseItem[] {
  const part = (name: string, inside: string): LicenseItem => {
    const p = pkg(name, inside)
    return { name, version: p.version, license: p.license, text: readFileSync(join(p.dir, 'LICENSE'), 'utf8').trim(), inside }
  }
  return [
    ...splitNotices(read('node_modules/mermaid/THIRD_PARTY_NOTICES'), 'mermaid'),
    // pdfium.wasm에 함께 컴파일된 것. FreeType은 FTL로 쓴다
    { name: 'PDFium (pdfium.wasm)', version: 'chromium/8046', license: 'BSD-3-Clause', text: read('node_modules/@hyzyla/pdfium/THIRD_PARTY_NOTICES.md'), inside: '@hyzyla/pdfium' },
    part('fflate', 'docx'),
    part('nanoid', 'docx'),
    { name: 'events, stream-browserify', version: '', license: 'MIT', text: read('build/licenses/docx-parts.txt'), inside: 'docx' },
    { name: 'KaTeX 글꼴', version: '', license: 'OFL-1.1', text: read('build/licenses/KaTeX-fonts-OFL.txt'), inside: 'katex' },
    { name: 'IBM Plex Sans KR', version: '', license: 'OFL-1.1', text: read('src/renderer/public/licenses/IBM-Plex-Sans-KR-OFL.txt') },
    ...[['주아 (Jua)', 'Jua'], ['검은고딕 (Black Han Sans)', 'BlackHanSans'], ['감자꽃 (Gamja Flower)', 'GamjaFlower'], ['고운바탕 (Gowun Batang)', 'GowunBatang']]
      .map(([name, file]) => ({ name: `${name} 글꼴`, version: '', license: 'OFL-1.1', text: read(`build/licenses/${file}-OFL.txt`), inside: '동영상 편집' })),
    { name: 'gl-transitions', version: '3.9.0', license: 'MIT', text: read('build/licenses/gl-transitions.txt'), inside: '동영상 편집' },
    { name: 'PP-OCR 모델 (PaddleOCR)', version: '', license: 'Apache-2.0', text: read('build/licenses/paddle-ocr-models.txt'), inside: '그림 속 글자 읽기' },
    { name: 'miniPaint', version: '5.0.1', license: 'MIT', text: read(`${PAINT}/minipaint-license.txt`), inside: '그림 편집' },
    { name: 'Pinta', version: '', license: 'MIT', text: read(`${PAINT}/pinta-license.txt`), inside: '그림 편집' },
    ...splitMarked(read('build/licenses/speech-wasm.txt'), '회의 녹음 받아쓰기'),
    ...GUIDE_LICENSES.map(({ name, license, file }) => ({ name, version: '', license, text: read(file), inside: '움직이는 설명서' }))
  ]
}

/** 꾸러미에 전문이 없어 저장소에서 확인해 적은 것. format은 Readme.md에, onnxruntime은 package.json과 묶음의 머리말에 저작권자와 MIT라고 적혀 있다 */
const ONNX = { license: 'MIT', file: 'build/licenses/onnxruntime.txt' }
const FILL: Record<string, { license: string; file: string }> = {
  'format@0.2.2': { license: 'MIT', file: 'build/licenses/format.txt' }, 'onnxruntime-web@1.31.1': ONNX, 'onnxruntime-common@1.31.1': ONNX
}
export const fromVite = (list: readonly ViteLicense[]): LicenseItem[] =>
  list.map((x) => {
    const fill = FILL[`${x.name}@${x.version}`]
    return { name: x.name, version: x.version, license: x.identifier ?? fill?.license ?? '', text: x.text?.trim() || (fill ? read(fill.file) : '') }
  })
/** 고칠 것. 없으면 빈 목록 */
export function licenseProblems(items: readonly LicenseItem[]): string[] {
  return items.flatMap((x) => [
    ...(x.text ? [] : [`${x.name} ${x.version}: 라이선스 전문이 없습니다. build/licenses에 적으세요.`]),
    ...(ALLOWED.includes(x.license) ? [] : [`${x.name} ${x.version}: 허락하지 않은 라이선스입니다 (${x.license || '표시 없음'}).`])
  ])
}

/** Vite가 적은 목록을 앱이 읽는 모양으로 바꾸고 확인한다. extra: 손으로 적은 것도 함께 넣는다 */
export function licensePlugin({ extra = false } = {}): Plugin {
  return {
    name: 'snotion-licenses',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_o, bundle) {
        const file = bundle[FILE]
        if (file?.type !== 'asset') return this.error(`${FILE}이 없습니다. build.license를 켜세요.`)
        const items = [...fromVite(JSON.parse(String(file.source)) as ViteLicense[]), ...(extra ? extraLicenses() : [])]
        const problems = licenseProblems(items)
        if (problems.length) this.error(problems.join('\n'))
        file.source = JSON.stringify(items)
      }
    }
  }
}
