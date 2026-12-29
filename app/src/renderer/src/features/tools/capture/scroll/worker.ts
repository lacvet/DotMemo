/** 이어 붙이기는 한 장에 수십 ms가 걸려 화면과 따로 돈다 */
import '../../../../../../shared/i18n/worker-texts'
import { Desk } from './desk'
import type { FromWorker, ToWorker } from './port'
import type { Roll } from '../../../../../../shared/tools/capture'

const send = (m: FromWorker, transfer: Transferable[] = []): void => postMessage(m, { transfer })
let roll: Roll
let desk: Desk | null = null

const DO: { [K in ToWorker['type']]: (m: Extract<ToWorker, { type: K }>) => Promise<void> | void } = {
  open: (m) => { roll = m.roll },
  frame({ frame, look }) {
    desk ??= new Desk(roll, { width: frame.displayWidth, height: frame.displayHeight })
    try {
      const view = desk.add(frame) ? desk.view(look) : null
      send({ type: 'seen', seen: desk.progress(), view }, view ? [view] : [])
    } finally {
      frame.close()
    }
  },
  async end() {
    const pieces = (await desk?.end()) ?? []
    send({ type: 'done', pieces, seen: desk?.progress() ?? null })
  }
}
addEventListener('message', async ({ data }: MessageEvent<ToWorker>) => {
  try {
    await (DO[data.type] as (m: ToWorker) => Promise<void> | void)(data)
  } catch (e) {
    send({ type: 'failed', message: e instanceof Error ? e.message : String(e) })
  }
})
