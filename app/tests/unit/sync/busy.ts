/** 다른 프로그램이 연 파일을 흉내 내는 node:fs. 시험 파일에서 vi.mock('node:fs', …)으로 바꿔 끼운다 */

/** 윈도우에서 엑셀이 연 파일. 읽을 수는 있으나 옮기거나 지우지 못한다 */
export const locks = new Set<string>()
/** 읽은 파일의 차례 */
export const reads: string[] = []

type Fs = typeof import('node:fs')
export async function busyFs(load: () => Promise<Fs>): Promise<object> {
  const fs = await load()
  const busy = (p: unknown): void => { if (typeof p === 'string' && locks.has(p)) throw Object.assign(new Error('EBUSY'), { code: 'EBUSY' }) }
  const over = {
    renameSync: (a: string, b: string) => { busy(a); busy(b); fs.renameSync(a, b) },
    rmSync: (p: string, o?: import('node:fs').RmOptions) => { busy(p); fs.rmSync(p, o) },
    createReadStream: (p: string, o?: object) => { reads.push(p); return fs.createReadStream(p, o) }
  }
  return { ...fs, ...over, default: { ...fs, ...over } }
}
