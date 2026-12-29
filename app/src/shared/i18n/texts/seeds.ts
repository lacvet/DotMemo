/** 처음부터 들어 있는 템플릿과 스니펫(src/main/repos/seed-texts.ts) */
import type { TextTable } from '.'

export default {
  '스냅샷을 찾을 수 없습니다.': { en: 'The version wasn’t found.', ja: '版が見つかりません。', 'zh-Hans': '找不到该版本。', vi: 'Không tìm thấy phiên bản này.' },
  '템플릿 이름을 입력하세요.': { en: 'Enter a template name.', ja: 'テンプレート名を入力してください。', 'zh-Hans': '请输入模板名称。', vi: 'Hãy nhập tên mẫu.' },
  '템플릿을 찾을 수 없습니다.': { en: 'The template wasn’t found.', ja: 'テンプレートが見つかりません。', 'zh-Hans': '找不到模板。', vi: 'Không tìm thấy mẫu.' },
  '단축어를 입력하세요.': { en: 'Enter a shortcut word.', ja: '短縮語を入力してください。', 'zh-Hans': '请输入缩写。', vi: 'Hãy nhập từ viết tắt.' },
  '알림을 찾을 수 없습니다.': { en: 'The reminder wasn’t found.', ja: 'リマインダーが見つかりません。', 'zh-Hans': '找不到提醒。', vi: 'Không tìm thấy lời nhắc.' },
  '알림 시각이 올바르지 않습니다.': { en: 'The reminder time isn’t valid.', ja: 'リマインダーの日時が正しくありません。', 'zh-Hans': '提醒时间不正确。', vi: 'Giờ nhắc không hợp lệ.' },
  '스마트 폴더를 찾을 수 없습니다.': { en: 'The smart folder wasn’t found.', ja: 'スマートフォルダーが見つかりません。', 'zh-Hans': '找不到智能文件夹。', vi: 'Không tìm thấy thư mục thông minh.' },
  '속성이 있던 프로젝트가 없어 되돌리지 못했습니다.': {
    en: 'Couldn’t undo, because the project that had this property is gone.',
    ja: 'プロパティがあったプロジェクトがないため、元に戻せませんでした。',
    'zh-Hans': '此属性所在的项目已不存在，因此无法撤销。',
    vi: 'Không hoàn tác được vì dự án có thuộc tính này không còn nữa.'
  },
  '📅 일일 업무 일지': { en: '📅 Daily work journal', ja: '📅 業務日誌', 'zh-Hans': '📅 每日工作日志', vi: '📅 Nhật ký công việc hằng ngày' },
  '@본문 tpl-daily': {
    en: '# {{date}} Work journal\n\n## Today’s tasks\n- [ ] \n\n## Done\n- \n\n## Planned for tomorrow\n- \n\n## Notes\n',
    ja: '# {{date}} 業務日誌\n\n## 今日のタスク\n- [ ] \n\n## 完了したこと\n- \n\n## 明日の予定\n- \n\n## メモ\n',
    'zh-Hans': '# {{date}} 工作日志\n\n## 今日待办\n- [ ] \n\n## 已完成的工作\n- \n\n## 明日计划\n- \n\n## 备注\n',
    vi: '# {{date}} Nhật ký công việc\n\n## Việc cần làm hôm nay\n- [ ] \n\n## Việc đã xong\n- \n\n## Dự định ngày mai\n- \n\n## Ghi chú\n'
  },
  '📋 회의록': { en: '📋 Meeting minutes', ja: '📋 議事録', 'zh-Hans': '📋 会议纪要', vi: '📋 Biên bản họp' },
  '@본문 tpl-meeting': {
    en: '# Meeting minutes\n\n**Date:** {{date}}\n**Attendees:** \n**Agenda:** \n\n## Discussion\n\n## Decisions\n- \n\n## Action Item\n| Assignee | Details | Due date |\n|---|---|---|\n',
    ja: '# 議事録\n\n**日時:** {{date}}\n**出席者:** \n**議題:** \n\n## 議論の内容\n\n## 決定事項\n- \n\n## タスク\n| 担当者 | 内容 | 期限 |\n|---|---|---|\n',
    'zh-Hans': '# 会议纪要\n\n**日期:** {{date}}\n**参会人:** \n**议题:** \n\n## 讨论内容\n\n## 决定事项\n- \n\n## 待办\n| 负责人 | 内容 | 截止日期 |\n|---|---|---|\n',
    vi: '# Biên bản họp\n\n**Thời gian:** {{date}}\n**Người tham dự:** \n**Nội dung họp:** \n\n## Thảo luận\n\n## Quyết định\n- \n\n## Việc cần làm\n| Người phụ trách | Nội dung | Hạn |\n|---|---|---|\n'
  },
  '🔍 회고록': { en: '🔍 Retrospective', ja: '🔍 振り返り', 'zh-Hans': '🔍 复盘', vi: '🔍 Nhìn lại' },
  '@본문 tpl-retrospect': {
    en: '# Retrospective — {{date}}\n\n## Keep (what went well)\n- \n\n## Problem (what went wrong)\n- \n\n## Try (what to try next)\n- \n',
    ja: '# 振り返り — {{date}}\n\n## Keep (よかったこと)\n- \n\n## Problem (問題点)\n- \n\n## Try (試すこと)\n- \n',
    'zh-Hans': '# 复盘 — {{date}}\n\n## Keep (做得好的)\n- \n\n## Problem (存在的问题)\n- \n\n## Try (要尝试的)\n- \n',
    vi: '# Nhìn lại — {{date}}\n\n## Keep (điều làm tốt)\n- \n\n## Problem (vấn đề)\n- \n\n## Try (điều sẽ thử)\n- \n'
  },
  '📄 기술 문서': { en: '📄 Technical document', ja: '📄 技術文書', 'zh-Hans': '📄 技术文档', vi: '📄 Tài liệu kỹ thuật' },
  '@본문 tpl-techdoc': {
    en: '# Technical document\n\n**Written on:** {{date}}\n**Author:** \n**Version:** 1.0\n\n## Overview\n\n## Specifications\n\n## Implementation\n- \n\n## Test results\n| Item | Result | Remarks |\n|---|---|---|\n\n## References\n- \n',
    ja: '# 技術文書\n\n**作成日:** {{date}}\n**作成者:** \n**バージョン:** 1.0\n\n## 概要\n\n## 技術仕様\n\n## 実装内容\n- \n\n## テスト結果\n| 項目 | 結果 | 備考 |\n|---|---|---|\n\n## 参考資料\n- \n',
    'zh-Hans': '# 技术文档\n\n**编写日期:** {{date}}\n**作者:** \n**版本:** 1.0\n\n## 概述\n\n## 技术规格\n\n## 实现内容\n- \n\n## 测试结果\n| 项目 | 结果 | 备注 |\n|---|---|---|\n\n## 参考资料\n- \n',
    vi: '# Tài liệu kỹ thuật\n\n**Ngày viết:** {{date}}\n**Người viết:** \n**Phiên bản:** 1.0\n\n## Tổng quan\n\n## Thông số kỹ thuật\n\n## Nội dung triển khai\n- \n\n## Kết quả kiểm thử\n| Mục | Kết quả | Ghi chú |\n|---|---|---|\n\n## Tài liệu tham khảo\n- \n'
  },
  '🐛 버그 리포트': { en: '🐛 Bug report', ja: '🐛 バグ報告', 'zh-Hans': '🐛 缺陷报告', vi: '🐛 Báo cáo lỗi' },
  '@본문 tpl-bugreport': {
    en: '# Bug report\n\n**Found on:** {{date}}\n**Severity:** [ ] Critical  [ ] Major  [ ] Minor\n**Status:** 🔴 Open\n\n## Symptoms\n\n## Steps to reproduce\n1. \n2. \n3. \n\n## Expected behavior\n\n## Actual behavior\n\n## Cause analysis\n\n## Solution\n- \n',
    ja: '# バグ報告\n\n**発見日:** {{date}}\n**重大度:** [ ] Critical  [ ] Major  [ ] Minor\n**状態:** 🔴 Open\n\n## 現象\n\n## 再現手順\n1. \n2. \n3. \n\n## 期待する動作\n\n## 実際の動作\n\n## 原因分析\n\n## 解決策\n- \n',
    'zh-Hans': '# 缺陷报告\n\n**发现日期:** {{date}}\n**严重程度:** [ ] Critical  [ ] Major  [ ] Minor\n**状态:** 🔴 Open\n\n## 现象\n\n## 复现步骤\n1. \n2. \n3. \n\n## 预期行为\n\n## 实际行为\n\n## 原因分析\n\n## 解决方案\n- \n',
    vi: '# Báo cáo lỗi\n\n**Ngày phát hiện:** {{date}}\n**Mức độ nghiêm trọng:** [ ] Critical  [ ] Major  [ ] Minor\n**Trạng thái:** 🔴 Open\n\n## Hiện tượng\n\n## Các bước tái hiện\n1. \n2. \n3. \n\n## Kết quả mong đợi\n\n## Kết quả thực tế\n\n## Phân tích nguyên nhân\n\n## Cách khắc phục\n- \n'
  },
  '📊 주간 보고': { en: '📊 Weekly report', ja: '📊 週間報告', 'zh-Hans': '📊 周报', vi: '📊 Báo cáo tuần' },
  '@본문 tpl-weekly': {
    en: '# Weekly report — {{date}}\n\n## Results this week\n| Category | Details | Progress |\n|---|---|---|\n| | | |\n\n## Plans for next week\n- [ ] \n\n## Issues / risks\n- \n\n## Suggestions\n- \n',
    ja: '# 週間報告 — {{date}}\n\n## 今週の実績\n| 区分 | 内容 | 進捗率 |\n|---|---|---|\n| | | |\n\n## 来週の計画\n- [ ] \n\n## 課題 / リスク\n- \n\n## 提案\n- \n',
    'zh-Hans': '# 周报 — {{date}}\n\n## 本周成果\n| 类别 | 内容 | 进度 |\n|---|---|---|\n| | | |\n\n## 下周计划\n- [ ] \n\n## 问题 / 风险\n- \n\n## 建议\n- \n',
    vi: '# Báo cáo tuần — {{date}}\n\n## Kết quả tuần này\n| Hạng mục | Nội dung | Tiến độ |\n|---|---|---|\n| | | |\n\n## Kế hoạch tuần sau\n- [ ] \n\n## Vấn đề / rủi ro\n- \n\n## Đề xuất\n- \n'
  },
  '👥 1:1 면담': { en: '👥 One-on-one', ja: '👥 1on1面談', 'zh-Hans': '👥 一对一面谈', vi: '👥 Trao đổi 1:1' },
  '@본문 tpl-1on1': {
    en: '# One-on-one — {{date}}\n\n**With:** \n\n## How things are going\n- \n\n## Discussion\n- \n\n## Feedback\n- \n\n## Tasks before the next one-on-one\n- [ ] \n',
    ja: '# 1on1面談 — {{date}}\n\n**相手:** \n\n## 近況 / コンディション\n- \n\n## 議論\n- \n\n## フィードバック\n- \n\n## 次の面談までのタスク\n- [ ] \n',
    'zh-Hans': '# 一对一面谈 — {{date}}\n\n**对象:** \n\n## 近况 / 状态\n- \n\n## 讨论事项\n- \n\n## 反馈\n- \n\n## 下次面谈前的待办\n- [ ] \n',
    vi: '# Trao đổi 1:1 — {{date}}\n\n**Với:** \n\n## Tình hình gần đây\n- \n\n## Thảo luận\n- \n\n## Phản hồi\n- \n\n## Việc cần làm trước lần trao đổi sau\n- [ ] \n'
  },
  '💡 아이디어 노트': { en: '💡 Idea note', ja: '💡 アイデアノート', 'zh-Hans': '💡 创意笔记', vi: '💡 Ghi chú ý tưởng' },
  '@본문 tpl-idea': {
    en: '# 💡 Idea\n\n**Date:** {{date}}\n\n## Core idea\n\n## Background / motivation\n- \n\n## Expected benefits\n- \n\n## Feasibility\n- Difficulty: \n- Time needed: \n- Resources needed: \n\n## Next steps\n- [ ] \n',
    ja: '# 💡 アイデア\n\n**思いついた日:** {{date}}\n\n## 中心となるアイデア\n\n## 背景 / 動機\n- \n\n## 期待する効果\n- \n\n## 実現可能性\n- 難易度: \n- 所要期間: \n- 必要なリソース: \n\n## 次のステップ\n- [ ] \n',
    'zh-Hans': '# 💡 创意\n\n**想到的日期:** {{date}}\n\n## 核心创意\n\n## 背景 / 动机\n- \n\n## 预期效果\n- \n\n## 可行性\n- 难度: \n- 所需时间: \n- 所需资源: \n\n## 下一步\n- [ ] \n',
    vi: '# 💡 Ý tưởng\n\n**Ngày nảy ra:** {{date}}\n\n## Ý tưởng chính\n\n## Bối cảnh / động lực\n- \n\n## Hiệu quả mong đợi\n- \n\n## Tính khả thi\n- Độ khó: \n- Thời gian cần: \n- Nguồn lực cần: \n\n## Bước tiếp theo\n- [ ] \n'
  },
  '📖 학습 노트': { en: '📖 Study note', ja: '📖 学習ノート', 'zh-Hans': '📖 学习笔记', vi: '📖 Ghi chú học tập' },
  '@본문 tpl-study': {
    en: '# 📖 Study note — {{date}}\n\n**Topic:** \n**Source:** \n\n## Key points\n\n## Summary\n- \n\n## What I learned\n- \n\n## Questions / to look into\n- [ ] \n\n## Ideas for using it at work\n- \n',
    ja: '# 📖 学習ノート — {{date}}\n\n**テーマ:** \n**出典:** \n\n## 要点\n\n## まとめ\n- \n\n## 新しく学んだこと\n- \n\n## 疑問点 / 追加調査\n- [ ] \n\n## 実務への活用アイデア\n- \n',
    'zh-Hans': '# 📖 学习笔记 — {{date}}\n\n**主题:** \n**来源:** \n\n## 核心内容\n\n## 摘要\n- \n\n## 新学到的内容\n- \n\n## 疑问 / 进一步了解\n- [ ] \n\n## 工作应用思路\n- \n',
    vi: '# 📖 Ghi chú học tập — {{date}}\n\n**Chủ đề:** \n**Nguồn:** \n\n## Nội dung chính\n\n## Tóm tắt\n- \n\n## Điều mới học được\n- \n\n## Thắc mắc / cần tìm hiểu thêm\n- [ ] \n\n## Ý tưởng áp dụng vào công việc\n- \n'
  },
  '⚖️ 의사결정 기록': { en: '⚖️ Decision record', ja: '⚖️ 意思決定の記録', 'zh-Hans': '⚖️ 决策记录', vi: '⚖️ Bản ghi quyết định' },
  '@본문 tpl-decision': {
    en: '# ⚖️ Decision record\n\n**Date:** {{date}}\n**Decided by:** \n\n## Decisions\n\n## Background / problem\n\n## Options considered\n| Option | Pros | Cons |\n|---|---|---|\n| | | |\n\n## Final decision and reasons\n\n## Follow-up\n- [ ] \n',
    ja: '# ⚖️ 意思決定の記録\n\n**日時:** {{date}}\n**決定者:** \n\n## 決定事項\n\n## 背景 / 問題の定義\n\n## 検討した案\n| 案 | 長所 | 短所 |\n|---|---|---|\n| | | |\n\n## 最終決定と理由\n\n## 今後の対応\n- [ ] \n',
    'zh-Hans': '# ⚖️ 决策记录\n\n**日期:** {{date}}\n**决策人:** \n\n## 决定事项\n\n## 背景 / 问题定义\n\n## 考虑过的方案\n| 方案 | 优点 | 缺点 |\n|---|---|---|\n| | | |\n\n## 最终决定及理由\n\n## 后续措施\n- [ ] \n',
    vi: '# ⚖️ Bản ghi quyết định\n\n**Thời gian:** {{date}}\n**Người quyết định:** \n\n## Quyết định\n\n## Bối cảnh / vấn đề\n\n## Phương án đã xem xét\n| Phương án | Ưu điểm | Nhược điểm |\n|---|---|---|\n| | | |\n\n## Quyết định cuối cùng và lý do\n\n## Việc tiếp theo\n- [ ] \n'
  },
  '🎯 프로젝트 계획': { en: '🎯 Project plan', ja: '🎯 プロジェクト計画', 'zh-Hans': '🎯 项目计划', vi: '🎯 Kế hoạch dự án' },
  '@본문 tpl-project-plan': {
    en: '# 🎯 Project plan\n\n**Project name:** \n**Start date:** {{date}}\n**Target date:** \n**Owner:** \n\n## Purpose / goals\n\n## Scope\n- In scope: \n- Out of scope: \n\n## Milestones\n| Phase | Details | Planned date | Status |\n|---|---|---|---|\n| 1 | | | ⬜ |\n| 2 | | | ⬜ |\n| 3 | | | ⬜ |\n\n## Risks\n- \n\n## References\n- \n',
    ja: '# 🎯 プロジェクト計画\n\n**プロジェクト名:** \n**開始日:** {{date}}\n**完了予定日:** \n**担当者:** \n\n## 目的 / 目標\n\n## 範囲\n- 含む: \n- 含まない: \n\n## マイルストーン\n| 段階 | 内容 | 予定日 | 状態 |\n|---|---|---|---|\n| 1 | | | ⬜ |\n| 2 | | | ⬜ |\n| 3 | | | ⬜ |\n\n## リスク\n- \n\n## 参考資料\n- \n',
    'zh-Hans': '# 🎯 项目计划\n\n**项目名称:** \n**开始日期:** {{date}}\n**目标完成日期:** \n**负责人:** \n\n## 目的 / 目标\n\n## 范围\n- 包含: \n- 不包含: \n\n## 里程碑\n| 阶段 | 内容 | 计划日期 | 状态 |\n|---|---|---|---|\n| 1 | | | ⬜ |\n| 2 | | | ⬜ |\n| 3 | | | ⬜ |\n\n## 风险\n- \n\n## 参考资料\n- \n',
    vi: '# 🎯 Kế hoạch dự án\n\n**Tên dự án:** \n**Ngày bắt đầu:** {{date}}\n**Ngày dự kiến hoàn thành:** \n**Người phụ trách:** \n\n## Mục đích / mục tiêu\n\n## Phạm vi\n- Bao gồm: \n- Không bao gồm: \n\n## Các mốc\n| Giai đoạn | Nội dung | Ngày dự kiến | Trạng thái |\n|---|---|---|---|\n| 1 | | | ⬜ |\n| 2 | | | ⬜ |\n| 3 | | | ⬜ |\n\n## Rủi ro\n- \n\n## Tài liệu tham khảo\n- \n'
  },
  '📋 변경 이력': { en: '📋 Change log', ja: '📋 変更履歴', 'zh-Hans': '📋 变更记录', vi: '📋 Lịch sử thay đổi' },
  '@본문 tpl-changelog': {
    en: '# 📋 Change log — {{date}}\n\n**System:** \n**Type of change:** [ ] New  [ ] Changed  [ ] Removed  [ ] Settings\n\n## What changed\n\n## Reason\n\n## Scope of impact\n- \n\n## Test results\n- [ ] Works as expected\n- [ ] No side effects\n\n## Rollback plan\n- \n',
    ja: '# 📋 変更履歴 — {{date}}\n\n**対象システム:** \n**変更の種類:** [ ] 新規  [ ] 修正  [ ] 削除  [ ] 設定変更\n\n## 変更内容\n\n## 変更理由\n\n## 影響範囲\n- \n\n## テスト結果\n- [ ] 正常に動作する\n- [ ] 副作用なし\n\n## 元に戻す方法\n- \n',
    'zh-Hans': '# 📋 变更记录 — {{date}}\n\n**目标系统:** \n**变更类型:** [ ] 新增  [ ] 修改  [ ] 删除  [ ] 设置变更\n\n## 变更内容\n\n## 变更原因\n\n## 影响范围\n- \n\n## 测试结果\n- [ ] 确认运行正常\n- [ ] 无副作用\n\n## 回滚方案\n- \n',
    vi: '# 📋 Lịch sử thay đổi — {{date}}\n\n**Hệ thống:** \n**Loại thay đổi:** [ ] Mới  [ ] Sửa  [ ] Xóa  [ ] Đổi cài đặt\n\n## Nội dung thay đổi\n\n## Lý do thay đổi\n\n## Phạm vi ảnh hưởng\n- \n\n## Kết quả kiểm thử\n- [ ] Hoạt động bình thường\n- [ ] Không có tác dụng phụ\n\n## Cách khôi phục\n- \n'
  },
  '🧠 브레인스토밍': { en: '🧠 Brainstorming', ja: '🧠 ブレインストーミング', 'zh-Hans': '🧠 头脑风暴', vi: '🧠 Động não' },
  '@본문 tpl-brainstorm': {
    en: '# 🧠 Brainstorming\n\n**Topic:** \n**Date:** {{date}} {{time}}\n**Participants:** \n\n## Ideas\n1. \n2. \n3. \n4. \n5. \n\n## Grouping\n\n## Priority vote\n| Idea | Score | Remarks |\n|---|---|---|\n| | | |\n\n## Result / next steps\n- \n',
    ja: '# 🧠 ブレインストーミング\n\n**テーマ:** \n**日時:** {{date}} {{time}}\n**参加者:** \n\n## アイデア一覧\n1. \n2. \n3. \n4. \n5. \n\n## グループ分け / 分類\n\n## 優先順位の投票\n| アイデア | 点数 | 備考 |\n|---|---|---|\n| | | |\n\n## 選定結果 / 次のステップ\n- \n',
    'zh-Hans': '# 🧠 头脑风暴\n\n**主题:** \n**日期:** {{date}} {{time}}\n**参与人:** \n\n## 创意列表\n1. \n2. \n3. \n4. \n5. \n\n## 分组 / 分类\n\n## 优先级投票\n| 创意 | 分数 | 备注 |\n|---|---|---|\n| | | |\n\n## 选定结果 / 下一步\n- \n',
    vi: '# 🧠 Động não\n\n**Chủ đề:** \n**Thời gian:** {{date}} {{time}}\n**Người tham gia:** \n\n## Danh sách ý tưởng\n1. \n2. \n3. \n4. \n5. \n\n## Phân nhóm\n\n## Bình chọn ưu tiên\n| Ý tưởng | Điểm | Ghi chú |\n|---|---|---|\n| | | |\n\n## Kết quả / bước tiếp theo\n- \n'
  },
  '🚨 장애 보고서': { en: '🚨 Incident report', ja: '🚨 障害報告書', 'zh-Hans': '🚨 故障报告', vi: '🚨 Báo cáo sự cố' },
  '@본문 tpl-incident': {
    en: '# 🚨 Incident report\n\n**Started:** {{date}} {{time}}\n**Resolved:** \n**Severity:** [ ] P1  [ ] P2  [ ] P3  [ ] P4\n**Scope of impact:** \n\n## What happened\n\n## Timeline\n| Time | Details |\n|---|---|\n| | Incident detected |\n| | Cause found |\n| | Fix completed |\n\n## Root cause (why it happened)\n\n## Actions taken\n- \n\n## How to prevent it\n- [ ] \n',
    ja: '# 🚨 障害報告書\n\n**発生日時:** {{date}} {{time}}\n**復旧日時:** \n**重大度:** [ ] P1  [ ] P2  [ ] P3  [ ] P4\n**影響範囲:** \n\n## 障害の内容\n\n## タイムライン\n| 時刻 | 内容 |\n|---|---|\n| | 障害を検知 |\n| | 原因を特定 |\n| | 対応完了 |\n\n## 根本原因 (Root Cause)\n\n## 対応内容\n- \n\n## 再発防止策\n- [ ] \n',
    'zh-Hans': '# 🚨 故障报告\n\n**发生时间:** {{date}} {{time}}\n**恢复时间:** \n**严重程度:** [ ] P1  [ ] P2  [ ] P3  [ ] P4\n**影响范围:** \n\n## 故障现象\n\n## 时间线\n| 时间 | 内容 |\n|---|---|\n| | 发现故障 |\n| | 查明原因 |\n| | 处理完成 |\n\n## 根本原因 (Root Cause)\n\n## 处理内容\n- \n\n## 防止再发措施\n- [ ] \n',
    vi: '# 🚨 Báo cáo sự cố\n\n**Thời điểm xảy ra:** {{date}} {{time}}\n**Thời điểm khôi phục:** \n**Mức độ nghiêm trọng:** [ ] P1  [ ] P2  [ ] P3  [ ] P4\n**Phạm vi ảnh hưởng:** \n\n## Hiện tượng sự cố\n\n## Diễn biến\n| Thời gian | Nội dung |\n|---|---|\n| | Phát hiện sự cố |\n| | Xác định nguyên nhân |\n| | Xử lý xong |\n\n## Nguyên nhân gốc (Root Cause)\n\n## Việc đã xử lý\n- \n\n## Biện pháp phòng ngừa\n- [ ] \n'
  },
  '🔎 코드 리뷰': { en: '🔎 Code review', ja: '🔎 コードレビュー', 'zh-Hans': '🔎 代码评审', vi: '🔎 Đánh giá mã' },
  '@본문 tpl-review': {
    en: '# 🔎 Code review — {{date}}\n\n**Reviewing:** \n**Author:** \n**Reviewer:** \n\n## Summary of changes\n\n## Checks\n- [ ] Code style / conventions\n- [ ] Correct logic\n- [ ] Error handling\n- [ ] Performance\n- [ ] Security\n- [ ] Test coverage\n\n## Comments\n- \n\n## Conclusion\n[ ] Approve  [ ] Request changes  [ ] On hold\n',
    ja: '# 🔎 コードレビュー — {{date}}\n\n**レビュー対象:** \n**作成者:** \n**レビュアー:** \n\n## 変更の概要\n\n## レビュー項目\n- [ ] コードスタイル / 規約\n- [ ] ロジックの正しさ\n- [ ] エラー処理\n- [ ] 性能 / 最適化\n- [ ] セキュリティ\n- [ ] テストカバレッジ\n\n## コメント\n- \n\n## 結論\n[ ] 承認  [ ] 修正を依頼  [ ] 保留\n',
    'zh-Hans': '# 🔎 代码评审 — {{date}}\n\n**评审对象:** \n**作者:** \n**评审人:** \n\n## 变更摘要\n\n## 评审项目\n- [ ] 代码风格 / 规范\n- [ ] 逻辑正确性\n- [ ] 错误处理\n- [ ] 性能 / 优化\n- [ ] 安全\n- [ ] 测试覆盖率\n\n## 评论\n- \n\n## 结论\n[ ] 通过  [ ] 要求修改  [ ] 搁置\n',
    vi: '# 🔎 Đánh giá mã — {{date}}\n\n**Nội dung đánh giá:** \n**Người viết:** \n**Người đánh giá:** \n\n## Tóm tắt thay đổi\n\n## Mục đánh giá\n- [ ] Phong cách mã / quy ước\n- [ ] Logic đúng\n- [ ] Xử lý lỗi\n- [ ] Hiệu năng / tối ưu\n- [ ] Bảo mật\n- [ ] Độ phủ kiểm thử\n\n## Nhận xét\n- \n\n## Kết luận\n[ ] Duyệt  [ ] Yêu cầu sửa  [ ] Tạm hoãn\n'
  },
  '📦 인수인계': { en: '📦 Handover', ja: '📦 引き継ぎ', 'zh-Hans': '📦 工作交接', vi: '📦 Bàn giao' },
  '@본문 tpl-handoff': {
    en: '# 📦 Handover document\n\n**Written on:** {{date}}\n**From:** \n**To:** \n\n## About the work\n\n## Main duties\n| Duty | How often | Priority | Remarks |\n|---|---|---|---|\n| | | | |\n\n## Work in progress\n- \n\n## Key contacts\n| Name | Role | Contact |\n|---|---|---|\n| | | |\n\n## Access to systems / tools\n- \n\n## Things to watch out for\n- \n',
    ja: '# 📦 引き継ぎ文書\n\n**作成日:** {{date}}\n**引き継ぐ人:** \n**引き継がれる人:** \n\n## 業務の概要\n\n## 主な業務\n| 業務 | 頻度 | 優先度 | 備考 |\n|---|---|---|---|\n| | | | |\n\n## 進行中の作業\n- \n\n## 主な連絡先\n| 名前 | 役割 | 連絡先 |\n|---|---|---|\n| | | |\n\n## システム / ツールのアクセス情報\n- \n\n## 注意事項\n- \n',
    'zh-Hans': '# 📦 工作交接文档\n\n**编写日期:** {{date}}\n**移交人:** \n**接收人:** \n\n## 工作概述\n\n## 主要工作列表\n| 工作 | 周期 | 优先级 | 备注 |\n|---|---|---|---|\n| | | | |\n\n## 进行中的工作\n- \n\n## 主要联系人\n| 姓名 | 角色 | 联系方式 |\n|---|---|---|\n| | | |\n\n## 系统 / 工具访问信息\n- \n\n## 注意事项\n- \n',
    vi: '# 📦 Tài liệu bàn giao\n\n**Ngày viết:** {{date}}\n**Người bàn giao:** \n**Người nhận:** \n\n## Tổng quan công việc\n\n## Danh sách công việc chính\n| Công việc | Chu kỳ | Mức ưu tiên | Ghi chú |\n|---|---|---|---|\n| | | | |\n\n## Việc đang làm\n- \n\n## Liên hệ chính\n| Tên | Vai trò | Cách liên hệ |\n|---|---|---|\n| | | |\n\n## Thông tin truy cập hệ thống / công cụ\n- \n\n## Điều cần lưu ý\n- \n'
  },
  '✅ 체크리스트': { en: '✅ Checklist', ja: '✅ チェックリスト', 'zh-Hans': '✅ 检查清单', vi: '✅ Danh sách kiểm tra' },
  '@본문 tpl-checklist': {
    en: '# ✅ Checklist — {{date}}\n\n**Purpose:** \n\n## Prepare\n- [ ] \n- [ ] \n- [ ] \n\n## Do\n- [ ] \n- [ ] \n- [ ] \n\n## Check\n- [ ] \n- [ ] \n\n## Remarks\n- \n',
    ja: '# ✅ チェックリスト — {{date}}\n\n**目的:** \n\n## 準備\n- [ ] \n- [ ] \n- [ ] \n\n## 実行\n- [ ] \n- [ ] \n- [ ] \n\n## 確認\n- [ ] \n- [ ] \n\n## 備考\n- \n',
    'zh-Hans': '# ✅ 检查清单 — {{date}}\n\n**目的:** \n\n## 准备事项\n- [ ] \n- [ ] \n- [ ] \n\n## 执行事项\n- [ ] \n- [ ] \n- [ ] \n\n## 确认事项\n- [ ] \n- [ ] \n\n## 备注\n- \n',
    vi: '# ✅ Danh sách kiểm tra — {{date}}\n\n**Mục đích:** \n\n## Chuẩn bị\n- [ ] \n- [ ] \n- [ ] \n\n## Thực hiện\n- [ ] \n- [ ] \n- [ ] \n\n## Kiểm tra\n- [ ] \n- [ ] \n\n## Ghi chú\n- \n'
  },
  '@스니펫 mtg': {
    en: '## Meeting minutes\n\n**Date**: {date}\n**Attendees**: \n**Agenda**: \n\n### Discussion\n- \n\n### Decisions\n- \n\n### Action Items\n- [ ] ',
    ja: '## 議事録\n\n**日時**: {date}\n**出席者**: \n**議題**: \n\n### 議論\n- \n\n### 決定事項\n- \n\n### タスク\n- [ ] ',
    'zh-Hans': '## 会议纪要\n\n**日期**: {date}\n**参会人**: \n**议题**: \n\n### 讨论事项\n- \n\n### 决定事项\n- \n\n### 待办\n- [ ] ',
    vi: '## Biên bản họp\n\n**Thời gian**: {date}\n**Người tham dự**: \n**Nội dung họp**: \n\n### Thảo luận\n- \n\n### Quyết định\n- \n\n### Việc cần làm\n- [ ] '
  },
  '@스니펫 daily': {
    en: '## Daily work report — {date}\n\n### Done\n- \n\n### In progress\n- \n\n### Planned\n- ',
    ja: '## 日次業務報告 — {date}\n\n### 完了\n- \n\n### 進行中\n- \n\n### 予定\n- ',
    'zh-Hans': '## 每日工作报告 — {date}\n\n### 已完成\n- \n\n### 进行中\n- \n\n### 计划\n- ',
    vi: '## Báo cáo công việc hằng ngày — {date}\n\n### Đã xong\n- \n\n### Đang làm\n- \n\n### Dự định\n- '
  },
  '@스니펫 week': {
    en: '## Weekly report — {date}\n\n### Results this week\n- \n\n### Plans for next week\n- \n\n### Issues / risks\n- ',
    ja: '## 週間報告 — {date}\n\n### 今週の実績\n- \n\n### 来週の計画\n- \n\n### 課題 / リスク\n- ',
    'zh-Hans': '## 周报 — {date}\n\n### 本周成果\n- \n\n### 下周计划\n- \n\n### 问题 / 风险\n- ',
    vi: '## Báo cáo tuần — {date}\n\n### Kết quả tuần này\n- \n\n### Kế hoạch tuần sau\n- \n\n### Vấn đề / rủi ro\n- '
  },
  '@스니펫 tbl3': {
    en: '| Item | Details | Remarks |\n|---|---|---|\n|  |  |  |',
    ja: '| 項目 | 内容 | 備考 |\n|---|---|---|\n|  |  |  |',
    'zh-Hans': '| 项目 | 内容 | 备注 |\n|---|---|---|\n|  |  |  |',
    vi: '| Mục | Nội dung | Ghi chú |\n|---|---|---|\n|  |  |  |'
  },
  '@스니펫 tbl2': { en: '| Item | Details |\n|---|---|\n|  |  |', ja: '| 項目 | 内容 |\n|---|---|\n|  |  |', 'zh-Hans': '| 项目 | 内容 |\n|---|---|\n|  |  |', vi: '| Mục | Nội dung |\n|---|---|\n|  |  |' },
  '@스니펫 link': { en: '[text](URL)', ja: '[テキスト](URL)', 'zh-Hans': '[文本](URL)', vi: '[văn bản](URL)' },
  '@스니펫 img': { en: '![description](image path)', ja: '![説明](画像のパス)', 'zh-Hans': '![说明](图片路径)', vi: '![mô tả](đường dẫn ảnh)' }
} as const satisfies TextTable
