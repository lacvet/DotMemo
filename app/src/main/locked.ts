/** 다른 프로그램이 열어 두어 옮기거나 지우지 못하는 파일. 윈도우에서는 엑셀이나 워드로 연 첨부에서 생긴다 */
import { statSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { tr } from '../shared/i18n'

const codeOf = (e: unknown): string => (e as NodeJS.ErrnoException | null)?.code ?? ''
/** 윈도우는 열려 있는 파일을 옮길 때 셋 가운데 하나로 알린다. 다른 운영체제의 EPERM과 EACCES는 권한이 없는 것이다 */
export const isLocked = (e: unknown): boolean => ['EBUSY', 'EPERM', 'EACCES'].includes(codeOf(e))

export class FileLocked extends Error {
  readonly fileName: string
  /** 권한이 없는 것이 아니라 열려 있는 것인지 */
  readonly open: boolean
  constructor(file: string, cause: unknown, platform = process.platform) {
    const name = basename(file).normalize('NFC')
    const open = platform === 'win32' || codeOf(cause) === 'EBUSY'
    super(open ? tr('‘{name}’ 파일이 다른 프로그램에서 열려 있습니다. 닫은 뒤 다시 하세요.', { name }) : tr('‘{name}’ 파일을 읽거나 옮길 권한이 없습니다.', { name }), { cause })
    this.fileName = name
    this.open = open
  }
}
/**
 * 오피스나 LibreOffice가 열고 있는지. 연 동안 옆에 잠금 파일을 둔다. 맥에서는 열린 파일도 옮겨지므로, 바꾸면 다음에 저장할 때 새 내용을 덮는다.
 * 프로그램이 멈춰 남은 잠금 파일 때문에 끝없이 미루지 않도록 이레가 지난 것은 보지 않는다. 주말 동안 열어 두는 일은 흔하다
 */
function openInOffice(file: string): boolean {
  const name = basename(file)
  // 워드는 이름이 길면 앞의 두 글자를 바꾼다
  return [`~$${name}`, `~$${name.slice(2)}`, `.~lock.${name}#`].some((n) => {
    const s = statSync(join(dirname(file), n), { throwIfNoEntry: false })
    return !!s && Date.now() - s.mtimeMs < 7 * 86_400_000
  })
}
export function assertClosed(file: string): void {
  if (openInOffice(file)) throw new FileLocked(file, { code: 'EBUSY' })
}
/** 이 파일을 다루다가 잠겨 있어서 난 오류를 사용자가 알아볼 수 있게 바꾼다 */
export function onFile<R>(file: string, run: () => R): R {
  try {
    return run()
  } catch (e) {
    throw isLocked(e) ? new FileLocked(file, e) : e
  }
}
/** 미룬 파일이 있을 때 맞추기 상태에 보여 줄 말 */
export function heldText(list: FileLocked[]): string | null {
  const first = list[0]
  if (!first) return null
  const what = list.length > 1 ? tr('‘{fileName}’ 외 {n}개 파일', { fileName: first.fileName, n: list.length - 1 }) : tr('‘{fileName}’ 파일', { fileName: first.fileName })
  return first.open ? tr('{what}이 다른 프로그램에서 열려 있습니다. 닫으면 이어서 맞춥니다. 나머지는 맞췄습니다.', { what }) : tr('{what}을 읽거나 옮길 권한이 없습니다. 나머지는 맞췄습니다.', { what })
}
