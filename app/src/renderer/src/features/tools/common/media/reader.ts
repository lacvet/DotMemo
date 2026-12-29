/** 편집기가 쓰는 읽개. 영상의 장과 소리를 시각으로 꺼낸다. 파일은 구간으로만 읽어 큰 영상도 통째로 올리지 않는다 */
import { ALL_FORMATS, type AudioSample, AudioSampleSink, CustomSource, Input, type VideoSample, VideoSampleSink } from 'mediabunny'
import type { Bytes } from './port'
import './setup'
import { tr } from '../../../../../../shared/i18n'

const CACHE = 16 * 1024 * 1024
/** 장이 가진 시각과 찾는 시각은 소수라 조금 어긋날 수 있다 */
const NEAR = 1e-4
/** 소리는 정해진 크기로 묶여 영상보다 조금 길게 끝난다. 이만큼까지는 영상의 길이를 따른다 (초) */
const TAIL = 0.1

export interface Shot {
  /** 초 */
  time: number
  long: number
  /** 그릴 수 있는 그림. 돌려 찍은 영상은 바로 세운다. 다 그리면 close를 부른다 */
  frame(): VideoFrame | OffscreenCanvas
  close(): void
}
export interface SoundBlock {
  time: number
  rate: number
  channels: Float32Array[]
}
export interface MediaFile {
  duration: number
  /** 영상이 없으면 0 */
  width: number
  height: number
  sound: boolean
  /** 이 시각이나 그 앞의 장 */
  shot(time: number): Promise<Shot | null>
  /** 이 시각의 장부터 차례로 */
  shots(from: number): AsyncGenerator<Shot, void>
  /** 시각마다 한 장. 시각이 차례대로면 장마다 한 번만 푼다 */
  shotsAt(times: Iterable<number>): AsyncGenerator<Shot | null, void>
  sounds(from: number, to: number): AsyncGenerator<SoundBlock, void>
  close(): void
}
function upright(s: VideoSample): VideoFrame | OffscreenCanvas {
  if (!s.rotation && !s.flip) return s.toVideoFrame()
  const c = new OffscreenCanvas(s.displayWidth, s.displayHeight)
  s.draw(c.getContext('2d')!, 0, 0)
  return c
}
const shotOf = (s: VideoSample): Shot => ({ time: s.timestamp, long: s.duration, frame: () => upright(s), close: () => s.close() })
function blockOf(s: AudioSample): SoundBlock {
  const channels = Array.from({ length: s.numberOfChannels }, (_, planeIndex) => {
    const out = new Float32Array(s.numberOfFrames)
    s.copyTo(out, { planeIndex, format: 'f32-planar' })
    return out
  })
  const block = { time: s.timestamp, rate: s.sampleRate, channels }
  s.close()
  return block
}

export async function openFile(bytes: number, read: (from: number, to: number) => Promise<Bytes>, soft = false): Promise<MediaFile> {
  const input = new Input({ formats: ALL_FORMATS, source: new CustomSource({ getSize: () => bytes, read, maxCacheSize: CACHE, prefetchProfile: 'fileSystem' }) })
  try {
    if (!(await input.canRead())) throw new Error(tr('읽을 수 없는 형식입니다. 문서 보안이 걸렸거나 상한 파일일 수 있습니다.'))
    const [video, audio] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()]
    if (video && !(await video.canDecode())) throw new Error(tr('이 컴퓨터에서 풀 수 없는 영상입니다.{x}', { x: video.codec ? ` (${video.codec})` : '' }))
    const hears = !!audio && (await audio.canDecode())
    if (!video && !hears) throw new Error(audio ? tr('이 컴퓨터에서 풀 수 없는 소리입니다.') : tr('영상이나 소리가 들어 있지 않은 파일입니다.'))
    const shots = video && new VideoSampleSink(video, { hardwareAcceleration: soft ? 'prefer-software' : 'no-preference' })
    const sounds = hears ? new AudioSampleSink(audio) : null
    const start = video ? await video.getFirstTimestamp() : 0
    const [all, seen] = [await input.computeDuration(), video ? await video.computeDuration() : 0]
    return {
      duration: video && all - seen < TAIL ? seen : all, width: video?.displayWidth ?? 0, height: video?.displayHeight ?? 0, sound: hears,
      async shot(time) {
        // 첫 장이 조금 늦게 시작하는 영상이 있다. 그 앞은 첫 장으로 채운다
        const s = await shots?.getSample(Math.max(start, time + NEAR))
        return s ? shotOf(s) : null
      },
      async *shots(from) {
        if (shots) for await (const s of shots.samples(Math.max(start, from + NEAR))) yield shotOf(s)
      },
      async *shotsAt(times) {
        function* near(): Generator<number> {
          for (const t of times) yield Math.max(start, t + NEAR)
        }
        if (shots) for await (const s of shots.samplesAtTimestamps(near())) yield s ? shotOf(s) : null
      },
      async *sounds(from, to) {
        if (sounds) for await (const s of sounds.samples(from, to)) yield blockOf(s)
      },
      close: () => input.dispose()
    }
  } catch (e) {
    input.dispose()
    throw e
  }
}
