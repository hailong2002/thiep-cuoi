// Nơi lưu lời chúc và xác nhận tham dự.
// Có Upstash Redis (khi chạy trên Vercel) thì dùng Redis, còn chạy trên máy thì lưu file trong thư mục data.
import path from "node:path";
import fs from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export class Bad extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function redisStore() {
  async function cmd(...args) {
    const r = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok || out.error) throw new Error(`Redis ${args[0]}: ${out.error || r.status}`);
    return out.result;
  }
  return {
    adminKey: async () => process.env.ADMIN_KEY,
    list: async kind => (await cmd("HVALS", `thiep:${kind}`)).map(s => JSON.parse(s)).sort((a, b) => a.at.localeCompare(b.at)),
    add: (kind, item) => cmd("HSET", `thiep:${kind}`, item.id, JSON.stringify(item)),
    remove: (kind, id) => cmd("HDEL", `thiep:${kind}`, id),
    async hit(bucket) {
      const key = `thiep:hit:${bucket}:${Math.floor(Date.now() / 60_000)}`, n = await cmd("INCR", key);
      if (n === 1) await cmd("EXPIRE", key, 120);
      return n;
    }
  };
}

async function fileStore() {
  const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data");
  await fs.mkdir(dir, { recursive: true });
  const db = {};
  for (const kind of ["wishes", "rsvps"]) {
    try { db[kind] = JSON.parse(await fs.readFile(path.join(dir, kind + ".json"), "utf8")); }
    catch (e) { if (e.code !== "ENOENT") throw e; db[kind] = []; }
  }
  // Ghi lần lượt, qua file tạm, để không hỏng dữ liệu
  let queue = Promise.resolve();
  const save = kind => {
    const job = queue.then(async () => {
      const file = path.join(dir, kind + ".json");
      await fs.writeFile(file + ".tmp", JSON.stringify(db[kind], null, 2));
      await fs.rename(file + ".tmp", file);
    });
    queue = job.catch(() => {});
    return job;
  };
  let key = process.env.ADMIN_KEY;
  if (!key) {
    const file = path.join(dir, "ma-quan-ly.txt");
    try { key = (await fs.readFile(file, "utf8")).trim(); }
    catch { key = randomBytes(6).toString("hex"); await fs.writeFile(file, key); }
  }
  const hits = new Map();
  setInterval(() => hits.clear(), 60_000).unref();
  return {
    adminKey: async () => key,
    list: async kind => [...db[kind]],
    add: (kind, item) => { db[kind].push(item); return save(kind); },
    remove: (kind, id) => { db[kind] = db[kind].filter(x => x.id !== id); return save(kind); },
    hit: async bucket => { const n = (hits.get(bucket) || 0) + 1; hits.set(bucket, n); return n; }
  };
}

let ready;
export function getStore() {
  if (ready) return ready;
  if (url && token) return ready = Promise.resolve(redisStore());
  // Vercel không giữ lại file, nên báo lỗi rõ ràng thay vì âm thầm làm mất lời chúc của khách
  if (process.env.VERCEL) { console.error("Chưa kết nối Upstash Redis: thiếu KV_REST_API_URL và KV_REST_API_TOKEN."); throw new Bad(503, "Thiệp chưa sẵn sàng nhận lời chúc, bạn quay lại sau nhé."); }
  return ready = fileStore();
}
