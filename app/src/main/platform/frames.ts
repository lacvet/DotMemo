/** 창 안의 틀(iframe)이 옮겨 갈 수 있는 곳. 첨부 파일과 앱이 만든 화면만 된다 */
const OURS = /^(snotion-file|blob|about):/i
/** 크로미움에 들어 있는 PDF 보기. 문서를 자기 안쪽 틀에 띄운다 */
const PDF_VIEWER = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/'

export function mayFrameGo(url: string, parentUrl: string | undefined): boolean {
  // PDF 보기 안에서 자기 안으로 옮기는 것만 된다. 다른 틀이 그 주소를 여는 것은 막는다
  return OURS.test(url) || (url.startsWith(PDF_VIEWER) && !!parentUrl?.startsWith(PDF_VIEWER))
}
