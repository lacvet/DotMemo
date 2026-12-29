/**
 * 첫 비밀번호 규칙을 다 쓴 뒤에 만들어 한 번 잰 표본 200개(2026-12-26). 그 뒤 규칙을 고치며 보았으므로
 * 이것의 값은 잰 값이 아니다. 규칙은 새 표본으로 잰다. 모두 지어낸 것이다
 */
function random(seed: number): () => number {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const LOWER = 'abcdefghijklmnopqrstuvwxyz'
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const DIGIT = '0123456789'
const SYMBOL = '!@#$%^&*-_=+?'
const WORDS = ['river', 'Autumn', 'piano', 'Maple', 'rocket', 'Silver', 'orange', 'Cloud', 'tiger', 'Winter', 'lemon', 'Harbor']

export function passwords(seed = 20261226): { group: string; value: string }[] {
  const next = random(seed)
  const one = (s: string): string => s[Math.floor(next() * s.length)]!
  const many = (s: string, n: number): string => Array.from({ length: n }, () => one(s)).join('')
  /** 네 종류가 하나씩은 든다. 암호 앱이 만드는 방식이다 */
  const full = (n: number, symbols: string): string => {
    for (;;) {
      const s = many(LOWER + UPPER + DIGIT + symbols, n)
      if ([...symbols].some((c) => s.includes(c)) && /[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s)) return s
    }
  }
  const of = (group: string, n: number, make: () => string): { group: string; value: string }[] => Array.from({ length: n }, () => ({ group, value: make() }))
  return [
    ...of('만든 12~20자', 40, () => full(12 + Math.floor(next() * 9), SYMBOL)),
    ...of('낱말+숫자+기호', 30, () => `${WORDS[Math.floor(next() * WORDS.length)]}${many(DIGIT, 2 + Math.floor(next() * 3))}${one('!@#$%^&*?')}`),
    ...of('6-6-6', 15, () => {
      for (;;) {
        const s = `${many(LOWER, 6)}-${many(LOWER, 6)}-${many(LOWER, 6)}`.split('')
        s[Math.floor(next() * 6)] = one(DIGIT)
        s[7 + Math.floor(next() * 6)] = one(UPPER)
        return s.join('')
      }
    }),
    ...of('브라우저 15자', 15, () => full(15, '-_.:!'))
  ]
}

/** 일하다 복사할 만한 글. 빈칸 없는 것을 많이 두었다 */
export const WORK: readonly string[] = [
  'LTPO-TFT_v3.2', 'AMTAB-2026-0412', 'M14-Blue_Host#3', 'Ith=0.8mA/cm2', 'Vth_shift<0.1V', 'EQE_max=24.5%', 'CIE(0.14,0.05)', 'T95@1000nit', 'PPI=460', '120Hz/1Hz',
  'ΔE<2.0', 'RGB(255,128,0)', 'IGZO:Ga2O3', 'ITO/Ag/ITO', 'HTL_thk=1200A', 'Run#A2410-07', 'Lot:K7P2931', 'GlassID_G8H-114-07', 'PNL-6.7FHD+', 'ORB-QD-55X90D',
  'REV_B(2)', 'ECN#2026-118', 'PO-4500123456', 'INV/2026/12/004', 'QT-26-0098A', 'MAT.3001-77A', 'BOM_v12_final', 'DWG-A-1024-R03', 'SOP-ETCH-011', 'CAPA-26-031',
  'user_id=10482', 'ticket=INC0012345', 'C++17', 'x^2+y^2=r^2', 'a[i][j]+=1;', 'if(n%2==0){', '});', '<div>', 'margin:0;', '--no-cache',
  '&nbsp;', 'SELECT*FROM', 'df.head()', 'npm@10.8.2', 'electron@45.8.2', 'sha256:9f2c1a', '0x7FFE0304', '192.168.0.12:8080', 'fe80::1%en0', '{{제목}}',
  '#FF8DC4', '$1,250,000', '₩3,400/ea', '+82-31-000-1234', '(주)가람정밀', '3F-B회의실', 'D-14', 'Q4_2026', 'FY26H1', 'W52(12/21~27)',
  'AB12CD34EF', 'KR7005930003', 'SN:4CE0460D0G', 'MAC:00-1A-2B-3C-4D-5E', 'GTIN08801234567893', 'ISO9001:2015', 'IEC62341-5-3', 'JIS_C7021', 'RoHS2.0', 'IP68/69K',
  'Wi-Fi_6E', 'USB4(40Gbps)', 'HDMI2.1a', 'H.265/HEVC', 'MP4_1080p60', 'UTF-8(BOM)', 'CP949', 'Office365', 'Win11_23H2', 'iOS18.2',
  'Galaxy_S26+', 'iPhone17Pro', 'ThinkPadX1G12', 'RTX5090Ti', 'i9-14900K', 'DDR5-6400', 'M.2_2280', 'USB-C_to_C', 'CAT.6A', 'A4(210x297)',
  '1st_review!', 'ASAP!!', 'TBD@next-week', 'cc:@kimgaon', 'RE:[긴급]', '[v2]최종.pptx', '~$보고서.docx', '%USERPROFILE%', '${HOME}/work', 'N/A(해당없음)'
]
