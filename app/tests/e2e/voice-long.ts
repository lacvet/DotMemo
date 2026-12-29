/**
 * 긴 녹음을 지어낸다. 앱 안에서 짧은 소리와 고요함을 한 토막씩 만들고, 그것을 몇 시간 길이로 이어 붙인다.
 * 만든 파일은 다른 컴퓨터에서 맞추기로 온 녹음과 같다. 기록에 붙이면 앱이 곁들인 시각과 물결을 읽어 표를 채운다
 */
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { EncodedAudioPacketSource, EncodedPacket, FilePathTarget, Mp4OutputFormat, Output } from 'mediabunny'
import { voiceName } from '../../src/shared/tools/voice'
import { writeTag } from '../../src/shared/tools/voice-tag'
import { digest, hashOf, linesOf } from '../../src/shared/voice-lines'
import { dir, page } from './voice-rig'

const BLOCK = 0.02
const RATE = 48_000
interface Cuts { loud: string[]; quiet: string[]; head: string }

/** 1초짜리 소리와 고요함 */
const cuts = (): Promise<Cuts> => page.evaluate(async ([rate, block]) => {
  const text = (b: Uint8Array): string => btoa(String.fromCharCode(...b))
  const packets: Uint8Array[] = []
  let head = ''
  const enc = new AudioEncoder({
    error: (e) => { throw e },
    output: (chunk, meta) => {
      const b = new Uint8Array(chunk.byteLength)
      chunk.copyTo(b)
      packets.push(b)
      const d = meta?.decoderConfig?.description
      if (d && !head) head = text(new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer : d as ArrayBuffer))
    }
  })
  enc.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 32_000 })
  const n = rate * block
  for (let i = 0; i < 100; i++) {
    // 앞의 1초는 사람 목소리만 한 높이의 소리, 뒤의 1초는 고요함
    const x = Float32Array.from({ length: n }, (_, k) => (i < 50 ? 0.4 * Math.sin((2 * Math.PI * 200 * (i * n + k)) / rate) : 0))
    const data = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 1, timestamp: i * block * 1e6, data: x })
    enc.encode(data)
    data.close()
  }
  await enc.flush()
  enc.close()
  return { loud: packets.slice(0, 50).map(text), quiet: packets.slice(50, 100).map(text), head }
}, [RATE, BLOCK] as const)

export interface LongVoice {
  seconds: number
  /** 이 초에 소리가 나는지 */
  loud?(second: number): boolean
  /** 물결의 크기. 없으면 loud로 정한다 */
  level?(tenth: number): number
  marks: { at: number; line: number; kind?: 'line' | 'flag' }[]
  startedAt?: number
}
export async function bringVoice(entry: string, content: string, o: LongVoice): Promise<string> {
  const { loud = (s) => s % 7 !== 0, startedAt = Date.now() - o.seconds * 1000 } = o
  const { level = (t) => (loud(Math.floor(t / 10)) ? 150 + ((t * 37) % 70) : 20) } = o
  const made = await cuts()
  const bytes = (list: string[]): Uint8Array[] => list.map((x) => Uint8Array.from(Buffer.from(x, 'base64')))
  const [on, off, head] = [bytes(made.loud), bytes(made.quiet), Uint8Array.from(Buffer.from(made.head, 'base64'))]
  const lines = linesOf(content)
  const notes = writeTag({
    startedAt, duration: o.seconds * 1000, body: digest(content), levels: Uint8Array.from({ length: o.seconds * 10 }, (_, i) => level(i)),
    marks: o.marks.map((m) => ({ at: m.at, line: m.line, kind: m.kind ?? 'line', hash: hashOf(lines[m.line]) }))
  })
  const id = Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0')
  const file = join(dir, voiceName(id, new Date(startedAt)))
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new FilePathTarget(file) })
  const audio = new EncodedAudioPacketSource('opus')
  out.addAudioTrack(audio)
  out.setMetadataTags({ raw: { sNtn: notes } })
  await out.start()
  for (let i = 0; i < o.seconds * 50; i++) {
    const from = loud(Math.floor(i / 50)) ? on : off
    await audio.add(new EncodedPacket(from[i % 50]!, 'key', i * BLOCK, BLOCK), i ? undefined : { decoderConfig: { codec: 'opus', numberOfChannels: 1, sampleRate: RATE, description: head } })
  }
  await out.finalize()
  await page.evaluate(([e, f]) => window.snotion.attachments.addFiles(e, [f]), [entry, file] as const)
  rmSync(file, { force: true })
  return file.slice(dir.length + 1)
}

/** 계획의 시안과 같은 기록 */
export const MEETING = `참석자: 기획 둘, 디자인 하나, 운영 하나

## 논의
- 지금 가격표는 칸이 열둘이라 고르기 어렵다
- 세 묶음으로 줄이는 안: 기본, 표준, 넉넉
- 표준에 들어갈 기능을 먼저 정해야 한다
- 문의의 절반이 '무엇이 다른가'를 묻는다
- 이미 쓰는 사람의 값은 올해 안에는 바꾸지 않는다

## 결정 사항
- 묶음은 셋으로 한다

| 묶음 | 값 | 기능 | 누구에게 | 비고 | 언제부터 | 맡은 사람 |
|---|---|---|---|---|---|---|
| 기본 | 무료 | 기록, 할 일 | 처음 쓰는 사람 | 그대로 둔다 | 1월 | 기획 |
| 표준 | 월 5,000원 | 기본의 모두, 맞추기 | 팀 | 새로 만든다 | 2월 | 운영 |

\`\`\`ts
const plans = ['기본', '표준', '넉넉'].map((name, i) => ({ name, order: i, features: featuresOf(name), price: priceOf(name), since: sinceOf(name) }))
\`\`\`

## 할 일
- [ ] 표준 묶음의 기능 목록 만들기
- [ ] 안내 글 초안 쓰기
`
const at = (m: number, s: number): number => (m * 60 + s) * 1000
export const MARKS = [
  { at: at(0, 21), line: 0 }, { at: at(1, 48), line: 3 }, { at: at(6, 32), line: 4 }, { at: at(12, 40), line: 5 }, { at: at(12, 44), line: 5, kind: 'flag' as const }, { at: at(19, 5), line: 6 },
  { at: at(27, 51), line: 7 }, { at: at(27, 58), line: 7, kind: 'flag' as const }, { at: at(38, 20), line: 10 }, { at: at(39, 2), line: 14 }, { at: at(40, 11), line: 18 }, { at: at(41, 7), line: 22 }, { at: at(44, 36), line: 23 }
]
