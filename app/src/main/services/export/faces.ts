/** 문서의 글꼴과 맞춤법 언어. 한글과 한자를 쓰는 언어는 그 나라 글꼴이라야 글자가 제 모양으로 나온다. charset은 Excel의 글꼴 문자 집합이다 */
import type { Lang } from '../../../shared/i18n'

export interface Face { west: string; east: string; tag: string; charset?: number }

export const FACES: Readonly<Record<Lang, Face>> = {
  ko: { west: 'Malgun Gothic', east: 'Malgun Gothic', tag: 'ko-KR', charset: 129 },
  en: { west: 'Segoe UI', east: 'Malgun Gothic', tag: 'en-US' },
  vi: { west: 'Segoe UI', east: 'Malgun Gothic', tag: 'vi-VN' },
  ja: { west: 'Yu Gothic', east: 'Yu Gothic', tag: 'ja-JP', charset: 128 },
  'zh-Hans': { west: 'Microsoft YaHei', east: 'Microsoft YaHei', tag: 'zh-CN', charset: 134 }
}
