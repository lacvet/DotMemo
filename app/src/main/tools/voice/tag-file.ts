/** M4A에서 곁들인 글만 읽는다. 상자의 머리말을 따라가므로 소리는 읽지 않는다. 다른 컴퓨터에서 온 파일이라 크기를 믿지 않는다 */
import { type FileHandle, open } from 'node:fs/promises'
import { TAG_MOST } from '../../../shared/tools/voice-tag'

interface Box { type: string; from: number; to: number }
/** 한 층에서 이보다 많이 넘기지 않는다. 조각으로 적힌 파일이면 1초에 둘씩 있다 */
const MOST_BOXES = 100_000
/** meta는 버전 4바이트 뒤에 상자가 온다 */
const PATH = [['moov', 0], ['udta', 0], ['meta', 4], ['ilst', 0], ['sNtn', 0]] as const
/** 자료의 종류와 언어 */
const DATA_HEAD = 8

async function read(f: FileHandle, from: number, long: number): Promise<Buffer> {
  const b = Buffer.alloc(long)
  const { bytesRead } = await f.read(b, 0, long, from)
  return b.subarray(0, bytesRead)
}
async function boxAt(f: FileHandle, at: number, end: number): Promise<Box | null> {
  const head = await read(f, at, 16)
  if (head.length < 8) return null
  const short = head.readUInt32BE(0)
  // 1이면 진짜 크기가 뒤의 8바이트에 있고, 0이면 끝까지다
  const size = short === 1 ? (head.length < 16 ? 0 : Number(head.readBigUInt64BE(8))) : short || end - at
  const skip = short === 1 ? 16 : 8
  return size < skip || at + size > end ? null : { type: head.toString('latin1', 4, 8), from: at + skip, to: at + size }
}
async function find(f: FileHandle, type: string, from: number, to: number): Promise<Box | null> {
  let at = from
  for (let i = 0; i < MOST_BOXES && at + 8 <= to; i++) {
    const box = await boxAt(f, at, to)
    if (!box || box.type === type) return box
    at = box.to
  }
  return null
}
export async function readTagText(path: string): Promise<string | null> {
  const f = await open(path, 'r')
  try {
    let [from, to] = [0, (await f.stat()).size]
    for (const [type, skip] of PATH) {
      const box = await find(f, type, from, to)
      if (!box) return null
      ;[from, to] = [box.from + skip, box.to]
    }
    const data = await find(f, 'data', from, to)
    if (!data || data.to - data.from <= DATA_HEAD || data.to - data.from > TAG_MOST) return null
    return (await read(f, data.from + DATA_HEAD, data.to - data.from - DATA_HEAD)).toString('utf8')
  } finally {
    await f.close()
  }
}
