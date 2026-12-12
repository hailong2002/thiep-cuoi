import http from "node:http";
import os from "node:os";
import path from "node:path";
import fs from "node:fs/promises";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import config from "./config.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const DATA = process.env.DATA_DIR || path.join(ROOT, "data");
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg" };

// ---- Lưu trữ: mỗi loại một file JSON, ghi qua file tạm để không hỏng dữ liệu ----
await fs.mkdir(DATA, { recursive: true });
async function load(name) {
  try { return JSON.parse(await fs.readFile(path.join(DATA, name + ".json"), "utf8")); }
  catch (e) { if (e.code === "ENOENT") return []; throw e; }
}
const db = { wishes: await load("wishes"), rsvps: await load("rsvps") };
let queue = Promise.resolve();
function save(name) {
  const job = queue.then(async () => {
    const file = path.join(DATA, name + ".json");
    await fs.writeFile(file + ".tmp", JSON.stringify(db[name], null, 2));
    await fs.rename(file + ".tmp", file);
  });
  queue = job.catch(() => {});
  return job;
}

const keyFile = path.join(DATA, "ma-quan-ly.txt");
let adminKey = process.env.ADMIN_KEY;
if (!adminKey) {
  try { adminKey = (await fs.readFile(keyFile, "utf8")).trim(); }
  catch { adminKey = randomBytes(6).toString("hex"); await fs.writeFile(keyFile, adminKey); }
}
function isAdmin(req) {
  const a = Buffer.from(String(req.headers["x-admin-key"] || "")), b = Buffer.from(adminKey);
  return a.length === b.length && timingSafeEqual(a, b);
}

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
  const host = req.headers.host || `localhost:${PORT}`;
  if (/^(localhost|127\.)/.test(host)) {
    // Điện thoại không mở được "localhost", nên dùng IP trong mạng Wi-Fi.
    const nets = Object.entries(os.networkInterfaces()).filter(([n]) => !/vethernet|virtual|vmware|wsl|docker/i.test(n)).flatMap(([, v]) => v);
    const ip = nets.find(n => n.family === "IPv4" && !n.internal && !n.address.startsWith("169.254."));
    if (ip) return `http://${ip.address}:${PORT}`;
  }
  return `${req.headers["x-forwarded-proto"] === "https" ? "https" : "http"}://${host}`;
}

// ---- Tiện ích HTTP ----
class Bad extends Error { constructor(status, msg) { super(msg); this.status = status; } }
function json(res, status, body) {
  res.writeHead(status, { "content-type": TYPES[".js"].replace("text/javascript", "application/json"), "cache-control": "no-store" });
  res.end(JSON.stringify(body));
}
async function body(req) {
  if (!/^application\/json/.test(req.headers["content-type"] || "")) throw new Bad(415, "Dữ liệu gửi lên không hợp lệ.");
  const parts = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 10_000) throw new Bad(413, "Nội dung quá dài."); parts.push(c); }
  try { const v = JSON.parse(Buffer.concat(parts).toString("utf8")); if (v && typeof v === "object") return v; } catch {}
  throw new Bad(400, "Dữ liệu gửi lên không hợp lệ.");
}
function text(v, max, label) {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new Bad(400, `Vui lòng nhập ${label}.`);
  if (s.length > max) throw new Bad(400, `Phần ${label} tối đa ${max} ký tự.`);
  return s;
}
const hits = new Map();
setInterval(() => hits.clear(), 60_000).unref();
function throttle(req) {
  const ip = req.socket.remoteAddress, n = (hits.get(ip) || 0) + 1;
  hits.set(ip, n);
  if (n > 20) throw new Bad(429, "Bạn gửi hơi nhanh, chờ một phút rồi thử lại nhé.");
}
async function svgQR(res, content, level = "M") {
  const svg = await QRCode.toString(content, { type: "svg", margin: 2, errorCorrectionLevel: level, color: { dark: "#2a0c12", light: "#ffffff" } });
  res.writeHead(200, { "content-type": TYPES[".svg"], "cache-control": "no-store" });
  res.end(svg);
}

async function handle(req, res) {
  const url = new URL(req.url, "http://x");
  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /api/config") return json(res, 200, { ...config, siteUrl: siteUrl(req) });
  if (route === "GET /api/wishes") return json(res, 200, [...db.wishes].reverse());
  if (route === "POST /api/wishes") {
    throttle(req);
    const b = await body(req);
    const wish = { id: randomUUID(), name: text(b.name, 60, "tên"), message: text(b.message, 500, "lời chúc"), at: new Date().toISOString() };
    db.wishes.push(wish); await save("wishes");
    return json(res, 201, wish);
  }
  if (route === "POST /api/rsvp") {
    throttle(req);
    const b = await body(req);
    const attending = b.attending === true;
    const guests = attending ? Number(b.guests) : 0;
    if (attending && !(Number.isInteger(guests) && guests >= 1 && guests <= 10)) throw new Bad(400, "Số người từ 1 đến 10.");
    if (!["bride", "groom"].includes(b.side)) throw new Bad(400, "Vui lòng chọn bạn là khách nhà nào.");
    db.rsvps.push({ id: randomUUID(), name: text(b.name, 60, "tên"), attending, guests, side: b.side, at: new Date().toISOString() });
    await save("rsvps");
    return json(res, 201, { ok: true });
  }
  if (route === "GET /qr/site.svg") {
    const to = (url.searchParams.get("to") || "").slice(0, 60);
    return svgQR(res, siteUrl(req) + "/" + (to ? "?to=" + encodeURIComponent(to) : ""), "H"); // mức H để đặt được trái tim giữa mã
  }
  const gift = /^GET \/qr\/gift-(\d)\.svg$/.exec(route);
  if (gift && config.gifts[gift[1]]) return svgQR(res, vietQR(config.gifts[gift[1]], config.giftMessage));

  if (url.pathname.startsWith("/api/admin")) {
    if (!isAdmin(req)) { throttle(req); throw new Bad(401, "Mã quản lý chưa đúng."); }
    if (route === "GET /api/admin") return json(res, 200, { ...db, siteUrl: siteUrl(req) });
    const del = /^DELETE \/api\/admin\/(wishes|rsvps)\/([\w-]+)$/.exec(route);
    if (del) { db[del[1]] = db[del[1]].filter(x => x.id !== del[2]); await save(del[1]); return json(res, 200, { ok: true }); }
  }

  if (req.method !== "GET" && req.method !== "HEAD") throw new Bad(404, "Không tìm thấy.");
  let name; try { name = decodeURIComponent(url.pathname); } catch { throw new Bad(400, "Địa chỉ không hợp lệ."); }
  if (name === "/") name = "/index.html";
  if (name === "/quan-ly") name = "/quan-ly.html";
  const file = path.join(PUBLIC, name);
  if (!file.startsWith(PUBLIC + path.sep)) throw new Bad(404, "Không tìm thấy.");
  let data; try { data = await fs.readFile(file); } catch { throw new Bad(404, "Không tìm thấy."); }
  const ext = path.extname(file);
  res.writeHead(200, { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": ext === ".jpg" ? "max-age=86400" : "no-cache", "x-content-type-options": "nosniff" });
  res.end(req.method === "HEAD" ? undefined : data);
}

http.createServer((req, res) => handle(req, res).catch(e => {
  if (!e.status) console.error(e);
  if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Máy chủ gặp lỗi, bạn thử lại sau nhé." });
})).listen(PORT, () => {
  console.log(`Thiệp cưới:  http://localhost:${PORT}`);
  console.log(`Quản lý:     http://localhost:${PORT}/quan-ly  (mã nằm trong ${keyFile})`);
});
