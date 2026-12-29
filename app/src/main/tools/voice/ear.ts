/** 받아쓰기가 운영체제와 Electron에 닿는 곳: 엔진 프로세스, 숨은 창과의 통로, 배터리와 메모리 */
import { availableParallelism, uptime } from 'node:os'
import { basename, dirname } from 'node:path'
import { BrowserWindow, MessageChannelMain, type MessagePortMain, powerMonitor, type WebContents } from 'electron'
import type { AudioPort } from '../../speech/feed'
import { room } from '../../services/file-search/pictures'
import { logError } from '../../platform/log'
import type { Condition } from '../common/speech/pace'
import { processEngine, type SpeechEngine } from '../common/speech/engine'
import { forkEngine } from '../common/speech/fork'

export interface EarAdapter {
  engine(): SpeechEngine
  /** 한쪽은 엔진이 듣고, 다른 쪽은 창에 보낸다 */
  channel(win: WebContents): AudioPort
  condition(): Pick<Condition, 'battery' | 'idleSeconds' | 'free' | 'cpus'>
  /** 컴퓨터를 켠 시각(ms) */
  booted(): number
  /** 앱의 창이 앞에 있다. 아니면 다 됐다는 말을 운영체제의 알림으로 한다 */
  focused(): boolean
  /** 잠에서 깨거나 전원이 꽂히거나 빠질 때 */
  onPower(fn: () => void): void
}

export function channelTo(win: WebContents): MessagePortMain {
  const { port1, port2 } = new MessageChannelMain()
  win.postMessage('snotion:port', null, [port2])
  return port1
}

/** 묶은 뒤의 이 파일은 out/main 바로 아래나 chunks에 있다. 엔진은 out/main/speech에 있다 */
const mainDir = basename(import.meta.dirname) === 'chunks' ? dirname(import.meta.dirname) : import.meta.dirname

export const real: EarAdapter = {
  engine: () => processEngine(() => forkEngine(mainDir), (a) => logError('speech-blocked', `${a.way} ${a.host}`)),
  channel: (win) => channelTo(win) as unknown as AudioPort,
  condition: () => ({
    battery: powerMonitor.isOnBatteryPower(), idleSeconds: powerMonitor.getSystemIdleTime(), free: room(process.getSystemMemoryInfo(), process.platform),
    cpus: availableParallelism()
  }),
  booted: () => Date.now() - uptime() * 1000,
  focused: () => BrowserWindow.getFocusedWindow() !== null,
  onPower(fn) {
    powerMonitor.on('resume', fn)
    powerMonitor.on('on-ac', fn)
    powerMonitor.on('on-battery', fn)
  }
}
