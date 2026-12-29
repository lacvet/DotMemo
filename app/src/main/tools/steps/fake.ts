/** 시험용 화면. SNOTION_E2E=1일 때만 쓴다 */
import { type FakeMonitors, fakeReader, screenState } from '../common/fake-screen'
import type { StepsAdapter } from './adapter'

export function fake(): StepsAdapter {
  const s: FakeMonitors & { unseen?: boolean } = screenState({})
  return {
    ...fakeReader(s),
    get unseen() { return s.unseen ?? true }
  }
}
