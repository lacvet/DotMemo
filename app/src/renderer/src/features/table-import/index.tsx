/** 표(Excel, CSV) 가져오기를 여는 곳. 창과 계산은 열 때 읽는다 */
import { lazy, type ReactElement, Suspense } from 'react'

const Screen = lazy(() => import('./TableImport'))
const Last = lazy(() => import('./LastImport'))

export interface TableImportProps {
  path: string
  onBack(): void
  onClose(): void
  /** 만들거나 되돌리는 동안 true. 그때 놓은 파일은 받지 않는다 */
  working?: { current: boolean }
}
export const TableImport = (props: TableImportProps): ReactElement => <Suspense><Screen {...props} /></Suspense>
/** 마지막으로 가져온 표와 되돌리기. 없으면 아무것도 그리지 않는다 */
export const LastImport = (): ReactElement => <Suspense><Last /></Suspense>
