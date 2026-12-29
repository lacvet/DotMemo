/** 이 컴퓨터의 AI 도구(Claude Code, Codex)에 DotMemo에 쓰는 방법을 알려 주는 안내의 계약 */
export type AgentId = 'claude' | 'codex'
export const AGENT_NAME: Readonly<Record<AgentId, string>> = { claude: 'Claude Code', codex: 'Codex' }
/** 스킬의 이름. Claude Code에서는 /dotmemo로도 부른다 */
export const AGENT_SKILL = 'dotmemo'
/** AI 도구가 이미 있는 기록을 찾아 읽고 고쳐도 되는지. 처음 시킬 때 앱이 묻고, 설정 → AI에서 바꾼다 */
export const AGENT_EDIT = 'v5_ai_agent_edit'
/** ‘false’면 AI가 넣은 기록의 끝에 연관된 기록을 잇지 않는다 */
export const AI_LINKS = 'v5_ai_links'
/** none: 없다 · ready: 넣었다 · old: 앱의 자리나 안내가 바뀌었다 · renamed: 예전 이름(snotion-record)으로 넣은 것이 있다 · other: 같은 이름의 다른 안내가 있다 */
export type GuideStatus = 'none' | 'ready' | 'old' | 'renamed' | 'other'
/** 새 버전을 처음 켤 때 스스로 바꾼 것과 바꾸지 못한 것 */
export interface Refreshed { updated: AgentId[]; failed: { id: AgentId; why: string }[] }
export interface AgentState {
  id: AgentId
  /** 이 컴퓨터에서 쓰고 있는 것으로 보이는지 */
  found: boolean
  status: GuideStatus
  /** 만들거나 고칠 파일 */
  files: string[]
}
export interface AgentGuideApi {
  state(): Promise<AgentState[]>
  /** 있던 다른 안내는 이름을 바꿔 옆에 남긴다 */
  install(id: AgentId): Promise<AgentState[]>
  /** 앞서 넣어 둔 안내가 있으면 이 버전의 것으로 바꾼다. 없으면 아무것도 하지 않는다 */
  refresh(): Promise<Refreshed>
  /** 우리가 만든 것만 지운다 */
  remove(id: AgentId): Promise<AgentState[]>
  /** 다른 AI에 붙여 넣을 글 */
  text(): Promise<string>
}
