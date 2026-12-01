# Algooly

## Tổng quan

Algooly là ứng dụng desktop Electron (và web Node cục bộ) kết hợp IDE lập trình thi đấu gọn nhẹ với quản lý lịch sử bài toán, ảnh chụp màn hình và lời giải trên máy. Lịch sử được lưu trong các thư mục thông thường; tính năng AI tùy chọn qua Gemini hoặc API tương thích OpenAI hỗ trợ đặt tên bài đã chụp và gỡ lỗi code. [Read the English README](README.md).

## Tính năng chính

- **IDE Lập trình thi đấu tối giản (`</>`):** Trình soạn thảo `CodeMirror 5` offline (`node_modules/codemirror/`) hỗ trợ **C++17** (`g++ -std=c++17 -O2 -Wall`), **C17** (`gcc -std=c17 -O2 -Wall`) và **Python** (`python3`/`python`), tự đóng ngoặc, gấp code, nhiều tab, gợi ý từ khóa CP (`Ctrl+Space`), đồng bộ theme Sáng/Tối (có nút đổi nhanh trên thanh tiêu đề), chỉnh cỡ chữ/tab, nhảy tới dòng lỗi biên dịch khi bấm, khung chạy I/O (`F9`) đo ms + nút sao chép + ngắt TLE, và chạy hàng loạt Test Case (`AC`/`WA`/`TLE`/`RE`/`CE`).
- **Tự động lưu & Đường dẫn tùy chọn:** `Ctrl+S` lưu thẳng vào thư mục bài toán Coding History đã liên kết (`solution.cpp`/`solution.c`/`solution.py`) hoặc đường dẫn tùy chỉnh hiện tại. Dùng **Lưu thành…** (`Ctrl+Shift+S` hoặc bấm vào đích lưu trên thanh trạng thái) để chọn thư mục bài toán hoặc đặt đường dẫn lưu riêng (`algooly-data/workspace` ở chế độ web, hộp thoại lưu hệ thống ở Electron). Khi chụp đề mới, ứng dụng tự mở tab IDE liên kết kèm khung xem ảnh đề bài (`problem.png`) song song ngay trong IDE.
- **Trợ lý AI Gỡ lỗi & Nhận diện đề:** Dùng **Gỡ lỗi** ngay trên thanh công cụ IDE qua Gemini hoặc API tương thích OpenAI, cùng tùy chọn tự nhận diện tên bài và ước lượng độ khó khi chụp ảnh (chưa chọn model mặc định; cấu hình trong Cài đặt).
- **Coding History & Mục Đã lưu riêng biệt:** Chụp màn hình hoặc vùng chọn vào thư mục lịch sử cục bộ (`meta.json`, ảnh, lời giải, verdict) theo ngày/thư mục; toàn bộ bài gắn sao (`star: true`) được đưa riêng vào mục **Đã lưu** để ôn tập và mở nhanh trong IDE.
- Chuyển giao diện giữa tiếng Anh, tiếng Việt và tiếng Nga.
- **QuickAlgo (`Alt + S`):** Thanh tìm kiếm nổi trong chế độ desktop Electron (đổi phím tắt tại Cài đặt → Phím tắt).

## Cách hoạt động

Tiến trình chính của Electron (và `server.js` ở chế độ web) xử lý chụp ảnh, lịch sử trên hệ thống tệp, lưu tệp IDE theo đường dẫn tùy chọn, tệp ZIP, biên dịch/chạy code cục bộ (`code-runner.js` qua `child_process` với `shell: false` và ngắt cây tiến trình khi TLE), yêu cầu mạng tùy chọn và tích hợp hệ điều hành. Renderer hiển thị IDE, mục đã lưu và lịch sử; các preload script chỉ cung cấp tập kênh IPC allowlist với `contextIsolation: true`.

Cấu trúc mã nguồn:

- `main.js`, `preload.js`, `code-runner.js`, `server.js`, `notify-preload.js`, `region-preload.js`: tiến trình Electron/web, trình biên dịch/chạy code và cầu nối preload.
- `renderer/`: giao diện (`ide.js`, `saved.js`, `history.js`, `progress.js`, `snippets.js`, `app.js`), kiểu dáng, bản dịch, phông chữ và cửa sổ chụp ảnh/thông báo.
- `node_modules/`: thư viện offline cài qua npm (`codemirror`, `katex`, `@highlightjs/cdn-assets`, `marked`, `d3`).

Mặc định, lịch sử nằm trong `Algooly History` ở thư mục Documents của người dùng (hoặc `algooly-data/history` ở chế độ web; tệp workspace độc lập mặc định nằm trong `algooly-data/workspace`). Nếu thư mục `AlgoWiki History` cũ đã tồn tại và thư mục mới chưa có, ứng dụng tiếp tục dùng thư mục cũ. Có thể chọn thư mục lịch sử và đường dẫn trình biên dịch `gcc` / `g++` / `python` tùy chỉnh trong Cài đặt. Cài đặt Electron/server, bao gồm nhà cung cấp AI, khóa API, model, base URL (với nhà cung cấp tương thích OpenAI), đường dẫn compiler và thư mục lịch sử, được lưu trong `config.json` thuộc thư mục `userData` của Electron; tùy chọn renderer và tab IDE dùng `localStorage` của trình duyệt. Trên Windows, ứng dụng giữ lại thư mục dữ liệu người dùng `%APPDATA%\algowiki` cũ để tương thích.

Mỗi bài toán được lưu trong một thư mục, ví dụ:

```text
2026-03-08/
└── 10h30 - Problem name/
    ├── meta.json
    ├── problem.png
    ├── problem-2.png
    └── solution.cpp
```

Ứng dụng tạo và cập nhật `meta.json`. Tùy theo bài toán và thao tác, tệp có thể chứa `createdAt`, `source` (`capture` hoặc `manual`), `aiAnalyzed`, `pending`, `site`, `title`, `url`, `urlSource` (`screenshot`, `codeforces`, `search` hoặc `manual`), `rating`, `ratingStatus`, `ratingEstimate`, `ratingEstimateStatus`, `solved`, `solvedAt`, `verdicts`, `star`, `parentId` và dữ liệu xoay ảnh (`imgRot`). Giá trị rỗng được bỏ qua, và mọi khóa khác trong tệp cũ sẽ tự động bị xóa. Đây là các trường quan sát được trong mã, không phải lược đồ bên ngoài có phiên bản. Thư mục nhóm dùng `.algooly-group.json`; ứng dụng cũng nhận tên cũ `.algowiki-group.json`.

Chụp màn hình bắt đầu từ thao tác của người dùng, chẳng hạn phím tắt đã cấu hình hoặc lệnh trên khay hệ thống. Ảnh được lưu trong thư mục lịch sử cục bộ và tự động mở tab IDE liên kết kèm khung xem đề bài. Nếu bật tự động đặt tên và đã cấu hình khóa nhà cung cấp, ứng dụng có thể gửi ảnh chụp cùng câu lệnh đến nhà cung cấp đã chọn; xem [Quyền riêng tư và an toàn](#quyen-rieng-tu-va-an-toan).

Trong Coding History, bài toán được sắp xếp thuần theo thời gian và thư mục (nhấn biểu tượng sao trên thẻ bài hoặc ngăn kéo để đưa bài sang mục **Đã lưu**). Nhấp chuột phải vào thư mục/bài đã chọn rồi chọn **Xuất mục đã chọn thành ZIP** để chia sẻ; các mục được chọn cùng được đưa vào tệp. Thư mục và bài dùng chung một lưới, mục mới nhất xuất hiện đầu tiên và có thể kéo thả để sắp xếp; kéo mục vào thư mục để chuyển mục đó vào bên trong. Tệp ZIP lịch sử chứa các tệp và bản tóm tắt `algooly-backup.json`. Khi nhập, ứng dụng bỏ các entry có thành phần đường dẫn không an toàn, bỏ thư mục bao ngoài được nhận diện, bỏ qua metadata bài toán không hợp lệ, xóa cờ `pending` trong metadata được nhập và tạo tên thư mục riêng nếu thư mục bài đã tồn tại. Việc lọc đường dẫn không đảm bảo mọi tệp lưu trữ đều an toàn; hãy kiểm tra bản sao lưu trước khi nhập.

Các nút **Nhập ZIP**, **Nhập thư mục**, xuất toàn bộ Coding History và cấu hình đường dẫn **Trình biên dịch & IDE** nằm tại **Cài đặt > Coding History & IDE**. Nhập thư mục hỗ trợ thư mục bài hoặc thư mục nhóm/lịch sử; ứng dụng sao chép vào thư mục lịch sử đã chọn và không ghi đè mục hiện có. Tên ZIP mặc định theo định dạng `DDMMYYYY__(HH_mm).zip` (ví dụ `21112026__(17_25).zip`).

## Yêu cầu, cài đặt và chạy

Theo thông tin từ maintainer, Windows là nền tảng hỗ trợ chính; mã nguồn tương thích ở mức mã nguồn với macOS và Linux. Runtime được nêu là Node.js LTS và Electron 33.4.11.

- **Người dùng cuối:** Tải file `.exe` đóng gói cho Windows từ [GitHub Releases](https://github.com/BillIsMe211/Algooly/releases) khi có bản phát hành.
- **Chạy từ mã nguồn:** Chạy `npm install`, sau đó `npx electron .`.

`package.json` được cung cấp không khai báo `scripts`, `engines` hoặc Electron là dependency. Vì vậy, chỉ chạy `npm install` sẽ không cài đặt hay cố định phiên bản Electron 33.4.11; hãy bảo đảm phiên bản đó có sẵn khi chạy `npx electron .`. Mục `electron@33.4.11` trong `allowScripts` không phải dependency hay npm script.

## Quyền riêng tư và an toàn

- Lịch sử bài toán, ảnh chụp, tệp lời giải và metadata được lưu cục bộ trong thư mục lịch sử đã chọn. Cài đặt và khóa API nhà cung cấp được lưu trong thư mục `userData` cục bộ của Electron. Bản sao lưu ZIP chứa dữ liệu lịch sử cục bộ ở dạng văn bản thuần; hãy bảo vệ chúng phù hợp.
- AI là tùy chọn. Gemini gửi khóa API trong header `x-goog-api-key` đến Generative Language API của Google; nhà cung cấp tương thích OpenAI dùng khóa bearer và base URL đã cấu hình. Tùy thao tác, yêu cầu có thể bao gồm ảnh bài toán (tối đa bốn ảnh, rộng tối đa 1.500 pixel, mã hóa JPEG chất lượng 85), câu lệnh nhận diện bài, tối đa 12.000 ký tự mã lời giải nếu không có ảnh đề. Google Search grounding của Gemini cũng có thể nhận tiêu đề bài, nền tảng, mã bài và phần tóm tắt đề tối đa 500 ký tự. Việc tìm kiếm này chạy nền và chỉ khi chưa có link đọc được từ ảnh chụp hoặc lấy từ dữ liệu chính thức của Codeforces; kết quả được cache trong phiên và có thể tắt trong Cài đặt. Gemini thường trả nguồn tìm kiếm dưới dạng link chuyển hướng của Google; để biết địa chỉ thật, ứng dụng gọi link chuyển hướng đó một lần và chỉ đọc header `Location` (không tải trang đích). Các yêu cầu AI được gửi lần lượt, cách nhau một khoảng ngắn, và tự thử lại (chờ đúng thời gian nhà cung cấp yêu cầu) khi chạm giới hạn mỗi phút hoặc quá tải tạm thời; hết hạn mức ngày thì báo lỗi thay vì thử lại. Khi thêm ảnh vào một bài mà tên, link hoặc rating vẫn còn thiếu, ứng dụng có thể phân tích lại bài đó ở chế độ nền. Yêu cầu tạo nội dung và grounding timeout sau 60 giây; tìm model sau 15 giây. Ứng dụng chỉ gửi các yêu cầu AI này khi tính năng AI tương ứng được chạy.
- Khóa được mã hóa bằng Electron `safeStorage` khi khả dụng. Nếu tính năng này không khả dụng hoặc mã hóa lỗi, khóa được lưu dạng văn bản thuần trong `config.json`. Hãy bảo vệ tài khoản người dùng và thư mục cấu hình; xóa khóa trong cài đặt nếu không muốn tiếp tục lưu.
- Khi khởi động, ứng dụng có thể tra cứu rating còn thiếu của bài Codeforces đã lưu qua API công khai của Codeforces. Yêu cầu dùng contest ID hoặc endpoint problemset công khai và timeout sau 12 hoặc 20 giây. Ứng dụng cũng kiểm tra trạng thái mạng cục bộ; không tìm thấy cơ chế telemetry, analytics hoặc tự động cập nhật trong mã nguồn được cung cấp.
- Chụp màn hình chỉ bắt đầu sau thao tác của người dùng và được lưu vào thư mục lịch sử. Ảnh clipboard chỉ được đọc khi người dùng yêu cầu thêm/dán ảnh. Hãy xem ZIP nhập vào, liên kết, ảnh, mã đã lưu và kết quả AI là dữ liệu không đáng tin cậy; ứng dụng không xác minh câu trả lời AI là chính xác.
- Cửa sổ chính bật context isolation và tắt Node integration, nhưng sandbox Electron bị tắt. HTML renderer có Content Security Policy, trong đó cửa sổ chính cho phép inline style. Preload chỉ cung cấp các kênh invoke và event trong allowlist; liên kết HTTP(S) được mở bên ngoài ứng dụng. Các biện pháp này giảm rủi ro nhưng không đảm bảo an toàn tuyệt đối.
- Nhập ZIP từ chối các thành phần đường dẫn giống traversal và kiểm tra entry, nhưng tệp trùng đường dẫn có thể ghi đè nhau và mã nguồn không giới hạn tổng dung lượng archive. Hãy kiểm tra archive không tin cậy và giữ bản sao lưu.

## Giấy phép

Metadata package khai báo giấy phép MIT cho Algooly. Xem [LICENSE](LICENSE).
