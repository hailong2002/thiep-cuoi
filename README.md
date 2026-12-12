# Thiệp cưới online

## Chạy trên máy

`npm install` (lần đầu), rồi `npm start`, mở http://localhost:3000

- Sửa tên, ngày, địa điểm, tài khoản ngân hàng, nhạc: `config.js`
- Thay ảnh: ghi đè file cùng tên trong `public/images`
- Trang quản lý: http://localhost:3000/quan-ly (mã trong `data/ma-quan-ly.txt`)
- Lời chúc và xác nhận lưu trong thư mục `data`

## Đưa lên Vercel

1. Vào vercel.com, đăng nhập bằng GitHub, chọn **Add New > Project** và import repo này. Giữ nguyên các thiết lập mặc định, bấm **Deploy**.
2. Trong project, mở **Storage**, tạo **Upstash Redis** và kết nối với project. Vercel tự thêm `KV_REST_API_URL` và `KV_REST_API_TOKEN`.
3. Mở **Settings > Environment Variables**, thêm `ADMIN_KEY` là mã vào trang quản lý. Đặt dài và khó đoán, từ 16 ký tự.
4. Mở **Deployments**, chọn bản mới nhất và bấm **Redeploy** để nhận các biến vừa thêm.
5. Mở thiệp, gửi thử một lời chúc, rồi xoá nó trong `/quan-ly`.

Mã QR tự dùng tên miền chính thức của project. Nếu gắn tên miền riêng, điền `siteUrl` trong `config.js`. Chỉ in QR sau khi đã chốt tên miền.

Dữ liệu trên máy và trên Vercel tách riêng. Không đưa `ADMIN_KEY` hay các biến `KV_` vào repo.

## Cấu trúc

- `public/`: giao diện
- `lib/app.js`: xử lý lời chúc, xác nhận, mã QR, quản lý
- `lib/store.js`: lưu vào Redis nếu có biến `KV_`, không thì lưu file
- `server.js`: chạy trên máy; `api/index.js` và `vercel.json`: chạy trên Vercel

Nhạc nền `public/nhac.mp3`: Canon in D (Pachelbel), The United States Air Force Band, phạm vi công cộng (https://commons.wikimedia.org/wiki/File:Canon_(2004)_-_Strolling_Strings_-_United_States_Air_Force_Band.mp3). Đổi nhạc: ghi đè file này. Tắt nhạc: để `music: ""` trong `config.js`.

Ảnh mẫu: HACA Wedding Film (https://unsplash.com/@hacawedding), theo giấy phép Unsplash. Thay bằng ảnh của bạn trước khi gửi khách.
