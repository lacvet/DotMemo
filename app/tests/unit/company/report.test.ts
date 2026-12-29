import { describe, expect, it } from 'vitest'
import { mergeRules, type CompanyState, type PolicySource } from '../../../src/shared/company'
import { reportHtml, reportSections, type ReportInput } from '../../../src/shared/company-report'

const state = (sources: PolicySource[] = [], on = true): CompanyState => ({
  ...mergeRules(sources, { on, hosts: ['corp.example'] }),
  hosts: ['corp.example'],
  sources,
  blocked: 2
})
const input = (o: Partial<ReportInput> = {}): ReportInput => ({
  facts: {
    at: '2026-12-24T01:02:03.000Z',
    version: '5.13.0',
    install: 'installed',
    os: 'Windows 11',
    exe: 'C:\\앱\\DotMemo.exe',
    hashes: [{ name: 'DotMemo.exe', sha256: 'ab12' }],
    places: [{ label: '기록과 첨부', path: 'D:\\자료', shared: null }]
  },
  state: state(),
  recent: [{ at: '2026-12-24T01:00:00.000Z', way: 'tcp', host: 'x.example', port: 443 }],
  check: {
    web: true,
    tcp: true,
    udp: true,
    dns: true,
    worker: true,
    rtc: true
  },
  sync: null,
  licenses: [
    ['MIT', 3],
    ['ISC', 1]
  ],
  ...o
})
const text = (i: ReportInput): string =>
  reportSections(i)
    .flatMap((s) => [s.title, ...s.lines.map((l) => `${l.label}: ${l.value}`), ...(s.notes ?? []), s.code ?? ''])
    .join('\n')

describe('보안 요약', () => {
  it('담당자가 묻는 것을 모두 적는다', () => {
    const t = text(input())
    for (const x of [
      'DotMemo 5.13.0',
      'DotMemo.exe SHA-256: ab12',
      '켠 뒤 막은 연결: 2건',
      '앱 본체의 연결(TCP) → x.example:443',
      'WebRTC): 막힘',
      '사내 주소만 엽니다: 사설 IP, 점 없는 이름, corp.example',
      '기록과 첨부: D:\\자료',
      '함께 쓰는 폴더에 저장하지 않습니다',
      '정책 파일: 없습니다',
      '모두 4개: MIT 3, ISC 1',
      '-Program "C:\\앱\\DotMemo.exe"'
    ])
      expect(t).toContain(x)
  })
  it('화면을 언제 읽는지 적고, 정책이 껐으면 쓰지 않는다고 적는다', () => {
    const on = text(input())
    expect(on).toContain('화면 캡처: 사용자가 캡처를 시작할 때만 화면을 읽습니다')
    expect(on).toContain('전역 단축키(빠른 메모, 화면 캡처, 절차 기록, 화면 녹화, 클립보드 모음)')
    expect(on).toContain('화면 녹화: 사용자가 녹화를 시작할 때만 화면을 읽습니다')
    expect(on).toContain('마이크: 녹화할 때 사용자가 켰을 때와 회의를 녹음할 때만 듣습니다')
    expect(on).toContain('회의 녹음: 사용자가 기록에서 녹음을 시작할 때만 마이크를 듣습니다')
    expect(on).toContain('동영상 편집: 사용자가 고르거나 끌어다 놓은 영상, 소리, 그림, 자막만 읽습니다')
    expect(on).toContain('원본에는 그대로 남아 있습니다')
    expect(on).toContain('가리기 전의 모습이 있습니다')
    expect(on).toContain('이 컴퓨터에 깔린 글꼴의 이름을 읽습니다')
    expect(on).toContain('쓰지 않는 것: 카메라')
    expect(on).not.toMatch(/쓰지 않는 것: [^\n]*(?:화면 녹화|마이크)/)
    const off = text(input({ state: state([{ path: 'q', policy: { version: 1, capture: 'off' }, error: null, unknown: [] }]) }))
    expect(off).toContain('화면 캡처: 쓰지 않습니다 (회사 정책)')
    expect(off).toContain('절차 기록: 쓰지 않습니다 (회사 정책)')
    const silent = text(input({ state: state([{ path: 'q', policy: { version: 1, recording: 'off' }, error: null, unknown: [] }]) }))
    expect(silent).toContain('화면 녹화: 쓰지 않습니다 (회사 정책)')
    expect(silent).toContain('마이크: 쓰지 않습니다 (회사 정책)')
    expect(silent).toContain('회의 녹음: 쓰지 않습니다 (회사 정책)')
    const quiet = text(input({ state: state([{ path: 'q', policy: { version: 1, voice: 'off' }, error: null, unknown: [] }]) }))
    expect(quiet).toContain('마이크: 녹화할 때 사용자가 켰을 때만 듣습니다')
    expect(quiet).toContain('회의 녹음: 쓰지 않습니다 (회사 정책)')
    expect(silent).toContain('전역 단축키(빠른 메모, 화면 캡처, 절차 기록, 클립보드 모음)')
    expect(off).toContain('전역 단축키(빠른 메모, 클립보드 모음),')
    expect(off).not.toContain('동영상 편집: 쓰지 않습니다')
    expect(text(input({ state: state([{ path: 'q', policy: { version: 1, video: 'off' }, error: null, unknown: [] }]) }))).toContain('동영상 편집: 쓰지 않습니다 (회사 정책)')
  })
  it('받아쓰기가 이 컴퓨터에 무엇을 남기는지와 끄는 법을 적고, 정책 값은 한 번만 적는다', () => {
    const t = text(input())
    const row = t.split('\n').find((x) => x.startsWith('받아쓰기: '))!
    for (const x of ['Speech', 'jobs', '첨부', '내려받지 않', '밖으로 보내지 않', 'transcribe']) expect(row).toContain(x)
    const off = text(input({ state: state([{ path: 'p.json', policy: { version: 1, transcribe: 'off' }, error: null, unknown: [] }]) }))
    expect(off.split('\n').filter((x) => x === '받아쓰기: off')).toHaveLength(1)
    expect(off).toContain('받아쓰기: 쓰지 않습니다 (회사 정책)')
  })
  it('클립보드 모음이 무엇을 두는지 적고, 정책이 껐으면 단축키에서도 뺀다', () => {
    expect(text(input())).toContain('클립보드 모음: 처음에는 꺼져 있습니다.')
    const closed = text(input({ state: state([{ path: 'q', policy: { version: 1, clipboard: 'off' }, error: null, unknown: [] }]) }))
    expect(closed).toContain('클립보드 모음: 쓰지 않습니다 (회사 정책)')
    expect(closed).toContain('전역 단축키(빠른 메모, 화면 캡처, 절차 기록, 화면 녹화),')
    const noShot = text(input({ state: state([{ path: 'q', policy: { version: 1, capture: 'off' }, error: null, unknown: [] }]) }))
    expect(noShot).toContain('회사 정책이 화면 캡처를 꺼 두어 그림은 모으지 않습니다.')
  })
  it('밖으로 나갈 수 있는 길을 숨기지 않는다', () => {
    const i = input({ sync: '\\\\nas\\기록' })
    i.facts.places.push({
      label: '자동 백업',
      path: '\\\\nas\\백업',
      shared: '네트워크 폴더'
    })
    expect(text(i)).toContain('이 컴퓨터 밖으로 나갈 수 있는 길: 자동 백업, 두 컴퓨터 맞추기 폴더.')
    expect(text(i)).toContain('맞추기 폴더의 기록과 첨부는 암호화하지 않습니다')
    expect(text(input())).not.toContain('암호화하지 않습니다')
  })
  it('막히지 않은 길과 읽지 못한 정책, 모르는 항목은 눈에 띄게 한다', () => {
    const sources: PolicySource[] = [
      { path: 'p', policy: null, error: 'JSON 형식이 아닙니다', unknown: [] },
      {
        path: 'q',
        policy: { version: 1, capture: 'off' },
        error: null,
        unknown: ['printing']
      }
    ]
    const bad = reportSections(input({ state: state(sources), check: { web: true, udp: false } })).flatMap((s) => s.lines.filter((l) => l.bad))
    expect(bad.map((l) => l.label)).toEqual(['앱 본체의 연결(UDP)', '읽지 못함', '모르는 항목'])
  })
  it('HTML은 다른 파일을 부르지 않고, 받은 글을 태그로 읽지 않는다', () => {
    const i = input()
    i.facts.places[0]!.path = '<img src=x onerror=alert(1)>'
    const html = reportHtml(i)
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;')
    expect(html).not.toMatch(/<(script|img|link|iframe)|(src|href)=["']?http/)
  })
})
