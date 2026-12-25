# QandA total synthesis — Trang Tổng Hợp Hữu Cơ Cá Nhân

Trang web lưu trữ và tra cứu các tuyến **Total Synthesis** (Tổng hợp toàn phần) hỗ trợ tự đẩy ảnh phân tử, ảnh hướng tổng hợp (Retrosynthesis), ảnh chuỗi tổng hợp và đồng bộ trực tuyến qua **Cloudflare Workers + Cloudflare D1 Database**.

## Cấu trúc thư mục

- `index.html`, `styles.css`, `app.js` — Giao diện web, bộ lọc, phóng to ảnh và kết nối API Cloud DB (tự động chuyển sang `localStorage` khi mở offline).
- `src/worker.js` — Cloudflare Worker API (`/api/health`, `/api/syntheses`, `/api/media/:id`) tự tạo bảng trong Cloudflare D1 và phục vụ các file tĩnh.
- `wrangler.jsonc` — Cấu hình Cloudflare Workers & gắn kết D1 Database (`DB`).
- `.assetsignore` — Ẩn `src/worker.js` và file cấu hình khỏi thư mục public assets.
- `data/syntheses.js` — Dữ liệu tĩnh tùy chọn (mặc định để trống `[]`).

## Cách bật lưu trực tuyến bằng Cloudflare D1 (Chỉnh trên web là lưu luôn)

1. Vào **Cloudflare Dashboard** → **Storage & Databases** → **D1 SQL Database** → bấm **Create**.
2. Đặt tên database là `qanda-total-synthesis-db` → bấm **Create**.
3. Copy **Database ID** (dãy UUID dạng `xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx`).
4. Mở file `wrangler.jsonc`, thay `"PASTE_YOUR_D1_DATABASE_ID_HERE"` bằng Database ID bạn vừa copy.
5. Đẩy toàn bộ các file (`index.html`, `styles.css`, `app.js`, `wrangler.jsonc`, `.assetsignore`, `src/worker.js`, `data/syntheses.js`) lên repository GitHub của bạn.
6. Đợi Cloudflare deploy xong (~30 giây), mở web sẽ thấy góc trên bên phải hiện **`● Cloud DB`**. Từ lúc này mọi thao tác thêm/sửa/xóa và upload ảnh trực tiếp trên web sẽ lưu thẳng lên database cloud cho mọi thiết bị cùng xem.

*(Lưu ý: Hiện web chưa bật đăng nhập Admin nên ai có link web cũng có thể thêm/sửa bài; khi nào cần khóa chỉnh sửa chỉ cho riêng Admin thì thêm lớp xác thực ở `src/worker.js`.)*
