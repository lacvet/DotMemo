/**
 * MP4와 M4A를 읽고 옮기는 일. mediabunny(MPL-2.0)를 감싼다. 다른 곳에서는 mediabunny를 부르지 않는다.
 * 옮기기와 자르기는 다시 인코드하지 않아 빠르고 화질이 그대로다.
 */
import { tr } from '../../../../../../shared/i18n'
import {
  Conversion, CustomSource, type EncodedPacket, EncodedPacketSink, Input, type MetadataTags, MP4, Mp4OutputFormat, Output, StreamTarget
} from 'mediabunny'
import { type MediaPort, tight } from './port'
import './setup'
import { wholeTo } from './whole'

export type { Bytes, MediaPort } from './port'
export { wholeTo } from './whole'

/** 영상에 곁들인 글을 두는 자리. 다른 프로그램은 지나친다 */
const NOTES = 'sNtn'
const CHUNK = 4 * 1024 * 1024
/** 앞뒤로 이만큼 어긋나도 같은 길이로 본다 */
const SAME = 0.2
/** 조각의 머리말이 없어져 줄어드는 크기. 재어 보면 화질과 상관없이 1초에 170바이트쯤이다. 이보다 많이 줄면 내용이 빠진 것이다 */
const LEAN = 500
const LEAN_BASE = 4096

/** chunked: 모아서 쓴다. 찍는 중에는 모으지 않아야 꺼져도 적게 잃는다 */
export const targetOf = (port: MediaPort, file: number, chunked: boolean): StreamTarget =>
  new StreamTarget(new WritableStream({ write: ({ data, position }) => port.put(file, position, tight(data)) }), chunked ? { chunked, chunkSize: CHUNK } : {})
export const inputOf = (port: MediaPort, file: number, bytes: number): Input =>
  new Input({ formats: [MP4], source: new CustomSource({ getSize: () => bytes, read: (from, to) => port.get(file, from, to), prefetchProfile: 'fileSystem' }) })

export interface Media {
  duration: number
  width: number
  height: number
  /** 곁들인 글 */
  notes: string | null
  /** 이 시각이나 그 앞에서 가장 가까운, 바로 시작할 수 있는 장면의 시각 */
  startAt(time: number): Promise<number>
  /** 이 시각보다 뒤에서 처음 나오는, 바로 시작할 수 있는 장면의 시각. 없으면 null */
  startAfter(time: number): Promise<number | null>
  close(): void
}
/** 소리만 있는 파일의 길이와 곁들인 글 */
export async function openSound(port: MediaPort, file: number, bytes: number): Promise<{ duration: number; notes: string | null }> {
  const input = inputOf(port, file, bytes)
  try {
    if (!(await input.getPrimaryAudioTrack())) throw new Error(tr('소리가 들어 있지 않은 파일입니다.'))
    return { duration: await input.computeDuration(), notes: await noteOf(input) }
  } finally {
    input.dispose()
  }
}
async function noteOf(input: Input): Promise<string | null> {
  const note = (await input.getMetadataTags()).raw?.[NOTES]
  return typeof note === 'string' ? note : null
}
export async function openMedia(port: MediaPort, file: number, bytes: number): Promise<Media> {
  const input = inputOf(port, file, bytes)
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track) throw new Error(tr('영상이 들어 있지 않은 파일입니다.'))
    const packets = new EncodedPacketSink(track)
    /** 시각은 소수라 같은 장면을 앞 장면으로 볼 수 있다. 조금 뒤에서 찾는다 */
    const keyAt = async (time: number): Promise<EncodedPacket | null> =>
      (await packets.getKeyPacket(time + 1e-4)) ?? (await packets.getFirstKeyPacket())
    return {
      duration: await input.computeDuration(), width: track.displayWidth, height: track.displayHeight, notes: await noteOf(input),
      async startAt(time) {
        return Math.max(0, (await keyAt(time))?.timestamp ?? 0)
      },
      async startAfter(time) {
        const key = await keyAt(time)
        return (key && (await packets.getNextKeyPacket(key))?.timestamp) ?? null
      },
      close: () => input.dispose()
    }
  } catch (e) {
    input.dispose()
    throw e
  }
}

export interface CopyOptions {
  from: { file: number; bytes: number }
  to: number
  /** 남길 구간(초). 시작은 startAt이 준 시각이어야 한다 */
  trim?: { start: number; end: number }
  notes?: string
  progress?: (ratio: number) => void
  signal?: AbortSignal
}
/** 다시 인코드하지 않고 보통 MP4로 옮긴다. 옮긴 길이(초)를 돌려준다 */
export async function copyMedia(port: MediaPort, o: CopyOptions): Promise<number> {
  const input = inputOf(port, o.from.file, o.from.bytes)
  try {
    const long = await input.computeDuration()
    // 상한 곳까지만 읽히면 앞뒤의 길이가 똑같이 짧아, 길이만 견주어서는 모른다
    const whole = o.trim ? 0 : await wholeTo(port, o.from.file, o.from.bytes)
    if (whole === null) throw new Error(tr('가운데가 상해 뒤쪽을 옮길 수 없습니다.'))
    let size = 0
    const put: MediaPort['put'] = (file, at, data) => {
      size = Math.max(size, at + data.byteLength)
      return port.put(file, at, data)
    }
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: targetOf({ ...port, put }, o.to, true) })
    const tags: MetadataTags = o.notes ? { raw: { [NOTES]: o.notes } } : {}
    // 잘라 낸 곳의 장면이 파일에 남지 않게 한다
    const job = await Conversion.init({
      input, output, tags, copy: { mode: 'forced', boundaryPolicy: 'shrink' }, ...(o.trim && { trim: o.trim }), showWarnings: false
    })
    if (!job.isValid || job.discardedTracks.length) throw new Error(tr('이 영상은 그대로 옮길 수 없습니다.'))
    if (o.progress) job.onProgress = o.progress
    const stop = (): void => void job.cancel()
    o.signal?.throwIfAborted()
    o.signal?.addEventListener('abort', stop)
    try {
      await job.execute()
    } finally {
      o.signal?.removeEventListener('abort', stop)
    }
    // 쓴 것을 다시 읽어 길이를 견준다. 앞의 파일은 이것이 맞은 뒤에만 치운다
    const made = inputOf(port, o.to, size)
    const got = await made.computeDuration().finally(() => made.dispose())
    const want = o.trim ? Math.min(o.trim.end, long) - o.trim.start : long
    if (Math.abs(got - want) > SAME) throw new Error(tr('옮긴 영상의 길이가 다릅니다.'))
    if (whole - size > long * LEAN + LEAN_BASE) throw new Error(tr('옮긴 영상에서 빠진 내용이 있습니다.'))
    return got
  } finally {
    input.dispose()
  }
}
