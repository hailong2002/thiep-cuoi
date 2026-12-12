// Điểm vào khi chạy trên Vercel. File trong public do Vercel tự phục vụ.
import app from "../lib/app.js";

export default function handler(req, res) {
  // vercel.json gửi đường dẫn gốc qua tham số _r
  const url = new URL(req.url, "http://x"), route = url.searchParams.get("_r");
  if (route) req.url = route + url.search;
  return app(req, res);
}
