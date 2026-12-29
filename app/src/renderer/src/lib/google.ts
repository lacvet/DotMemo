/** 구글 달력의 일정을 화면에서 읽는다. 잇지 않았으면 늘 비어 있다 */
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { GoogleEvent, GoogleState } from '../../../shared/google'
import { api } from './api'

const NONE: GoogleEvent[] = []
export const useGoogle = (): UseQueryResult<GoogleState> => useQuery({ queryKey: ['google', 'state'], queryFn: () => api.google.state() })
/** 화면을 열 때마다 묻는다. 오래된 것이면 앱이 뒤에서 새로 읽고 다시 알려 온다 */
export const useGoogleEvents = (from: string, to: string): GoogleEvent[] =>
  useQuery({ queryKey: ['google', 'events', from, to], queryFn: () => api.google.events(from, to), refetchOnMount: 'always' }).data ?? NONE
