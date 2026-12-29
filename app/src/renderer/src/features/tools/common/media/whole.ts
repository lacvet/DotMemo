/** 쓰다가 꺼진 MP4가 어디까지 성한지 본다. 가운데가 상하면 읽는 쪽은 거기서 끝난 줄 알고 멈추므로, 뒤에 남은 것을 여기서 찾는다 */
import type { MediaPort } from './port'

const HEAD = 16
const LOOK = 4 * 1024 * 1024

/** 상자의 크기. 머리말이 아니면 null */
function sizeOf(head: Uint8Array): number | null {
  if (head.byteLength < 8 || head.subarray(4, 8).some((c) => c < 0x20 || c > 0x7e)) return null
  const v = new DataView(head.buffer, head.byteOffset, head.byteLength)
  const size = v.getUint32(0)
  // 1이면 진짜 크기가 뒤의 8바이트에 있다
  if (size !== 1) return size < 8 ? null : size
  return head.byteLength < HEAD ? null : Number(v.getBigUint64(8))
}
/** 맨 바깥 상자의 머리말만 따라간다. 성한 데까지의 크기를 준다. 상한 곳 뒤에 내용이 남아 있으면 null */
export async function wholeTo(port: MediaPort, file: number, bytes: number): Promise<number | null> {
  let at = 0
  while (at + 8 <= bytes) {
    const size = sizeOf(await port.get(file, at, Math.min(at + HEAD, bytes)))
    if (size === null) return (await blank(port, file, at, bytes)) ? at : null
    // 마지막 상자를 쓰다가 꺼졌다. 그 뒤에는 아무것도 없다
    if (at + size > bytes) return at
    at += size
  }
  return at
}
/** 전원이 끊기면 크기만 늘고 내용은 쓰이지 않은 끝이 남을 수 있다 */
async function blank(port: MediaPort, file: number, from: number, to: number): Promise<boolean> {
  for (let at = from; at < to; at += LOOK) if ((await port.get(file, at, Math.min(at + LOOK, to))).some((b) => b !== 0)) return false
  return true
}
