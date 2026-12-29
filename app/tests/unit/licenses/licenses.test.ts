import { describe, expect, it } from 'vitest'
import { extraLicenses, fromVite, licenseProblems, splitNotices } from '../../../build/licenses'
import { allTexts } from '../../../build/texts'
import { setTexts } from '../../../src/shared/i18n'
import { countLicenses, licensesText, namedLicenses, tidyLicenses, type LicenseItem } from '../../../src/shared/licenses'

const item = (o: Partial<LicenseItem> = {}): LicenseItem => ({
  name: 'a',
  version: '1.0.0',
  license: 'MIT',
  text: '전문',
  ...o
})
describe('라이선스 모으기', () => {
  it('Vite가 세지 못하는 것도 모두 전문이 있고 허락한 라이선스다', () => {
    const list = extraLicenses()
    expect(licenseProblems(list)).toEqual([])
    const names = list.map((x) => x.name)
    for (const x of ['d3-sankey', 'venn.js', 'fmin', 'fflate', 'nanoid', 'KaTeX 글꼴', 'IBM Plex Sans KR', 'rrweb', 'tinykeys', 'miniPaint', 'Pinta', 'gl-transitions', '주아 (Jua) 글꼴']) expect(names).toContain(x)
  })
  it('전문이 없거나 허락하지 않은 것이 딸려 들어오면 알린다', () => {
    const bad = fromVite([
      { name: 'gpl', version: '1.0.0', identifier: 'GPL-3.0', text: 'x' },
      { name: 'none', version: '2.0.0' },
      { name: 'format', version: '0.2.2' },
      { name: 'ok', version: '1.0.0', identifier: '0BSD', text: 'x' }
    ])
    expect(licenseProblems(bad)).toEqual([
      expect.stringContaining('gpl 1.0.0: 허락하지 않은 라이선스입니다 (GPL-3.0)'),
      expect.stringContaining('none 2.0.0: 라이선스 전문이 없습니다'),
      expect.stringContaining('none 2.0.0: 허락하지 않은 라이선스입니다 (표시 없음)')
    ])
  })
  it('고지 묶음을 이름마다 나눈다', () => {
    const list = splitNotices('머리말\n====\n\nd3-a\n----\n\nrelease 1.2.3).\nISC License:\n글\n\nb.js\n----\nMIT License\n글2\n', 'mermaid')
    expect(list).toEqual([
      {
        name: 'd3-a',
        version: '1.2.3',
        license: 'ISC',
        inside: 'mermaid',
        text: 'release 1.2.3).\nISC License:\n글'
      },
      {
        name: 'b.js',
        version: '',
        license: 'MIT',
        inside: 'mermaid',
        text: 'MIT License\n글2'
      }
    ])
  })
})
describe('라이선스 목록', () => {
  it('빌드가 한국어로 적은 이름은 화면의 언어로 보인다', () => {
    const list = extraLicenses()
    expect(namedLicenses(list)).toEqual(list)
    try {
      setTexts('en', Object.fromEntries(Object.entries(allTexts()).map(([k, v]) => [k, v['en']!])))
      expect(namedLicenses(list).flatMap((x) => [x.name, x.inside ?? '']).filter((x) => /[가-힣]/.test(x))).toEqual([])
      expect(namedLicenses(list).map((x) => x.text)).toEqual(list.map((x) => x.text))
    } finally { setTexts('ko') }
  })
  it('두 묶음에 함께 든 것은 하나로 하고 이름 순서로 놓는다', () => {
    const list = tidyLicenses([
      item({ name: 'zod' }),
      item({ name: '@a/x', text: '' }),
      item({ name: 'Bee' }),
      item({ name: '@a/x' }),
      item({ name: 'zod', version: '2.0.0' }),
      item({ name: 'Bee', inside: 'docx' })
    ])
    expect(list.map((x) => `${x.name} ${x.version} ${x.inside ?? ''} ${x.text}`.trim())).toEqual([
      '@a/x 1.0.0  전문',
      'Bee 1.0.0  전문',
      'Bee 1.0.0 docx 전문',
      'zod 1.0.0  전문',
      'zod 2.0.0  전문'
    ])
  })
  it('글 파일에 개수와 전문을 모두 적는다', () => {
    const list = [item(), item({ name: 'b', license: 'ISC', inside: 'docx', text: '둘째 전문' }), item({ name: 'c' })]
    expect(countLicenses(list)).toEqual([
      ['MIT', 2],
      ['ISC', 1]
    ])
    const t = licensesText(list, '5.13.0')
    for (const x of ['DotMemo 5.13.0에 든 오픈소스 (3개)', 'MIT 2, ISC 1', 'b 1.0.0  [ISC]  docx에 들어 있음', '둘째 전문']) expect(t).toContain(x)
  })
})
