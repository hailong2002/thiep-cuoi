// ===== SỬA THÔNG TIN THIỆP Ở ĐÂY =====
// Toàn bộ tên, địa chỉ, số tài khoản bên dưới là DỮ LIỆU MẪU.
export default {
  // Địa chỉ web khi đã đưa lên mạng, vd: "https://quanha.vn". Để trống thì mã QR tự lấy địa chỉ đang chạy.
  siteUrl: "",

  groom: { short: "Minh Quân", full: "Trần Minh Quân", father: "Ông Trần Văn Bình", mother: "Bà Lê Thị Mai", home: "Hải Phòng" },
  bride: { short: "Thu Hà", full: "Nguyễn Thu Hà", father: "Ông Nguyễn Văn An", mother: "Bà Phạm Thị Lan", home: "Hà Nội" },

  // Giờ Việt Nam (+07:00). Đây là mốc đếm ngược.
  date: "2027-01-12T11:00:00+07:00",
  lunar: "Nhằm ngày 5 tháng 12 năm Bính Ngọ",

  events: [
    { name: "Lễ Vu Quy", start: "2027-01-11T09:00:00+07:00", hours: 2, place: "Tư gia nhà gái", address: "Số 8, phố Lụa Đào (địa chỉ mẫu), Hà Nội", map: "Hoàn Kiếm, Hà Nội" },
    { name: "Lễ Thành Hôn", start: "2027-01-12T09:00:00+07:00", hours: 2, place: "Tư gia nhà trai", address: "Số 26, phố Hoa Phượng (địa chỉ mẫu), Hải Phòng", map: "Hồng Bàng, Hải Phòng" },
    { name: "Tiệc Cưới", start: "2027-01-12T11:00:00+07:00", hours: 3, place: "Trung tâm tiệc cưới Sen Hồng", address: "Số 100, đường Biển Xanh (địa chỉ mẫu), Hải Phòng", map: "Lê Chân, Hải Phòng" }
  ],

  // bin = mã ngân hàng: Vietcombank 970436, Techcombank 970407, MB 970422, BIDV 970418, VietinBank 970415, ACB 970416
  // Điền số tài khoản thật rồi đổi sample thành false để bỏ dòng "Mã mẫu".
  gifts: [
    { label: "Mừng Cô Dâu", bank: "Vietcombank", bin: "970436", account: "0000000000", owner: "NGUYEN THU HA", sample: true },
    { label: "Mừng Chú Rể", bank: "Techcombank", bin: "970407", account: "0000000000", owner: "TRAN MINH QUAN", sample: true }
  ],
  giftMessage: "Mung cuoi Quan Ha",

  // Nhạc nền: chép file mp3 vào thư mục public rồi ghi tên, vd: "/nhac.mp3"
  // Đang dùng: Canon in D (Pachelbel), The United States Air Force Band, phạm vi công cộng
  music: "/nhac.mp3",

  // Lời chúc minh hoạ cho bản xem thử. Xoá hết (để []) trước khi gửi khách.
  sampleWishes: [
    { name: "Bạn thân cô dâu (mẫu)", message: "Chúc hai bạn trăm năm hạnh phúc, đi đâu cũng có nhau!" },
    { name: "Gia đình cô Hoa (mẫu)", message: "Chúc hai cháu thuận vợ thuận chồng, sớm có tin vui nhé." },
    { name: "Hội bạn đại học (mẫu)", message: "Cuối cùng cũng đến ngày này! Cả hội sẽ có mặt đông đủ." }
  ]
};
