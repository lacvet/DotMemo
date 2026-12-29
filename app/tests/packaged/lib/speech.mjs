// 받아쓰기 확인이 쓰는 것: 소리 파일을 앱의 녹음으로 만들기, 엔진 프로세스 찾기
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { EncodedAudioPacketSource, EncodedPacket, FilePathTarget, Mp4OutputFormat, Output } from 'mediabunny'
import { writeTag } from '../../../src/shared/tools/voice-tag.ts'

const RATE = 16_000
const BLOCK = RATE / 50

/** 16kHz 모노 16비트 wav의 앞 seconds초 */
function head(file, seconds) {
  const wav = readFileSync(file)
  const at = wav.indexOf('data')
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== RATE || at < 0) throw new Error(`16kHz 모노 wav가 아닙니다: ${file}`)
  return wav.subarray(at + 8, at + 8 + seconds * RATE * 2)
}

/** 앱 화면의 AudioEncoder로 20ms 토막의 Opus를 만든다. 앱이 녹음할 때 쓰는 것과 같다 */
const encode = (w, pcm) => w.evaluate(async ([text, rate, block]) => {
  const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0))
  const samples = Float32Array.from(new Int16Array(bytes.buffer), (v) => v / 32768)
  const base64 = (b) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join(''))
  const packets = []
  let description = '', failed = null
  const enc = new AudioEncoder({
    error: (e) => { failed = e },
    output: (chunk, meta) => {
      const b = new Uint8Array(chunk.byteLength)
      chunk.copyTo(b)
      packets.push(base64(b))
      const d = meta?.decoderConfig?.description
      if (d && !description) description = base64(new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d))
    }
  })
  enc.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: 1, bitrate: 32_000 })
  for (let at = 0; at + block <= samples.length; at += block) {
    const data = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: block, numberOfChannels: 1, timestamp: (at / rate) * 1e6, data: samples.slice(at, at + block) })
    enc.encode(data)
    data.close()
  }
  await enc.flush()
  enc.close()
  if (failed) throw failed
  return { packets, description }
}, [pcm.toString('base64'), RATE, BLOCK])

/**
 * wav의 앞 seconds초를 앱이 알아보는 녹음(sNtn 꼬리표가 붙은 m4a)으로 만들어 기록에 붙인다. 파일 이름을 돌려준다.
 * 줄의 시각은 넣지 않는다
 */
export async function bringRecording(w, entry, wav, seconds, folder) {
  const pcm = head(wav, seconds)
  const { packets, description } = await encode(w, pcm)
  const startedAt = Date.now() - seconds * 1000
  const levels = Uint8Array.from({ length: seconds * 10 }, (_, i) => {
    let peak = 0
    for (let k = i * (RATE / 10); k < (i + 1) * (RATE / 10) && k * 2 < pcm.length; k++) peak = Math.max(peak, Math.abs(pcm.readInt16LE(k * 2)))
    return Math.min(255, peak >> 7)
  })
  const two = (n) => String(n).padStart(2, '0'), d = new Date(startedAt)
  const name = `voice_${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}_5ea7c0de.m4a`
  const file = join(folder, name)
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new FilePathTarget(file) })
  const audio = new EncodedAudioPacketSource('opus')
  out.addAudioTrack(audio)
  out.setMetadataTags({ raw: { sNtn: writeTag({ startedAt, duration: seconds * 1000, body: 0, levels, marks: [] }) } })
  await out.start()
  const config = { codec: 'opus', numberOfChannels: 1, sampleRate: 48_000, description: Buffer.from(description, 'base64') }
  for (const [i, p] of packets.entries()) await audio.add(new EncodedPacket(Buffer.from(p, 'base64'), 'key', i * 0.02, 0.02), i ? undefined : { decoderConfig: config })
  await out.finalize()
  await w.evaluate(([e, f]) => window.snotion.attachments.addFiles(e, [f]), [entry, file])
  rmSync(file, { force: true })
  return name
}

const lines = (cmd, args) => { try { return execFileSync(cmd, args).toString().trim().split('\n').filter(Boolean) } catch { return [] } }
/** 이 파일을 열고 있는 프로세스. 받아쓰기 파일을 쥔 것이 엔진 프로세스다 */
export const holders = (file) => lines('/usr/sbin/lsof', ['-t', file]).map(Number)
export const childrenOf = (pid) => lines('/usr/bin/pgrep', ['-P', String(pid)]).map(Number)
export const running = (pid) => { try { process.kill(pid, 0); return true } catch { return false } }
