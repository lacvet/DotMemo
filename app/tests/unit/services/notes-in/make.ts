/** 다른 앱이 내보낸 모양의 시험 자료. 글은 모두 지어냈다 */
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { ZipFile } from 'yazl'
import { tempDir } from '../helpers'

export type Files = Record<string, string | Buffer>
export function folder(files: Files, name = '자료'): string {
  const root = join(tempDir(), name)
  mkdirSync(root)
  for (const [p, data] of Object.entries(files)) {
    mkdirSync(dirname(join(root, p)), { recursive: true })
    writeFileSync(join(root, p), data)
  }
  return root
}
export async function zip(files: Files, name = 'export.zip'): Promise<string> {
  const at = join(tempDir(), name)
  const z = new ZipFile()
  for (const [p, data] of Object.entries(files)) z.addBuffer(Buffer.from(data as string), p, { mtime: new Date(2026, 3, 13, 9, 0) })
  z.end()
  await pipeline(z.outputStream, createWriteStream(at))
  return at
}
export function tar(files: Files, name = 'notes.jex'): string {
  const parts: Buffer[] = []
  for (const [p, d] of Object.entries(files)) {
    const data = Buffer.from(d as string)
    const h = Buffer.alloc(512)
    h.write(p, 0)
    h.write('0000644\0', 100)
    h.write(`${data.length.toString(8).padStart(11, '0')}\0`, 124)
    h.write('0', 156)
    h.write('ustar\x0000', 257)
    parts.push(h, data, Buffer.alloc((512 - (data.length % 512)) % 512))
  }
  const at = join(tempDir(), name)
  writeFileSync(at, Buffer.concat([...parts, Buffer.alloc(1024)]))
  return at
}
