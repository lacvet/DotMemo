/** 장의 차례. 새 장은 파일을 만들고 여기에 한 줄을 더한다 */
import type { Chapter } from '../script'

const files: readonly { default: Chapter }[] = await Promise.all([
  import('./start'),
  import('./write'),
  import('./tasks'),
  import('./organize'),
  import('./find'),
  import('./calendar'),
  import('./files'),
  import('./tools'),
  import('./capture'),
  import('./scroll'),
  import('./steps'),
  import('./clips'),
  import('./record'),
  import('./video'),
  import('./annotate'),
  import('./paint'),
  import('./voice'),
  import('./speech'),
  import('./report'),
  import('./brief'),
  import('./backup'),
  import('./sync'),
  import('./offline')
])
export const CHAPTERS: readonly Chapter[] = files.map((f) => f.default)
