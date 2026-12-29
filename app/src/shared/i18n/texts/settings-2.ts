import type { TextTable } from '.'

export default {
  '회사 Word 양식에 채우기': {
    en: 'Fill in your company’s Word form',
    ja: '会社のWord様式に記入',
    'zh-Hans': '填写公司的 Word 范本',
    vi: 'Điền vào biểu mẫu Word của công ty'
  },
  'Excel 표를 기록으로': {
    en: 'Turn an Excel table into notes',
    ja: 'Excelの表をノートに',
    'zh-Hans': '把 Excel 表格变成笔记',
    vi: 'Biến bảng Excel thành ghi chú'
  },
  '가져온 것 되돌리기': {
    en: 'Undoing an import',
    ja: '取り込みを元に戻す',
    'zh-Hans': '撤销导入',
    vi: 'Hoàn tác việc nhập'
  },
} as const satisfies TextTable
