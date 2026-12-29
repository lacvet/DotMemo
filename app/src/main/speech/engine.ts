/** 엔진 프로세스 안에서 libwhisper를 열고 조각을 받아쓴다. 읽기 전에 막기(guard.ts)를 건다 */
import { createHash } from 'node:crypto'
import { closeSync, createReadStream, fstatSync, openSync, readSync } from 'node:fs'
import { createRequire } from 'node:module'
import { SPEECH_MODEL, type SpeechLang, type Word } from '../../shared/tools/speech'
import type { Guard } from './guard'
import { heardIn } from './heard-in'
import type { EngineFail } from './protocol'

export class EngineError extends Error {
  constructor(readonly reason: EngineFail, message: string) {
    super(message)
  }
}

interface Node {
  mode: number
  usedBytes: number
  stream_ops: object
}
/** 엔진의 js가 내놓는 것 가운데 쓰는 것 */
export interface Whisper {
  FS_createPath(parent: string, path: string, read: boolean, write: boolean): void
  FS_createDevice(parent: string, name: string, input: () => null): Node | undefined
  asrOpen(path: string, backend: string, threads: number): boolean
  asrSetSourceLanguage(language: string): void
  asrTranscribe(pcm: Float32Array, language: string): { words?: { t0: number; t1: number; text: string }[] }[]
  asrClose(): void
}
type Factory = (options: { print(line: string): void; printErr(line: string): void }) => Promise<Whisper>

/** 모델을 메모리에 옮기지 않고, 읽을 때마다 디스크에서 읽는 가상 파일. 옮기면 500MB를 두 번 든다 */
export function fromDisk(engine: Pick<Whisper, 'FS_createPath' | 'FS_createDevice'>, file: string): { path: string; close(): void } {
  const fd = openSync(file, 'r')
  const size = fstatSync(fd).size
  engine.FS_createPath('/', 'models', true, true)
  const node = engine.FS_createDevice('/models', 'm.gguf', () => null)
  if (!node?.stream_ops) throw new EngineError('engine', 'could not create the model file in the engine')
  node.mode = 0o100444 // 보통 파일, 읽기만
  node.usedBytes = size
  node.stream_ops = {
    open() {},
    close() {},
    llseek: (stream: { position: number }, offset: number, whence: number) => offset + (whence === 1 ? stream.position : whence === 2 ? size : 0),
    read: (_stream: unknown, buffer: Uint8Array, offset: number, length: number, position: number) => {
      const n = Math.max(0, Math.min(length, size - position))
      return n ? readSync(fd, buffer, offset, n, position) : 0
    }
  }
  return { path: '/models/m.gguf', close: () => closeSync(fd) }
}

const NO_MEMORY = /could not allocate|out of memory|cannot enlarge memory/i
const fail = (error: unknown): EngineError => {
  if (error instanceof EngineError) return error
  const text = String((error as Error)?.message ?? error)
  return new EngineError(NO_MEMORY.test(text) ? 'memory' : 'engine', text)
}

/** 엔진의 js를 읽어 wasm을 연다. 모델은 아직 읽지 않는다 */
export async function loadWhisper(guard: Guard, glue: string, log: (line: string) => void): Promise<Whisper> {
  try {
    const factory = createRequire(import.meta.url)(glue) as Factory
    const engine = await factory({ print: log, printErr: log })
    if (!guard.ready()) throw new EngineError('engine', 'the engine opened without the guard')
    guard.exposeHeap(engine)
    return engine
  } catch (e) {
    throw fail(e)
  }
}

export interface Engine {
  transcribe(pcm: Float32Array): Word[]
  close(): void
}

/** 엔진이 열렸다고 답해도 이 말이 있으면 모델이 맞지 않거나 읽지 못한 것이다 */
const BROKEN = /not found in GGUF|failed to load/i

/** 받아쓰기를 시작할 때마다 파일이 정해진 것인지 본다. 앱이 멈추지 않게 이 프로세스에서 한다 */
async function check(model: string, sha256: string): Promise<void> {
  const hash = createHash('sha256')
  try {
    for await (const chunk of createReadStream(model, { highWaterMark: 1 << 20 })) hash.update(chunk as Buffer)
  } catch (e) {
    throw new EngineError('model', String((e as Error).message))
  }
  if (hash.digest('hex') !== sha256) throw new EngineError('model', 'the model file is not the expected one')
}

export async function openEngine(o: { guard: Guard; glue: string; model: string; sha256: string; threads: number; language: SpeechLang }): Promise<Engine> {
  const { guard, glue, model, threads } = o
  let { language } = o
  await check(model, o.sha256)
  const said: string[] = []
  const engine = await loadWhisper(guard, glue, (line) => said.push(line))
  try {
    const file = fromDisk(engine, model)
    const opened = engine.asrOpen(file.path, SPEECH_MODEL.backend, threads)
    const bad = said.filter((line) => BROKEN.test(line) || NO_MEMORY.test(line))
    if (!opened || bad.length) {
      file.close()
      throw new EngineError(bad.some((line) => NO_MEMORY.test(line)) ? 'memory' : 'engine', bad.join('\n') || 'the engine did not open the model')
    }
    const hear = (pcm: Float32Array): Word[] => {
      engine.asrSetSourceLanguage(language)
      return engine.asrTranscribe(pcm, language).flatMap((segment) => segment.words ?? [])
        .map((w) => ({ start: w.t0 / 100, end: w.t1 / 100, text: w.text.trim() }))
        .filter((w) => w.text)
    }
    return {
      transcribe(pcm) {
        try {
          const words = hear(pcm)
          const other = heardIn(words.map((w) => w.text).join(' '), language)
          if (other === language) return words
          // 이 조각만 다시 받아쓴다. 다음 조각은 바꾼 말로 시작한다
          language = other
          return hear(pcm)
        } catch (e) {
          throw fail(e)
        }
      },
      close() {
        engine.asrClose()
        file.close()
      }
    }
  } catch (e) {
    throw fail(e)
  }
}
