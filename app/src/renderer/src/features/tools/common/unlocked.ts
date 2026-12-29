import { api } from '../../../lib/api'

/** 앱이 잠긴 동안에는 적을 수 없다. 풀릴 때까지 기다렸다가 다시 적는다 */
export async function unlocked<R>(work: () => Promise<R>): Promise<R> {
  for (;;) {
    try {
      return await work()
    } catch (e) {
      const lock = await api.lock.state().catch(() => null)
      if (!lock?.enabled || lock.unlocked) throw e
      await new Promise<void>((done) => {
        const off = api.on('lock:changed', (x) => {
          if (x.enabled && !x.unlocked) return
          off()
          done()
        })
      })
    }
  }
}
