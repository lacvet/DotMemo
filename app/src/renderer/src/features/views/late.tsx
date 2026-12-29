/** 가끔 여는 화면. 열 때 읽어 켜는 시간을 늘리지 않는다 */
import type { ReactElement } from 'react'
import { Later, readAhead } from '../../lib/later'

const calendarPage = { read: () => import('./CalendarPage').then((m) => m.CalendarPage) }
const collectionView = { read: () => import('./CollectionView').then((m) => m.CollectionView) }
const graphPage = { read: () => import('./GraphPage').then((m) => m.GraphPage) }
const statsPage = { read: () => import('./StatsPage').then((m) => m.StatsPage) }
const filesPage = { read: () => import('./FilesPage').then((m) => m.FilesPage) }
const trashPage = { read: () => import('./TrashPage').then((m) => m.TrashPage) }
const decisionsPage = { read: () => import('./DecisionsPage').then((m) => m.DecisionsPage) }
const mindMap = { read: () => import('./MindMap').then((m) => m.MindMap) }
export const CalendarPage = (): ReactElement => <Later of={calendarPage} props={{}} />
/** scope는 store.ts의 Route 설명 참고 */
export const CollectionView = (props: { scope: string }): ReactElement => <Later of={collectionView} props={props} />
export const readCollection = (): Promise<void> => readAhead(collectionView)
export const GraphPage = (): ReactElement => <Later of={graphPage} props={{}} />
export const StatsPage = (): ReactElement => <Later of={statsPage} props={{}} />
export const FilesPage = (): ReactElement => <Later of={filesPage} props={{}} />
export const TrashPage = (): ReactElement => <Later of={trashPage} props={{}} />
export const DecisionsPage = (): ReactElement => <Later of={decisionsPage} props={{}} />
export const MindMap = (props: { entryId: string }): ReactElement => <Later of={mindMap} props={props} />
const reportPage = { read: () => import('./ReportPage').then((m) => m.ReportPage) }
export const ReportPage = (): ReactElement => <Later of={reportPage} props={{}} />
