/** 주 프로세스의 첫 줄에서 부른다. 다른 모듈이 연결을 만들기 전에 막아 두어야 한다 */
import { passes } from './gate'
import { journal } from './journal'
import { guardSockets } from './sockets'

guardSockets({ report: journal.add, passes })
