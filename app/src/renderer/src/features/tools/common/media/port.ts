/** 영상 파일을 읽고 쓰는 길. 화면은 경로를 모르고 주 프로세스가 준 번호만 안다 */
export type Bytes = Uint8Array<ArrayBuffer>
export interface MediaPort {
  get(file: number, from: number, to: number): Promise<Bytes>
  put(file: number, at: number, bytes: Bytes): Promise<void>
}
/** 큰 버퍼의 한 조각을 그대로 보내면 버퍼가 통째로 복사된다 */
export const tight = (b: Bytes): Bytes => (b.byteLength === b.buffer.byteLength ? b : b.slice())
