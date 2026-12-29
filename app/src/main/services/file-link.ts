/**
 * 본문의 파일 링크 열기. 누르기 전에는 파일도 서버도 확인하지 않는다.
 * 윈도우는 공유 폴더에 접속하는 것만으로 로그인 정보의 해시를 상대 서버에 보낼 수 있으므로, 처음 여는 서버는 먼저 묻는다.
 */
import { pathToFileURL } from 'node:url'
import type { FileLinkResult } from '../../shared/types'
import { readFileLink, readServers, type FilePlace } from '../../shared/file-link'
import { canOpen } from './open-file'

export interface FileHost {
  win: boolean
  stat(path: string): Promise<{ mode: number; isDirectory(): boolean }>
  realpath(path: string): Promise<string>
  /** 열지 못하면 이유, 열었으면 빈 글 */
  open(path: string): Promise<string>
  show(path: string): void
}
/** 맥에 연결한 공유 디스크는 모든 파일에 실행 권한이 붙어 있다. 문서는 권한과 상관없이 연다 */
const DOCUMENT = /\.(?:xlsx?|csv|tsv|docx?|pptx?|hwpx?|pdf|txt|md|rtf|od[tsp]|png|jpe?g|gif|bmp|webp|tiff?|heic|mp[34]|mov|m4a|wav|zip)$/i

/** 앱이 녹화한 영상 */
const RECORDED = /[\\/]media[\\/](record_\d{8}_\d{6}[^\\/]*\.mp4)$/i

interface Look { dir: boolean; mode: number; real: string }

export class FileLinks {
  /** 서버나 드라이브마다 확인은 한 번에 하나만 한다. 끊긴 서버를 여러 번 눌러도 작업 스레드를 다 쓰지 않는다 */
  private looking = new Map<string, Promise<unknown>>()

  /** media: 녹화한 파일의 이름 → 지금 데이터 폴더에서 있을 자리 */
  constructor(private host: () => FileHost, private servers: { read(): string; write(v: string): void }, private wait = 5000, private media?: (name: string) => string) {}

  private allowed(): string[] {
    return readServers(this.servers.read())
  }

  async open(ref: string, o: { reveal?: boolean; allow?: string } = {}): Promise<FileLinkResult> {
    const host = this.host()
    const place = await this.recorded(host, readFileLink(ref))
    if (!place || (place.os === 'win') !== host.win) return { status: 'elsewhere' }
    const { server } = place
    if (server && !this.allowed().includes(server)) {
      if (o.allow !== server) return { status: 'ask', server }
      this.servers.write(JSON.stringify([...this.allowed(), server]))
    }
    const found = await this.look(host, place)
    if (typeof found === 'string') return { status: found }
    const safe = found.dir ? this.canEnter(host, place) : [place.path, found.real].every((p) => canOpen(p, host.win ? 0 : found.mode) || (canOpen(p, 0) && DOCUMENT.test(p)))
    // 폴더 경로 끝에 '\'가 없으면 윈도우가 같은 이름의 실행 파일을 열 수 있다
    const path = found.dir && host.win && !place.path.endsWith('\\') ? `${place.path}\\` : place.path
    if (!o.reveal && safe && !(await host.open(path))) return { status: 'opened' }
    host.show(place.path)
    return { status: 'shown' }
  }

  /** 데이터 폴더를 옮겼거나 다른 컴퓨터에서 적은 녹화 링크는 지금 폴더에서 이름으로 찾는다. 본문은 고치지 않는다 */
  private async recorded(host: FileHost, place: FilePlace | null): Promise<FilePlace | null> {
    const name = place && RECORDED.exec(place.path)?.[1]
    const path = name && this.media?.(name)
    if (!path || path === place.path) return place
    const here = await host.stat(path).then(() => true, () => false)
    return here ? readFileLink(host.win ? path : pathToFileURL(path).href) : place
  }

  /** 맥의 앱과 설정 패널은 폴더처럼 보이지만 열면 실행된다 */
  private canEnter(host: FileHost, place: FilePlace): boolean {
    return host.win || !/\.[a-z]\w*$/i.test(place.name)
  }

  private async look(host: FileHost, place: FilePlace): Promise<Look | 'missing' | 'slow'> {
    const root = place.server ?? /^(?:[A-Z]:|\/Volumes\/[^/]+|\/)/.exec(place.path)![0]
    let late = false
    const before = this.looking.get(root)
    const work = (async (): Promise<Look | 'missing' | 'slow'> => {
      await before
      if (late) return 'slow'
      try {
        const s = await host.stat(place.path)
        return { dir: s.isDirectory(), mode: s.mode, real: await host.realpath(place.path).catch(() => place.path) }
      } catch (e) {
        // 윈도우는 서버를 찾지 못한 것을 ENOENT가 아닌 오류로 알릴 때가 있다
        return place.server && !/^(?:ENOENT|ENOTDIR|EACCES|EPERM)$/.test((e as NodeJS.ErrnoException).code ?? '') ? 'slow' : 'missing'
      }
    })()
    this.looking.set(root, work)
    void work.then(() => { if (this.looking.get(root) === work) this.looking.delete(root) })
    let timer: NodeJS.Timeout | undefined
    const limit = new Promise<'slow'>((r) => { timer = setTimeout(() => { late = true; r('slow') }, this.wait) })
    return Promise.race([work, limit]).finally(() => clearTimeout(timer))
  }
}
