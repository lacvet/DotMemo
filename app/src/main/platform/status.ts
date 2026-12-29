/** 설정의 '상태 확인'에 쓰는 값. Electron에 의존하지 않는다 */
import { constants } from 'node:os'
import { dirname, join } from 'node:path'
import type { AppStatus } from '../../shared/types'
import type { Note, Os } from './os'

const HEAD = /^(\d{4}-\d\d-\d\dT[\d:.]+Z) \[([^\]\n]{1,40})\] (.*)$/
/** 앱 안의 파일과 줄. 앞의 설치 폴더에는 사용자 이름이 들어 있다 */
const PLACE = /[/\\]out[/\\](?:shell[/\\])?((?:main|preload|renderer)[/\\][\w./\\-]+:\d+):\d+\)?$/
const KIND = /^((?:[A-Z][A-Za-z]{0,30})?(?:Error|Exception))\b/
const CODE = /^\w+(?: \[(\w+)\])?: (?:([A-Z][A-Z0-9_]+):)?/
const isCode = (c: string | undefined): c is string => !!c && (c in constants.errno || /^ERR_[A-Z_]{1,40}$/.test(c))

/** error.log의 끝에서 최근 오류를 읽는다. 때, 종류, 앱 안의 파일과 줄만 남기고 설명은 버린다 */
export function parseErrors(log: string, limit = 5): AppStatus['errors'] {
  const out: AppStatus['errors'] = []
  for (const line of log.split('\n')) {
    const head = HEAD.exec(line)
    if (head) {
      const [, at, where, text] = head
      const code = CODE.exec(text!)
      out.push({ at: at!, where: where!, kind: [KIND.exec(text!)?.[1], [code?.[1], code?.[2]].find(isCode)].filter(Boolean).join(' '), places: [] })
      continue
    }
    const last = out.at(-1)
    const place = /^\s+at /.test(line) ? PLACE.exec(line.trim())?.[1] : undefined
    if (last && place && last.places.length < 3) last.places.push(place.replaceAll('\\', '/'))
  }
  return out.slice(-limit).reverse()
}

export function installKind(o: { platform: string; packaged: boolean; portable: string | undefined; execPath: string; exists: (p: string) => boolean }): AppStatus['install'] {
  if (!o.packaged) return 'dev'
  if (o.platform !== 'win32') return 'mac'
  if (o.portable) return 'portable'
  // 설치 프로그램만 제거 프로그램을 함께 둔다
  return o.exists(join(dirname(o.execPath), 'Uninstall DotMemo.exe')) ? 'installed' : 'zip'
}

/** 알림을 띄우고 결과를 기억한다. 실패는 로그에 남긴다 */
export class Notifier {
  last: AppStatus['notification'] = null
  constructor(private os: Pick<Os, 'notify'>, private onError: (where: string, e: unknown) => void, private now = (): Date => new Date()) {}

  show(n: Note): void {
    const mine: NonNullable<AppStatus['notification']> = { at: this.now().toISOString(), state: 'sent' }
    this.last = mine
    this.os.notify(n, (error) => {
      mine.state = error === null ? 'shown' : 'failed'
      if (error !== null) this.onError('notification', new Error(error))
    })
  }
}
