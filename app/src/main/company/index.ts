/** 사내 모드. 정책 파일과 설정을 합쳐 무엇을 열고 막을지 정한다. 연결 막기(net-guard)는 이와 관계없이 늘 켜져 있다 */
import {
  type CompanyRules,
  type CompanySetting,
  type CompanyState,
  type LinkRule,
  linkRule,
  lockedReason,
  mergeRules,
  type PolicySource,
  readHosts,
  type Tool
} from '../../shared/company'
import { licensesText } from '../../shared/licenses'
import type { ToolDef } from '../../shared/tools/registry'
import type { ApiImpl } from '../ipc'
import { saveTextFile } from '../platform/save-file'
import { journal } from '../net-guard/journal'
import type { FactsHost } from './facts'
import { readPolicies } from './policy-file'
import { tr } from '../../shared/i18n'

export interface CompanyHost {
  paths: readonly string[]
  setting(k: CompanySetting): string
  /** 정책이 바뀌었다 */
  changed(): void
  facts(): FactsHost
  /** 앱의 화면 파일이 있는 폴더 */
  rendererDir: string
}

export class Company {
  private sources: PolicySource[] = []
  constructor(readonly host: CompanyHost) {}

  /** 켤 때와 창이 앞으로 올 때 부른다 */
  async reload(): Promise<void> {
    const next = await readPolicies(this.host.paths)
    if (JSON.stringify(next) === JSON.stringify(this.sources)) return
    this.sources = next
    this.host.changed()
  }
  get rules(): CompanyRules {
    return mergeRules(this.sources, {
      on: this.host.setting('v5_company_mode') === 'true',
      hosts: readHosts(this.host.setting('v5_company_hosts'))
    })
  }
  state = (): CompanyState => ({
    ...this.rules,
    hosts: readHosts(this.host.setting('v5_company_hosts')),
    sources: this.sources,
    blocked: journal.count
  })

  /** 정책이 분명히 껐으면 'off', 읽지 못한 정책이 있어 막혔으면 'unread' */
  ruleFor = (what: Tool): 'off' | 'unread' | null => {
    if (this.sources.some((s) => s.policy?.[what] === 'off')) return 'off'
    return this.sources.some((s) => !s.policy) ? 'unread' : null
  }
  linkRule = (url: URL): LinkRule => linkRule(url, this.rules)
  /** 도구를 쓸 수 없으면 까닭. 등록 표의 문지기가 부른다 */
  toolBlocked = (tool: ToolDef): string | null => {
    const { off, contact } = this.rules
    return tool.policy && off.includes(tool.policy) ? `${tr('{name}: 회사 정책으로 쓸 수 없습니다.', { name: tr(tool.name) })}${contact ? tr(' 문의: {contact}', { contact }) : ''}` : null
  }
  /** 정책으로 정해진 설정을 바꾸려 하면 저장하지 않고 까닭을 알린다 */
  checkSettings(values: Record<string, string>): void {
    const why = lockedReason(values, this.rules)
    if (why) throw new Error(why)
  }
}

/** 점검, 요약, 라이선스의 코드는 부를 때 읽는다 */
export function companyApi(c: Company) {
  const { host } = c
  const licenses = () => import('./licenses')
  return {
    company: {
      state: () => c.state(),
      blocked: () => journal.recent(),
      check: async () => (await import('./check')).checkConnections(),
      facts: async () => (await import('./facts')).companyFacts(host.facts()),
      saveReport(html) {
        return saveTextFile(
          this.event.sender,
          {
            title: tr('보안 요약 저장'),
            name: tr('DotMemo 보안 요약'),
            kind: 'HTML',
            extension: 'html'
          },
          () => String(html)
        )
      }
    },
    licenses: {
      list: async () => (await licenses()).listLicenses(host.rendererDir),
      save() {
        return saveTextFile(
          this.event.sender,
          {
            title: tr('오픈소스 라이선스 저장'),
            name: tr('DotMemo 오픈소스 라이선스'),
            kind: tr('텍스트'),
            extension: 'txt'
          },
          async () => licensesText(await (await licenses()).listLicenses(host.rendererDir), host.facts().version)
        )
      },
      openChromium: async () => (await licenses()).openChromiumLicenses()
    }
  } satisfies Pick<ApiImpl, 'company' | 'licenses'>
}
