/**
 * 마우스가 정말 움직였는지. 멈춘 마우스 밑에 목록이 나타나거나 줄이 밀려도 이벤트는 온다.
 * 그때 그 줄을 고르면 키보드로 적고 누른 Enter가 엉뚱한 줄을 연다.
 */
export const reallyMoved = (e: { movementX: number; movementY: number }): boolean => e.movementX !== 0 || e.movementY !== 0
