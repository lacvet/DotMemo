// 확인 하나의 결과를 모은다. 하나가 틀려도 이어서 보고, 틀린 것과 받은 값을 남긴다
import { isDeepStrictEqual } from 'node:util'

const show = (v) => { const s = JSON.stringify(v) ?? String(v); return s.length > 300 ? s.slice(0, 300) + '…' : s }

export function makeReport() {
  const fails = []
  let count = 0
  const ok = (name, pass, got) => {
    count++
    if (!pass) { fails.push(got === undefined ? name : `${name}: 받은 값 ${show(got)}`); console.log('  틀림', fails.at(-1)) }
    return pass
  }
  const eq = (name, got, want) => ok(`${name} (바라는 값 ${show(want)})`, isDeepStrictEqual(got, want), got)
  /** 확인하지 않고 눈으로 볼 값만 남긴다 */
  const info = (name, value) => console.log(' ', name, show(value))
  /** 확인에 필요한 것이 없어 건너뛴다. 까닭을 표에 적는다 */
  let skipped = ''
  const skip = (why) => { skipped = why; console.log('  건너뜀', why) }
  return { ok, eq, info, skip, skipped: () => skipped, fails, count: () => count }
}
