/** 엔진 프로세스를 켠다. 환경 변수를 넘기지 않고, 다른 프로그램이 쓰고 남은 프로세서만 쓰게 가장 낮은 차례로 둔다 */
import { constants, setPriority } from 'node:os'
import { join } from 'node:path'
import { utilityProcess } from 'electron'
import type { EngineChild } from './engine'

/** mainDir: out/main (index.js가 있는 폴더) */
export function forkEngine(mainDir: string): EngineChild {
  // 윈도우는 SystemRoot가 없으면 운영체제의 파일을 찾지 못한다
  const root = process.platform === 'win32' ? process.env['SystemRoot'] : undefined
  const child = utilityProcess.fork(join(mainDir, 'speech', 'process.js'), [], { env: root ? { SystemRoot: root } : {}, stdio: 'ignore', serviceName: 'DotMemo Speech' })
  child.once('spawn', () => {
    try {
      if (child.pid) setPriority(child.pid, constants.priority.PRIORITY_LOW)
    } catch {
      // 차례를 낮추지 못해도 받아쓰기는 한다
    }
  })
  return child as unknown as EngineChild
}
