/** 받아쓰기의 숨은 창. 녹음을 5분씩 풀어 16kHz 모노로 만들고, 조각으로 잘라 엔진에 바로 보낸다. 글은 보지 않는다 */
import { api } from '../../../../lib/api'
import { Cutter, loudest, type Piece, QUIET_DB, RATE, Resampler } from '../../../../../../shared/tools/pieces'
import { type MediaFile, openFile } from '../../common/media/reader'

/** 한 번에 푸는 길이(초). 다 푼 뒤에는 풀개를 닫아 오래 기다려도 빼앗기지 않는다 */
const CHUNK = 300
/** 가운데부터 이을 때 이만큼 앞에서 읽는다(초) */
const LEAD = 1

export function mount(): void {
  // 통로는 함수로 받을 수 없어 창의 말로 온다. 달라고 하기 전에 듣는다
  const port = new Promise<MessagePort>((resolve) => {
    window.addEventListener('message', (e) => {
      if (e.source === window && e.data === 'snotion:port') resolve(e.ports[0]!)
    })
  })
  void run(port).catch((e: unknown) => api.voice.hearEnd(e instanceof Error ? e.message : String(e)))
}

async function run(opening: Promise<MessagePort>): Promise<void> {
  const job = await api.voice.hearJob()
  const port = await opening
  const file = await openFile(job.bytes, (from, to) => api.voice.get(job.file, from, to))
  let taken: () => void = () => {}
  port.onmessage = () => taken()
  const send = async (piece: Piece): Promise<void> => {
    const next = new Promise<void>((resolve) => (taken = resolve))
    const pcm = loudest(piece.pcm) < QUIET_DB ? null : piece.pcm
    port.postMessage({ type: 'piece', from: piece.from / RATE, to: (piece.from + piece.pcm.length) / RATE, pcm })
    // 엔진이 이것을 시작하면 다음 것을 만든다
    await next
  }
  const cutter = new Cutter(job.from)
  for await (const samples of sound(file, job.from)) for (const piece of cutter.push(samples)) await send(piece)
  for (const piece of cutter.end()) await send(piece)
  port.postMessage({ type: 'end' })
}

const mono = (channels: Float32Array[]): Float32Array => {
  const [first, ...rest] = channels
  if (!rest.length) return first!
  return first!.map((v, i) => rest.reduce((sum, c) => sum + c[i]!, v) / channels.length)
}

/** from(16kHz의 번호)부터의 소리. 블록의 시각으로 자리를 잡아, 어디서 시작해도 같은 값이 나온다 */
async function* sound(file: MediaFile, from: number): AsyncGenerator<Float32Array, void> {
  let resampler: Resampler | null = null
  /** 다음에 올 표본의 번호(녹음의 빠르기) */
  let next = 0
  for (let at = Math.max(0, from / RATE - LEAD); at < file.duration; at += CHUNK) {
    const out: Float32Array[] = []
    for await (const block of file.sounds(at, Math.min(at + CHUNK, file.duration))) {
      const start = Math.round(block.time * block.rate)
      if (!resampler) {
        resampler = new Resampler(block.rate, start, from)
        next = start
      }
      const samples = mono(block.channels)
      // 앞 토막과 겹친 것은 버리고, 빈 틈은 조용한 소리로 채운다
      if (start > next) out.push(resampler.push(new Float32Array(start - next)))
      if (start + samples.length <= next) continue
      out.push(resampler.push(samples.subarray(Math.max(0, next - start))))
      next = start + samples.length
    }
    yield* out
  }
  if (resampler) yield resampler.end()
}
