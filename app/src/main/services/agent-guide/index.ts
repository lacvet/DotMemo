/**
 * Claude Code와 Codex에 안내를 넣고 뺀다. 사용자가 눌러 넣은 것만 새 버전에서 스스로 바꾸고(refresh), 우리가 만든 표시가 있는 것만 고치거나 지운다.
 * 1.3.0까지의 이름(snotion-record)으로 넣은 것은 새것을 쓴 뒤에 치운다.
 * - Claude Code: ~/.claude/skills/<이름>/SKILL.md
 * - Codex: ~/.agents/skills/<이름>/SKILL.md, 그리고 늘 읽는 ~/.codex/AGENTS.md에 그것을 가리키는 묶음.
 *   스킬 폴더를 찾지 못하는 Codex가 있어 둘 다 둔다
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, realpath, rename, rm, rmdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { tr } from '../../../shared/i18n'
import type { AgentId, AgentState, GuideStatus, Refreshed } from '../../../shared/agent-guide'
import type { AiTone } from '../../../shared/ai-tone'
import { body, copied, OLD_SKILL, ours, type Place, placed, SKILL, skill, untouched } from './text'

const [START, END] = ['<!-- dotmemo:start -->', '<!-- dotmemo:end -->']
/** 끝 표시가 지워졌으면 그 뒤의 다른 묶음까지 잇지 않는다. 사이에 사용자가 적은 글이 있을 수 있다. 1.3.0까지는 snotion으로 적었다 */
const BLOCK = /\n*<!-- (?:dotmemo|snotion):start -->(?:(?!<!-- (?:dotmemo|snotion):start -->)[\s\S])*?<!-- (?:dotmemo|snotion):end -->\n?/g
/** 예전에 저장소의 Docs/ai를 보고 직접 넣은 한 줄. 새 안내와 겹친다. 예전 이름으로 적은 줄도 지운다 */
const HAND = /\n*^(?:DotMemo|S-Notion)에 기록을 남기라고 하면 ~\/\.codex\/snotion-record\.md를 읽고 그대로 한다\.\n?/m
/** 묶음 안에 우리가 적는 줄 */
const LINE = /^(?:DotMemo|S-Notion)에 기록.*`[^`]+`를 읽고 그대로 한다\.$/
/** 우리 묶음과 손으로 넣은 줄을 뺀다. 묶음 안에 사용자가 더 적은 줄은 묶음 밖에 남긴다 */
const unblock = (text: string): string => text.replace(BLOCK, (all) => {
  const own = all.split(/\r?\n/).filter((l) => l.trim() && !/^<!-- (?:dotmemo|snotion):(?:start|end) -->$/.test(l.trim()) && !LINE.test(l.trim()))
  return own.length ? `\n\n${own.join('\n')}\n` : '\n'
}).replace(HAND, '\n')
/** Codex는 지시 파일을 이만큼만 읽는다(project_doc_max_bytes의 기본값) */
const MOST = 32 * 1024

/** UTF-8이 아니면 읽은 척하지 않는다. 다시 쓰면 글자가 깨진다 */
async function read(p: string): Promise<string | null> {
  const data = await readFile(p).catch((e: NodeJS.ErrnoException) => { if (e.code === 'ENOENT') return null; throw e })
  if (!data) return null
  try {
    if (data.includes(0)) throw new Error('NUL')
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
  } catch (cause) {
    throw new Error(tr('{path}이(가) UTF-8 글이 아니어서 고치지 않았습니다. UTF-8로 저장한 뒤에 다시 하세요.', { path: p }), { cause })
  }
}
/** 보기만 할 때는 읽지 못해도 멈추지 않는다 */
const peek = (p: string): Promise<string | null> => read(p).catch(() => '')
/** 도중에 끊겨도 있던 글이 깨지지 않게 다 쓴 뒤에 바꾼다. 바로 가기면 그것이 가리키는 파일을 고친다 */
async function write(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const to = await realpath(path).catch(() => path)
  const mode = await stat(to).then((s) => s.mode & 0o777, () => 0o644)
  const tmp = `${to}.dotmemo.tmp`
  try {
    await writeFile(tmp, text, { mode })
    await rename(tmp, to)
  } finally {
    await rm(tmp, { force: true }).catch(() => {})
  }
}

/** 다른 안내는 지우지 않고 읽히지 않는 이름으로 옆에 둔다 */
async function aside(file: string): Promise<void> {
  let to = `${file}.bak`
  for (let i = 2; existsSync(to); i++) to = `${file}.bak${i}`
  await rename(file, to)
}

export interface AgentHost {
  home: string
  env: NodeJS.ProcessEnv
  place: Place
  /** 설정에서 고른 말투 */
  tone?: () => AiTone
}

export class AgentGuide {
  constructor(private host: AgentHost) {}
  private skill(): string {
    return skill(this.host.place, this.host.tone?.())
  }

  private get claude(): string { return this.host.env['CLAUDE_CONFIG_DIR'] || join(this.host.home, '.claude') }
  private get codex(): string { return this.host.env['CODEX_HOME'] || join(this.host.home, '.codex') }
  private skillFile(id: AgentId, name = SKILL): string {
    return join(id === 'claude' ? join(this.claude, 'skills') : join(this.host.home, '.agents', 'skills'), name, 'SKILL.md')
  }
  /** 예전 이름의 안내. mine이 아니면 사용자가 고쳐 쓴 것이다 */
  private async before(id: AgentId): Promise<{ file: string; mine: boolean } | null> {
    const file = this.skillFile(id, OLD_SKILL)
    const text = await peek(file)
    return text === null ? null : { file, mine: untouched(text) }
  }
  /** 손으로 넣은 줄이 가리키는 파일(~/.codex/snotion-record.md) */
  private get byHand(): string { return join(this.codex, `${OLD_SKILL}.md`) }
  /** AGENTS.override.md가 있으면 Codex는 AGENTS.md를 읽지 않는다 */
  private async orders(): Promise<string> {
    const over = join(this.codex, 'AGENTS.override.md')
    const text = await peek(over)
    return text?.trim() || (text === '' && (await stat(over)).size) ? over : join(this.codex, 'AGENTS.md')
  }
  private pointer(): string {
    return `${START}\nDotMemo에 기록이나 일정, 할 일을 남기라고 하면 \`${this.skillFile('codex')}\`를 읽고 그대로 한다.\n${END}`
  }

  private async one(id: AgentId): Promise<AgentState> {
    const file = this.skillFile(id)
    const now = await peek(file)
    const files = [file]
    const before = await this.before(id)
    let status: GuideStatus = now === null ? 'none' : !ours(now) ? 'other' : now === this.skill() ? 'ready' : 'old'
    if (id === 'codex') {
      const orders = await this.orders()
      files.push(orders)
      const text = (await peek(orders)) ?? ''
      if (status === 'ready' && !text.includes(this.pointer())) status = 'old'
      if (status === 'none' && HAND.test(text)) status = 'renamed'
    }
    if (before && status !== 'other') status = 'renamed'
    return { id, found: existsSync(id === 'claude' ? this.claude : this.codex), status, files }
  }
  state(): Promise<AgentState[]> {
    return Promise.all([this.one('claude'), this.one('codex')])
  }

  async install(id: AgentId): Promise<AgentState[]> {
    const file = this.skillFile(id)
    // 지시 파일을 고칠 수 있는지 먼저 본다. 하나만 바뀌고 멈추지 않게 한다
    const orders = id === 'codex' ? await this.orders() : null
    const kept = orders && unblock((await read(orders)) ?? '').trimEnd()
    const next = `${kept ? `${kept}\n\n` : ''}${this.pointer()}\n`
    if (orders && Buffer.byteLength(next) > MOST) throw new Error(tr('{path}가 32KB를 넘어 Codex가 끝까지 읽지 않습니다. 줄인 뒤에 다시 하세요.', { path: orders }))
    const now = await peek(file)
    if (now !== null && !untouched(now)) await aside(file)
    await write(file, this.skill())
    if (orders) await write(orders, next)
    await this.clear(id)
    return this.state()
  }
  /** 새것을 다 쓴 뒤에 예전 이름의 것을 치운다. 사용자가 고친 것은 지우지 않고 읽히지 않는 이름으로 둔다 */
  private async clear(id: AgentId, keep = false): Promise<void> {
    const old = await this.before(id)
    if (old?.mine) {
      await rm(old.file)
      // 사용자가 넣은 다른 파일이 있으면 폴더는 남는다
      await rmdir(dirname(old.file)).catch(() => {})
    } else if (old && !keep) await aside(old.file)
    if (id === 'codex' && copied((await peek(this.byHand)) ?? '')) await rm(this.byHand)
  }

  /**
   * 새 버전을 처음 켰을 때 부른다. 사용자가 앞서 넣어 둔 안내만 새것으로 바꾸고, 바꾼 것을 알려 준다.
   * 넣은 적이 없거나, 고쳐 쓴 안내이거나, 다른 자리에 있는 같은 버전의 앱이 넣은 것이면 그대로 둔다
   */
  async refresh(): Promise<Refreshed> {
    const out: Refreshed = { updated: [], failed: [] }
    for (const { id, found, status } of await this.state()) {
      if (!found || (status !== 'old' && status !== 'renamed')) continue
      const old = await this.before(id)
      const now = await peek(this.skillFile(id))
      const hand = id === 'codex' ? await peek(this.byHand) : null
      if ((old && !old.mine) || (now !== null && !untouched(now)) || (hand !== null && !copied(hand))) continue
      const at = now === null ? null : placed(now)
      if (!old && at?.app && at.app !== this.host.place.app && at.rest === placed(this.skill()).rest && existsSync(at.app)) continue
      try {
        await this.install(id)
        out.updated.push(id)
      } catch (e) {
        out.failed.push({ id, why: e instanceof Error ? e.message : String(e) })
      }
    }
    return out
  }

  async remove(id: AgentId): Promise<AgentState[]> {
    const file = this.skillFile(id)
    const now = (await peek(file)) ?? ''
    if (untouched(now)) {
      await rm(file)
      // 사용자가 넣은 다른 파일이 있으면 폴더는 남는다
      await rmdir(dirname(file)).catch(() => {})
    } else if (ours(now)) await aside(file)
    await this.clear(id, true)
    if (id === 'codex')
      for (const name of ['AGENTS.md', 'AGENTS.override.md']) {
        const path = join(this.codex, name)
        const text = await read(path)
        if (!text) continue
        const rest = unblock(text).trim()
        if (rest === text.trim()) continue
        if (rest) await write(path, `${rest}\n`)
        else await rm(path)
      }
    return this.state()
  }

  text(): string {
    return body(this.host.place, this.host.tone?.())
  }
}
