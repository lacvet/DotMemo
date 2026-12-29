/**
 * 같은 데이터 폴더를 다른 컴퓨터가 열고 있는지 알아본다. Electron에 의존하지 않는다.
 * 같은 컴퓨터에서 두 번 여는 것은 Electron의 단일 실행 잠금이 막는다.
 */
import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { tr } from '../../shared/i18n'

export const IN_USE_FILE = '.snotion-in-use.json'
const BEAT = 60_000
/** 동기화 프로그램이 파일을 옮기는 시간까지 감안한다 */
const FRESH = 5 * BEAT

export interface Computer { id: string; name: string }
export interface OtherComputer { name: string; at: Date }

/** 이 컴퓨터를 구분하는 값. 데이터 폴더가 아니라 앱 프로필에 두어 데이터를 복사해도 겹치지 않는다 */
export function thisComputer(profileDir: string): Computer {
  const name = hostname().replace(/\.(local|lan|home)$/i, '') || tr('이름 없는 컴퓨터')
  const file = join(profileDir, 'computer-id')
  try {
    if (existsSync(file)) {
      const id = readFileSync(file, 'utf8').trim()
      if (/^[0-9a-f-]{36}$/.test(id)) return { id, name }
    }
    const id = randomUUID()
    writeFileSync(file, id)
    return { id, name }
  } catch {
    return { id: randomUUID(), name }
  }
}

export class InUse {
  private readonly file: string
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(dataDir: string, private me: Computer, private now: () => number = Date.now) {
    this.file = join(dataDir, IN_USE_FILE)
  }

  private read(): { id: string; name: string; at: number } | null {
    try {
      const v = JSON.parse(readFileSync(this.file, 'utf8')) as { id: string; name: string; at: number }
      return typeof v.id === 'string' && typeof v.at === 'number' ? { ...v, name: String(v.name) } : null
    } catch {
      return null // 없거나, 동기화 중이라 덜 쓰인 파일
    }
  }
  /** 최근까지 이 폴더를 쓰던 다른 컴퓨터 */
  other(): OtherComputer | null {
    const v = this.read()
    return v && v.id !== this.me.id && Math.abs(this.now() - v.at) < FRESH ? { name: v.name, at: new Date(v.at) } : null
  }
  private beat(): void {
    try {
      writeFileSync(`${this.file}.tmp`, JSON.stringify({ ...this.me, at: this.now() }))
      renameSync(`${this.file}.tmp`, this.file)
    } catch {
      /* 표시를 남기지 못해도 기록 작업은 계속한다 */
    }
  }
  /** onOther: 쓰는 도중에 다른 컴퓨터가 같은 폴더를 열었을 때 한 번 부른다 */
  start(onOther: (o: OtherComputer) => void = () => {}): void {
    this.beat()
    let told = false
    this.timer = setInterval(() => {
      const o = this.other()
      if (o && !told) {
        told = true
        onOther(o)
      }
      this.beat()
    }, BEAT)
    this.timer.unref()
  }
  stop(): void {
    clearInterval(this.timer)
    if (this.read()?.id === this.me.id) rmSync(this.file, { force: true })
  }
}
