import type { TextTable } from '.'

/** 줄에 적는 #프로젝트 */
export default {
  '따로 정하지 않음': {
    en: 'Not set on this line',
    ja: 'この行では指定しない',
    'zh-Hans': '不在此行指定',
    vi: 'Không đặt riêng cho dòng này'
  },
  '{tasks}의 프로젝트를 ‘{project}’{으로} 정했습니다.': {
    en: 'Set the project of {tasks} to “{project}”.',
    ja: '{tasks}のプロジェクトを「{project}」にしました。',
    'zh-Hans': '已将{tasks}的项目设为“{project}”。',
    vi: 'Đã đặt dự án của {tasks} thành “{project}”.'
  },
  '{tasks}의 프로젝트 표시를 뺐습니다.': {
    en: 'Removed the project mark from {tasks}.',
    ja: '{tasks}のプロジェクトの印を外しました。',
    'zh-Hans': '已移除{tasks}的项目标记。',
    vi: 'Đã bỏ dấu dự án khỏi {tasks}.'
  },
  '이름이 같은 프로젝트가 {n}개입니다. 목록에서 고르세요.': {
    en: '{n} projects have this name. Choose one from the list.',
    ja: '同じ名前のプロジェクトが{n}件あります。一覧から選んでください。',
    'zh-Hans': '有 {n} 个同名项目。请从列表中选择。',
    vi: 'Có {n} dự án trùng tên. Hãy chọn trong danh sách.'
  },
  '이름이 같은 프로젝트 {n}개': {
    en: '{n} projects with this name',
    ja: '同名プロジェクト{n}件',
    'zh-Hans': '{n} 个同名项目',
    vi: '{n} dự án trùng tên'
  },
  '이름이 같은 프로젝트가 {n}개라 잇지 않았습니다. {key}+클릭해서 고르세요.': {
    en: '{n} projects have this name, so this isn’t linked. {key}+click to choose one.',
    ja: '同じ名前のプロジェクトが{n}件あるため、つないでいません。{key}+クリックで選んでください。',
    'zh-Hans': '有 {n} 个同名项目，因此未关联。按 {key} 并点按来选择。',
    vi: 'Có {n} dự án trùng tên nên chưa gắn. {key}+nhấp để chọn.'
  },
  '프로젝트: {name}. {key}+클릭하면 열립니다.': {
    en: 'Project: {name}. {key}+click to open it.',
    ja: 'プロジェクト: {name}。{key}+クリックで開きます。',
    'zh-Hans': '项目：{name}。按 {key} 并点按可打开。',
    vi: 'Dự án: {name}. {key}+nhấp để mở.'
  },
  '이 제목 아래의 줄은 모두 이 프로젝트의 것입니다.': {
    en: 'Every line under this heading belongs to this project.',
    ja: 'この見出しの下の行はすべてこのプロジェクトのものです。',
    'zh-Hans': '此标题下的所有行都属于此项目。',
    vi: 'Mọi dòng dưới tiêu đề này đều thuộc dự án này.'
  },
  '같은 자리에 이름이 같은 프로젝트가 있어 줄에 적을 수 없습니다.': {
    en: 'Another project with this name is in the same place, so it can’t be written on a line.',
    ja: '同じ場所に同じ名前のプロジェクトがあるため、行に書けません。',
    'zh-Hans': '同一位置有同名项目，因此无法写在行中。',
    vi: 'Có dự án trùng tên ở cùng vị trí nên không ghi được trên dòng.'
  },
  '이름의 글자 때문에 줄에 # 표시로 적을 수 없습니다.': {
    en: 'The characters in this name can’t be written as a # mark on a line.',
    ja: '名前に使われている文字のため、行に # の印として書けません。',
    'zh-Hans': '由于名称中的字符，无法在行中以 # 标记写出。',
    vi: 'Do ký tự trong tên nên không ghi được thành dấu # trên dòng.'
  },
  '다른 기록에 적은 것': {
    en: 'Written in other notes',
    ja: 'ほかのノートに書いたこと',
    'zh-Hans': '写在其他笔记中的内容',
    vi: 'Nội dung ghi ở ghi chú khác'
  },
  '다른 기록에 적은 것 모두 보기': {
    en: 'Show everything written in other notes',
    ja: 'ほかのノートに書いたことをすべて表示',
    'zh-Hans': '显示写在其他笔记中的全部内容',
    vi: 'Hiện mọi nội dung ghi ở ghi chú khác'
  },
  '최근 것만 보기': {
    en: 'Show recent only',
    ja: '最近のものだけ表示',
    'zh-Hans': '仅显示最近的',
    vi: 'Chỉ hiện mục gần đây'
  },
  '# 표시를 확인하고 있습니다.': {
    en: 'Checking # marks.',
    ja: '# の印を確認しています。',
    'zh-Hans': '正在检查 # 标记。',
    vi: 'Đang kiểm tra các dấu #.'
  },
  '그 뒤에 이름이나 자리를 다시 바꿔서 되돌리지 않았습니다.': {
    en: 'Not undone, because the name or place was changed again after that.',
    ja: 'その後で名前や場所がまた変更されたため、元に戻しませんでした。',
    'zh-Hans': '此后名称或位置又被更改，因此未撤销。',
    vi: 'Không hoàn tác vì sau đó tên hoặc vị trí đã được đổi lại.'
  },
  '이름을 되돌렸습니다. 기록 {left}개는 옛 이름으로 적을 수 없어 # 표시를 그대로 두었습니다.': {
    en: 'Name restored. In {left} records the old name could not be written, so their # marks were left as they are.',
    ja: '名前を元に戻しました。{left}件の記録は元の名前で書けないため、# の印をそのままにしました。',
    'zh-Hans': '已恢复名称。有 {left} 条记录无法写成旧名称，因此其 # 标记保持不变。',
    vi: 'Đã khôi phục tên. {left} bản ghi không ghi được tên cũ nên các dấu # được giữ nguyên.'
  },
  '기록 {n}개의 # 표시는 새 이름으로 적을 수 없어 그대로 두었습니다.': {
    en: 'In {n} records the new name can’t be written, so their # marks were left as they are.',
    ja: '{n}件の記録の # の印は新しい名前で書けないため、そのままにしました。',
    'zh-Hans': '有 {n} 条记录的 # 标记无法写成新名称，保持不变。',
    vi: 'Dấu # trong {n} bản ghi không ghi được bằng tên mới nên được giữ nguyên.'
  },
  '기록 {n}개의 # 표시를 새 이름으로 바꿨습니다.': {
    en: 'Updated the # marks in {n, plural, one {# note} other {# notes}} to the new name.',
    ja: 'ノート{n}件の # の印を新しい名前に変えました。',
    'zh-Hans': '已将 {n} 条笔记中的 # 标记改为新名称。',
    vi: 'Đã đổi dấu # trong {n} ghi chú sang tên mới.'
  },
  '‘{where}’에도 이름이 같은 프로젝트가 있습니다. 기록 {n}개에 적은 #{mark}{을} #{full}{으로} 바꿔 구분합니다.': {
    en: '“{where}” also has a project with this name. To tell them apart, #{mark} in {n, plural, one {# note} other {# notes}} will change to #{full}.',
    ja: '「{where}」にも同じ名前のプロジェクトがあります。区別するため、ノート{n}件の #{mark} を #{full} に変えます。',
    'zh-Hans': '“{where}”中也有同名项目。为便于区分，{n} 条笔记中的 #{mark} 将改为 #{full}。',
    vi: '“{where}” cũng có dự án trùng tên. Để phân biệt, #{mark} trong {n} ghi chú sẽ đổi thành #{full}.'
  },
  '같은 자리에 이름이 같은 프로젝트가 있습니다. 줄에 #{mark}{이라}고 적어도 어느 프로젝트인지 알 수 없습니다.': {
    en: 'There’s already a project with this name in the same place. If you write #{mark} on a line, DotMemo can’t tell which project it is.',
    ja: '同じ場所に同じ名前のプロジェクトがあります。行に #{mark} と書いても、どのプロジェクトか区別できません。',
    'zh-Hans': '同一位置已有同名项目。即使在行中写 #{mark}，也无法判断是哪个项目。',
    vi: 'Ở cùng vị trí đã có dự án trùng tên. Dù ghi #{mark} trên dòng, ứng dụng cũng không biết đó là dự án nào.'
  },
  '저장한 검색 가운데 스마트 폴더로 옮기지 못한 것이 있습니다: {names}': {
    en: 'Some saved searches could not be moved to smart folders: {names}',
    ja: '保存した検索のうち、スマートフォルダーに移せなかったものがあります: {names}',
    'zh-Hans': '部分已保存的搜索无法移至智能文件夹：{names}',
    vi: 'Một số tìm kiếm đã lưu không chuyển được sang thư mục thông minh: {names}'
  },
  '저장한 검색 가운데 일부 조건 없이 스마트 폴더로 옮긴 것이 있습니다: {names}': {
    en: 'Some saved searches were moved to smart folders without some of their conditions: {names}',
    ja: '保存した検索のうち、一部の条件を除いてスマートフォルダーに移したものがあります: {names}',
    'zh-Hans': '部分已保存的搜索在移至智能文件夹时缺少了一些条件：{names}',
    vi: 'Một số tìm kiếm đã lưu được chuyển sang thư mục thông minh nhưng thiếu vài điều kiện: {names}'
  },
  '할 일 추가 (예: 내일 14시 업체 전화 #프로젝트)': {
    en: 'Add a task, such as “12/28 14:00 Call the supplier #project”',
    ja: 'タスクを追加 (例:「12/28 14:00 取引先に電話 #プロジェクト」)',
    'zh-Hans': '添加待办（例如“12/28 14:00 给供应商打电话 #项目”）',
    vi: 'Thêm việc, ví dụ “2027-01-15 14:00 Gọi nhà cung cấp #dự án”'
  }
} as const satisfies TextTable
