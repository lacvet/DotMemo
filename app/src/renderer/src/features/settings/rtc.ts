import { PROBE_IP } from '../../../../shared/net-guard'

const WAIT = 3000
/** 화면의 실시간 통신(WebRTC)이 나갈 길을 하나도 찾지 못하면 막힌 것이다. 보내는 곳은 비워 둔 주소다 */
export async function rtcBlocked(): Promise<boolean> {
  const p = new RTCPeerConnection({
    iceServers: [{ urls: `stun:${PROBE_IP}:3478` }]
  })
  try {
    let found = false
    const done = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, WAIT)
      const end = (): void => {
        clearTimeout(timer)
        resolve()
      }
      p.onicecandidate = (e) => {
        if (e.candidate?.candidate) {
          found = true
          end()
        }
      }
      p.onicegatheringstatechange = () => {
        if (p.iceGatheringState === 'complete') end()
      }
    })
    p.createDataChannel('check')
    await p.setLocalDescription(await p.createOffer())
    await done
    return !found
  } finally {
    p.close()
  }
}
