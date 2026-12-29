/**
 * 보안 담당자에게 보여 줄 요약. 화면과 저장하는 HTML을 같은 함수로 만든다.
 * 담당자가 확인할 수 있게 폴더 경로를 그대로 적는다. 기록의 제목과 본문은 넣지 않는다.
 */
import { lang, listed, type Msg, sentences, tr, trLater } from './i18n'
import { CHECKS, type CheckId, type CompanyState, type PolicyFile, type Tool } from './company'
import { type BlockedEntry, blockedLine } from './net-guard'
import { num } from './i18n/dates'
import { localCss } from './i18n/fonts'
import type { AppStatus } from './types'

export interface ReportPlace {
  label: string
  path: string
  /** 여러 컴퓨터가 함께 쓰는 폴더면 그 종류 */
  shared?: string | null
}
/** 주 프로세스만 아는 사실 */
export interface CompanyFacts {
  at: string
  version: string
  install: AppStatus['install']
  os: string
  exe: string
  hashes: { name: string; sha256: string }[]
  /** 앱이 파일을 쓰는 곳 */
  places: ReportPlace[]
  /** 사용자가 이어 둔 AI 서버의 주소 */
  ai?: string | null
  /** 구글 달력을 이어 두었다 */
  google?: boolean
}
export interface ReportInput {
  facts: CompanyFacts
  state: CompanyState
  recent: readonly BlockedEntry[]
  /** 아직 점검하지 않았으면 null */
  check: Partial<Record<CheckId, boolean>> | null
  /** 두 컴퓨터 맞추기 폴더. 끄면 null */
  sync: string | null
  licenses: readonly (readonly [license: string, count: number])[]
}
export interface ReportLine {
  label: string
  value: string
  bad?: boolean
}
export interface ReportSection {
  title: string
  lines: ReportLine[]
  notes?: string[]
  code?: string
}

const INSTALL: Record<AppStatus['install'], Msg> = {
  installed: trLater('설치판 (사용자 폴더)'),
  portable: trLater('무설치판 (실행 파일 하나)'),
  zip: trLater('압축을 풀어서 실행'),
  mac: trLater('맥 앱'),
  dev: trLater('개발 실행')
}
const KEYS: readonly [keyof PolicyFile, Msg][] = [
  ['companyMode', trLater('사내 모드')],
  ['capture', trLater('화면 캡처')],
  ['recording', trLater('화면 녹화')],
  ['microphone', trLater('마이크')],
  ['video', trLater('동영상 편집')],
  ['voice', trLater('회의 녹음')],
  ['transcribe', trLater('받아쓰기')],
  ['clipboard', trLater('클립보드 모음')],
  ['ai', trLater('AI 서버 연결')],
  ['google', trLater('구글 달력 연결')],
  ['openLinks', trLater('주소 열기')],
  ['internalHosts', trLater('사내 주소')],
  ['mailLinks', trLater('메일 주소')],
  ['contact', trLater('문의')]
]
const quote = (path: string): string => `"${path.replaceAll('"', '`"')}"`

export function linkText(s: CompanyState): string {
  if (s.openLinks === 'all') return tr('기본 브라우저로 엽니다')
  if (s.openLinks === 'none') return tr('열지 않습니다 (회사 정책)')
  const lists = s.hostLists.map((x) => x.map((h) => h.replace(/^\*\./, '')).join(', ')).filter(Boolean)
  return lists.length ? tr('사내 주소만 엽니다: 사설 IP, 점 없는 이름, {hosts}', { hosts: lists.join(tr(' 그리고 ')) }) : tr('사내 주소만 엽니다: 사설 IP, 점 없는 이름')
}

export function reportSections({ facts, state, recent, check, sync, licenses }: ReportInput): ReportSection[] {
  // 정책을 만드는 윈도우의 예. 맥에서 만든 요약에는 정해진 설치 자리를 적는다
  const exe = facts.install === 'mac' || facts.install === 'dev' ? 'C:\\Program Files\\DotMemo\\DotMemo.exe' : facts.exe
  const done = check
    ? (Object.keys(CHECKS) as CheckId[]).flatMap((id) =>
        check[id] === undefined
          ? []
          : [
              {
                label: tr(CHECKS[id]),
                value: check[id] ? tr('막힘') : tr('막히지 않음'),
                bad: !check[id]
              }
            ]
      )
    : []
  const off = (tool: Tool): boolean => state.off.includes(tool)
  const shared = facts.places.filter((p) => p.shared)
  const total = licenses.reduce((n, [, x]) => n + x, 0)
  return [
    {
      title: tr('앱'),
      lines: [
        { label: tr('버전@@앱'), value: `DotMemo ${facts.version}` },
        { label: tr('설치 방식'), value: tr(INSTALL[facts.install]) },
        { label: tr('운영체제'), value: facts.os },
        { label: tr('관리자 권한'), value: tr('쓰지 않습니다') },
        {
          label: tr('자동 업데이트'),
          value: tr('없습니다. 새 버전은 파일을 옮겨 와 직접 설치합니다')
        },
        { label: tr('실행 파일'), value: facts.exe },
        ...facts.hashes.map((h) => ({
          label: `${h.name} SHA-256`,
          value: h.sha256
        }))
      ]
    },
    {
      title: tr('연결'),
      lines: [
        {
          label: tr('인터넷 연결'),
          value: facts.ai || facts.google ? tr('하지 않습니다. 사용자가 이은 아래의 곳만 빼고 앱 안에서 밖으로 가는 연결을 모두 막습니다') : tr('하지 않습니다. 앱 안에서 밖으로 가는 연결을 모두 막습니다')
        },
        {
          label: tr('AI 서버'),
          value: facts.ai ? tr('{url}. 사용자가 누를 때만 고른 글을 보냅니다', { url: facts.ai }) : state.off.includes('ai') ? tr('쓸 수 없습니다 (회사 정책)') : tr('잇지 않았습니다')
        },
        {
          label: tr('구글 달력'),
          value: facts.google ? tr('이었습니다. 달력을 볼 때 일정을 읽기만 합니다') : state.off.includes('google') ? tr('쓸 수 없습니다 (회사 정책)') : tr('잇지 않았습니다')
        },
        {
          label: tr('켠 뒤 막은 연결'),
          value: tr('{n}건', { n: num(state.blocked) })
        },
        ...recent.slice(0, 20).map((b) => ({
          label: b.at.slice(0, 19).replace('T', ' ') + ' UTC',
          value: blockedLine(b)
        })),
        ...(done.length ? done : [{ label: tr('점검'), value: tr('아직 하지 않았습니다') }]),
        { label: tr('주소를 누르면'), value: linkText(state) },
        {
          label: tr('메일 주소를 누르면'),
          value: state.mailLinks ? tr('메일 앱을 엽니다') : tr('열지 않습니다 (회사 정책)')
        }
      ],
      notes: [
        tr('앱이 스스로 막는 것은 실수로 나가는 일을 줄입니다. 보증은 회사의 방화벽으로 하세요.'),
        tr('첨부를 다른 프로그램으로 열면 그 프로그램의 연결은 막지 못합니다.'),
        tr('기록 속의 공유 폴더 링크를 열면 운영체제가 그 서버에 연결합니다. 처음 여는 서버는 먼저 묻습니다.')
      ]
    },
    {
      title: tr('방화벽으로 확인하기'),
      lines: [],
      notes: [tr('관리자 권한의 PowerShell에서 이 실행 파일의 나가는 연결을 막고 앱을 써 보세요. 모든 기능이 그대로 동작해야 합니다.')],
      code: `New-NetFirewallRule -DisplayName "${tr('DotMemo 나가는 연결 막기')}" -Direction Outbound -Program ${quote(exe)} -Action Block`
    },
    {
      title: tr('저장하는 곳'),
      lines: [
        ...facts.places.map((p) => ({
          label: p.label,
          value: p.path + (p.shared ? ` (${p.shared})` : '')
        })),
        { label: tr('두 컴퓨터 맞추기'), value: sync ?? tr('끔') }
      ],
      notes: [
        shared.length || sync
          ? tr('이 컴퓨터 밖으로 나갈 수 있는 길: {places}. 앱의 연결이 아니라 운영체제의 파일 쓰기이므로 앱이 막지 않습니다.', {
              places: listed([...shared.map((p) => p.label), ...(sync ? [tr('두 컴퓨터 맞추기 폴더')] : [])])
            })
          : tr('함께 쓰는 폴더에 저장하지 않습니다.'),
        ...(sync
          ? [
              tr('두 컴퓨터 맞추기 폴더의 기록과 첨부는 암호화하지 않습니다. 폴더의 접근 권한으로 지키세요.'),
              tr('그 폴더에 올린 첨부는 어느 컴퓨터도 쓰지 않게 되면 30일 뒤에 지웁니다. 목록에서 컴퓨터를 빼면 그 컴퓨터가 올린 파일을 지웁니다.')
            ]
          : []),
        tr('도구에서 ‘파일로 저장’을 누를 때만 그 도구의 폴더에 씁니다. 이름이 겹치면 번호를 붙이고 덮어쓰지 않습니다.'),
        tr('사용자가 내보내기, 백업, 첨부 저장으로 고른 폴더에도 파일을 씁니다.')
      ]
    },
    {
      title: tr('쓰는 권한'),
      lines: [
        {
          label: tr('쓰는 것'),
          value: tr('알림, 클립보드, 전역 단축키({keys}), 로그인할 때 시작(켰을 때만)', {
            keys: listed([tr('빠른 메모'), ...(off('capture') ? [] : [tr('화면 캡처'), tr('절차 기록')]), ...(off('recording') ? [] : [tr('화면 녹화')]), ...(off('clipboard') ? [] : [tr('클립보드 모음')])])
          })
        },
        {
          label: tr('설치 파일이 만드는 것'),
          value: tr('이 사용자의 시작 메뉴에 앱과 도구의 바로가기, ‘연결 프로그램’ 목록의 항목. 기본 앱은 바꾸지 않고, 앱을 지우면 함께 지웁니다')
        },
        {
          label: tr('화면 캡처'),
          value: off('capture')
            ? tr('쓰지 않습니다 (회사 정책)')
            : tr('사용자가 캡처를 시작할 때만 화면을 읽습니다. 스크롤 캡처는 끝낼 때까지 고른 자리를 계속 읽습니다. 붙이거나 저장하기 전에는 파일로 쓰지 않습니다. 캡처를 막아 둔 화면은 찍지 못합니다')
        },
        {
          label: tr('절차 기록'),
          value: off('capture') ? tr('쓰지 않습니다 (회사 정책)') : tr('사용자가 절차 기록에서 찍는 키나 단추를 누를 때만 화면을 읽습니다. 찍은 화면은 가리기 전 그대로 이 사용자의 앱 폴더 아래 StepDrafts에 파일로 두고, 기록을 만들거나 버리면 지웁니다. 암호화하지 않고 백업과 맞추기에 넣지 않습니다. 키보드로 친 글자는 읽지 않습니다')
        },
        { label: tr('Word 양식과 Excel'), value: tr('회사 양식 채우기는 사용자가 고른 Word 파일을 읽고 채운 새 파일을 고른 곳에 저장하며, 양식의 자리와 칸에 정한 것을 설정에 적습니다. 표 가져오기는 사용자가 고른 Excel·CSV 파일만 읽습니다. 암호가 걸렸거나 보안 프로그램이 잠근 파일은 읽지 않습니다') },
        { label: tr('첨부 파일 속 글자 찾기'), value: tr('첨부 파일에서 뽑은 글을 이 사용자의 앱 폴더 아래 SearchText에 둡니다. 그림의 글은 앱에 든 모델로 이 컴퓨터에서 읽습니다. 암호화하지 않고 백업과 맞추기에 넣지 않으며, 설정에서 끄면 지웁니다. 암호가 걸렸거나 복사를 막은 문서는 읽지 않습니다') },
        {
          label: tr('화면 녹화'),
          value: off('recording')
            ? tr('쓰지 않습니다 (회사 정책)')
            : tr('사용자가 녹화를 시작할 때만 화면을 읽습니다. 찍는 동안 데이터 폴더의 media에 바로 저장하고 밖으로 보내지 않습니다. 캡처를 막아 둔 창은 검게 찍힙니다. 컴퓨터 소리는 사용자가 켰을 때만 담습니다')
        },
        {
          label: tr('마이크'),
          value: off('microphone') || off('recording')
            ? tr('쓰지 않습니다 (회사 정책)')
            : off('voice')
              ? tr('녹화할 때 사용자가 켰을 때만 듣습니다. 듣는 동안 소리의 크기가 보입니다')
              : tr('녹화할 때 사용자가 켰을 때와 회의를 녹음할 때만 듣습니다. 듣는 동안 소리의 크기가 보입니다')
        },
        {
          label: tr('회의 녹음'),
          value: off('voice')
            ? tr('쓰지 않습니다 (회사 정책)')
            : tr('사용자가 기록에서 녹음을 시작할 때만 마이크를 듣습니다. 녹음하는 동안에는 앱에 표시가 있고, 다른 앱을 볼 때도 숨길 수 없는 막대가 떠 있습니다. 앱을 잠가도 녹음은 이어집니다. 소리는 데이터 폴더의 media에 바로 적고, 끝나면 그 기록의 첨부로 옮겨 다른 첨부처럼 백업에 넣고, 맞추기를 켰으면 맞추기 폴더에도 넣습니다. 소리 파일에는 줄마다의 시각과 소리의 크기만 함께 적고 제목이나 사람의 이름은 적지 않습니다')
        },
        {
          label: tr('받아쓰기'),
          value: off('transcribe')
            ? tr('쓰지 않습니다 (회사 정책)')
            : tr('사용자가 기록의 녹음에서 받아쓰기를 누를 때만 합니다. 사용자가 옮겨 와 고른 받아쓰기 파일(모델)을 이 사용자의 앱 폴더 아래 Speech에 베껴 두고 이 컴퓨터에서만 받아씁니다. 앱은 그 파일을 내려받지 않고, 소리와 글을 밖으로 보내지 않습니다. 하던 받아쓰기의 글 조각은 Speech의 jobs에 암호화하지 않고 두었다가 끝나거나 녹음을 지우면 지우며, 백업과 맞추기에 넣지 않습니다. 받아쓴 글은 그 기록의 첨부로 남아 다른 첨부처럼 백업에 넣고, 맞추기를 켰으면 맞추기 폴더에도 넣습니다. 틀린 곳이 있어 회의록을 대신하지 않습니다. 정책 파일에 transcribe를 off로 적으면 쓰지 않습니다')
        },
        {
          label: tr('동영상 편집'),
          value: off('video')
            ? tr('쓰지 않습니다 (회사 정책)')
            : tr('사용자가 고르거나 끌어다 놓은 영상, 소리, 그림, 자막만 읽습니다. 원본은 고치지 않고, 어디를 자르고 가렸는지는 데이터 폴더의 media에 따로 적습니다. 그 파일에는 원본의 경로가 들어 있고, 백업에도 함께 들어갑니다. 재생이 밀리거나 그래픽 장치를 쓰지 못하면 원본을 작게 줄인 미리 보기 파일을 이 사용자의 폴더에 4GB까지 만듭니다. 여기에는 가리기 전의 모습이 있습니다. 프로젝트나 원본을 지우면 이 파일도 지우며, 늦어도 동영상 편집을 다음에 열고 닫을 때 지웁니다. 글씨체를 고를 때 이 컴퓨터에 깔린 글꼴의 이름을 읽습니다. 가려서 만든 새 영상에는 가린 자리의 원래 모습이 들어가지 않지만, 원본에는 그대로 남아 있습니다')
        },
        {
          label: tr('클립보드 모음'),
          value: off('clipboard')
            ? tr('쓰지 않습니다 (회사 정책)')
            : sentences(
                tr('처음에는 꺼져 있습니다. 사용자가 켜면 다른 앱에서 복사한 글, 표, 그림을 이 사용자의 앱 폴더 아래 Clips에 암호로 바꿔 두고, 정한 기간(1일, 7일, 30일)이 지나면 지웁니다. 고정한 것은 남습니다. ‘앱을 끌 때까지’를 고르면 파일을 만들지 않습니다.'),
                tr('비밀번호 앱이 표시한 것은 읽지 않고, 비밀번호로 보이는 것은 파일에 적지 않습니다. 다 걸러내지는 못합니다.'),
                tr('백업과 맞추기에 넣지 않고, 끄면 지웁니다. 윈도우의 그룹 정책이 클립보드 기록을 꺼 두었으면 켜지지 않습니다.'),
                off('capture') ? tr('회사 정책이 화면 캡처를 꺼 두어 그림은 모으지 않습니다.') : ''
              )
        },
        {
          label: tr('쓰지 않는 것'),
          value: tr('카메라, 위치, USB·블루투스 장치')
        }
      ]
    },
    {
      title: tr('회사 정책'),
      lines: [
        {
          label: tr('사내 모드'),
          value: state.on ? (state.forced ? tr('켜짐 (회사 정책)') : tr('켜짐')) : tr('꺼짐')
        },
        ...(state.sources.length
          ? state.sources.flatMap((s): ReportLine[] => [
              { label: tr('정책 파일'), value: s.path },
              ...(s.policy
                ? KEYS.flatMap(([k, label]) => (s.policy![k] === undefined ? [] : [{ label: tr(label), value: [s.policy![k]].flat().join(', ') }]))
                : [
                    {
                      label: tr('읽지 못함'),
                      value: tr('{error}. 무엇을 막으려 했는지 알 수 없어 사내 모드를 켜 두었습니다', { error: s.error! }),
                      bad: true
                    }
                  ]),
              ...(s.unknown.length
                ? [
                    {
                      label: tr('모르는 항목'),
                      value: tr('{keys} (이 버전은 따르지 않습니다)', { keys: s.unknown.join(', ') }),
                      bad: true
                    }
                  ]
                : [])
            ])
          : [{ label: tr('정책 파일'), value: tr('없습니다') }])
      ]
    },
    {
      title: tr('오픈소스'),
      lines: [
        {
          label: tr('모두 {n}개', { n: total }),
          value: licenses.map(([l, n]) => `${l} ${n}`).join(', ')
        }
      ],
      notes: [tr('전문은 설정의 정보 > 오픈소스 라이선스에서 글 파일로 저장할 수 있습니다.')]
    }
  ]
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const STYLE = [
  'body{font:15px/1.6 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#1f2328;max-width:860px;margin:40px auto;padding:0 24px}',
  'h1{font-size:22px;margin:0}h2{font-size:16px;margin:32px 0 8px}table{width:100%;border-collapse:collapse}',
  'th,td{text-align:left;vertical-align:top;padding:6px 0;border-bottom:1px solid #d9dce1;overflow-wrap:anywhere}',
  'th{width:200px;padding-right:16px;font-weight:500;color:#57606a}.bad td{color:#b42318}p{margin:8px 0 0;color:#57606a;font-size:14px}',
  'pre{padding:12px;background:#f3f4f7;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.5 Consolas,Menlo,monospace}'
].join('')
const CSP = "default-src 'none'; style-src 'unsafe-inline'"
const row = (l: ReportLine): string => `<tr${l.bad ? ' class="bad"' : ''}><th>${esc(l.label)}</th><td>${esc(l.value)}</td></tr>`
const sectionHtml = (s: ReportSection): string =>
  [
    `<h2>${esc(s.title)}</h2>`,
    s.lines.length ? `<table>${s.lines.map(row).join('')}</table>` : '',
    ...(s.notes ?? []).map((n) => `<p>${esc(n)}</p>`),
    s.code ? `<pre>${esc(s.code)}</pre>` : ''
  ].join('')
export function reportHtml(input: ReportInput): string {
  const { version, at } = input.facts
  const title = tr('DotMemo {version} 보안 요약', { version })
  return `<!DOCTYPE html>
<html lang="${lang()}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${esc(title)}</title><style>${localCss(STYLE)}</style></head><body>
<h1>${esc(title)}</h1><p>${esc(tr('{at} UTC에 앱이 만들었습니다.', { at: at.slice(0, 16).replace('T', ' ') }))}</p>
${reportSections(input).map(sectionHtml).join('\n')}
</body></html>
`
}
