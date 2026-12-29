/**
 * 도움말과 설정의 받아쓰기 파일 안내. 적은 곳에서 받은 파일을 앱이 받아야 한다.
 */
import { describe, expect, it } from 'vitest'
import { GUIDE } from '../../../../src/renderer/src/features/settings/guide'
import { SPEECH_FROM } from '../../../../src/renderer/src/features/settings/speech-from'
import { SPEECH_MODEL } from '../../../../src/shared/tools/speech'

const section = GUIDE.find((x) => x.id === 'transcribe')
const all = (section?.items ?? []).map((i) => `${i.name}\n${i.text}`).join('\n')

describe('녹음에서 말 찾기 도움말', () => {
  it('받는 곳은 504MB 파일이 있는 저장소다', () => {
    // 2026-12-27에 이 저장소의 파일 정보에서 크기 504MB와 SPEECH_MODEL의 SHA-256을 확인했다.
    // handy-computer 저장소의 파일은 528MB의 다른 변환이라 앱이 받지 않는다
    expect(SPEECH_FROM).toBe('huggingface.co/cstr/cohere-transcribe-2.0-nano-GGUF')
  })

  it('파일 이름, 크기, 확인값, 받는 곳을 적고 앱은 받지 않는다고 말한다', () => {
    expect(section?.title).toBe('녹음에서 말 찾기')
    for (const fact of [SPEECH_FROM, SPEECH_MODEL.file, SPEECH_MODEL.sha256, SPEECH_MODEL.size.toLocaleString('en-US')]) expect(all).toContain(fact)
    expect(all).toContain('앱은 받아쓰기 파일(모델)을 내려받지 않습니다')
  })

  it('한계를 적는다', () => {
    for (const said of [
      '회의록을 써 주는 기능이 아닙니다', '1~4배', '2GB', '배터리', '두 글자까지는 적은 그대로만', '틀린 곳이 있', '마이크를 말하는 사람 가까이 두면 덜 틀립니다',
      '5.1%', '17.3%', '사람 목소리로는 재지 않았습니다'
    ]) expect(all).toContain(said)
  })
})
