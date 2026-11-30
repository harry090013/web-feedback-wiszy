# Wiszy Feedback

Website ghi nhận lỗi & feedback tối giản cho **Wiszy**, tối ưu để gửi báo cáo chi tiết (kèm ảnh chụp màn hình) cho AI Dev / đội ngũ phát triển.

## Tính năng chính

- **Tạo Feedback nhiều lỗi**: Một feedback có tiêu đề chung, phân loại module, mức độ ưu tiên, và có thể thêm nhiều lỗi con (`Lỗi #1`, `Lỗi #2`, ...).
- **Đính kèm ảnh linh hoạt**: Hỗ trợ chọn nhiều ảnh, kéo thả, hoặc nhấn **`Ctrl + V`** dán ảnh chụp màn hình trực tiếp vào từng lỗi.
- **Xuất file cho AI Dev**:
  - **Word (`.docx`)**: Đầy đủ tiêu đề, danh sách lỗi và hình ảnh nhúng rõ nét.
  - **PDF (`.pdf`)**: Hỗ trợ đầy đủ font tiếng Việt (`Be Vietnam Pro`), văn bản bôi đen/copy được để AI đọc trực tiếp, kèm ảnh chụp màn hình.
  - **Copy Markdown**: Copy nhanh cấu trúc Markdown trong mục chi tiết để dán vào khung chat AI.
- **Lịch sử & Trạng thái**: Theo dõi danh sách feedback đã lưu, lọc theo `Chưa xong` / `Done`, tìm kiếm nhanh, và bấm 1 chạm để đánh dấu **`Done`** khi lỗi đã được fix.
- **Lưu trữ linh hoạt**:
  - **Cloud DB (Supabase)**: Lưu PostgreSQL + Supabase Storage trực tuyến khi cấu hình biến môi trường.
  - **Local Mode**: Tự động lưu bằng IndexedDB trên trình duyệt để dùng thử ngay lập tức mà chưa cần cấu hình.

---

## Hướng dẫn Deploy lên Vercel + Supabase (3 phút)

### 1. Tạo Database Online miễn phí trên Supabase
1. Đăng nhập [supabase.com](https://supabase.com) → tạo **New Project**.
2. Vào mục **SQL Editor** → mở file [`supabase/schema.sql`](./supabase/schema.sql), copy toàn bộ nội dung và bấm **Run**.
   - Script sẽ tự động tạo 2 bảng (`feedbacks`, `feedback_issues`) và Storage bucket (`feedback-images`) cùng phân quyền.
3. Vào **Project Settings → API** và lấy 2 thông số:
   - `Project URL` (`NEXT_PUBLIC_SUPABASE_URL`)
   - `anon public key` (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)

### 2. Chạy local (tùy chọn)
```bash
cp .env.example .env.local
# Điền 2 giá trị Supabase vào .env.local
npm install
npm run dev
```

### 3. Deploy lên Vercel
1. Push thư mục `wiszy-feedback` lên GitHub.
2. Vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repo `wiszy-feedback`.
3. Trong mục **Environment Variables**, thêm:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Bấm **Deploy**. Khi chạy xong, góc trên bên phải sẽ hiện huy hiệu **Cloud DB**.
