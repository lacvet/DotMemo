/** 그림을 읽는 창의 화면. preload가 없고 window.ocr만 연다. 주 프로세스가 executeJavaScript로 부른다 */
import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import det from '../../../../build/ocr/det.onnx?url'
import keys from '../../../../build/ocr/keys.txt?url'
import eastKeys from '../../../../build/ocr/keys-cjk.txt?url'
import rec from '../../../../build/ocr/rec.onnx?url'
import eastRec from '../../../../build/ocr/rec-cjk.onnx?url'
import type { OcrBridge } from '../../../shared/ocr'
import { Reader, type Script } from './reader'

Object.assign(ort.env.wasm, { numThreads: 1, proxy: false, wasmPaths: { wasm } })
ort.env.logLevel = 'error'

const reader = new Reader()
async function get(url: string): Promise<Response> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return res
}
const bytes = async (url: string): Promise<Uint8Array> => new Uint8Array(await (await get(url)).arrayBuffer())

const script = async (model: string, table: string): Promise<Script> => ({ model: await bytes(model), keys: await (await get(table)).text() })

const ocr: OcrBridge = {
  load: async () => reader.load(await bytes(det), await script(rec, keys), () => script(eastRec, eastKeys)),
  begin: async () => reader.begin(await (await get('/picture')).blob()),
  step: (ms) => reader.step(ms)
}
Object.assign(window, { ocr })
