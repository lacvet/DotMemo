import type { TextTable } from '.'

export default {
  '언어': { en: 'Language', ja: '言語', 'zh-Hans': '语言', vi: 'Ngôn ngữ' },
  '시스템 언어': { en: 'System language', ja: 'システムの言語', 'zh-Hans': '系统语言', vi: 'Ngôn ngữ hệ thống' },
  '화면, 메뉴, 알림에 씁니다. 바로 바뀌고, 쓴 글은 그대로입니다.': {
    en: 'Used for screens, menus and notifications. It changes right away, and your writing stays as it is.',
    ja: '画面、メニュー、通知に使います。すぐに切り替わり、書いた内容は変わりません。',
    'zh-Hans': '用于界面、菜单和通知。立即生效，已写的内容不变。',
    vi: 'Dùng cho màn hình, menu và thông báo. Đổi ngay lập tức, nội dung bạn đã viết giữ nguyên.'
  }
} as const satisfies TextTable
