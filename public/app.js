const $ = s => document.querySelector(s);
const root = document.documentElement;
const TZ = "Asia/Ho_Chi_Minh";
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const fmt = (d, o) => new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, ...o }).format(d);

const PHOTOS = [
  ["ban-be", "Chú rể hôn má cô dâu giữa dàn bê tráp", true],
  ["nam-tay", "Cô dâu chú rể nắm tay nhau"],
  ["trao-hoa", "Cô dâu chú rể bên bó hoa tulip"],
  ["bong-hon", "Chú rể hôn trán cô dâu, ảnh đen trắng"],
  ["gia-tien", "Cô dâu chú rể chắp tay trước bàn thờ gia tiên"],
  ["cau-thang", "Cô dâu chú rể bước xuống cầu thang"],
  ["ruoc-dau", "Chú rể ôm cô dâu trong lễ rước dâu"]
];

const cfg = await (await fetch("/api/config")).json();

// Trái tim
const SVG = "http://www.w3.org/2000/svg";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
function heart(size, cls = "heart") {
  const s = document.createElementNS(SVG, "svg"), u = document.createElementNS(SVG, "use");
  u.setAttribute("href", "#heart"); s.append(u);
  s.setAttribute("class", cls); s.setAttribute("aria-hidden", "true");
  if (size) s.style.cssText = `width:${size}px;height:${size}px`;
  return s;
}
function icon(name) {
  const s = heart(0, "ico");
  s.firstChild.setAttribute("href", "#i-" + name);
  return s;
}
function burst(from, n = 14) {
  if (calm.matches) return;
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  for (let i = 0; i < n; i++) {
    const size = 12 + Math.random() * 18, h = heart(size, "burst");
    h.style.left = x - size / 2 + "px"; h.style.top = y - size / 2 + "px";
    document.body.append(h);
    const a = Math.PI * 2 * i / n, d = 60 + Math.random() * 90;
    h.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - 60}px) rotate(${Math.random() * 60 - 30}deg)`, opacity: 0 }],
      { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.15,.7,.4,1)" }).finished.finally(() => h.remove());
  }
}
$("#float").append(...Array.from({ length: 14 }, (_, i) => {
  const h = heart(14 + (i * 7) % 26, "");
  h.style.left = (i * 37 + 4) % 98 + "%";
  h.style.setProperty("--y", (i * 23 + 5) % 92 + "%");
  h.style.animationDuration = 11 + (i * 5) % 9 + "s";
  h.style.animationDelay = -i * 1.7 + "s";
  return h;
}));

// Điền nội dung
for (const n of document.querySelectorAll("[data-t]")) n.textContent = n.dataset.t.split(".").reduce((o, k) => o[k], cfg);
document.title = `${cfg.groom.short} và ${cfg.bride.short} | Thiệp cưới`;
const wedding = new Date(cfg.date);
$("#heroDate").textContent = fmt(wedding, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const guest = (new URLSearchParams(location.search).get("to") || "").trim().slice(0, 60);
if (guest) {
  $("#guest").textContent = guest;
  for (const i of document.querySelectorAll("input[name=name]")) i.value = guest;
}

// Mở thiệp
const music = cfg.music ? Object.assign(new Audio(), { preload: "none", loop: true, volume: .6, src: cfg.music }) : null;
const musicBtn = $("#music");
if (music) {
  const sync = () => {
    musicBtn.classList.toggle("on", !music.paused);
    musicBtn.title = music.paused ? "Bật nhạc" : "Tắt nhạc";
    musicBtn.setAttribute("aria-label", musicBtn.title);
  };
  music.onplay = music.onpause = sync;
  const play = () => music.play().catch(sync);
  musicBtn.onclick = () => music.paused ? play() : music.pause();
  // Khách chuyển sang ứng dụng khác thì tạm dừng, quay lại thì phát tiếp
  let resume = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { resume = !music.paused; music.pause(); }
    else if (resume) play();
  });
}
$("#open").onclick = () => {
  burst($("#open"), 20);
  $("#cover").classList.add("open");
  $("#main").inert = false;
  document.body.classList.remove("sealed");
  root.classList.add("snap");
  if (!location.hash) scrollTo({ top: 0, behavior: "instant" });
  if (music) { musicBtn.hidden = false; music.play().catch(() => {}); }
  setTimeout(() => $("#cover").classList.add("gone"), 1200);
};

// Nút lên đầu, xuống cuối; nút nào không còn tác dụng thì ẩn
const toTop = $("#toTop"), toEnd = $("#toEnd");
toTop.onclick = () => scrollTo({ top: 0 });
toEnd.onclick = () => scrollTo({ top: root.scrollHeight });
function syncJump() {
  toTop.disabled = scrollY < 200;
  toEnd.disabled = scrollY + innerHeight > root.scrollHeight - 200;
}
addEventListener("scroll", syncJump, { passive: true });
new ResizeObserver(syncJump).observe($("#main"));

// Cuộn theo từng phần: một nấc lăn chuột sang hẳn phần kế tiếp.
// Phần cao hơn màn hình thì đi hết phần đó trước rồi mới sang phần sau.
const parts = [...document.querySelectorAll("#main > .hero, #main > section, #main > footer")];
let busy = false, jumpedAt = 0, lastWheel = 0;
function go(dir) {
  const y = scrollY, vh = innerHeight, slack = 40;
  // Điện thoại: bỏ phần đệm dưới đáy mỗi phần (scroll-margin-bottom âm trong style.css)
  const box = parts.map(p => { const r = p.getBoundingClientRect(); return { top: r.top + y, end: r.bottom + y + (parseFloat(getComputedStyle(p).scrollMarginBottom) || 0) }; });
  const i = Math.max(0, box.findLastIndex(b => b.top <= y + 4)), cur = box[i];
  let to;
  if (dir > 0) to = cur.end - (y + vh) > slack ? Math.min(cur.end - vh, y + vh * .85) : box[i + 1]?.top ?? y;
  else if (y - cur.top > 4) to = cur.end - cur.top - vh > slack ? Math.max(cur.top, y - vh * .85) : cur.top;
  else { const p = box[i - 1]; to = p ? (p.end - p.top - vh > slack ? p.end - vh : p.top) : 0; }
  to = Math.min(Math.max(0, to), root.scrollHeight - vh);
  if (Math.abs(to - y) < 2) return false;
  busy = true; jumpedAt = Date.now();
  const free = () => { busy = false; clearTimeout(t); removeEventListener("scrollend", free); };
  const t = setTimeout(free, 1200);
  addEventListener("scrollend", free);
  scrollTo({ top: to });
  return true;
}
function innerScroll(node, dir) {
  const box = node.closest?.(".wall, textarea");
  return box && (dir > 0 ? box.scrollTop + box.clientHeight < box.scrollHeight - 2 : box.scrollTop > 2);
}
const paused = () => document.body.classList.contains("sealed") || $("#viewer").open;
addEventListener("wheel", e => {
  if (e.ctrlKey || e.shiftKey || paused() || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
  const now = Date.now(), sameSpin = now - lastWheel < 120;
  lastWheel = now;
  const dir = Math.sign(e.deltaY);
  if (!busy && innerScroll(e.target, dir)) return;
  e.preventDefault();
  if (busy || (sameSpin && now - jumpedAt < 1100)) return; // bỏ qua quán tính của bàn di chuột
  go(dir);
}, { passive: false });
addEventListener("keydown", e => {
  if (paused() || e.ctrlKey || e.altKey || e.metaKey || e.target.closest("input, textarea, button, a")) return;
  const dir = e.key === "PageDown" || (e.key === " " && !e.shiftKey) ? 1 : e.key === "PageUp" || e.key === " " ? -1 : 0;
  if (dir) { e.preventDefault(); if (!busy) go(dir); }
});
// Điện thoại: trang chạy theo ngón tay, nhấc tay ra thì vuốt quá 40px hoặc vuốt nhanh là sang đúng một phần,
// chưa đủ thì về chỗ cũ. Vuốt ngang (dải lời chúc), ô chữ đang cuộn, phóng to và xem ảnh để trình duyệt tự xử lý.
const coarse = matchMedia("(pointer: coarse)");
let touch = null;
addEventListener("touchstart", e => {
  touch = null;
  if (!coarse.matches || e.touches.length > 1 || paused() || !root.classList.contains("snap") || (visualViewport?.scale ?? 1) > 1.01) return;
  const t = e.touches[0];
  touch = { x: t.clientX, y: t.clientY, top: scrollY, at: e.timeStamp, target: e.target, mode: "", blocked: busy, moves: [] };
}, { passive: true });
addEventListener("touchmove", e => {
  if (!touch) return;
  if (e.touches.length > 1) { touch = null; return; }
  const t = e.touches[0], dx = t.clientX - touch.x, dy = t.clientY - touch.y;
  if (!touch.mode) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    touch.mode = Math.abs(dx) > Math.abs(dy) || innerScroll(touch.target, dy < 0 ? 1 : -1) ? "free" : "page";
  }
  if (touch.mode === "free") return;
  e.preventDefault();
  if (touch.blocked) return; // đang chuyển phần thì không nhận cú vuốt mới
  touch.moves.push([e.timeStamp, t.clientY]);
  scrollTo({ top: touch.top - dy, behavior: "instant" });
}, { passive: false });
addEventListener("touchend", e => {
  const g = touch; touch = null;
  if (!g || g.mode !== "page" || g.blocked) return;
  const t = e.changedTouches[0], dy = t.clientY - g.y;
  // Tốc độ lúc nhấc tay, tính trên khoảng 100ms cuối (px/ms)
  const [t0, y0] = g.moves.find(([at]) => e.timeStamp - at < 100) ?? [g.at, g.y];
  const v = (t.clientY - y0) / Math.max(16, e.timeStamp - t0);
  const fast = Math.abs(v) > .3, far = Math.abs(dy) > 40;
  if (!((fast || far) && go(-Math.sign(fast ? v : dy)))) scrollTo({ top: g.top });
}, { passive: true });
addEventListener("touchcancel", () => {
  if (touch?.mode === "page" && !touch.blocked) scrollTo({ top: touch.top });
  touch = null;
});

// Đang gõ chữ trên điện thoại thì tắt hít phần, tránh trang nhảy khi bàn phím hiện lên
addEventListener("focusin", e => { if (e.target.matches("input:not([type=radio]), textarea")) root.classList.remove("snap"); });
addEventListener("focusout", () => { if (!paused()) root.classList.add("snap"); });

// Lịch lễ
const stamp = d => d.toISOString().replace(/[-:]|\.\d+/g, "");
const icsText = s => s.replace(/[\\;,]/g, "\\$&");
function downloadIcs(e) {
  const start = new Date(e.start), end = new Date(+start + e.hours * 36e5);
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ThiepCuoi//VI", "BEGIN:VEVENT", `UID:${stamp(start)}@thiepcuoi`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${icsText(`${e.name}: ${cfg.groom.short} và ${cfg.bride.short}`)}`, `LOCATION:${icsText(`${e.place}, ${e.address}`)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  el("a", { href, download: "le-cuoi.ics" }).click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
$("#events").append(...cfg.events.map(e => {
  const d = new Date(e.start);
  return el("li", {},
    el("h3", { textContent: e.name }),
    el("time", { dateTime: e.start, textContent: `${fmt(d, { hour: "2-digit", minute: "2-digit" })}, ${fmt(d, { weekday: "long", day: "numeric", month: "numeric", year: "numeric" })}` }),
    el("p", { textContent: e.place }), el("p", { textContent: e.address }),
    el("div", { className: "actions" },
      el("a", { href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.map), target: "_blank", rel: "noopener" }, icon("pin"), el("span", { textContent: "Chỉ đường" })),
      el("button", { type: "button", onclick: () => downloadIcs(e) }, icon("date"), el("span", { textContent: "Lưu vào lịch" }))));
}));

// Đếm ngược và lịch tháng
function tick() {
  const left = Math.max(0, Math.floor((wedding - Date.now()) / 1000));
  const v = { d: Math.floor(left / 86400), h: Math.floor(left / 3600) % 24, m: Math.floor(left / 60) % 60, s: left % 60 };
  for (const b of document.querySelectorAll("#clock b")) b.textContent = v[b.dataset.u];
  if (!left) { $("#countTitle").textContent = "Ngày vui đã đến!"; clearInterval(timer); }
}
const timer = setInterval(tick, 1000); tick();
{
  const [y, m, day] = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(wedding).split("-").map(Number);
  const pad = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const t = $("#month");
  t.createCaption().textContent = `Tháng ${m} năm ${y}`;
  t.append(el("tr", {}, ...["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map(x => el("th", { scope: "col", textContent: x }))));
  for (let i = 0; i < pad + days; i += 7) t.append(el("tr", {}, ...Array.from({ length: 7 }, (_, j) => {
    const n = i + j - pad + 1, ok = n >= 1 && n <= days;
    return el("td", { className: n === day ? "day" : "" }, el("span", { textContent: ok ? n : "" }));
  })));
}

// Album
const viewer = $("#viewer"); let at = 0;
function show(i) { at = (i + PHOTOS.length) % PHOTOS.length; Object.assign(viewer.querySelector("img"), { src: `/images/${PHOTOS[at][0]}.jpg`, alt: PHOTOS[at][1] }); if (!viewer.open) viewer.showModal(); }
$("#album").append(...PHOTOS.map(([f, alt, wide], i) => el("button", { type: "button", className: wide ? "wide" : "", onclick: () => show(i) }, el("img", { loading: "lazy", src: `/images/${f}.jpg`, alt }))));
viewer.onclick = e => { const go = e.target.dataset.go; if (go) show(at + +go); else if (e.target.tagName !== "IMG") viewer.close(); };
viewer.onkeydown = e => { if (e.key === "ArrowLeft") show(at - 1); if (e.key === "ArrowRight") show(at + 1); };

// Gửi biểu mẫu
function wire(form, url, read, done) {
  const status = form.querySelector(".status"), btn = form.querySelector(".btn");
  const say = (msg, err) => { status.textContent = msg; status.classList.toggle("err", !!err); };
  form.onsubmit = async e => {
    e.preventDefault(); btn.disabled = true; say("Đang gửi…");
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(read(new FormData(form))) });
      const out = await r.json();
      if (!r.ok) throw new Error(out.error);
      say(done(out)); burst(btn);
    } catch (err) { say(err instanceof TypeError ? "Không kết nối được, bạn kiểm tra mạng rồi gửi lại nhé." : err.message, true); }
    btn.disabled = false;
  };
}
const rsvp = $("#rsvp");
rsvp.onchange = () => { $("#guestsField").hidden = rsvp.attending.value === "no"; };
wire(rsvp, "/api/rsvp", f => ({ name: f.get("name"), side: f.get("side"), attending: f.get("attending") === "yes", guests: Number(f.get("guests")) }),
  () => rsvp.attending.value === "yes" ? "Đã ghi nhận. Hẹn gặp bạn ở lễ cưới!" : "Đã ghi nhận. Cảm ơn bạn đã báo cho chúng mình.");

const card = w => el("li", { className: "sheet" }, el("p", { textContent: w.message }), el("span", { className: "by" }, w.name, heart()));
const wall = $("#wall");
// Trên điện thoại, lời chúc dài được gọn lại kèm nút đọc tiếp
function fold(li) {
  const p = li.querySelector("p");
  if (li.querySelector(".more") || p.scrollHeight <= p.clientHeight + 6) return;
  const b = el("button", { type: "button", className: "more", textContent: "Đọc tiếp" });
  b.onclick = () => { b.textContent = li.classList.toggle("full") ? "Thu gọn" : "Đọc tiếp"; };
  p.after(b);
}
wire($("#wish"), "/api/wishes", f => ({ name: f.get("name"), message: f.get("message") }), w => {
  wall.prepend(card(w)); fold(wall.firstElementChild); wall.scrollTo(0, 0); $("#wish").message.value = "";
  return "Đã gửi. Cảm ơn lời chúc của bạn!";
});
const wishes = await fetch("/api/wishes").then(r => r.ok ? r.json() : []).catch(() => []);
wall.append(...[...wishes, ...cfg.sampleWishes].map(card));
document.fonts.ready.then(() => [...wall.children].forEach(fold));

// Sao chép: http trong mạng LAN không có clipboard API nên cần cách dự phòng
async function copy(text, btn) {
  const label = btn.querySelector("span"), use = btn.querySelector("use");
  const old = btn.dataset.label ??= label.textContent;
  let ok = true;
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = el("textarea", { value: text, style: "position:fixed;opacity:0" });
    document.body.append(t); t.select(); ok = document.execCommand("copy"); t.remove();
  }
  label.textContent = ok ? "Đã sao chép" : "Chưa sao chép được";
  if (ok) use.setAttribute("href", "#i-check");
  btn.classList.add("told");
  setTimeout(() => { btn.classList.remove("told"); label.textContent = old; use.setAttribute("href", "#i-copy"); }, 2000);
}
$("#gifts").append(...cfg.gifts.map((g, i) => {
  const btn = el("button", { className: "btn", type: "button" }, icon("copy"), el("span", { textContent: "Sao chép số tài khoản" }));
  btn.onclick = () => copy(g.account, btn);
  const qr = el("div", { className: "qr-card" }, el("img", { src: `/qr/gift-${i}.svg`, alt: `Mã QR chuyển khoản ${g.label.toLowerCase()}`, width: 240, height: 240 }));
  if (g.sample) qr.append(el("small", { textContent: "Mã mẫu, chưa nhận chuyển khoản" }));
  qr.append(el("p", { textContent: g.bank }), el("p", { className: "num", textContent: g.account }), el("p", { textContent: g.owner }), btn);

  const slot = el("div", { className: "slot", id: `gift-${i}`, inert: true }, el("div", {}, qr));
  const hintText = el("span", { textContent: "Mở phong bao" });
  const hint = el("span", { className: "hint" }, icon("gift"), hintText);
  const flap = el("span", { className: "flap" }), seal = el("span", { className: "gift-seal" });
  seal.innerHTML = '<svg aria-hidden="true"><use href="#hy"/></svg>';
  const pocket = el("button", { type: "button", className: "pocket" }, el("span", { className: "gift-name", textContent: g.label }), hint);
  pocket.setAttribute("aria-expanded", "false");
  pocket.setAttribute("aria-controls", slot.id);
  const env = el("div", { className: "envelope" }, slot, el("div", { className: "body" }, flap, pocket, seal));
  pocket.onclick = () => {
    const open = env.classList.toggle("open");
    slot.inert = !open;
    pocket.setAttribute("aria-expanded", open);
    hintText.textContent = open ? "Đóng phong bao" : "Mở phong bao";
  };
  return env;
}));

// Chia sẻ
$("#copyLink").onclick = e => { copy(cfg.siteUrl, e.currentTarget); burst(e.currentTarget, 10); };
if (navigator.share) {
  const b = $("#nativeShare"); b.hidden = false;
  b.onclick = () => navigator.share({ title: document.title, text: `Mời bạn đến dự lễ cưới của ${cfg.groom.short} và ${cfg.bride.short}`, url: cfg.siteUrl }).catch(() => {});
}
$("#saveQr").onclick = async () => {
  const img = new Image(); img.src = "/qr/site.svg"; await img.decode();
  const c = el("canvas", { width: 1000, height: 1000 }), g = c.getContext("2d");
  g.drawImage(img, 0, 0, 1000, 1000);
  g.fillStyle = "#fff"; g.beginPath(); g.arc(500, 500, 88, 0, 7); g.fill();
  g.translate(500, 506); g.scale(5.4, 5.4); g.translate(-12, -12);
  g.fillStyle = "#d3213a"; g.fill(new Path2D($("#heart path").getAttribute("d")));
  el("a", { href: c.toDataURL("image/png"), download: "qr-thiep-cuoi.png" }).click();
};
