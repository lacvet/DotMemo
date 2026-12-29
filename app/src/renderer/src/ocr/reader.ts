/** 그림을 가로 띠로 나누어 줄을 찾고, 한 조각씩 읽어 읽은 만큼 돌려준다. 언제든 그만둘 수 있게 나누어 돈다 */
import { initDet, setOCREnv } from 'esearch-ocr'
import * as ort from 'onnxruntime-web/wasm'
import { MAX_PIXELS, MIN_SIDE, type OcrBegin, type OcrLine, type OcrStep } from '../../../shared/ocr'
import { type Band, bands, CFG, decode, doubtful, eastern, fitSize, lineSize, padded, permille, planes, type Quad, type Read, readable, rows } from './layout'

type Finder = Awaited<ReturnType<typeof initDet>>
/** 줄 읽기 모델의 파일과 그 글자 표 */
export interface Script {
  model: Uint8Array
  keys: string
}
interface Eye {
  rec: ort.InferenceSession
  keys: string[]
}
interface Found {
  img: ImageData
  box: Quad
  first: boolean
}

function paper(width: number, height: number): OffscreenCanvasRenderingContext2D {
  const g = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('No canvas context')
  return g
}
/** 다음 일감으로 넘긴다. 안 보이는 창에서 setTimeout은 늦어진다 */
const rest = (): Promise<void> =>
  new Promise((resolve) => {
    const c = new MessageChannel()
    c.port1.onmessage = () => resolve()
    c.port2.postMessage(0)
  })

// logSeverityLevel 3이 아니면 모델마다 경고가 수십 줄 나온다
const OPTION = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' as const, logSeverityLevel: 3 as const }
async function open(script: Script): Promise<Eye> {
  const keys = script.keys.split('\n')
  if (keys.at(-1) !== ' ') keys.push(' ')
  return { rec: await ort.InferenceSession.create(script.model, OPTION), keys }
}

export class Reader {
  private finder: Finder | null = null
  /** 한국어와 영어 */
  private eye: Eye | null = null
  /** 일본어와 중국어. 처음 필요할 때 읽고, 읽지 못하면 null로 두어 한국어 모델만 쓴다 */
  private eastEye: Promise<Eye | null> | null = null
  private east: () => Promise<Script> = () => Promise.reject(new Error('Not loaded'))
  /** 이 그림에 한자나 가나가 있었다. 그 뒤의 줄은 둘 다로 읽는다 */
  private both = false
  private pic: ImageBitmap | null = null
  private size = { w: 1, h: 1 }
  private todo: Band[] = []
  private found: Found[] = []
  /** 새 행의 첫 조각을 버렸어도 다음에 남는 조각은 새 줄이다 */
  private newRow = false

  async load(det: Uint8Array, korean: Script, east: () => Promise<Script>): Promise<void> {
    setOCREnv({ dev: false, log: false })
    // 줄 찾기의 앞뒤 처리는 라이브러리를 쓰고, 줄 읽기는 아래에서 직접 한다
    this.finder = await initDet({ input: det, ort, ortOption: OPTION })
    this.eye = await open(korean)
    this.east = east
  }

  async begin(blob: Blob): Promise<OcrBegin> {
    this.end()
    let pic: ImageBitmap
    try {
      pic = await createImageBitmap(blob)
    } catch {
      return { state: 'broken' }
    }
    const state = pic.width * pic.height > MAX_PIXELS ? 'big' : Math.min(pic.width, pic.height) < MIN_SIDE ? 'empty' : 'ok'
    if (state !== 'ok') {
      pic.close()
      return { state }
    }
    this.pic = pic
    this.size = fitSize(pic.width, pic.height)
    this.todo = bands(this.size.w, this.size.h)
    return { state }
  }

  async step(ms: number): Promise<OcrStep> {
    const until = performance.now() + ms
    const lines: OcrLine[] = []
    do {
      const next = this.found.shift()
      if (next) {
        if (next.first) this.newRow = true
        const read = await this.line(next.img)
        if (readable(read)) {
          lines.push({ text: read.text, first: this.newRow, box: permille(next.box, this.size.w, this.size.h) })
          this.newRow = false
        }
      } else {
        const band = this.todo.shift()
        if (!band) {
          this.end()
          return { lines, done: true }
        }
        await this.find(band)
      }
      await rest()
    } while (performance.now() < until)
    return { lines, done: false }
  }

  private end(): void {
    this.pic?.close()
    this.pic = null
    this.todo = []
    this.found = []
    this.newRow = false
    this.both = false
  }

  private async find(band: Band): Promise<void> {
    const pic = this.pic!
    const { w, h } = this.size
    const pad = CFG.pad
    const g = paper(padded(w), padded(band.h))
    // 여백은 그림의 왼쪽 위 색으로 칠한다. 어두운 화면에 흰 테두리가 생기면 줄로 읽는다
    const corner = paper(1, 1)
    corner.drawImage(pic, 0, 0, 1, 1, 0, 0, 1, 1)
    const [red, green, blue, alpha] = corner.getImageData(0, 0, 1, 1).data
    g.fillStyle = alpha === 255 ? `rgb(${red}, ${green}, ${blue})` : 'white'
    g.fillRect(0, 0, g.canvas.width, g.canvas.height)
    g.imageSmoothingQuality = 'high'
    const k = pic.height / h
    g.drawImage(pic, 0, band.y * k, pic.width, band.h * k, pad, pad, w, band.h)
    for (const f of await this.finder!.det(g.getImageData(0, 0, g.canvas.width, g.canvas.height))) {
      const box = f.box.map(([x, y]) => [x - pad, y - pad + band.y]) as Quad
      const mid = (box[0]![1] + box[2]![1]) / 2
      if (mid >= band.from && mid < band.to) this.found.push({ img: f.img, box, first: false })
    }
    this.found = rows(this.found)
  }

  /** 한국어 모델로 먼저 읽고, 못 미더우면 일본어·중국어 모델로도 읽어 더 확실한 것을 쓴다 */
  private async line(img: ImageData): Promise<Read> {
    const first = await this.look(this.eye!, img)
    if (!this.both && !doubtful(first, img.width, img.height)) return first
    this.eastEye ??= this.east().then(open).catch((e: unknown) => {
      console.warn('[ocr] the Japanese and Chinese model did not open', e)
      return null
    })
    const eye = await this.eastEye
    if (!eye) return first
    const second = await this.look(eye, img)
    if (second.mean <= first.mean) return first
    if (readable(second) && eastern(second.text)) this.both = true
    return second
  }

  private async look({ rec, keys }: Eye, img: ImageData): Promise<Read> {
    const H = CFG.lineHeight
    const { w: W, turned } = lineSize(img.width, img.height)
    const src = paper(img.width, img.height)
    src.putImageData(img, 0, 0)
    const g = paper(W, H)
    g.imageSmoothingQuality = 'high'
    if (turned) {
      g.translate(0, H)
      g.rotate(-Math.PI / 2)
      g.drawImage(src.canvas, 0, 0, H, W)
    } else g.drawImage(src.canvas, 0, 0, W, H)
    const input = new ort.Tensor('float32', planes(g.getImageData(0, 0, W, H).data, W * H), [1, 3, H, W])
    const out = (await rec.run({ [rec.inputNames[0]!]: input }))[rec.outputNames[0]!]!
    const read = decode(out.data as Float32Array, out.dims[1]!, out.dims[2]!, keys)
    out.dispose()
    input.dispose()
    return read
  }
}
