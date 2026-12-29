/**
 * 가끔 여는 창을 열 때 읽는다. React의 lazy와 Suspense는 처음 읽을 때 빈 화면을 300ms쯤 붙들어 두므로 쓰지 않는다.
 * 앱에 들어 있는 파일이라 몇 ms면 읽고, 한 번 읽은 뒤에는 바로 그린다
 */
import { type ComponentType, type ReactElement, useEffect, useState } from 'react'
import { toastError } from './toast'

export interface Late<P> { read: () => Promise<ComponentType<P>>; ready?: ComponentType<P> }
/** 곧 열 만한 화면을 한가할 때 미리 읽는다. 그러면 처음 열 때도 바로 그린다 */
export const readAhead = <P,>(of: Late<P>): Promise<void> => of.read().then((x) => { of.ready = x })
export function Later<P extends object>({ of, props }: { of: Late<P>; props: P }): ReactElement | null {
  // 같은 자리에서 다른 창으로 바뀌어도 이 상태는 남는다. 같은 값을 다시 넣으면 그리지 않으므로 세어 올린다
  const [, redraw] = useState(0)
  useEffect(() => {
    if (of.ready) return
    let here = true
    readAhead(of).then(() => { if (here) redraw((n) => n + 1) }).catch(toastError)
    return () => { here = false }
  }, [of])
  return of.ready ? <of.ready {...props} /> : null
}
