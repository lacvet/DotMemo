/**
 * '도구' 화면의 최근 작업. 이 컴퓨터의 파일을 가리키므로 데이터 폴더가 아니라 userData에 둔다. 백업과 맞추기에 들어가지 않는다.
 * 그림은 베껴 두지 않고 가리키기만 한다. Electron에 의존하지 않는다.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { Attached, Work } from '../tools/common/host'

export interface KeptWork extends Work {
  tool: string
  /** 파일로 저장한 자리. 없으면 도구가 이어서 여는 것이다 */
  path?: string
  /** 마지막으로 저장하거나 고친 때 */
  at: string
  /** 기록에 붙인 그림이면 그 기록과, 붙인 도구. 이때 tool은 IN_ENTRY이고 key는 그림의 주소(첨부의 ref)다 */
  entry?: string
  by?: string
}
/**
 * 기록에 붙인 그림. 도구의 id가 아니다. 5.18.0은 모르는 도구의 것을 보이지 않으면서 다시 적을 때는 남기므로, 예전 버전으로 열었다 돌아와도 그대로다.
 * 첨부 파일의 자리(path)를 적으면 예전 버전이 파일로 저장한 그림으로 알고 바로 덮어쓸 수 있으므로 적지 않는다.
 */
export const IN_ENTRY = 'entry'
/** 이보다 오래된 것은 목록에서 빠진다. 파일은 지우지 않는다 */
export const MOST = 40
const isWork = (x: unknown): x is KeptWork => {
  const w = x as Partial<KeptWork> | null
  return !!w && [w.tool, w.key, w.title, w.at].every((v) => typeof v === 'string') && [w.path, w.note, w.preview, w.entry, w.by].every((v) => v === undefined || typeof v === 'string') &&
    (w.tool !== IN_ENTRY || (!!w.entry && !!w.by))
}

export class Works {
  private items: KeptWork[] | null = null

  constructor(private file: string, private o: { now(): Date; changed(): void; onError(e: unknown): void }) {}

  /** 처음 볼 때 읽는다. 켜는 시간에 넣지 않는다 */
  private get all(): KeptWork[] {
    if (this.items) return this.items
    let got: unknown = []
    try {
      got = JSON.parse(readFileSync(this.file, 'utf8'))
    } catch (e) {
      // 처음이면 없다. 깨졌으면 비우고 새로 적는다. 가리키던 파일은 그대로 있다
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.o.onError(e)
    }
    this.items = Array.isArray(got) ? got.filter(isWork) : []
    return this.items
  }
  private write(items: KeptWork[]): void {
    this.items = items
    try {
      writeFileSync(`${this.file}.tmp`, JSON.stringify(items))
      renameSync(`${this.file}.tmp`, this.file)
    } catch (e) {
      this.o.onError(e)
    }
    this.o.changed()
  }
  keep(tool: string, w: Work & { path?: string }): void {
    const rest = this.all.filter((x) => x.tool !== tool || x.key !== w.key)
    this.write([{ ...w, tool, at: this.o.now().toISOString() }, ...rest].slice(0, MOST))
  }
  /** 도구가 기록에 붙인 그림. was: 고쳐서 새로 붙였으면 그 앞의 그림 */
  keepAttached(by: string, a: Attached, was?: string): void {
    const rest = this.all.filter((x) => x.tool !== IN_ENTRY || (x.key !== a.ref && x.key !== was))
    this.write([{ tool: IN_ENTRY, key: a.ref, title: a.fileName, entry: a.entryId, by, at: this.o.now().toISOString() }, ...rest].slice(0, MOST))
  }
  drop(tool: string, key: string): void {
    const rest = this.all.filter((x) => x.tool !== tool || x.key !== key)
    if (rest.length !== this.all.length) this.write(rest)
  }
  find(tool: string, key: string): KeptWork | null {
    return this.all.find((x) => x.tool === tool && x.key === key) ?? null
  }
  /** 새것부터. tool: 그 도구의 것만. lost: 가리키던 파일이 옮겨졌거나 지워졌다 */
  list(tool?: string): (KeptWork & { lost: boolean })[] {
    return this.all.filter((w) => !tool || w.tool === tool).map((w) => ({ ...w, lost: !!w.path && !existsSync(w.path) }))
  }
}
