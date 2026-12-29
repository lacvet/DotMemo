/** 한 번에 오래 멈추지 않게 일을 끊는다 */

/**
 * 이만큼 지나면 다른 일에 차례를 넘긴다. 하던 것 하나를 마치고 적는 시간이 더해져도 50 ms를 넘지 않게 잡았다.
 * 글의 길이와 PC에 따라 한 건에 걸리는 시간이 달라 개수가 아니라 시간으로 끊는다
 */
const TURN = 15

/** 앞에서부터 하다가 오래 걸리면 멈춘다. 적어도 하나는 한다. 돌려주는 값: 한 것의 수 */
export function takeTurn<T>(list: readonly T[], each: (x: T) => void): number {
  const until = performance.now() + TURN
  let done = 0
  while (done < list.length) {
    each(list[done]!)
    done++
    if (performance.now() >= until) break
  }
  return done
}
