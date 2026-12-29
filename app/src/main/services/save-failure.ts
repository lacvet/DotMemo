/** 파일을 저장하지 못한 까닭을 말로 바꾼다. 모르는 까닭이면 undefined라서 원래 오류를 그대로 던진다 */
import { basename } from 'node:path'
import { sentences, type Msg, tr, trLater } from '../../shared/i18n'

const LOCKED = trLater('파일을 저장할 수 없습니다. 다른 프로그램에서 열려 있거나 쓰기 권한이 없습니다.')
const FULL = trLater('디스크의 남은 공간이 모자랍니다.')
const WHY: Record<string, Msg> = {
  EACCES: LOCKED, EPERM: LOCKED, EBUSY: LOCKED, EROFS: LOCKED, ENOSPC: FULL, EDQUOT: FULL,
  ENOENT: trLater('파일이나 폴더를 찾을 수 없습니다.')
}

/** tmp는 먼저 쓰는 임시 파일. 없다는 오류는 그것을 쓰다 난 것만 낼 곳의 일이다. 담을 첨부 파일이 없어진 것일 수 있다 */
export function saveFailure(e: unknown, target: string, tmp: string): Error | undefined {
  const { code = '', path } = e as NodeJS.ErrnoException
  if (!Object.hasOwn(WHY, code) || (code === 'ENOENT' && path !== tmp)) return undefined
  return new Error(sentences(tr(WHY[code]!), basename(target)))
}
