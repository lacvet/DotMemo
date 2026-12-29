/** 사내 모드: 정책 합치기, 사내 주소 판정, 화면이 읽는 상태. 순수 함수만 둔다 */
import { type Msg, sentences, tr, trLater } from './i18n'
import type { CompanyFacts } from './company-report'
import type { BlockedEntry } from './net-guard'

/** 정책 파일 하나. 조이기만 한다: 느슨한 값(companyMode off, 도구 on, openLinks all)은 적지 않은 것과 같다 */
export interface PolicyFile {
  version: 1
  companyMode?: 'on' | 'off' | undefined
  capture?: 'on' | 'off' | undefined
  recording?: 'on' | 'off' | undefined
  microphone?: 'on' | 'off' | undefined
  /** 동영상 편집. 화면을 읽지 않으므로 capture나 recording을 꺼도 쓸 수 있다 */
  video?: 'on' | 'off' | undefined
  /** 회의 녹음. recording이나 microphone을 꺼도 함께 꺼진다 */
  voice?: 'on' | 'off' | undefined
  /** 회의 녹음 받아쓰기. voice, recording, microphone 가운데 하나를 꺼도 함께 꺼진다 */
  transcribe?: 'on' | 'off' | undefined
  /** 클립보드 모음 */
  clipboard?: 'on' | 'off' | undefined
  /** AI 서버 연결. 켜 두어도 openLinks와 internalHosts가 허락한 주소로만 잇는다 */
  ai?: 'on' | 'off' | undefined
  /** 구글 달력 보기. 켜 두어도 사내 모드이거나 바깥 주소를 막았으면 잇지 않는다 */
  google?: 'on' | 'off' | undefined
  /** internal: 사내 주소만 · none: 모든 주소를 열지 않는다 */
  openLinks?: OpenLinks | undefined
  internalHosts?: string[] | undefined
  mailLinks?: 'on' | 'off' | undefined
  contact?: string | undefined
}
/** 찾은 정책 파일. 읽지 못했으면 policy가 null이고 error에 까닭이 있다 */
export interface PolicySource {
  path: string
  policy: PolicyFile | null
  error: string | null
  /** 이 버전이 모르는 항목 */
  unknown: string[]
}
export type Tool = 'capture' | 'recording' | 'microphone' | 'video' | 'voice' | 'transcribe' | 'clipboard' | 'ai' | 'google'
export type OpenLinks = 'all' | 'internal' | 'none'

/** 정책 파일들과 설정을 합친 결과 */
export interface CompanyRules {
  on: boolean
  /** 정책이 켜 두어 설정에서 끌 수 없다 */
  forced: boolean
  /** 정책이 끈 도구 */
  off: Tool[]
  openLinks: OpenLinks
  /** 정책이 사내 주소를 정해 설정에서 더할 수 없다 */
  hostsForced: boolean
  /** 묶음마다 한 번씩 맞아야 사내 주소다. 정책 파일이 둘이면 둘 다 허락해야 한다 */
  hostLists: string[][]
  mailLinks: boolean
  contact: string | null
}
export interface CompanyState extends CompanyRules {
  /** 설정에 직접 더한 사내 주소 */
  hosts: string[]
  sources: PolicySource[]
  /** 켠 뒤로 막은 연결 */
  blocked: number
}
export type CompanySetting = 'v5_company_mode' | 'v5_company_hosts'

const TOOLS: readonly Tool[] = ['capture', 'recording', 'microphone', 'video', 'voice', 'transcribe', 'clipboard', 'ai', 'google']
const RANK: Record<OpenLinks, number> = { all: 0, internal: 1, none: 2 }

/**
 * 앞의 것을 끄면 뒤의 것도 꺼진다. 뒤의 것이 없던 때에 정책을 적은 회사에서 새 버전이 열어 주면 안 되기 때문이다.
 * 녹화한 영상에서는 화면을 그대로 뜰 수 있고, 녹화나 마이크를 막은 것은 말소리를 담지 못하게 하려는 것이다.
 * capture를 끈 것은 화면만 막은 것이라 녹음까지 끄지는 않는다
 */
const ALSO: Partial<Record<Tool, readonly Tool[]>> = { recording: ['capture'], voice: ['recording', 'microphone'], transcribe: ['voice', 'recording', 'microphone'] }

export function mergeRules(sources: readonly PolicySource[], own: { on: boolean; hosts: readonly string[] }): CompanyRules {
  const files = sources.flatMap((s) => (s.policy ? [s.policy] : []))
  // 있는데 읽지 못한 정책은 무엇을 막으려 했는지 모르므로 모두 막는다
  const broken = sources.some((s) => !s.policy)
  const forced = broken || files.some((p) => p.companyMode === 'on')
  const on = forced || own.on
  const openLinks = [on ? 'internal' : 'all', ...files.map((p) => p.openLinks ?? 'all')].reduce<OpenLinks>(
    (a, b) => (RANK[b as OpenLinks] > RANK[a] ? (b as OpenLinks) : a),
    'all'
  )
  // 바깥 주소를 막은 정책은 사내 주소도 그 정책이 정한다. 설정에서 더하면 막은 뜻이 없어진다
  const strict = files.filter((p) => p.openLinks && p.openLinks !== 'all')
  const shared = files.filter((p) => !strict.includes(p)).flatMap((p) => p.internalHosts ?? [])
  return {
    on,
    forced,
    openLinks,
    off: TOOLS.filter((t) => broken || files.some((p) => [t, ...(ALSO[t] ?? [])].some((x) => p[x] === 'off'))),
    hostsForced: strict.length > 0,
    hostLists: strict.length ? strict.map((p) => p.internalHosts ?? []) : [[...own.hosts, ...shared]],
    mailLinks: !files.some((p) => p.mailLinks === 'off'),
    contact:
      files
        .map((p) => p.contact?.trim())
        .filter(Boolean)
        .join(' · ') || null
  }
}

// ── 주소 ──
/** 회사 안에서만 쓰는 주소: 사설 IP, 이 컴퓨터, 점 없는 이름(http://groupware/) */
const PRIVATE_V4 = /^(10|127)\.|^192\.168\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\./
const PRIVATE_V6 = /^(::1|f[cd][\da-f]{2}:.*|fe[89ab][\da-f]:.*)$/
/** host는 URL이 다듬은 것이어야 한다. URL은 0x0a000001 같은 표기를 10.0.0.1로 바꿔 준다 */
export function isPrivateHost(host: string): boolean {
  if (host.startsWith('[')) return PRIVATE_V6.test(host.slice(1, -1))
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return PRIVATE_V4.test(host)
  return !host.includes('.')
}
/** 'corp.example'은 그 이름과 아래 이름 모두를 뜻한다. 앞의 '*.'은 있어도 된다 */
const matches = (host: string, rule: string): boolean => {
  const r = rule.toLowerCase().replace(/^\*\./, '')
  return host === r || host.endsWith(`.${r}`)
}
export type LinkRule = 'open' | 'outside' | 'off' | 'mail'
/** 이 주소를 열어도 되는지. 막으면 까닭: outside 바깥 주소 · off 모든 주소 · mail 메일 주소 */
export function linkRule(url: URL, r: Pick<CompanyRules, 'openLinks' | 'hostLists' | 'mailLinks'>): LinkRule {
  if (url.protocol === 'mailto:') return r.mailLinks ? 'open' : 'mail'
  if (r.openLinks === 'all') return 'open'
  if (r.openLinks === 'none') return 'off'
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  return isPrivateHost(host) || r.hostLists.every((list) => list.some((x) => matches(host, x))) ? 'open' : 'outside'
}
export const LINK_REASON: Record<Exclude<LinkRule, 'open'>, { title: Msg; why: Msg }> = {
  outside: { title: trLater('바깥 주소입니다'), why: trLater('사내 모드라서 열지 않았습니다.') },
  off: { title: trLater('주소를 열지 않습니다'), why: trLater('회사 정책으로 막혀 있습니다.') },
  mail: {
    title: trLater('메일 주소입니다'),
    why: trLater('회사 정책으로 메일 앱을 열지 않습니다.')
  }
}

/** 적은 글에서 도메인만 남긴다. 주소를 통째로 붙여 넣어도 된다. 쓸 수 없으면 null */
export function cleanHost(text: string): string | null {
  const t = text.trim().toLowerCase().replace(/^\*\./, '')
  const url = /^[a-z][a-z\d+.-]*:\/\//.test(t) ? t : `http://${t}`
  if (!t || !URL.canParse(url)) return null
  const host = new URL(url).hostname.replace(/\.$/, '')
  // 점 없는 이름은 원래 사내로 본다. 'com'을 더하면 바깥 주소가 모두 사내가 된다
  return /^[a-z\d]([a-z\d-]*[a-z\d])?(\.[a-z\d]([a-z\d-]*[a-z\d])?)+$/.test(host) ? host : null
}
export function readHosts(raw: string | undefined): string[] {
  try {
    const v: unknown = JSON.parse(raw || '[]')
    return Array.isArray(v) ? [...new Set(v.flatMap((x) => (typeof x === 'string' ? (cleanHost(x) ?? []) : [])))] : []
  } catch {
    return []
  }
}

/** 정책으로 정해진 설정을 바꾸려 하면 그 까닭 */
export function lockedReason(values: Record<string, string>, r: CompanyRules): string | null {
  const ask = r.contact && tr('문의: {contact}', { contact: r.contact })
  if (values['v5_company_mode'] !== undefined && r.forced && values['v5_company_mode'] !== 'true') return sentences(tr('회사 정책으로 사내 모드가 켜져 있습니다.'), ask)
  if (values['v5_company_hosts'] !== undefined && r.hostsForced) return sentences(tr('사내 주소는 회사 정책으로 정해져 있습니다.'), ask)
  return null
}

// ── 점검 ──
export type CheckId = 'web' | 'tcp' | 'udp' | 'dns' | 'worker' | 'rtc'
export interface CheckLine {
  id: CheckId
  label: string
  ok: boolean
}
export const CHECKS: Record<CheckId, Msg> = {
  web: trLater('화면의 웹 요청'),
  tcp: trLater('앱 본체의 연결(TCP)'),
  udp: trLater('앱 본체의 연결(UDP)'),
  dns: trLater('이름 찾기(DNS)'),
  worker: trLater('작업 스레드의 연결'),
  rtc: trLater('화면의 실시간 통신(WebRTC)')
}
export interface CompanyApi {
  state(): Promise<CompanyState>
  /** 최근에 막은 연결. 새것부터 */
  blocked(): Promise<BlockedEntry[]>
  /** 실제로 보내 보고 막히는지 본다. rtc는 화면이 스스로 본다 */
  check(): Promise<Record<Exclude<CheckId, 'rtc'>, boolean>>
  /** 보안 요약에 쓰는 사실 */
  facts(): Promise<CompanyFacts>
  /** 화면이 만든 요약(HTML)을 고른 자리에 저장한다. 취소하면 null */
  saveReport(html: string): Promise<string | null>
}
