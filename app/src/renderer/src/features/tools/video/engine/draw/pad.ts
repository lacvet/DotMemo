/**
 * 영상 장을 옮겨 담는 버퍼. 그래픽 카드가 없을 때 영상 장을 2D 캔버스에 바로 그리거나 createImageBitmap에 주면, 장마다 원본 크기의 그림이
 * 프로세스에 남는다(1080p는 8MB씩 500MB까지). 작업자를 닫아도 돌아오지 않는다. 버퍼 하나에 옮겨 담아 돌려 쓰면 남지 않는다
 */
export type Pen = OffscreenCanvasRenderingContext2D
export interface Pad {
  canvas: OffscreenCanvas
  pen: Pen
  data: ImageData
}
export const penOf = (c: OffscreenCanvas, o: CanvasRenderingContext2DSettings = {}): Pen => c.getContext('2d', o)!

/** 크기가 같으면 받은 것을 다시 쓴다 */
export async function pour(frame: VideoFrame, old?: Pad): Promise<Pad> {
  let pad = old
  if (!pad || pad.data.width !== frame.displayWidth || pad.data.height !== frame.displayHeight) {
    const canvas = new OffscreenCanvas(frame.displayWidth, frame.displayHeight)
    const pen = penOf(canvas, { willReadFrequently: true, alpha: false })
    pad = { canvas, pen, data: pen.createImageData(canvas.width, canvas.height) }
  }
  const { visibleRect: v } = frame
  // 점이 네모나지 않은 영상은 크기가 달라 그대로 옮길 수 없다. 그래픽 카드가 푼 것은 모양을 알 수 없을 때가 있다
  if (frame.format && v && v.width === frame.displayWidth && v.height === frame.displayHeight) {
    await frame.copyTo(pad.data.data, { format: 'RGBA' })
    pad.pen.putImageData(pad.data, 0, 0)
  } else pad.pen.drawImage(frame, 0, 0, pad.canvas.width, pad.canvas.height)
  return pad
}
