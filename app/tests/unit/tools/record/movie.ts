/** 시험용 MP4. 코덱 없이 묶음만 만든다: 1초마다 바로 시작할 수 있는 장면이 있고, 소리가 함께 간다 */
import { EncodedAudioPacketSource, EncodedPacket, EncodedVideoPacketSource, Mp4OutputFormat, Output } from 'mediabunny'
import { type MediaPort, targetOf } from '../../../../src/renderer/src/features/tools/common/media'

const AVCC = new Uint8Array([1, 0x42, 0, 0x1e, 0xff, 0xe1, 0, 10, 0x67, 0x42, 0, 0x1e, 0x95, 0xa8, 0x14, 0x01, 0x6e, 0x40, 1, 0, 4, 0x68, 0xce, 0x3c, 0x80])
const FPS = 30
/** 소리 한 묶음은 1024표본이다 */
const RATE = 48_000
const BLOCK = 1024 / RATE

/** 앞 네 바이트는 길이, 그다음은 몇 번째 장인지 */
export function frameBytes(n: number, key: boolean, size = 60): Uint8Array {
  const b = new Uint8Array(size)
  const v = new DataView(b.buffer)
  v.setUint32(0, size - 4)
  b[4] = key ? 0x65 : 0x41
  v.setUint32(5, n)
  return b
}
export const numberOf = (b: Uint8Array): number => new DataView(b.buffer, b.byteOffset).getUint32(5)

export interface MovieOptions {
  seconds: number
  /** 끝맺지 않는다. 쓰다가 꺼진 것과 같다 */
  cut?: boolean
  frame?: number
  each?: (second: number) => void
}
export async function makeMovie(port: MediaPort, file: number, o: MovieOptions): Promise<void> {
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: 1 }), target: targetOf(port, file, false) })
  const video = new EncodedVideoPacketSource('avc')
  const audio = new EncodedAudioPacketSource('aac')
  out.addVideoTrack(video, { frameRate: FPS })
  out.addAudioTrack(audio)
  await out.start()
  let heard = 0
  for (let i = 0; i < o.seconds * FPS; i++) {
    const key = i % FPS === 0
    if (key) o.each?.(i / FPS)
    const t = i / FPS
    await video.add(new EncodedPacket(frameBytes(i, key, o.frame), key ? 'key' : 'delta', t, 1 / FPS),
      i ? undefined : { decoderConfig: { codec: 'avc1.42001e', codedWidth: 640, codedHeight: 352, description: AVCC } })
    for (; heard * BLOCK <= t; heard++)
      await audio.add(new EncodedPacket(new Uint8Array(24).fill(heard & 255), 'key', heard * BLOCK, BLOCK),
        heard ? undefined : { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: RATE, description: new Uint8Array([0x11, 0x90]) } })
  }
  if (!o.cut) await out.finalize()
}
