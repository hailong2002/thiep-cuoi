// Chạy thiệp trên máy: npm start. Trên Vercel thì dùng api/index.js.
import http from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import app from "./lib/app.js";
import { getStore } from "./lib/store.js";

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), "public");
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg" };

async function file(req, res) {
  const miss = () => { res.writeHead(404, { "content-type": TYPES[".html"] }); res.end("Không tìm thấy."); };
  if (req.method !== "GET" && req.method !== "HEAD") return miss();
  let name; try { name = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { return miss(); }
  if (name === "/") name = "/index.html";
  if (name === "/quan-ly") name = "/quan-ly.html";
  const full = path.join(PUBLIC, name);
  if (!full.startsWith(PUBLIC + path.sep)) return miss();
  let data; try { data = await fs.readFile(full); } catch { return miss(); }
  const ext = path.extname(full);
  res.writeHead(200, { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": ext === ".jpg" ? "max-age=86400" : "no-cache", "x-content-type-options": "nosniff" });
  res.end(req.method === "HEAD" ? undefined : data);
}

await getStore();
http.createServer((req, res) => /^\/(api|qr)\//.test(req.url) ? app(req, res) : file(req, res)).listen(PORT, () => {
  console.log(`Thiệp cưới:  http://localhost:${PORT}`);
  console.log(`Quản lý:     http://localhost:${PORT}/quan-ly  (mã trong data/ma-quan-ly.txt, hoặc ADMIN_KEY nếu có đặt)`);
});
