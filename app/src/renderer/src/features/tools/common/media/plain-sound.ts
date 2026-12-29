/** 어느 재생기에서나 열리는 소리 파일을 만든다. 곁들인 글은 넣지 않는다 */
import { tr } from '../../../../../../shared/i18n'
import { canEncodeAudio, Conversion, Mp4OutputFormat, Output } from 'mediabunny'
import { inputOf, type MediaPort, targetOf } from './index'

/** 윈도우의 AAC 인코더는 96kbps부터 된다 */
const BITS = 96_000
const RATE = 48_000

export interface PlainOptions {
  from: { file: number; bytes: number }
  to: number
  progress(ratio: number): void
}
/** AAC로 바꾼다. AAC를 만들 수 없는 윈도우(N판)에서는 담은 그대로 옮긴다. 바꿨는지를 준다 */
export async function plainSound(port: MediaPort, o: PlainOptions): Promise<boolean> {
  const input = inputOf(port, o.from.file, o.from.bytes)
  try {
    // 하나로 만들지 못하는 인코더가 있으면 두 갈래로 만든다
    let channels = 0
    for (const n of [1, 2]) if (!channels && (await canEncodeAudio('aac', { numberOfChannels: n, sampleRate: RATE, bitrate: BITS }))) channels = n
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: targetOf(port, o.to, true) })
    const job = await Conversion.init({
      input, output, tags: {}, video: { discard: true }, showWarnings: false,
      ...(channels ? { audio: { codec: 'aac', bitrate: BITS, numberOfChannels: channels, sampleRate: RATE, forceTranscode: true } } : { copy: { mode: 'forced' } })
    })
    if (!job.isValid) throw new Error(tr('이 녹음은 다른 파일로 바꿀 수 없습니다.'))
    job.onProgress = o.progress
    await job.execute()
    return channels > 0
  } finally {
    input.dispose()
  }
}
