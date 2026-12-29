/** 첨부 파일 속 글자 찾기: 결과 줄, 보기 창, 설정 */
import { lazy } from 'react'

export { FileRow } from './results'
export { type Files, useFiles } from './search'
export const FilePeek = lazy(() => import('./FilePeek'))
export const FileSearchSettings = lazy(() => import('./FileSearchSettings'))
