/** mediabunny를 쓰기 전에 한 번 한다 */
import worker from '../../../../../../../node_modules/mediabunny/dist/bundles/mediabunny.worker.js?url&no-inline'

// 처음에는 즉석에서 만든 주소(blob:)로 작업자를 띄우는데, 앱의 보안 규칙이 막는다. 함께 넣은 파일을 쓰게 한다
;(globalThis as Record<symbol, unknown>)[Symbol.for('mediabunny:workerUrl')] = new URL(worker, import.meta.url)
