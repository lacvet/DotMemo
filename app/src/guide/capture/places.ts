/** 만들기가 쓰는 폴더. 모두 out/ 아래라 저장소에 들어가지 않는다 */
import { join, resolve } from 'node:path'

const app = resolve(import.meta.dirname, '../../..')
/** 앱의 시험용 빌드 */
export const BUILD = join(app, 'out/guide')
/** 장마다 복사해 쓰는 처음 자료 */
export const SEED = join(app, 'out/guide-work/seed')
export const WORK = join(app, 'out/guide-work')
/** 이번에 새로 찍은 장 */
export const FRESH = join(app, 'out/guide-work/fresh')
/** 자료를 넣기 전의 재생기 */
export const SHELL = join(app, 'out/guide-work/shell.html')
/** 찍다가 멈췄을 때의 화면 */
export const FAILED = join(app, 'test-results/guide-failed')
/** 앱에 함께 담기는 설명서 */
export const PAGE = join(app, 'src/renderer/public/moving-guide.html')
export const APP = app
