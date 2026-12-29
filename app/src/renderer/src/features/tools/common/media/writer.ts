/** 편집한 영상을 만드는 쪽. 캔버스에 그린 장과 섞은 소리를 받아 H.264와 AAC로 묶는다. 다 되기를 기다리지 않고 바로 디스크에 쓴다 */
import { AudioSample, AudioSampleSource, canEncodeAudio, Mp4OutputFormat, Output, StreamTarget, VideoSample, VideoSampleSource } from 'mediabunny'
import { type Bytes, tight } from './port'
import './setup'

const CHUNK = 4 * 1024 * 1024
/** 받은 쪽에서 자리를 옮기기 쉽게 이만큼마다(초) 바로 시작할 수 있는 장을 둔다 */
const KEY = 2
const SOUND_RATE = 48_000
const SOUND_BITS = 160_000

export interface MovieOptions {
  /** 1초의 장 수. 장마다의 시각을 여기에 맞춘다. 고르지 않은 시각을 그대로 두려면 주지 않는다 */
  rate?: number
  key?: number
  bits: number
  sound: boolean
  /** 하드웨어 인코더를 쓰지 않는다 */
  soft: boolean
  write(at: number, bytes: Bytes): Promise<void>
}
export interface Movie {
  /** 캔버스에 지금 그려진 것이나 영상 장을 한 장으로 더한다. 영상 장은 닫는다. 뒤가 밀리면 기다린다 */
  shot(image: OffscreenCanvas | VideoFrame, time: number, long: number): Promise<void>
  sound(time: number, left: Float32Array, right: Float32Array): Promise<void>
  /** 끝맺고 파일의 크기를 준다 */
  finish(): Promise<number>
  cancel(): Promise<void>
}
export const canMakeSound = (): Promise<boolean> => canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SOUND_RATE, bitrate: SOUND_BITS })

export async function makeMovie(o: MovieOptions): Promise<Movie> {
  let size = 0
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(new WritableStream({
      write({ data, position }) {
        size = Math.max(size, position + data.byteLength)
        return o.write(position, tight(data))
      }
    }), { chunked: true, chunkSize: CHUNK })
  })
  const video = new VideoSampleSource({
    codec: 'avc', bitrate: o.bits, keyFrameInterval: o.key ?? KEY, hardwareAcceleration: o.soft ? 'prefer-software' : 'no-preference'
  })
  output.addVideoTrack(video, o.rate === undefined ? {} : { frameRate: o.rate })
  const audio = o.sound ? new AudioSampleSource({ codec: 'aac', bitrate: SOUND_BITS }) : null
  if (audio) output.addAudioTrack(audio)
  await output.start()
  return {
    async shot(image, time, long) {
      const s = image instanceof VideoFrame ? new VideoSample(image, { timestamp: time, duration: long }) : new VideoSample(image, { timestamp: time, duration: long })
      try {
        await video.add(s)
      } finally {
        s.close()
      }
    },
    async sound(time, left, right) {
      const data = new Float32Array(left.length * 2)
      data.set(left)
      data.set(right, left.length)
      const s = new AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: SOUND_RATE, timestamp: time })
      try {
        await audio?.add(s)
      } finally {
        s.close()
      }
    },
    async finish() {
      await output.finalize()
      return size
    },
    cancel: () => output.cancel()
  }
}
