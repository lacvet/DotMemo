/** 녹음을 파일로 저장하는 숨은 창. 어디서 읽어 어디에 쓰는지는 번호로만 안다 */
import { api } from '../../../../lib/api'
import { plainSound } from '../../common/media/plain-sound'

/** 진행은 이만큼 달라질 때만 알린다 */
const STEP = 0.01

export function mount(): void {
  void run().catch((e: unknown) => api.voice.jobDone(e instanceof Error ? e.message : String(e)))
}
async function run(): Promise<void> {
  const { from, bytes, to } = await api.voice.job()
  let told = 0
  await plainSound({ get: (...a) => api.voice.get(...a), put: (...a) => api.voice.put(...a) }, {
    from: { file: from, bytes }, to,
    progress(ratio) {
      if (ratio - told < STEP) return
      told = ratio
      void api.voice.jobAt(ratio)
    }
  })
  await api.voice.jobDone(null)
}
