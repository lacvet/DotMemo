/**
 * 메뉴와 대화상자는 닫히면서 초점을 열기 전 자리로 되돌린다.
 * 새 입력란에 초점을 줄 일은 그 뒤에 해야 빼앗기지 않는다.
 */
export function afterOverlay(fn: () => void, tries = 40): void {
  if (tries && document.querySelector('[role="menu"], [role="dialog"]')) setTimeout(() => afterOverlay(fn, tries - 1), 16)
  else setTimeout(fn, 16)
}
