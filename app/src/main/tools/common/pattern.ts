/** 시험용 화면의 무늬. 자리마다 색이 정해져 있어, 어디가 잘렸고 무엇이 가려졌는지를 점으로 확인한다. n은 모니터 번호 */
export const patternAt = (x: number, y: number, n: number): [number, number, number] => [(x * 5) % 256, (y * 3) % 256, 60 + n * 90]
