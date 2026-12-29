/** 그림을 읽는 창(renderer/src/ocr)과 주 프로세스가 주고받는 것 */

/** 읽기 창의 세션에만 있는 주소 */
export const OCR_SCHEME = 'snotion-ocr'
/** 이보다 화소가 많은 그림은 읽지 않는다 */
export const MAX_PIXELS = 24_000_000
/** 짧은 변이 이보다 작으면 글자가 있어도 읽을 수 없다 */
export const MIN_SIDE = 10

export interface OcrBegin {
  state: 'ok' | 'broken' | 'big' | 'empty'
}
/** 읽은 조각 하나 */
export interface OcrLine {
  text: string
  /** 새 행의 첫 조각. 아니면 앞 조각과 같은 줄이다 */
  first: boolean
  /** [x, y, 폭, 높이]. 그림 크기의 천분율 */
  box: number[]
}
export interface OcrStep {
  lines: OcrLine[]
  done: boolean
}
/** 창이 여는 함수. 주 프로세스가 executeJavaScript로 부른다 */
export interface OcrBridge {
  /** 모델을 읽어 둔다 */
  load(): Promise<void>
  /** 지금의 그림(/picture)을 연다 */
  begin(): Promise<OcrBegin>
  /** ms만큼 읽고 새로 읽은 조각을 돌려준다 */
  step(ms: number): Promise<OcrStep>
}
