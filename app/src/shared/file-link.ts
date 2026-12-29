/** 컴퓨터와 공유 폴더에 있는 파일의 위치 ↔ 본문에 적는 주소. 글자만 다루고 파일이 있는지는 보지 않는다 */
import { trLater } from './i18n'

export interface FilePlace {
  /** 운영체제가 읽는 경로: C:\업무\견적서.xlsx, \\server\share\견적서.xlsx, /Users/… */
  path: string
  /** 본문에 적는 주소 */
  href: string
  name: string
  os: 'win' | 'mac'
  /** 공유 폴더가 있는 서버(소문자). 이 컴퓨터의 파일이면 null */
  server: string | null
}

/** 100MB가 넘어 첨부하지 못했다는 안내의 앞부분. 화면이 이 글을 보고 링크로 넣을지 묻는다 */
export const TOO_BIG = trLater('100MB를 초과하는 파일은 첨부할 수 없습니다')

const SERVER = /^[\p{L}\p{N}][\p{L}\p{N}._@-]*$/u
/** 윈도우 파일 이름에 쓸 수 없는 글자. ':'은 숨은 스트림(a.txt:b.exe)을 가리킬 수 있다 */
const NOT_WIN = /[<>:"|?*\p{Cc}]/u
/** 주소에서 다른 뜻이 되거나 마크다운과 섞이는 글자만 바꾼다. 한글은 읽을 수 있게 둔다 */
const ENCODE = /[\s%#?()<>[\]"`|\\]|&(?=#?\w+;)/g
/** 주소의 한 토막. 본문에 적힌 이름을 찾을 때도 이 모양으로 찾는다 */
export const encode = (s: string): string => s.replace(ENCODE, (c) => (c === '(' ? '%28' : c === ')' ? '%29' : encodeURIComponent(c)))
/** '100%.xlsx'처럼 바꾸지 않고 적은 %는 그대로 둔다 */
const decode = (s: string): string =>
  s.replace(/(?:%[0-9a-f]{2})+/gi, (x) => {
    try {
      return decodeURIComponent(x)
    } catch {
      return x
    }
  })
const lastName = (parts: string[]): string => parts.findLast(Boolean)!.normalize('NFC')

/** rest: 드라이브나 서버 뒤의 '/…' */
function winPlace(root: string, rest: string, server: string | null): FilePlace | null {
  const parts = rest.split('/')
  if (parts.some((p) => p === '.' || p === '..' || NOT_WIN.test(p)) || !parts.some(Boolean)) return null
  const tail = parts.filter((p, i) => p || i === 0 || i === parts.length - 1)
  return { path: root + tail.join('\\'), href: `${server ? `file://${root.slice(2)}` : `file:///${root}`}${tail.map(encode).join('/')}`, name: lastName(parts), os: 'win', server }
}
function macPlace(path: string): FilePlace | null {
  const parts = path.split('/')
  if (parts.some((p) => p === '.' || p === '..' || /\p{Cc}/u.test(p)) || /^[A-Za-z]:$/.test(parts[1]!) || !parts.some(Boolean)) return null
  return { path, href: `file://${parts.map(encode).join('/')}`, name: lastName(parts), os: 'mac', server: null }
}

/** 적힌 경로를 읽는다. 맥 경로는 사용자 폴더와 연결한 디스크만 본다('/회의'는 경로가 아니다) */
function readPath(raw: string): FilePlace | null {
  let m = /^([A-Za-z]:)([\\/].+)$/s.exec(raw)
  if (m) return winPlace(m[1]!.toUpperCase(), m[2]!.replaceAll('\\', '/'), null)
  m = /^\\\\([^\\/]+)([\\/].+)$/s.exec(raw)
  if (m) return SERVER.test(m[1]!) ? winPlace(`\\\\${m[1]}`, m[2]!.replaceAll('\\', '/'), m[1]!.toLowerCase()) : null
  return /^\/(?:Users|Volumes)\/[^/]+\/./.test(raw) ? macPlace(raw) : null
}
/** 본문의 주소나 경로가 가리키는 파일. 읽을 수 없으면 null */
export function readFileLink(ref: string): FilePlace | null {
  const raw = ref.trim()
  if (!/^file:/i.test(raw)) return readPath(raw)
  // 풀어 쓴 뒤에 서버인지 가른다. 먼저 가르면 %5C%5C로 적은 서버를 놓친다
  const s = decode(raw.slice(5).split(/[?#]/)[0]!.replaceAll('\\', '/')).replace(/^\/\/localhost(?=\/)/i, '')
  const drive = /^\/{0,3}([A-Za-z]:)(\/.+)$/s.exec(s)
  if (drive) return winPlace(drive[1]!.toUpperCase(), drive[2]!.replaceAll('\\', '/'), null)
  const share = /^(?:\/\/|\/{4,5})([^/\\]+)([/\\].+)$/s.exec(s)
  if (share) return readPath(`\\\\${share[1]}${share[2]}`)
  const local = /^(?:\/\/)?(\/[^/\\].*)$/s.exec(s)
  return local && macPlace(local[1]!)
}

/** 예전 앱은 첨부를 'attachments/기록 id/파일'의 절대 경로로 적었다 */
const ATTACHED = /[\\/]attachments[\\/][0-9a-f-]{32,36}[\\/][^\\/]+$/i
/** 첨부가 아니라 밖에 있는 파일의 주소인가. 읽을 수 없는 file: 주소도 기록 제목으로 보지 않도록 참이다 */
export const isFileLink = (ref: string): boolean => (/^\s*file:/i.test(ref) || !!readPath(ref.trim())) && !ATTACHED.test(decode(ref))

/** 연결해도 된다고 한 서버(v5_link_servers) */
export function readServers(saved: string | undefined): string[] {
  try {
    const v: unknown = JSON.parse(saved || '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** 본문에 적는 마크다운 */
export const fileLinkMd = (p: FilePlace): string => `[${p.name.replace(/[\\[\]`*$]/g, '\\$&')}](${p.href})`

/** 붙여 넣은 글이 경로 한 줄이면 그 파일. 탐색기의 '경로로 복사'는 따옴표로 감싼다 */
export function pastedFile(text: string, mac: boolean): FilePlace | null {
  const line = text.trim()
  if (/[\r\n]/.test(line)) return null
  const quoted = /^"([^"]+)"$/.exec(line)
  const place = readFileLink(quoted ? quoted[1]! : line)
  if (!place || (place.os === 'mac' && !mac)) return null
  // '…\견적서.xlsx 확인 바람'처럼 경로로 시작하는 문장은 글이다
  const sentence = !quoted && /\.[a-z]{2,5}\d?\s+\S/i.test(place.name) && !/\.[a-z]{2,5}\d?$/i.test(place.name)
  return sentence ? null : place
}
