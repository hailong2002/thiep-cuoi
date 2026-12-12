# Thiệp cưới online

Chạy: `npm install` (lần đầu), rồi `npm start`, mở http://localhost:3000

- Sửa tên, ngày, địa điểm, tài khoản ngân hàng, nhạc: `config.js`
- Thay ảnh: ghi đè file cùng tên trong `public/images`
- Xem khách xác nhận, xoá lời chúc, tạo thiệp ghi tên từng khách: http://localhost:3000/quan-ly (mã trong `data/ma-quan-ly.txt`)
- Lời chúc và xác nhận lưu trong thư mục `data`, nhớ sao lưu

Đưa lên mạng: cần dịch vụ chạy được Node.js 20+ và có ổ đĩa lưu trữ lâu dài cho thư mục `data` (đặt `DATA_DIR` nếu khác chỗ). Điền `siteUrl` trong `config.js` để mã QR trỏ đúng địa chỉ.

Ảnh mẫu: HACA Wedding Film (https://unsplash.com/@hacawedding), theo giấy phép Unsplash. Thay bằng ảnh của bạn trước khi gửi khách.
