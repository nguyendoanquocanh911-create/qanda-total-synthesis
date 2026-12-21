# QandA total synthesis — Trang Tổng Hợp Hữu Cơ Cá Nhân

Một trang web tĩnh gọn nhẹ (HTML / CSS / JavaScript thuần) giúp bạn lưu trữ, phân tích và tra cứu các tuyến **Total Synthesis** (Tổng hợp toàn phần) kèm công thức 2D tự vẽ từ **SMILES**, sơ đồ **Retrosynthesis**, các bước phản ứng, hiệu suất và ghi chú cá nhân.

## Cấu trúc thư mục

- `index.html` — Khung giao diện chính (Kho tổng hợp, Chi tiết phân tử, Tra cứu phản ứng, Hồ sơ & Quy chuẩn, Form thêm bài mới).
- `styles.css` — Giao diện sổ tay khoa học (hỗ trợ Light / Dark mode và chế độ in PDF).
- `data/syntheses.js` — Dữ liệu gốc (mặc định để trống `[]` để bạn tự điền chất và quy trình tổng hợp của riêng mình).
- `app.js` — Xử lý tìm kiếm, lọc tag, chuyển trang theo URL hash, vẽ cấu trúc 2D bằng `SmilesDrawer`, lưu/xuất/nhập JSON.

## Cách chạy nhanh

1. **Mở trực tiếp:** Nhấp đúp vào file `index.html` để mở bằng trình duyệt (Chrome, Edge, Firefox...).
2. **Hoặc chạy qua local server** (nếu muốn mở như web thật):
   ```powershell
   python -m http.server 8080
   ```
   Sau đó truy cập `http://localhost:8080`.

## Cách thêm bài Total Synthesis mới

### Cách 1: Thêm trực tiếp trên giao diện web
1. Bấm **+ Thêm bài mới** ở góc trên bên phải.
2. Điền thông tin phân tử, dán chuỗi **SMILES** (lấy từ PubChem hoặc ChemDraw: *Edit → Copy As → SMILES*) để web tự vẽ hình 2D.
3. Bấm **Lưu vào kho trình duyệt** để xem ngay.

### Cách 2: Lưu vĩnh viễn vào mã nguồn (`data/syntheses.js`)
1. Sau khi điền form **+ Thêm bài mới**, bấm **Copy JS Object** (hoặc dùng nút **Xuất JSON**).
2. Mở file `data/syntheses.js` và dán object mới vào đầu mảng `window.SYNTHESIS_ARCHIVE`.

## Đưa lên mạng miễn phí (GitHub Pages)

1. Tạo một repository mới trên GitHub và đẩy toàn bộ thư mục này lên.
2. Vào **Settings → Pages → Source: Deploy from a branch (`main` / `/root`)**.
3. Sau vài chục giây bạn sẽ có link web cá nhân dạng `https://<username>.github.io/<repo-name>/`.
