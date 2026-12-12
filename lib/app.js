// Xử lý /api và /qr, dùng chung cho server.js (chạy trên máy) và api/index.js (Vercel).
import os from "node:os";
import { randomUUID, timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import config from "../config.js";
import { Bad, getStore } from "./store.js";

// ---- VietQR (chuẩn EMVCo / NAPAS) ----
const tlv = (id, v) => id + String(v.length).padStart(2, "0") + v;
function crc16(s) {
  let c = 0xffff;
  for (const ch of s) { c ^= ch.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, "0");
}
function vietQR({ bin, account }, message) {
  const bank = tlv("00", "A000000727") + tlv("01", tlv("00", bin) + tlv("01", account)) + tlv("02", "QRIBFTTA");
  const s = tlv("00", "01") + tlv("01", "11") + tlv("38", bank) + tlv("53", "704") + tlv("58", "VN") + tlv("62", tlv("08", message.slice(0, 25))) + "6304";
  return s + crc16(s);
}

function siteUrl(req) {
  if (config.siteUrl) return config.siteUrl.replace(/\/$/, "");
  // Trên Vercel luôn dùng tên miền chính thức, không dùng địa chỉ của từng bản deploy thử
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const host = req.headers.host || "localhost:3000";
  if (/^(localhost|127\.)/.test(host)) {
    // Điện thoại không mở được "localhost", nên dùng IP trong mạng Wi-Fi.
    const nets = Object.entries(os.networkInterfaces()).filter(([n]) => !/vethernet|virtual|vmware|wsl|docker/i.test(n)).flatMap(([, v]) => v);
    const ip = nets.find(n => n.family === "IPv4" && !n.internal && !n.address.startsWith("169.254."));
    if (ip) return `http://${ip.address}:${host.split(":")[1] || 80}`;
  }
  return `${req.headers["x-forwarded-proto"] === "https" ? "https" : "http"}://${host}`;
}

// ---- Tiện ích HTTP ----
function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
async function body(req) {
  const bad = new Bad(400, "Dữ liệu gửi lên không hợp lệ."), big = new Bad(413, "Nội dung quá dài.");
  if (!/^application\/json/.test(req.headers["content-type"] || "")) throw new Bad(415, bad.message);
  if (Number(req.headers["content-length"]) > 10_000) throw big;
  let v;
  try { v = req.body; } catch { throw bad; } // Vercel đọc sẵn nội dung vào req.body
  if (v === undefined) {
    const parts = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 10_000) throw big; parts.push(c); }
    v = Buffer.concat(parts);
  }
  if (typeof v === "string" || Buffer.isBuffer(v)) { try { v = JSON.parse(v.toString("utf8")); } catch { throw bad; } }
  if (!v || typeof v !== "object") throw bad;
  return v;
}
function text(v, max, label) {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new Bad(400, `Vui lòng nhập ${label}.`);
  if (s.length > max) throw new Bad(400, `Phần ${label} tối đa ${max} ký tự.`);
  return s;
}
function sameKey(given, key) {
  const a = Buffer.from(String(given || "")), b = Buffer.from(key);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function throttle(req, bucket, max) {
  // x-real-ip chỉ đáng tin khi do Vercel đặt
  const ip = (process.env.VERCEL && req.headers["x-real-ip"]) || req.socket?.remoteAddress || "?";
  if (await (await getStore()).hit(`${bucket}:${ip}`) > max) throw new Bad(429, "Bạn gửi hơi nhanh, chờ một phút rồi thử lại nhé.");
}
async function svgQR(res, content, level = "M") {
  const svg = await QRCode.toString(content, { type: "svg", margin: 2, errorCorrectionLevel: level, color: { dark: "#2a0c12", light: "#ffffff" } });
  res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "no-store" });
  res.end(svg);
}

async function handle(req, res) {
  const url = new URL(req.url, "http://x");
  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /api/config") return json(res, 200, { ...config, siteUrl: siteUrl(req) });
  if (route === "GET /api/wishes") return json(res, 200, (await (await getStore()).list("wishes")).reverse());
  if (route === "POST /api/wishes") {
    await throttle(req, "gui", 20);
    const b = await body(req);
    const wish = { id: randomUUID(), name: text(b.name, 60, "tên"), message: text(b.message, 500, "lời chúc"), at: new Date().toISOString() };
    await (await getStore()).add("wishes", wish);
    return json(res, 201, wish);
  }
  if (route === "POST /api/rsvp") {
    await throttle(req, "gui", 20);
    const b = await body(req);
    const attending = b.attending === true;
    const guests = attending ? Number(b.guests) : 0;
    if (attending && !(Number.isInteger(guests) && guests >= 1 && guests <= 10)) throw new Bad(400, "Số người từ 1 đến 10.");
    if (!["bride", "groom"].includes(b.side)) throw new Bad(400, "Vui lòng chọn bạn là khách nhà nào.");
    await (await getStore()).add("rsvps", { id: randomUUID(), name: text(b.name, 60, "tên"), attending, guests, side: b.side, at: new Date().toISOString() });
    return json(res, 201, { ok: true });
  }
  if (route === "GET /qr/site.svg") {
    const to = (url.searchParams.get("to") || "").slice(0, 60);
    return svgQR(res, siteUrl(req) + "/" + (to ? "?to=" + encodeURIComponent(to) : ""), "H"); // mức H để đặt được trái tim giữa mã
  }
  const gift = /^GET \/qr\/gift-(\d)\.svg$/.exec(route);
  if (gift && config.gifts[gift[1]]) return svgQR(res, vietQR(config.gifts[gift[1]], config.giftMessage));

  if (url.pathname === "/api/admin" || url.pathname.startsWith("/api/admin/")) {
    const store = await getStore(), key = await store.adminKey();
    if (!key) throw new Bad(503, "Chưa đặt ADMIN_KEY trong phần Environment Variables.");
    await throttle(req, "quan-ly", 60); // chặn dò mã, kể cả khi đoán trúng
    if (!sameKey(req.headers["x-admin-key"], key)) throw new Bad(401, "Mã quản lý chưa đúng.");
    if (route === "GET /api/admin") return json(res, 200, { wishes: await store.list("wishes"), rsvps: await store.list("rsvps"), siteUrl: siteUrl(req) });
    const del = /^DELETE \/api\/admin\/(wishes|rsvps)\/([\w-]+)$/.exec(route);
    if (del) { await store.remove(del[1], del[2]); return json(res, 200, { ok: true }); }
  }
  throw new Bad(404, "Không tìm thấy.");
}

export default async function app(req, res) {
  try { await handle(req, res); }
  catch (e) {
    if (!e.status) console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Máy chủ gặp lỗi, bạn thử lại sau nhé." });
  }
}
