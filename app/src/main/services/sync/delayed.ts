/** 이번에 보내거나 받지 못하고 다음으로 미룬 첨부 */
import { sentences } from '../../../shared/i18n'
import { basename } from 'node:path'
import { type FileLocked, heldText } from '../../locked'
import { type Notes, noteText } from './edited'
import type { Kind } from './store'

export class Delayed {
  /** 다른 프로그램이 열어 두어 다음으로 미룬 첨부. 이것 때문에 나머지까지 멈추지 않는다 */
  readonly held = new Map<string, FileLocked>()
  /** 그 가운데 다른 컴퓨터가 지웠는데 아직 지우지 못한 것 */
  readonly unerased = new Set<string>()
  /** 올리려는 때에 파일이 바뀌거나 잠깐 없어서 다음에 올릴 첨부 */
  readonly later = new Set<string>()
  /** 까닭이 있어 보내거나 받지 않고 둔 첨부. 파일을 기다리는 것과 따로 알린다 */
  private readonly notes: Notes = { odd: new Set(), often: new Set(), full: new Set(), older: new Set() }
  /** 까닭을 적은 횟수. 그사이 늘었으면 파일을 기다리는 것이 아니다 */
  noted = 0

  start(): void {
    this.held.clear()
    this.unerased.clear()
    this.later.clear()
    for (const names of Object.values(this.notes) as Set<string>[]) names.clear()
  }
  /** 미룬 까닭을 적는다. file: 파일의 경로나 기록의 제목 */
  note(why: keyof Notes, file: string): void {
    this.notes[why].add(why === 'full' ? file : basename(file).normalize('NFC'))
    this.noted++
  }
  /** 미룬 까닭을 알리는 말. older: 고친 첨부를 받을 줄 모르는 컴퓨터. skip: 말하지 않을 까닭 */
  reason(older: (string | null)[], skip: Partial<Notes> = {}): string | null {
    return sentences(heldText([...new Set(this.held.values())]), ...noteText({ ...this.notes, ...skip }, older)) || null
  }
  isHeld(x: { kind: Kind; id: string }): boolean {
    return x.kind === 'attachment' && (this.held.has(x.id) || this.later.has(x.id))
  }
}
