[English](../../README.md) | [한국어](README.ko.md) | [日本語](README.ja.md) | [简体中文](README.zh-CN.md) | **Tiếng Việt**

# DotMemo

**macOS** · **Windows** · 5 ngôn ngữ · sáng và tối · MIT

**Các việc văn phòng thường ngày trong một ứng dụng: ghi chú, việc cần làm và lịch, chụp và quay màn hình, chỉnh sửa ảnh và video, có chế độ hoàn toàn ngoại tuyến.**

<img src="en-hero.webp" alt="Màn hình Hôm nay với nhật ký và việc cần làm" width="100%">

- **Chạy không cần mạng.** Không cần tài khoản hay Internet. Ứng dụng tự chặn các kết nối ra ngoài của mình, trừ máy chủ AI và Google Lịch do bạn tự kết nối.
- **Dữ liệu ở trên máy bạn.** Ghi chú lưu trong cơ sở dữ liệu cục bộ, tệp đính kèm trong thư mục cục bộ.
- **AI tùy chọn, trên máy chủ của bạn.** Kết nối máy chủ vLLM do bạn chọn, hoặc không dùng.

[Tải về](#tải-về) · [Bắt đầu nhanh](#bắt-đầu-nhanh) · [Quyền riêng tư](#quyền-riêng-tư) · [Cài đặt AI](#cài-đặt-ai) · [Hạn chế đã biết](#hạn-chế-đã-biết)

## Tính năng

### Nhật ký và soạn thảo

<img src="en-write.webp" alt="Trình soạn thảo với danh sách việc, bảng và liên kết ngược" width="100%">

- Mỗi ngày một trang nhật ký, lưu dạng Markdown
- Gõ `/` để chèn tiêu đề, bảng, danh sách việc, khung chú ý, công thức, mã
- Liên kết `[[`, liên kết ngược, xem trước và biểu đồ liên kết
- Tìm trong tiêu đề, nội dung và cả chữ trong tệp đính kèm (PDF, Word, Excel, PowerPoint, ảnh)
- Mẫu, thẻ, lịch sử phiên bản và thùng rác

### Công việc, dự án và lịch

<img src="en-calendar.webp" alt="Lịch tháng có công việc, sự kiện nhiều ngày và ngày nghỉ" width="100%">

<img src="en-board.webp" alt="Dạng bảng với các thẻ xếp theo trạng thái" width="100%">

- Gom mọi mục việc từ các ghi chú theo hạn, có lặp lại và nhắc nhở
- Xem dự án dạng danh sách, bảng, bảng thẻ, lịch, thư viện, dòng thời gian
- Kế hoạch trong ngày, thời khóa biểu tuần, biên bản họp và các quyết định
- Ngày nghỉ phép (cả ngày, nửa ngày, một phần tư ngày) đã dùng và còn lại, ngày nghỉ của công ty và ngày làm việc, cùng ngày lễ của năm nước (Hàn Quốc, Nhật Bản, Trung Quốc, Việt Nam, Hoa Kỳ)
- Hiện kèm lịch Google của bạn (chỉ đọc, tùy chọn)

### Chụp, quay và chỉnh sửa

<img src="en-tools.webp" alt="Trang Công cụ: chụp màn hình, sửa ảnh và video, ghi âm cuộc họp, ghi lại các bước" width="100%">

- Chụp màn hình (vùng, cửa sổ, toàn màn hình, tự do, cuộn) và sao chép chữ trên màn hình
- Quay màn hình ra MP4; dựng video: cắt, che, tiêu đề, phụ đề
- Sửa ảnh theo lớp, chú thích, che không thể khôi phục
- Ghi quy trình: biến thao tác thành hướng dẫn đánh số kèm ảnh

### Họp và bộ nhớ tạm

- Ghi âm cuộc họp trong khi viết; bấm vào một dòng để nghe lại lúc đó
- Chép lời tiếng Hàn, Anh, Nhật, Trung và Việt ngay trên máy để tìm từ trong bản ghi (bạn tự thêm tệp mô hình khoảng 504 MB)
- Lịch sử bộ nhớ tạm cho chữ, bảng, ảnh (mặc định tắt)

### Báo cáo, AI và trao đổi dữ liệu

<img src="en-report.webp" alt="Bản nháp báo cáo tuần và các tùy chọn nội dung" width="100%">

- Bản nháp báo cáo tuần, tháng, quý, năm; điền vào mẫu `.docx` của bạn
- AI tùy chọn: tóm tắt, rút ra việc cần làm, chỉnh văn, lập bảng, dịch
- **AI**: Viết “họp thứ Ba 15 giờ, công tác ba ngày từ thứ Năm”, hoặc chụp màn hình có lịch, để nhận thẻ sự kiện và công việc; chỉ được lưu khi bạn xác nhận. Chữ trong ảnh được đọc ngay trên máy, ảnh không được gửi đi
- **AI**: Hỏi trên ghi chú và hỏi tiếp; soạn biên bản họp từ bản chép lời, và bản tóm tắt ngày hoặc tuần
- **AI**: Thêm tối đa ba dòng tóm tắt ở đầu báo cáo, mỗi dòng kèm ghi chú làm căn cứ; dòng không xác nhận được căn cứ sẽ bị bỏ. Không có máy chủ? Sao chép chỉ dẫn cho Claude hoặc Codex rồi dán câu trả lời trở lại
- **AI**: Nhờ Claude Code hoặc Codex trên máy thêm ghi chú, lịch, việc, nhật ký và ngày phép, tìm và sửa ghi chú đã có, hoặc viết báo cáo có sơ đồ theo giọng văn bạn chọn. Dự án, thẻ và ghi chú liên quan được khớp với những gì đã có. Thêm hướng dẫn trong **Cài đặt → AI**
- Nhập và xuất theo định dạng Obsidian, Notion, Logseq, Joplin, Evernote
- Xuất Markdown, PDF, Word, HTML, PNG, văn bản, CSV, Excel; nhập bảng Excel/CSV

Obsidian, Notion, Logseq, Joplin và Evernote là nhãn hiệu của chủ sở hữu tương ứng. Dự án này không liên kết với họ.

### Đồng bộ, sao lưu và kiểm soát

<img src="en-plan-dark.webp" alt="Lịch trong ngày ở giao diện tối" width="100%">

- Đồng bộ hai máy qua thư mục mà cả hai truy cập được (NAS, USB, ổ đồng bộ)
- Tự sao lưu hằng ngày, khôi phục chọn lọc, sao lưu có mật khẩu
- Chế độ công ty, tệp chính sách cho quản trị viên, kiểm tra thông tin cá nhân trước khi xuất
- Giao diện tiếng Hàn, Anh, Nhật, Trung giản thể, Việt; giao diện sáng và tối

Hướng dẫn chi tiết (quy tắc đồng bộ, chế độ công ty, tệp chính sách) có [bằng tiếng Hàn](guide.ko.md).

<sub>Mọi tên và nội dung trong ảnh đều là hư cấu; giao diện trong ảnh là tiếng Anh.</sub>

## Tải về

Tải tại [Releases](../../../../releases). Số phiên bản theo [SemVer](https://semver.org/lang/vi/), các thay đổi có trong [CHANGELOG.md](../../CHANGELOG.md).

| Máy tính | Tệp |
|---|---|
| macOS 13 trở lên, Apple Silicon | `DotMemo-<version>-mac-arm64.dmg` |
| macOS 13 trở lên, Intel | `DotMemo-<version>-mac-x64.dmg` |
| Windows 64-bit, bản cài đặt | `DotMemo-<version>-win-x64.exe` |
| Windows 64-bit, chạy không cần cài | `DotMemo-<version>-win-x64-portable.exe` |
| Windows 64-bit, ZIP (khi các tệp trên bị chặn) | `DotMemo-<version>-win-x64.zip` |

> **Các bản phát hành không được ký mã**, nên lần mở đầu hệ thống sẽ cảnh báo.
> macOS báo không xác minh được nhà phát triển: mở **Cài đặt hệ thống → Quyền riêng tư & Bảo mật** và chọn **Vẫn mở**.
> Windows hiện "Windows protected your PC": chọn **More info → Run anyway**.
> Phần mềm bảo mật của công ty có thể chặn hẳn ứng dụng chưa ký.

Không có tự động cập nhật. Muốn nâng cấp, hãy tải tệp mới và cài.

### Nếu bạn đang dùng S-Notion

DotMemo là tên mới của S-Notion và dùng chung thư mục dữ liệu (`SNotion`), nên không cần chuyển gì. Trước hết hãy sao lưu trong **Cài đặt → Dữ liệu**.

- Trên Windows, chạy tệp cài đặt: S-Notion 5 sẽ được thay bằng DotMemo.
- Trên Mac, đưa `DotMemo.app` vào Ứng dụng, mở lên, và xóa `S-Notion.app` khi đã thấy ghi chú.
- Không chạy hai ứng dụng cùng lúc.

## Bắt đầu nhanh

1. Cài và mở ứng dụng. Nếu ngôn ngữ máy là một trong năm ngôn ngữ, ứng dụng sẽ dùng ngôn ngữ đó.
2. Viết vào nhật ký hôm nay. Gõ `/` để chèn khối, `[[` để liên kết ghi chú khác.
3. Viết `- [ ] Gửi báo giá >2027-01-15` để tạo việc có hạn.
4. Vào **Cài đặt** để chọn giao diện, thiết lập sao lưu hoặc đồng bộ với máy thứ hai.

## Quyền riêng tư

Mặc định **không có gì rời khỏi máy bạn**: không tài khoản, không thống kê sử dụng, không kiểm tra cập nhật. Ứng dụng chặn yêu cầu web, TCP, UDP, DNS, WebRTC và liệt kê những gì đã chặn trong phần cài đặt.

Dữ liệu chỉ rời máy, hoặc có thể bị đọc ở nơi khác, trong các trường hợp sau:

| Khi nào | Cái gì |
|---|---|
| Bạn kết nối máy chủ AI rồi kiểm tra kết nối hoặc chạy tác vụ AI | Chỉ gửi đến địa chỉ bạn nhập: câu lệnh và phần chữ liên quan (đoạn chọn hoặc ghi chú, đoạn khớp khi đặt câu hỏi, hoặc nội dung báo cáo), cùng khóa API nếu có. Bạn có thể che thông tin cá nhân trước khi gửi và loại các thẻ đã chọn khỏi câu hỏi và báo cáo. |
| Bạn kết nối Google Lịch | Ứng dụng đăng nhập Google và lấy danh sách lịch cùng sự kiện. Chỉ đọc, không gửi ghi chú của bạn. Chế độ công ty hoặc chính sách có thể chặn việc này. |
| Bạn bật đồng bộ | Ghi chú và tệp đính kèm được ghi **không mã hóa** vào thư mục bạn chọn. Nếu dịch vụ khác sao chép thư mục đó, dữ liệu đi theo. |
| Bạn bấm liên kết web hoặc thư | Trình duyệt hoặc ứng dụng thư sẽ mở. Có thể hạn chế bằng chế độ công ty hoặc chính sách. |
| Xuất, chia sẻ, sao lưu | Tệp được lưu vào nơi bạn chọn. |
| Khi bạn sao chép chỉ dẫn cho Claude hoặc Codex | Ứng dụng chỉ đưa chữ vào khay nhớ tạm. Nội dung bạn dán được xử lý theo điều khoản của nhà cung cấp đó. |
| Bạn tự thêm hướng dẫn cho trợ lý AI trên máy | Điều bạn nói với trợ lý được xử lý theo điều khoản của nhà cung cấp trợ lý. |

Thư mục dữ liệu: `~/Library/Application Support/SNotion` (macOS), `%AppData%\SNotion` (Windows). Khóa ứng dụng chỉ che màn hình, không mã hóa tệp. Chỉ bản sao lưu có mật khẩu được mã hóa bằng mật khẩu; lịch sử bộ nhớ tạm được lưu dạng mã hóa.

Cơ chế chặn kết nối nhằm tránh gửi nhầm. Nếu cần bảo đảm, hãy chặn ứng dụng bằng tường lửa.

## Cài đặt AI

Ứng dụng không kèm mô hình hay máy chủ AI.

1. Chạy máy chủ [vLLM](https://docs.vllm.ai) (hoặc máy chủ có API tương thích kiểu OpenAI).
2. Trong **Cài đặt → AI**, nhập địa chỉ, ví dụ `http://your-server:8000`, và khóa API nếu máy chủ yêu cầu.
3. Kiểm tra kết nối, chọn mô hình và lưu.

Nếu địa chỉ có thể nằm ngoài mạng nội bộ, ứng dụng sẽ hỏi lại. Kết quả được hiển thị trước và chỉ đưa vào ghi chú khi bạn đồng ý.

## Biên dịch từ mã nguồn

Cần Node.js và [pnpm](https://pnpm.io) 10. Bước thiết lập và đóng gói cần Internet để tải thư viện.

```bash
git clone https://github.com/lacvet/DotMemo.git
cd DotMemo/app
pnpm run setup                                  # chạy một lần
SNOTION_DATA_DIR="$(mktemp -d)" pnpm dev        # dùng thư mục dữ liệu tạm
pnpm check                                      # kiểm tra kiểu, lint, unit test
pnpm build && pnpm test:e2e                     # kiểm thử giao diện
pnpm dist:mac                                   # gói macOS trong app/release/
pnpm dist:win                                   # gói Windows trong app/release/
```

Nếu không đặt `SNOTION_DATA_DIR`, bản phát triển sẽ mở dữ liệu thật của bạn.

## Đóng góp

Hoan nghênh issue và pull request.

- Chạy `pnpm check` và kiểm thử giao diện trước khi mở pull request.
- Ứng dụng phải luôn chạy được khi không có Internet.
- Tìm thư viện mã nguồn mở có sẵn trước; không dùng mã GPL, AGPL, phi thương mại hoặc không có giấy phép.
- Mỗi tệp khoảng 500 dòng, không quá 1.000 dòng.
- Phần lớn chú thích mã và tài liệu thiết kế viết bằng tiếng Hàn.

## Giấy phép

[MIT](../../LICENSE). Thư viện, phông chữ và mô hình đi kèm giữ giấy phép riêng; toàn văn có trong [THIRD_PARTY_NOTICES.txt](../../THIRD_PARTY_NOTICES.txt) và ở màn hình giấy phép mã nguồn mở trong ứng dụng.

## Hạn chế đã biết

- **Trên máy Windows thật mới chỉ kiểm tra việc cài đặt và cách dùng cơ bản của bản cũ S-Notion 5.30.0** (một người dùng thử). DotMemo 1.x chưa được kiểm tra trên Windows. Kiểm thử tự động chạy trên macOS, và bản Windows cũng được đóng gói trên macOS.
- **Tính năng AI chủ yếu được thử với máy chủ giả lập.** Riêng tóm tắt báo cáo đã đo với một mô hình thật (Qwen 35B trên Ollama, báo cáo bịa). Chưa thử với máy chủ vLLM thật.
- **Google Lịch mới chỉ thử với máy chủ giả lập**, chưa thử với tài khoản Google thật.
- Nhập và xuất được thử bằng tệp tạo theo định dạng công bố, chưa thử với dữ liệu xuất thật từ các ứng dụng đó.
- Độ chính xác chép lời chỉ đo bằng giọng tổng hợp; bản chép có lỗi.
- Quay màn hình, ghi quy trình và chụp cuộn chủ yếu được thử với màn hình và thiết bị giả lập.
- Tệp Excel đã lưu và tệp Word đã điền chưa được mở thử trong Excel và Word.
- Đồng bộ mới chỉ kiểm tra bằng kiểm thử tự động.
- Bản Intel Mac chỉ được kiểm tra qua giả lập trên Apple Silicon.
- Hướng dẫn động chỉ có tiếng Hàn.
- Ngày lễ được tính toán nên không có những ngày do chính phủ quy định hằng năm, như ngày làm bù ở Trung Quốc.
- Bốn ngôn ngữ ngoài tiếng Hàn do AI dịch, chưa được người bản ngữ rà soát.
- Nhận dạng chữ trong ảnh hỗ trợ tiếng Hàn, tiếng Anh, tiếng Nhật, tiếng Trung và chữ số; tiếng Việt thường sai.
- Chưa kiểm tra việc cài đè lên S-Notion trên máy Windows thật. Hãy sao lưu trước.
