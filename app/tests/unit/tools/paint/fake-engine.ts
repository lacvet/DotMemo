/** 브라우저 없이 그림 편집의 작업자를 같은 자리에서 돌린다. 캔버스는 점을 모르고 크기만 안다. 그림의 바이트에는 크기를 적는다 */
type Method = (...a: unknown[]) => unknown
type Parts = Record<string, Record<string, Method>>
interface Call { id: number; part: string; method: string; args: unknown[] }
interface Work { id: number }

export const pictureOf = (w: number, h: number): Uint8Array<ArrayBuffer> => new Uint8Array([0x89, 0x50, ...new TextEncoder().encode(JSON.stringify([w, h]))])

class Canvas {
  constructor(public width: number, public height: number) {}
  getContext(): unknown {
    const own: Record<string | symbol, unknown> = {
      canvas: this, measureText: (t: string) => ({ width: t.length * 8 }),
      getImageData: (_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4).fill(255), width, height })
    }
    return new Proxy(own, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true } })
  }
  async convertToBlob({ type }: { type: string }): Promise<Blob> {
    return new Blob([pictureOf(this.width, this.height)], { type })
  }
  transferToImageBitmap(): unknown {
    return { width: this.width, height: this.height, close() {} }
  }
  addEventListener(): void {}
}
class FakeWorker {
  onmessage: (e: { data: unknown }) => void = () => {}
  private parts: Promise<Parts> | null = null
  private tail: Promise<unknown> = Promise.resolve()

  private async make(): Promise<Parts> {
    const at = '../../../../src/renderer/src/features/tools/paint/engine'
    const [{ partsOf }, { Desk }, { Marks }] = await Promise.all([import(`${at}/parts/index.ts`), import(`${at}/desk.ts`), import(`${at}/marks.ts`)])
    const desk = new Desk((data: unknown) => queueMicrotask(() => this.onmessage({ data })))
    Object.assign(desk, { marks: new Marks({ ui: 'sans', mono: 'mono' }), present() {}, stage: { tiles: () => [], view: {}, blank() {} } })
    return partsOf(desk) as Parts
  }
  postMessage(m: Call | Work): void {
    // 타일을 줄이는 작업자
    if (!('part' in m)) {
      setTimeout(() => this.onmessage({ data: { id: m.id, value: new Blob(['webp']) } }))
      return
    }
    this.parts ??= this.make()
    const { parts } = this
    // 창의 답은 기다리는 일이 끝나기 전에 받아야 한다
    const inside = m.part === 'desk'
    const done = (inside ? Promise.resolve() : this.tail).then(async () => (await parts)[m.part]![m.method]!(...m.args)).then(
      (value) => m.id && this.onmessage({ data: { type: 'reply', id: m.id, value } }),
      (e: unknown) => this.onmessage({ data: { type: 'reply', id: m.id, error: e instanceof Error ? e.message : String(e), bug: e instanceof TypeError } })
    )
    if (!inside) this.tail = done
  }
  terminate(): void {}
}
export function install(): void {
  Object.assign(globalThis, {
    OffscreenCanvas: Canvas, Worker: FakeWorker, ImageBitmap: class {}, devicePixelRatio: 1,
    requestAnimationFrame: (f: () => void) => setTimeout(f, 1), cancelAnimationFrame: clearTimeout,
    createImageBitmap: async (b: Blob) => {
      const [width, height] = JSON.parse(new TextDecoder().decode(new Uint8Array(await b.arrayBuffer()).slice(2))) as [number, number]
      return { width, height, close() {} }
    }
  })
}
