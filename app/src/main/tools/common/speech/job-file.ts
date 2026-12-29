/**
 * 이어 하기 파일 `Speech/jobs/<녹음>.jsonl`: 첫 줄은 무엇을 맡겼는지, 그 뒤는 조각마다 한 줄과 상태(계획 7절).
 * 이 컴퓨터에만 있고, 첫 줄에 데이터 폴더를 적어 폴더를 옮긴 뒤 남의 것을 돌리지 않는다.
 */
import { appendFileSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { SpeechFail, SpeechGap, Word } from '../../../../shared/tools/speech'

export interface JobHead {
  voice: string
  entry: string
  data: string
  /** 맡긴 차례 */
  order: number
  /** 녹음의 길이(초) */
  total: number
}
/** 조각 하나. 시각은 녹음의 처음부터 초 */
export interface PieceRow {
  from: number
  to: number
  words?: Word[]
  gap?: SpeechGap
}
export interface Job extends JobHead {
  rows: PieceRow[]
  /** 여기까지 끝났다 */
  at: number
  paused: boolean
  fail: SpeechFail | null
}
/** 이 컴퓨터에서만 아는 것. ratio: 잰 빠르기(걸린 시간 ÷ 소리) · refused: 2GB를 거절당했을 때 켠 시각 · unsupported */
export interface Memo {
  ratio?: number | undefined
  refused?: number | undefined
  unsupported?: boolean | undefined
}

const NAME = /^[\w-]+$/
/** 읽어 둔 것. torn: 파일이 줄 중간에서 끝났을 수 있다 */
interface Kept { job: Job; torn: boolean }
/** 앞 조각에 이어지는 것만 받는다. 끊긴 뒤의 것은 다시 받아쓴다 */
function take(job: Job, row: PieceRow): void {
  if (typeof row.to !== 'number' || row.from !== job.at) return
  job.rows.push(row)
  job.at = row.to
}
/** 읽지 못했으면 null. 잠깐 잠긴 파일을 깨진 것으로 보고 지우지 않는다 */
const read = (path: string): string | null => {
  try {
    return readFileSync(path, 'utf8')
  } catch {
    return null
  }
}
const parsed = (line: string): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(line)
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export class JobFiles {
  /** dir: jobs 폴더. data: 지금의 데이터 폴더. 둘 다 부를 때만 본다 */
  constructor(private readonly dir: () => string, private readonly data: () => string) {}

  /** 이어 하기 파일의 첫 줄에 적을 데이터 폴더 */
  get folder(): string {
    return this.data()
  }
  private path(voice: string): string {
    if (!NAME.test(voice)) throw new Error(`bad voice id: ${voice.slice(0, 40)}`)
    return join(this.dir(), `${voice}.jsonl`)
  }

  /**
   * 읽어 둔 것들. 이 파일은 우리만 쓰니 처음과 폴더가 바뀐 뒤에만 읽고, 그 뒤에는 여기에 더한다.
   * 긴 회의의 파일은 몇 MB라 물을 때마다 읽으면 주 프로세스가 멈춘다
   */
  private kept: { at: string; jobs: Map<string, Kept> } | null = null

  private get all(): Map<string, Kept> {
    const at = `${this.dir()}\n${this.data()}`
    if (this.kept?.at === at) return this.kept.jobs
    const { jobs, whole } = this.load()
    // 읽지 못한 것이 있으면 다음에 다시 읽는다
    this.kept = whole ? { at, jobs } : null
    return jobs
  }

  /** 읽을 수 없게 깨진 것은 지운다. 다른 데이터 폴더의 것은 두고 보지 않는다 */
  private load(): { jobs: Map<string, Kept>; whole: boolean } {
    const jobs = new Map<string, Kept>()
    let names: string[]
    try {
      names = readdirSync(this.dir()).filter((n) => n.endsWith('.jsonl'))
    } catch (e) {
      return { jobs, whole: (e as NodeJS.ErrnoException).code === 'ENOENT' }
    }
    let whole = true
    for (const name of names) {
      const voice = name.slice(0, -6)
      const text = read(join(this.dir(), name))
      if (text === null) {
        whole = false
        continue
      }
      const [first = '', ...lines] = text.split('\n')
      const head = parsed(first)
      if (head?.['v'] !== 1) {
        rmSync(join(this.dir(), name), { force: true })
        continue
      }
      if (!NAME.test(voice) || head['voice'] !== voice || head['data'] !== this.data()) continue
      const job: Job = { ...(head as unknown as JobHead), rows: [], at: 0, paused: false, fail: null }
      for (const line of lines) {
        const value = parsed(line)
        if (value?.['state']) Object.assign(job, value['state'])
        else if (value) take(job, value as unknown as PieceRow)
      }
      jobs.set(voice, { job, torn: !text.endsWith('\n') })
    }
    return { jobs, whole }
  }

  /**
   * 다른 데이터 폴더의 것(폴더를 옮겼거나 다른 폴더를 쓸 때 맡긴 것). touched: 파일을 마지막으로 고친 때(ms).
   * 바꿔 쓰다 꺼져 남은 임시 파일은 여기서 지운다
   */
  strays(): { voice: string; touched: number }[] {
    let names: string[]
    try {
      names = readdirSync(this.dir())
    } catch {
      return []
    }
    return names.flatMap((name) => {
      const path = join(this.dir(), name)
      if (name.endsWith('.tmp')) rmSync(path, { force: true })
      if (!name.endsWith('.jsonl')) return []
      const voice = name.slice(0, -6)
      const head = parsed(read(path)?.split('\n')[0] ?? '')
      const stray = NAME.test(voice) && head?.['v'] === 1 && head['voice'] === voice && head['data'] !== this.data()
      return stray ? [{ voice, touched: statSync(path).mtimeMs }] : []
    })
  }
  /** 지금 데이터 폴더의 것으로 바꿔 이어받는다. 쓰다 꺼져도 잃지 않게 새 파일에 쓰고 이름을 바꾼다 */
  adopt(voice: string): void {
    const path = this.path(voice)
    const text = read(path)
    const end = text?.indexOf('\n') ?? -1
    const head = end < 0 ? null : parsed(text!.slice(0, end))
    if (!head) return
    writeFileSync(`${path}.tmp`, `${JSON.stringify({ ...head, data: this.data() })}${text!.slice(end)}`)
    renameSync(`${path}.tmp`, path)
    this.kept = null
  }

  create(head: JobHead): void {
    const path = this.path(head.voice)
    const { all } = this
    mkdirSync(this.dir(), { recursive: true })
    writeFileSync(path, `${JSON.stringify({ v: 1, ...head })}\n`)
    if (head.data === this.data()) all.set(head.voice, { job: { ...head, rows: [], at: 0, paused: false, fail: null }, torn: false })
  }
  add(voice: string, row: PieceRow): void {
    const kept = this.all.get(voice)
    if (!kept) return
    this.append(kept, row)
    take(kept.job, row)
  }
  mark(voice: string, state: { paused?: boolean; fail?: SpeechFail | null }): void {
    const kept = this.all.get(voice)
    if (!kept) return
    this.append(kept, { state })
    Object.assign(kept.job, state)
  }
  /** 적은 뒤에만 읽어 둔 것을 바꾼다 */
  private append(kept: Kept, value: object): void {
    // 죽거나 실패하며 잘린 줄에 이어 붙이지 않는다
    const lead = kept.torn ? '\n' : ''
    kept.torn = true
    appendFileSync(this.path(kept.job.voice), `${lead}${JSON.stringify(value)}\n`)
    kept.torn = false
  }
  remove(voice: string): void {
    if (!NAME.test(voice)) return
    rmSync(this.path(voice), { force: true })
    this.kept?.jobs.delete(voice)
  }

  get(voice: string): Job | null {
    return this.all.get(voice)?.job ?? null
  }

  /** 맡긴 차례 */
  list(): Job[] {
    return [...this.all.values()].map((k) => k.job).sort((a, b) => a.order - b.order)
  }

  private get state(): string {
    return join(this.dir(), '..', 'state.json')
  }
  memo(): Memo {
    return (parsed(read(this.state) ?? '') ?? {}) as Memo
  }
  note(more: Memo): void {
    mkdirSync(this.dir(), { recursive: true })
    writeFileSync(this.state, JSON.stringify({ ...this.memo(), ...more }))
  }
}
