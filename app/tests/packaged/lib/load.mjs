// 컴퓨터가 얼마나 바쁜지. 재부팅 뒤에는 프로세서가 놀아도 부하 수치가 한동안 높아서, 노는 비율을 함께 본다
import { execFileSync } from 'node:child_process'
import { cpus, loadavg } from 'node:os'

export const cores = cpus().length
/** 프로세서가 노는 비율(%). top의 둘째 표본이 지금 값이다. 1초쯤 걸린다 */
export const idle = () => Number([...execFileSync('/usr/bin/top', ['-l', '2', '-n', '0']).toString().matchAll(/CPU usage:.*?([\d.]+)% idle/g)].at(-1)?.[1])
export const busy = () => ({ load: loadavg()[0], idle: idle() })
export const busyText = ({ load, idle }) => `부하 ${load.toFixed(1)} / 코어 ${cores}, 노는 프로세서 ${idle.toFixed(0)}%`
