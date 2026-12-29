/** 첨부 장면에서 쓰는 파일. 모두 꾸며 낸 것이고, 찍을 때마다 임시 폴더에 만든다 */
interface Picture { svg: string; size: readonly [w: number, h: number] }
interface Text { text: string }

const FONT = "font-family='Malgun Gothic, Apple SD Gothic Neo, sans-serif'"
/** 포장 상자의 겨냥도와 치수 */
const BOX = `<svg xmlns='http://www.w3.org/2000/svg' width='1200' height='640' viewBox='0 0 600 320'>
<rect width='600' height='320' fill='#f7f8fb'/>
<path d='M150 120 270 70 390 120 270 170z' fill='#e9c48f'/><path d='M150 120v100l120 52V170z' fill='#d3a667'/>
<path d='M390 120v100l-120 52V170z' fill='#bf8f4e'/>
<path d='M198 100 318 150v22l-14-5-12 6v-24L172 110z' fill='#f7f1e4' opacity='.85'/>
<g stroke='#4f6bed' stroke-width='1.6' fill='none'>
<path d='M140 238l116 50M140 232v12M256 282v12M404 120v100M398 120h12M398 220h12M284 288l116-50M284 282v12M400 232v12'/></g>
<g ${FONT} font-size='15' font-weight='600' fill='#2b3a8f'><text x='158' y='284'>240 mm</text><text x='352' y='284'>240 mm</text>
<text x='414' y='175'>180 mm</text></g>
<g ${FONT} fill='#1f2430'><text x='440' y='52' font-size='19' font-weight='700'>포장 상자 시안</text>
<text x='440' y='76' font-size='13'>골판지 B, 2색 인쇄</text></g></svg>`
/** 화면을 잘라 붙인 것 같은 작은 표 */
const TABLE = `<svg xmlns='http://www.w3.org/2000/svg' width='1040' height='360' viewBox='0 0 520 180'>
<rect width='520' height='180' fill='#fff'/><rect width='520' height='36' fill='#2e7d5b'/>
<g ${FONT} font-size='14' font-weight='600' fill='#fff'><text x='18' y='23'>인쇄소</text><text x='210' y='23'>1,000장</text>
<text x='330' y='23'>걸리는 날</text><text x='440' y='23'>배송</text></g>
<path d='M0 84h520M0 132h520' stroke='#d6dbe3'/><rect y='36' width='520' height='48' fill='#eaf5ef'/>
<g ${FONT} font-size='14' fill='#1f2430'><text x='18' y='65'>가까운 인쇄소</text><text x='210' y='65'>380,000원</text>
<text x='330' y='65'>5일</text><text x='440' y='65'>직접</text>
<text x='18' y='113'>온라인 인쇄소</text><text x='210' y='113'>290,000원</text><text x='330' y='113'>9일</text><text x='440' y='113'>택배</text>
<text x='18' y='161'>옆 도시 인쇄소</text><text x='210' y='161'>345,000원</text><text x='330' y='161'>7일</text><text x='440' y='161'>택배</text></g></svg>`

/** 찍을 화면. 꾸며 낸 인쇄소의 주문 확인 화면이다 */
const ORDER = `<svg xmlns='http://www.w3.org/2000/svg' width='2400' height='1500' viewBox='0 0 1200 750'>
<rect width='1200' height='750' fill='#eef1f6'/><rect width='1200' height='52' fill='#23324d'/>
<g ${FONT} fill='#fff'><text x='28' y='33' font-size='17' font-weight='700'>가까운 인쇄소</text>
<text x='900' y='32' font-size='13'>주문 확인</text><text x='990' y='32' font-size='13'>시안 올리기</text><text x='1095' y='32' font-size='13'>묻고 답하기</text></g>
<rect x='150' y='96' width='900' height='560' rx='10' fill='#fff' stroke='#d6dbe3'/>
<g ${FONT} fill='#1f2430'><text x='190' y='146' font-size='22' font-weight='700'>주문 확인</text>
<text x='190' y='174' font-size='13' fill='#5b6475'>시안을 확인하면 인쇄를 시작합니다.</text>
<g font-size='15'><g fill='#5b6475'><text x='190' y='232'>주문한 것</text><text x='190' y='276'>수량</text><text x='190' y='320'>받는 사람</text>
<text x='190' y='364'>전화</text><text x='190' y='408'>받는 날</text></g>
<text x='330' y='232'>골판지 상자, 2색 인쇄</text><text x='330' y='276'>1,000장</text><text x='330' y='320'>포장 담당</text>
<text x='330' y='364'>000-0000-1234</text><text x='330' y='408' font-weight='700'>3월 19일 금요일</text></g></g>
<path d='M190 248h470M190 292h470M190 336h470M190 380h470M190 424h470' stroke='#e6e9ef'/>
<rect x='190' y='462' width='470' height='64' rx='8' fill='#fdecec'/>
<g ${FONT} font-size='15' fill='#b42318'><text x='212' y='490' font-weight='700'>시안의 색이 주문과 다릅니다</text>
<text x='212' y='513' font-size='13'>주문은 2색인데 시안은 4색입니다. 확인해 주세요.</text></g>
<g transform='translate(655 170) scale(.62)'><rect width='600' height='320' fill='#f7f8fb'/>
<path d='M150 120 270 70 390 120 270 170z' fill='#e9c48f'/><path d='M150 120v100l120 52V170z' fill='#d3a667'/><path d='M390 120v100l-120 52V170z' fill='#bf8f4e'/></g></svg>`

/** 비스듬히 찍은 납품 확인서. 왼쪽 아래로 갈수록 어둡다 */
const SLIP = `<svg xmlns='http://www.w3.org/2000/svg' width='1600' height='1060' viewBox='0 0 800 530'>
<defs><linearGradient id='g' x1='1' y1='0' x2='0' y2='1'><stop offset='.3' stop-color='#000' stop-opacity='0'/>
<stop offset='1' stop-color='#2a2018' stop-opacity='.42'/></linearGradient></defs>
<rect width='800' height='530' fill='#8a6a4c'/><path d='M0 90h800M0 215h800M0 330h800M0 455h800' stroke='#7b5d42' stroke-width='3'/>
<g transform='matrix(1 .12 -.2 1 210 70)'><rect x='5' y='7' width='440' height='330' fill='#000' opacity='.22'/>
<rect width='440' height='330' fill='#f3efe6'/><g ${FONT} fill='#2a2f3a'>
<text x='150' y='52' font-size='25' font-weight='700'>납품 확인서</text><g font-size='15'>
<text x='32' y='104'>품목</text><text x='150' y='104'>골판지 상자, 2색 인쇄</text><text x='32' y='146'>수량</text><text x='150' y='146'>1,000장</text>
<text x='32' y='188'>받은 날</text><text x='150' y='188'>3월 19일</text><text x='32' y='230'>확인</text></g>
<text x='32' y='296' font-size='12' fill='#6b6f78'>모자란 수량이 있으면 사흘 안에 알려 주세요.</text></g>
<path d='M32 118h376M32 160h376M32 202h376' stroke='#c9c2b3'/><g stroke='#c0392b' fill='none' stroke-width='2.4'><circle cx='342' cy='236' r='27'/></g>
<text x='323' y='242' ${FONT} font-size='16' font-weight='700' fill='#c0392b'>확인</text></g>
<rect width='800' height='530' fill='url(#g)'/></svg>`

/** 길게 내려야 다 보이는 표. 꾸며 낸 인쇄소의 단가표다 */
const PRICES = ((): Picture => {
  const things = ['골판지 상자', '종이 완충재', '제품 스티커', '설명 리플릿', '손잡이 봉투', '운송장 봉투', '포장 테이프']
  const sizes = ['작은 것', '보통', '큰 것', '맞춤']
  const [top, tall] = [92, 34]
  const count = 57
  const rows = Array.from({ length: count }, (_, i) => {
    const y = top + tall * (i + 1)
    const price = (120 + ((i * 7919) % 83) * 10).toLocaleString('en-US')
    const cells = [String(i + 1).padStart(3, '0'), things[(i * 3) % things.length], sizes[(i * 5 + (i >> 2)) % 4], `${500 * (1 + (i % 6))}장`, `${price}원`, `${3 + ((i * 5) % 9)}일`]
    const text = cells.map((c, k) => `<text x='${[100, 170, 330, 450, 560, 680][k]}' y='${y + 22}'>${c}</text>`).join('')
    return `${i % 2 ? '' : `<rect x='80' y='${y}' width='680' height='${tall}' fill='#f5f7fb'/>`}${text}`
  })
  const height = top + tall * (count + 1) + 60
  return {
    size: [2400, height * 2],
    svg: `<svg xmlns='http://www.w3.org/2000/svg' width='2400' height='${height * 2}' viewBox='0 0 1200 ${height}'><rect width='1200' height='${height}' fill='#fff'/>
<g ${FONT} fill='#1f2430'><text x='80' y='58' font-size='21' font-weight='700'>포장재 단가표</text><rect x='80' y='${top}' width='680' height='${tall}' fill='#dfe6f3'/>
<g font-size='14' font-weight='700'>${['번호', '품목', '크기', '수량', '단가', '걸리는 날'].map((c, k) => `<text x='${[100, 170, 330, 450, 560, 680][k]}' y='${top + 22}'>${c}</text>`).join('')}</g>
<g font-size='14'>${rows.join('')}</g></g></svg>`
  }
})()
/** 단가표를 보여 주는 창. 위의 막대는 내려도 그대로 있다 */
const PRICE_PAGE = `<!doctype html><meta charset='utf-8'><title>포장재 단가표</title>
<style>body{margin:0;background:#fff}img{display:block;width:1200px}header{position:fixed;inset:0 0 auto;height:52px;background:#23324d}::-webkit-scrollbar{display:none}main{padding-top:52px}</style>
<header></header><main><img src='단가표.webp' alt=''></main>`

export const FILES = {
  '납품 확인서.png': { svg: SLIP, size: [1600, 1060] },
  '단가표.webp': PRICES,
  '단가표.html': { text: PRICE_PAGE },
  '주문 확인 화면.png': { svg: ORDER, size: [2400, 1500] },
  '포장 상자 시안.png': { svg: BOX, size: [1200, 640] },
  '견적 비교.png': { svg: TABLE, size: [1040, 360] },
  '인쇄 견적서.csv': { text: '\ufeff항목,수량,금액\n상자 인쇄,1000,380000\n' },
  '거래처 목록.csv': { text: '\ufeff거래처,분류,월 단가,담당\n가람 포장,포장재,1250000,김가온\n나루 인쇄,인쇄,380000,이나래\n다온 물류,배송,540000,김가온\n' }
} as const satisfies Readonly<Record<string, Picture | Text>>
