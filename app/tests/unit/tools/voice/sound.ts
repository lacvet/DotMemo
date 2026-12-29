/** 시험용 M4A. 코덱 없이 Opus 묶음만 만든다. 20ms마다 하나이고, 앞 네 바이트가 몇 번째인지다 */
import { EncodedAudioPacketSource, EncodedPacket, Mp4OutputFormat, Output } from 'mediabunny'
import { type MediaPort, targetOf } from '../../../../src/renderer/src/features/tools/common/media'

export const BLOCK = 0.02
/** 32kbps */
const SIZE = 80
const RATE = 48_000
/** 채널 1, 앞에서 버릴 표본 312 */
const HEAD = new Uint8Array([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64, 1, 1, 0x38, 0x01, 0x80, 0xbb, 0, 0, 0, 0, 0])

/** cut: 끝맺지 않는다. 쓰다가 꺼진 것과 같다 */
export async function makeSound(port: MediaPort, file: number, seconds: number, cut = false): Promise<void> {
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: 'fragmented', minimumFragmentDuration: 1 }), target: targetOf(port, file, false) })
  const audio = new EncodedAudioPacketSource('opus')
  out.addAudioTrack(audio)
  await out.start()
  for (let i = 0; i < Math.round(seconds / BLOCK); i++) {
    const b = new Uint8Array(SIZE)
    new DataView(b.buffer).setUint32(0, i)
    await audio.add(new EncodedPacket(b, 'key', i * BLOCK, BLOCK), i ? undefined : { decoderConfig: { codec: 'opus', numberOfChannels: 1, sampleRate: RATE, description: HEAD } })
  }
  if (!cut) await out.finalize()
}
