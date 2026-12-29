/** media 폴더의 파일을 화면이 읽는 주소. 화면은 경로를 모른다(main/platform/media-url) */
export const clipUrl = (name: string): string => `snotion-file://media/${encodeURIComponent(name)}`
