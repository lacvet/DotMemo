/** Office 파일(OOXML)을 여는 일. ZIP 검사는 ZipReader가 한다 */
import { open } from 'node:fs/promises'
import { posix } from 'node:path'
import { ZipReader } from '../../data/zip'
import { ReadFailure } from './part'
import { walkXml, type XmlHandlers } from './xml'

/** 예전 Office 형식과, 암호를 건 Office 파일의 머리 */
const COMPOUND = Buffer.from('d0cf11e0a1b11ae1', 'hex')

export interface Office {
  names: readonly string[]
  /** 그 부분이 없으면 false */
  xml(name: string, on: XmlHandlers, stopped?: () => boolean): Promise<boolean>
  /** name에 딸린 관계. id → 가리키는 부분의 이름 */
  rels(name: string): Promise<Map<string, { target: string; type: string }>>
}

/** 'r:id'처럼 접두어가 붙은 관계 번호 */
export const relId = (attrs: Readonly<Record<string, string>>): string => Object.entries(attrs).find(([k]) => k.endsWith(':id'))?.[1] ?? ''

async function isCompound(file: string): Promise<boolean> {
  const handle = await open(file, 'r')
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(8), 0)
    return bytesRead === 8 && buffer.equals(COMPOUND)
  } finally {
    await handle.close()
  }
}

export async function withOffice<T>(file: string, use: (office: Office) => Promise<T>): Promise<T> {
  if (await isCompound(file)) throw new ReadFailure('locked')
  const zip = await ZipReader.open(file).catch((e: unknown) => {
    throw (e as NodeJS.ErrnoException).syscall ? e : new ReadFailure('broken', e)
  })
  const xml: Office['xml'] = async (name, on, stopped) => {
    const entry = zip.find(name)
    if (!entry) return false
    await walkXml(await zip.stream(entry), on, stopped)
    return true
  }
  const office: Office = {
    names: zip.entries.map((e) => e.name),
    xml,
    async rels(name) {
      const found = new Map<string, { target: string; type: string }>()
      await xml(posix.join(posix.dirname(name), '_rels', `${posix.basename(name)}.rels`), {
        open(tag, a) {
          if (tag !== 'Relationship' || !a['Id'] || !a['Target'] || a['TargetMode'] === 'External') return
          const to = a['Target']
          found.set(a['Id'], { target: to.startsWith('/') ? to.slice(1) : posix.join(posix.dirname(name), to), type: a['Type'] ?? '' })
        }
      })
      return found
    }
  }
  try {
    return await use(office)
  } catch (e) {
    // 압축이 깨졌으면 흘려 읽는 도중에 오류가 난다. 디스크에서 난 오류는 그대로 둔다
    if (e instanceof ReadFailure || (e as NodeJS.ErrnoException).syscall) throw e
    throw new ReadFailure('broken', e)
  } finally {
    zip.close()
  }
}
