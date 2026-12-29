/** 운영체제가 준 그대로의 화면. 여러 도구가 함께 쓴다 */
/** 점마다 파랑, 초록, 빨강, 불투명도 */
export interface RawPicture {
  data: Uint8Array<ArrayBuffer>
  width: number
  height: number
}
