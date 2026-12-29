/** 파일을 다루다 생긴 일을 우리말로 바꾼다 */
import { tr } from '../../../shared/i18n'
export const why = (e: unknown): string => {
  const { code, message } = e as NodeJS.ErrnoException
  if (code === 'ENOENT') return tr('파일이 없습니다. 옮겼거나 지운 것 같습니다.')
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return tr('파일을 다룰 권한이 없습니다.')
  if (code === 'ENOSPC') return tr('디스크에 빈자리가 없습니다.')
  return code === 'EBUSY' ? tr('다른 프로그램이 쓰고 있습니다.') : code ? tr('파일을 다루지 못했습니다. ({code})', { code }) : message
}

/** 운영체제의 말에는 경로가 들어 있다. 창에는 우리말로 바꿔 알린다 */
export const said = <T>(work: Promise<T>): Promise<T> => work.catch((e: unknown) => {
  if (!(e as NodeJS.ErrnoException).code) throw e
  console.error('편집기의 파일', e)
  throw new Error(why(e))
})
