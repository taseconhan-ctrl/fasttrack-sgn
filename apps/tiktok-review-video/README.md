# TikTok Review Video Auto-Maker

Tạo video review 9:16 từ ảnh hoặc clip sản phẩm. Công cụ phân tích nhịp và bố cục của video tham khảo, tạo bản nháp có ba lựa chọn hook, rồi đợi người dùng duyệt trước khi kết xuất MP4.

## Chạy bằng Docker

Cần Docker Compose v2.24 trở lên và cổng 3000 còn trống. Chạy từ thư mục này.

```sh
docker compose up --build
```

Mở [ứng dụng local](http://localhost:3000). Tạo dự án với một MP4 mẫu và 3–5 ảnh hoặc clip. Chọn **30 giây**, chờ **Duyệt**, chọn hook rồi bấm **Duyệt và render**. Khi hoàn tất, phát video, tải MP4 và sao chép caption cùng hashtag. Thư viện lưu sản phẩm để dùng lại. Chế độ mặc định chạy được với FFmpeg, kịch bản mẫu và eSpeak NG.

Để dùng Vision, Whisper, TTS tự nhiên hoặc Pexels, sao chép `.env.example` thành `.env`, thêm cấu hình cần thiết rồi chạy lại Compose. Video qua link cần công khai. Khi nền tảng chặn truy xuất hoặc video không còn khả dụng, hãy dùng bản MP4 mà bạn có quyền phân tích.

## Kiến trúc

- `app/` chứa Next.js App Router, UI, API tạo và duyệt dự án cùng endpoint media hỗ trợ HTTP Range.
- `src/` chứa Zod, timeline, các interface/provider, backend lưu trữ và renderer FFmpeg.
- `worker/` lấy job từ BullMQ qua Redis, phân tích mẫu, tạo kịch bản và render. Job được thử lại tối đa ba lần với backoff. UI cập nhật trạng thái khoảng 1,5 giây một lần khi job đang chạy.
- `prisma/` chứa schema PostgreSQL và migration. Compose đợi migration trước khi khởi động web và worker. Redis, PostgreSQL và media có volume riêng.
- `tests/` kiểm tra schema Blueprint, timeline, giới hạn vùng phụ đề, URL mẫu và kiểm tra trùng thoại.

FFmpeg đếm cảnh và trích tối đa tám keyframe. Với OpenAI, worker gửi audio tạm cho Whisper và keyframe cùng transcript cho Vision để nhận Blueprint. Bước viết kịch bản chỉ nhận Blueprint, dữ liệu sản phẩm và các loại tài nguyên. Bản nháp AI qua bước đối chiếu dữ kiện và rà trùng thoại trước khi người dùng duyệt. Worker không lưu transcript hoặc keyframe sau job. Renderer đọc ảnh/clip sản phẩm hoặc B-roll đã chọn, tạo TTS mới, zoom/pan ảnh tĩnh, ghép phụ đề theo cụm và dùng sidechain để giảm âm lượng nhạc nền khi có lời đọc. Phụ đề sử dụng thời lượng audio và số từ để ước lượng mốc chuyển cụm.

## Biến môi trường

| Biến | Công dụng |
| --- | --- |
| `DATABASE_URL`, `REDIS_URL` | Kết nối khi chạy ngoài Compose. Compose thiết lập URL nội bộ. |
| `STORAGE_DIR` | Thư mục local dùng chung giữa web và worker. Mặc định `./data`, trong Compose là `/data`. |
| `S3_BUCKET`, `S3_ENDPOINT`, `AWS_REGION` | Bật bucket S3-compatible thay cho local. Cấu hình quyền đọc và ghi bằng chuỗi thông tin xác thực AWS. |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | Bật các provider OpenAI. Base URL có mặc định OpenAI. |
| `LLM_MODEL`, `TRANSCRIPTION_MODEL` | Mặc định `gpt-4.1-mini` và `whisper-1`. |
| `TTS_PROVIDER`, `TTS_MODEL`, `TTS_VOICE` | Chọn `openai` hoặc `espeak`. Mặc định dùng OpenAI nếu có key. |
| `PEXELS_API_KEY` | Tìm một clip minh họa dọc cho mỗi dự án. Người duyệt chọn clip ở cấp cảnh và có thể xem nguồn, giấy phép. |
| `ROYALTY_FREE_MUSIC_PATH` | Đường dẫn nhạc có giấy phép trong worker. Khi chạy Compose, mount tệp đọc được vào container worker. Mặc định dùng nhạc tổng hợp. |

Chỉ phân tích video có quyền sử dụng. Video mẫu không đi vào timeline xuất. Ảnh, clip và nhạc do người dùng cung cấp cần có đủ quyền sử dụng. Xác minh các dữ kiện trên bản nháp trước khi duyệt. Với chế độ OpenAI, audio và keyframe mẫu cùng dữ liệu mô tả sản phẩm được gửi tới provider đã cấu hình.

## Kiểm tra

```sh
npm ci
npm run lint
npm run typecheck
npm test
npm run build
```

Chạy ngoài Docker cần Node.js 24, FFmpeg có libass/libx264, DejaVu Sans, eSpeak NG, yt-dlp, Redis và PostgreSQL. Thiết lập `.env`, chạy `npx prisma migrate deploy`, rồi chạy `npm run dev` và `npm run worker` trong hai terminal.

## Roadmap

- Xác thực tài khoản, phân quyền dự án, quota và dọn media theo TTL trước khi mở cho nhiều người dùng.
- Hiển thị nguồn dữ kiện theo từng cảnh và căn phụ đề bằng dấu thời gian từng từ.
- Mở rộng provider stock, hỗ trợ nhiều clip minh họa và thêm hồ sơ giọng nói.
- Cá nhân hóa giờ đăng dựa trên TikTok Analytics. Gợi ý hiện tại là khung giờ thử nghiệm địa phương.
