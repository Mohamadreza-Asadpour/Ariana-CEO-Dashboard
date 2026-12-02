(function () {
  "use strict";

  // اینجا عدد های اصلی رو میشه عوض کرد (تعداد سفارش، میانگین سبد، فاصله آپدیت ها)
  const CONFIG = {
    dailyOrders: 1880,
    avgOrderValue: 7.4e6,
    marketTickMs: [15000, 110000],
    eventGapMs: [90000, 240000],
  };

  // میانبر برای querySelector که هر دفعه طولانی ننویسم
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const byId = (id) => document.getElementById(id);
  // تبدیل عدد انگلیسی به فارسی
  const FA_D = "۰۱۲۳۴۵۶۷۸۹";
  const toFaDigits = (s) => String(s).replace(/\d/g, (d) => FA_D[d]);
  const toEnDigits = (s) =>
    String(s)
      .replace(/[۰-۹]/g, (d) => FA_D.indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const nfCache = {};
  function fa(n, d = 0) {
    if (!isFinite(n)) return "—";
    const k = d;
    nfCache[k] = nfCache[k] || new Intl.NumberFormat("fa-IR", { minimumFractionDigits: d, maximumFractionDigits: d });
    return nfCache[k].format(Math.abs(n) < 0.5 * Math.pow(10, -d) ? 0 : n);
  }
  const pad2 = (n) => toFaDigits(String(n).padStart(2, "0"));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  function gauss(r = Math.random) {
    let u = 0, v = 0;
    while (!u) u = r();
    while (!v) v = r();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const norm = (s) => toEnDigits(s).replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, " ").toLowerCase();
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  function rgba(hex, a) {
    hex = (hex || "").trim();
    if (!/^#/.test(hex)) return hex || "rgba(56,217,200," + a + ")";
    let v = hex.slice(1);
    if (v.length === 3) v = v.split("").map((c) => c + c).join("");
    const n = parseInt(v, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  const FA_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  const FA_DOW = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", second: "numeric",
  });
  // ساعت رو همیشه به وقت تهران میگیره، مهم نیست سیستم کاربر چیه
  function tehranNow() {
    const p = {};
    for (const x of dtf.formatToParts(new Date())) p[x.type] = +x.value;
    return { y: p.year, m: p.month, d: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
  }
  // تبدیل تاریخ میلادی به شمسی
  function g2j(gy, gm, gd) {
    const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const gy2 = gm > 2 ? gy + 1 : gy;
    let days = 355666 + 365 * gy + ~~((gy2 + 3) / 4) - ~~((gy2 + 99) / 100) + ~~((gy2 + 399) / 400) + gd + gdm[gm - 1];
    let jy = -1595 + 33 * ~~(days / 12053);
    days %= 12053;
    jy += 4 * ~~(days / 1461);
    days %= 1461;
    if (days > 365) { jy += ~~((days - 1) / 365); days = (days - 1) % 365; }
    const jm = days < 186 ? 1 + ~~(days / 31) : 7 + ~~((days - 186) / 30);
    const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
    return [jy, jm, jd];
  }
  let T = tehranNow();
  const gShift = (n) => {
    const dt = new Date(Date.UTC(T.y, T.m - 1, T.d + n));
    return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
  };
  const jShift = (n) => { const g = gShift(n); return g2j(g.y, g.m, g.d); };
  const dowOf = (g) => new Date(Date.UTC(g.y, g.m - 1, g.d)).getUTCDay();
  const dayKey = (g) => g.y * 10000 + g.m * 100 + g.d;
  const JT = g2j(T.y, T.m, T.d);
  const fmtJ = (j, withYear) => `${fa(j[2])} ${FA_MONTHS[j[1] - 1]}${withYear ? " " + toFaDigits(j[0]) : ""}`;
  const todayLabel = () => `${FA_DOW[dowOf(gShift(0))]} ${fmtJ(JT, true)}`;
  function lastMonths(n) {
    const out = [];
    const idx = JT[0] * 12 + (JT[1] - 1);
    for (let k = n; k >= 1; k--) { const i = idx - k; out.push({ y: Math.floor(i / 12), m: i % 12 }); }
    return out;
  }
  const nowHF = () => { const t = tehranNow(); return t.h + t.mi / 60 + t.s / 3600; };
  function relTime(ms) {
    const s = Math.max(0, (Date.now() - ms) / 1000);
    if (s < 45) return "همین الان";
    if (s < 3600) return `${fa(Math.round(s / 60) || 1)} دقیقه پیش`;
    if (s < 86400) return `${fa(Math.round(s / 3600))} ساعت پیش`;
    return `${fa(Math.round(s / 86400))} روز پیش`;
  }
  function relDays(off, status) {
    if (status === "done") return "تحویل‌شده";
    if (off < 0) return `${fa(-off)} روز تأخیر`;
    if (off === 0) return "امروز";
    if (off === 1) return "فردا";
    return `${fa(off)} روز دیگر`;
  }

  // کلید ذخیره تنظیمات توی localStorage
  const SKEY = "ariana.settings.v1";
  const S = { theme: "dark", accent: "turquoise", fontSize: 1, animations: true, autosave: true, name: "مهندس رضایی", role: "مدیرعامل", notif: { email: true, sms: false, push: true, weekly: true } };
  try { const o = JSON.parse(localStorage.getItem(SKEY) || "{}"); Object.assign(S, o); S.notif = Object.assign({ email: true, sms: false, push: true, weekly: true }, o.notif || {}); } catch (e) {}
  const FS_LABELS = ["کوچک", "متوسط", "بزرگ", "خیلی بزرگ"];
  const FS_VALUES = [0.9, 1, 1.1, 1.22];
  // ذخیره تنظیمات (اگه ذخیره خودکار روشن باشه)
  function persist() { if (!S.autosave) return; try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch (e) {} }
  function toast(msg) {
    byId("toastMsg").textContent = msg;
    const t = byId("toast");
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2300);
  }
  function initials(name) {
    const p = name.trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "؟";
    if (p.length === 1) return p[0].slice(0, 2);
    return p[0].slice(0, 1) + p[1].slice(0, 1);
  }
  // تم و رنگ و سایز فونت رو روی صفحه اعمال میکنه
  function applySettings() {
    const r = document.documentElement;
    r.setAttribute("data-theme", S.theme);
    r.setAttribute("data-accent", S.accent);
    r.style.setProperty("--fs-scale", FS_VALUES[S.fontSize]);
    document.body.classList.toggle("no-anim", !S.animations);
    const m = $('meta[name="theme-color"]');
    if (m) m.setAttribute("content", S.theme === "dark" ? "#050c20" : "#e8eef5");
    $$(".theme-opt").forEach((b) => b.classList.toggle("active", b.dataset.mode === S.theme));
    $$(".accent-swatch").forEach((b) => b.classList.toggle("active", b.dataset.accent === S.accent));
    byId("fsPreview").textContent = FS_LABELS[S.fontSize];
    byId("swAnim").setAttribute("aria-checked", String(S.animations));
    byId("swAuto").setAttribute("aria-checked", String(S.autosave));
    $$("[data-notif]").forEach((b) => b.setAttribute("aria-checked", String(!!S.notif[b.dataset.notif])));
    byId("quickThemeIcon").innerHTML = `<use href="#${S.theme === "dark" ? "i-sun" : "i-moon"}"/>`;
  }
  function applyProfile() {
    const ini = initials(S.name);
    byId("sidebarAvatar").textContent = ini;
    byId("settingsAvatar").textContent = ini;
    byId("sidebarName").textContent = S.name;
    byId("sidebarRole").textContent = S.role;
    byId("settingsName").textContent = S.name;
    byId("settingsRole").textContent = S.role;
    byId("profName").value = S.name;
    byId("profRole").value = S.role;
    paintGreeting();
  }
  function paintGreeting() {
    const h = tehranNow().h;
    const g = h >= 5 && h < 12 ? "صبح بخیر" : h < 16 ? "ظهر بخیر" : h < 20 ? "عصر بخیر" : "شب بخیر";
    byId("heroGreet").textContent = `${g}، ${S.name} — ${todayLabel()}`;
  }

  // داده های نمونه، فعلا فیک هستن. بعدا باید از API بیاد
  const REVENUE = [318, 331, 349, 362, 391, 408];
  const COST_RATIO = [0.71, 0.7, 0.7, 0.69, 0.69, 0.68];
  const TARGET = [320, 335, 350, 370, 385, 400];
  const COST = REVENUE.map((r, i) => +(r * COST_RATIO[i]).toFixed(1));
  const PROFIT = REVENUE.map((r, i) => +(r - COST[i]).toFixed(1));
  const AOV_M = [6.95, 7.0, 7.1, 7.2, 7.3, 7.4];
  const ORDERS_M = REVENUE.map((r, i) => Math.round((r * 1e9) / (AOV_M[i] * 1e6)));
  const MONTHS = lastMonths(6);
  const MONTH_NAMES = MONTHS.map((x) => FA_MONTHS[x.m]);
  const LAST_M = MONTHS[5];
  const MTD_MARGIN = 0.325;

  const SUBS = [
    { name: "آریانا تجارت", sector: "بازرگانی و پخش", share: 34, growth: 5.2, color: "var(--c1)" },
    { name: "آریانا ساخت", sector: "ساختمان و عمران", share: 26, growth: 3.1, color: "var(--c2)" },
    { name: "آریانا فناوری", sector: "نرم‌افزار و محصول دیجیتال", share: 18, growth: 9.8, color: "var(--c3)" },
    { name: "آریانا لجستیک", sector: "حمل‌ونقل و انبارداری", share: 13, growth: -2.4, color: "var(--c5)" },
    { name: "آریانا سرمایه", sector: "خدمات مالی و سرمایه‌گذاری", share: 9, growth: 6.7, color: "var(--c4)" },
  ];
  const TEAMS = [
    { name: "فروش", score: 87, members: 14, lead: "خانم احمدی", d: 2 },
    { name: "فنی و محصول", score: 92, members: 22, lead: "آقای کریمی", d: 3 },
    { name: "بازاریابی", score: 78, members: 9, lead: "خانم موسوی", d: -1 },
    { name: "پشتیبانی مشتریان", score: 95, members: 11, lead: "آقای صادقی", d: 1 },
    { name: "مالی و اداری", score: 83, members: 7, lead: "خانم رستمی", d: 4 },
  ];
  const STAT = {
    progress: { label: "در حال انجام", cls: "st-progress" },
    done: { label: "تکمیل‌شده", cls: "st-done" },
    late: { label: "در تأخیر", cls: "st-late" },
  };
  const PROJECTS = [
    { id: "p1", name: "اپلیکیشن موبایل نسخه ۳", team: "فنی و محصول", status: "progress", progress: 68, off: 12 },
    { id: "p2", name: "کمپین تبلیغاتی پاییزه", team: "بازاریابی", status: "late", progress: 40, off: -5 },
    { id: "p3", name: "قرارداد تأمین‌کننده جدید", team: "مالی و اداری", status: "done", progress: 100, off: -14 },
    { id: "p4", name: "پیاده‌سازی سیستم CRM جدید", team: "فروش", status: "progress", progress: 52, off: 35 },
    { id: "p5", name: "بازطراحی مرکز پشتیبانی", team: "پشتیبانی مشتریان", status: "progress", progress: 75, off: 21 },
    { id: "p6", name: "گسترش دفتر منطقه‌ای شیراز", team: "مالی و اداری", status: "late", progress: 22, off: -9 },
    { id: "p7", name: "برنامه وفاداری مشتریان", team: "بازاریابی", status: "done", progress: 100, off: -40 },
    { id: "p8", name: "ارتقای زیرساخت سرورها", team: "فنی و محصول", status: "progress", progress: 60, off: 48 },
    { id: "p9", name: "داشبورد هوش تجاری مالی", team: "فنی و محصول", status: "progress", progress: 35, off: 26 },
    { id: "p10", name: "ممیزی مالی نیمه اول سال", team: "مالی و اداری", status: "done", progress: 100, off: -3 },
  ];
  const CLIENTS = [
    { name: "شرکت پیشگامان تجارت", person: "آقای نوری", ago: 1, value: "۴۲۰ میلیون" },
    { name: "گروه صنعتی البرز", person: "خانم کاظمی", ago: 3, value: "۹۸۰ میلیون" },
    { name: "فروشگاه‌های زنجیره‌ای رویا", person: "آقای همتی", ago: 6, value: "۲۱۰ میلیون" },
    { name: "هلدینگ ساختمانی پارسیان", person: "خانم طاهری", ago: 9, value: "۱٫۲ میلیارد" },
    { name: "استارتاپ فینتک نوین", person: "آقای عزیزی", ago: 14, value: "۳۵۰ میلیون" },
    { name: "شرکت حمل‌ونقل تندرو", person: "خانم قاسمی", ago: 19, value: "۶۷۰ میلیون" },
  ].map((c) => Object.assign(c, { at: Date.now() - c.ago * 86400000 }));
  const CLIENT_POOL = [
    ["گروه بازرگانی سپهر", "آقای رحیمی", "۵۳۰ میلیون"], ["شرکت آوای پارس", "خانم صالحی", "۲۸۰ میلیون"],
    ["هلدینگ نیلوفر", "آقای جلالی", "۱٫۴ میلیارد"], ["صنایع غذایی گلشن", "خانم فرهادی", "۴۱۰ میلیون"],
    ["شرکت مهندسی ایمن‌ساز", "آقای بهرامی", "۷۶۰ میلیون"], ["پخش دارویی رازی", "خانم نیک‌نام", "۳۹۰ میلیون"],
  ];
  let poolIdx = 0;

  const W = [0.8, 0.5, 0.3, 0.25, 0.25, 0.4, 1.0, 2.2, 4.0, 5.6, 6.8, 7.4, 7.2, 6.0, 5.6, 6.2, 6.8, 6.6, 6.0, 5.6, 5.8, 5.4, 3.8, 2.0];
  const WS = W.reduce((a, b) => a + b, 0);
  const wfOf = (g) => { const d = dowOf(g); return d === 5 ? 0.55 : d === 4 ? 0.82 : 1; };
  // ساخت سفارش های یه روز بر اساس ساعت
  function buildDay(g) {
    const rng = mulberry32(dayKey(g) * 7 + 13);
    const wf = wfOf(g);
    const orders = [], rev = [];
    for (let h = 0; h < 24; h++) {
      const base = (CONFIG.dailyOrders * wf * W[h]) / WS;
      const o = Math.max(0, Math.round(base * (1 + (rng() - 0.5) * 0.2)));
      orders.push(o);
      rev.push(o * CONFIG.avgOrderValue * (1 + (rng() - 0.5) * 0.12));
    }
    return { wf, orders, rev, goal: CONFIG.dailyOrders * CONFIG.avgOrderValue * wf };
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  function cumAt(arr, hf) {
    hf = clamp(hf, 0, 24);
    const i = Math.min(23, Math.floor(hf));
    let s = 0;
    for (let k = 0; k < i; k++) s += arr[k];
    return s + arr[i] * (hf - i);
  }

  const DAY = { today: null, yest: null, liveO: [], liveR: [], rev: 0, orders: 0, mtdPrev: 0, spark7: [] };
  function initDay() {
    T = tehranNow();
    DAY.today = buildDay(gShift(0));
    DAY.yest = buildDay(gShift(-1));
    const hf = nowHF(), cur = Math.floor(hf), frac = hf - cur;
    DAY.liveO = new Array(24).fill(0);
    DAY.liveR = new Array(24).fill(0);
    for (let h = 0; h < cur; h++) { DAY.liveO[h] = DAY.today.orders[h]; DAY.liveR[h] = DAY.today.rev[h]; }
    DAY.liveO[cur] = Math.floor(DAY.today.orders[cur] * frac);
    DAY.liveR[cur] = DAY.today.rev[cur] * frac;
    DAY.rev = sum(DAY.liveR);
    DAY.orders = sum(DAY.liveO);
    let prev = 0;
    for (let k = 1; k < JT[2]; k++) prev += sum(buildDay(gShift(-k)).rev);
    DAY.mtdPrev = prev;
    DAY.spark7 = [];
    for (let k = 6; k >= 1; k--) DAY.spark7.push(sum(buildDay(gShift(-k)).orders));
  }
  initDay();
  const seedRng = mulberry32(dayKey(gShift(0)) + 99);
  const KPI_SEED = {
    profitDelta: +(4 + seedRng() * 4).toFixed(1),
    conv: Array.from({ length: 10 }, (_, i) => 31 + Math.sin(i) * 1.4 + seedRng()),
    team: Array.from({ length: 10 }, (_, i) => 83 + i * 0.45 + seedRng() * 1.2),
  };
  let newClientsMTD = Math.floor((JT[2] - 1) * 1.65 + 2);
  let orderNo = 18400 + Math.floor(DAY.orders * 1.0);

  const MK = [
    { id: "usd", code: "USD", name: "دلار آمریکا", sub: "بازار آزاد", ref: 269520, prev: 268720, vol: 0.00065, step: 10 },
    { id: "eur", code: "EUR", name: "یورو", sub: "بازار آزاد", ref: 304100, prev: 302400, vol: 0.0007, step: 10 },
    { id: "gbp", code: "GBP", name: "پوند انگلیس", sub: "بازار آزاد", ref: 354700, prev: 352800, vol: 0.0008, step: 10 },
    { id: "aed", code: "AED", name: "درهم امارات", sub: "بازار آزاد", ref: 73750, prev: 73470, vol: 0.0007, step: 10 },
    { id: "usdt", code: "USDT", name: "تتر", sub: "ارز دیجیتال", ref: 268304, prev: 267900, vol: 0.0006, step: 10 },
    { id: "gold18", code: "Au", name: "طلای ۱۸ عیار", sub: "هر گرم", ref: 26775000, prev: 26545000, vol: 0.0009, step: 1000 },
    { id: "coin", code: "سکه", name: "سکه امامی", sub: "تمام‌سکه", ref: 274700000, prev: 271960000, vol: 0.0011, step: 10000 },
  ];
  const MKBY = {};
  MK.forEach((m) => (MKBY[m.id] = m));
  // بازار (دلار، طلا و ...) هم توی localStorage ذخیره میشه
  const MKEY = "ariana.market.v1";
  const mDay = dayKey(gShift(0));
  function seedHist(m) {
    const r = mulberry32(mDay + m.id.length * 31 + m.ref);
    const h = [m.ref];
    for (let i = 0; i < 59; i++) h.unshift(Math.round((h[0] * (1 - gauss(r) * m.vol * 0.9 - ((m.ref - h[0]) / m.ref) * 0.04)) / m.step) * m.step);
    return h;
  }
  (function initMarket() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(MKEY) || "null"); } catch (e) {}
    const ok = saved && saved.day === mDay && Date.now() - saved.ts < 3 * 3600 * 1000;
    MK.forEach((m) => {
      const s = ok && saved.items && saved.items[m.id];
      if (s) { m.price = s.price; m.hi = s.hi; m.lo = s.lo; m.hist = s.hist; }
      else {
        m.price = m.ref;
        m.hist = seedHist(m);
        m.hi = Math.max(m.ref, m.prev) * 1.0012;
        m.lo = Math.min(m.ref, m.prev) * 0.9988;
        m.hi = Math.max(m.hi, ...m.hist); m.lo = Math.min(m.lo, ...m.hist);
      }
      m.next = Date.now() + rnd(8000, 45000);
    });
  })();
  function saveMarket() {
    try {
      const items = {};
      MK.forEach((m) => (items[m.id] = { price: m.price, hi: m.hi, lo: m.lo, hist: m.hist }));
      localStorage.setItem(MKEY, JSON.stringify({ day: mDay, ts: Date.now(), items }));
    } catch (e) {}
  }
  let lastMarketChange = Date.now();
  // تغییر رندوم قیمت ها، فقط برای نمایش زنده
  function tickMarket(m) {
    const pull = ((m.ref - m.price) / m.ref) * 0.03;
    let shock = gauss() * m.vol;
    if (Math.random() < 0.08) shock *= 2.6;
    let p = m.price * (1 + shock + pull);
    p = clamp(p, m.ref * 0.975, m.ref * 1.025);
    p = Math.round(p / m.step) * m.step;
    if (p === m.price) p += (Math.random() < 0.5 ? -1 : 1) * m.step;
    const dir = p > m.price ? "up" : "down";
    m.price = p;
    m.hi = Math.max(m.hi, p);
    m.lo = Math.min(m.lo, p);
    m.hist.push(p);
    if (m.hist.length > 60) m.hist.shift();
    lastMarketChange = Date.now();
    paintMarket(m, dir);
    saveMarket();
  }

  function sparkSvg(v, cls, area) {
    const w = 100, h = 30;
    const mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
    const d = "M" + v.map((y, i) => ((i / (v.length - 1)) * w).toFixed(1) + " " + (h - 2 - ((y - mn) / r) * (h - 4)).toFixed(1)).join(" L");
    return `<svg class="spark ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${area ? `<path class="area" d="${d} L${w} ${h} L0 ${h}Z"/>` : ""}<path d="${d}"/></svg>`;
  }
  function dchip(v, d = 1, suffix = "٪", invert) {
    const up = v >= 0;
    const good = invert ? !up : up;
    return `<span class="dchip ${Math.abs(v) < 0.005 ? "flat" : good ? "up" : "down"}"><svg class="icon"><use href="#${up ? "i-up" : "i-down"}"/></svg><span class="num">${fa(Math.abs(v), d)}${suffix}</span></span>`;
  }
  // انیمیشن شمارش عدد از مقدار قبلی تا جدید
  function tween(el, to, fmt) {
    const from = el._v == null ? to : el._v;
    el._v = to;
    if (!S.animations || from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmt(to); return; }
    cancelAnimationFrame(el._raf);
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }
  function flash(el, dir) {
    if (!el || !S.animations) return;
    el.classList.remove("tick-up", "tick-down");
    void el.offsetWidth;
    el.classList.add(dir === "up" ? "tick-up" : "tick-down");
  }

  const HERO_RATES = ["usd", "eur", "gold18", "coin"];
  function buildMarketUI() {
    byId("heroRates").innerHTML = HERO_RATES.map((id) => {
      const m = MKBY[id];
      return `<div class="hr-row"><div class="hr-name"><b>${m.name}</b><span>${m.sub}</span></div><div class="hr-spark" data-sp="${id}"></div><div class="hr-px"><b class="px num" data-px="${id}"></b><small class="num" data-chgs="${id}"></small></div></div>`;
    }).join("");
    byId("mktBody").innerHTML = MK.map(
      (m) => `<tr><td><div class="asset"><div class="asset-code">${m.code}</div><div><b>${m.name}</b><span>${m.sub}</span></div></div></td>
      <td data-label="قیمت (تومان)" class="px-cell"><b class="px num" data-px="${m.id}"></b></td>
      <td data-label="تغییر نسبت به دیروز"><span data-chg="${m.id}"></span></td>
      <td data-label="بیشترین / کمترین" class="range-cell num"><span data-hl="${m.id}"></span></td>
      <td data-label="روند امروز"><div class="spark-cell" data-sp="${m.id}"></div></td></tr>`
    ).join("");
    MK.forEach((m) => paintMarket(m, null));
  }
  function paintMarket(m, dir) {
    const pct = (m.price / m.prev - 1) * 100;
    const up = m.price >= m.prev;
    $$(`[data-px="${m.id}"]`).forEach((el) => { el.textContent = fa(m.price); if (dir) flash(el, dir); });
    $$(`[data-chg="${m.id}"]`).forEach((el) => { el.innerHTML = dchip(pct, 2) + `<span class="num" style="margin-inline-start:8px;font-size:.78rem;color:var(--muted)">${fa(Math.abs(m.price - m.prev))}</span>`; });
    $$(`[data-chgs="${m.id}"]`).forEach((el) => { el.className = "num " + (up ? "up" : "down"); el.textContent = (up ? "▲ " : "▼ ") + fa(Math.abs(pct), 2) + "٪"; });
    $$(`[data-hl="${m.id}"]`).forEach((el) => { el.innerHTML = `${fa(m.hi)}<br>${fa(m.lo)}`; });
    $$(`[data-sp="${m.id}"]`).forEach((el) => { el.innerHTML = sparkSvg(m.hist, up ? "up" : "down", true); });
    if (dir) {
      byId("mktUpdated").textContent = `${pad2(tehranNow().h)}:${pad2(tehranNow().mi)}:${pad2(tehranNow().s)}`;
      byId("sysUpdated").textContent = `${pad2(tehranNow().h)}:${pad2(tehranNow().mi)}`;
    }
    if (m.id === "usd" || m.id === "eur" || m.id === "coin") paintReserves();
    if (m.id === "usd") paintHeroFx();
    convert();
  }
  const RES = [
    { id: "usd", label: "دلار آمریکا", qty: 180000, unit: "دلار" },
    { id: "eur", label: "یورو", qty: 60000, unit: "یورو" },
    { id: "coin", label: "سکه امامی", qty: 150, unit: "عدد" },
  ];
  function paintReserves() {
    let total = 0, prevTotal = 0;
    const rows = RES.map((r) => {
      const m = MKBY[r.id];
      const v = r.qty * m.price;
      total += v;
      prevTotal += r.qty * m.prev;
      return `<div class="res-row"><span>${r.label} · ${fa(r.qty)} ${r.unit}</span><b class="num">${fa(v / 1e9, 1)} میلیارد</b></div>`;
    }).join("");
    byId("reserves").innerHTML = rows + `<div class="res-total"><div><span style="font-size:.76rem;color:var(--muted)">ارزش کل به تومان</span><b class="num" style="display:block">${fa(total / 1e9, 1)} میلیارد</b></div>${dchip((total / prevTotal - 1) * 100, 2)}</div>`;
  }
  function paintHeroFx() {
    byId("heroFx").textContent = `معادل حدود ${fa(DAY.rev / MKBY.usd.price)} دلار با نرخ لحظه‌ای ${fa(MKBY.usd.price)} تومان`;
  }
  let convDir = "toFx";
  function convert() {
    const amt = parseFloat(toEnDigits(byId("convAmt").value).replace(/[٬,\s]/g, "")) || 0;
    const m = MKBY[byId("convCur").value];
    if (convDir === "toFx") byId("convOut").textContent = `${fa(amt / m.price, 2)} ${m.code}`;
    else byId("convOut").textContent = `${fa(Math.round(amt * m.price))} تومان`;
    byId("convRate").textContent = `هر ${m.name}: ${fa(m.price)} تومان`;
  }

  function paintKpis() {
    const hf = nowHF();
    const yO = cumAt(DAY.yest.orders, hf);
    const ordersD = yO > 20 ? (DAY.orders / yO - 1) * 100 : 0;
    const mtd = DAY.mtdPrev + DAY.rev;
    const mtdProfit = (mtd * MTD_MARGIN) / 1e9;
    const active = PROJECTS.filter((p) => p.status !== "done");
    const late = PROJECTS.filter((p) => p.status === "late").length;
    const cnt = { progress: 0, done: 0, late: 0 };
    PROJECTS.forEach((p) => cnt[p.status]++);
    const avgTeam = Math.round(sum(TEAMS.map((t) => t.score)) / TEAMS.length);
    const segs = [
      ["سفارش‌های امروز", `<span class="px num" id="kOrdersV">${fa(DAY.orders)}</span>`, `${yO > 20 ? dchip(ordersD) : '<span class="dchip flat">—</span>'}<div class="seg-spark">${sparkSvg(DAY.spark7.concat([DAY.orders]), "accent", true)}</div>`],
      ["سود خالص این ماه تا امروز", `${fa(mtdProfit, 1)}<small>میلیارد تومان</small>`, `${dchip(KPI_SEED.profitDelta)}<span style="font-size:.7rem;color:var(--faint)">نسبت به ماه قبل</span>`],
      ["مشتریان جدید این ماه", `${fa(newClientsMTD)}`, `${dchip(15)}<span style="font-size:.7rem;color:var(--faint)">نسبت به ماه قبل</span>`],
      ["پروژه‌های فعال", `${fa(active.length)}`, `<div style="width:100%"><div class="mini-stack" aria-hidden="true"><i style="flex:${cnt.done};background:var(--up)"></i><i style="flex:${cnt.progress};background:var(--c2)"></i><i style="flex:${cnt.late};background:var(--down)"></i></div><div style="font-size:.72rem;color:var(--muted);margin-top:6px">${late ? `<span style="color:var(--down);font-weight:700">${fa(late)} پروژه در تأخیر</span>` : "همه طبق برنامه"}</div></div>`],
      ["میانگین عملکرد تیم‌ها", `${fa(avgTeam)}٪`, `${dchip(3)}<div class="seg-spark">${sparkSvg(KPI_SEED.team, "up", true)}</div>`],
      ["نرخ تبدیل سرنخ‌ها", `${fa(31)}٪`, `${dchip(-1.1)}<div class="seg-spark">${sparkSvg(KPI_SEED.conv, "down", true)}</div>`],
    ];
    byId("kpiRibbon").innerHTML = segs.map(([l, v, f]) => `<div class="seg"><div class="seg-label">${l}</div><div class="seg-value num">${v}</div><div class="seg-foot">${f}</div></div>`).join("");
    byId("projBadge").textContent = fa(active.length);
  }
  function paintHero(animate) {
    const hf = nowHF();
    const yRev = cumAt(DAY.yest.rev, hf);
    const delta = byId("heroDelta");
    delta.innerHTML = yRev > DAY.yest.goal * 0.02 ? `<span style="display:inline-flex;align-items:center;gap:8px">${dchip((DAY.rev / yRev - 1) * 100)}<span style="font-size:.78rem;color:var(--h-muted)">نسبت به همین ساعت دیروز</span></span>` : `<span style="font-size:.78rem;color:var(--h-muted)">مقایسه با دیروز بعد از ساعت‌های اولیه نمایش داده می‌شود</span>`;
    const el = byId("heroRev");
    const fmt = (v) => fa(Math.round(v / 1e6));
    if (animate === false) { el._v = DAY.rev; el.textContent = fmt(DAY.rev); } else tween(el, DAY.rev, fmt);
    paintHeroFx();
    const goal = DAY.today.goal;
    const pct = DAY.rev / goal;
    const ring = byId("ringVal");
    ring.style.strokeDashoffset = String(326.7 * (1 - clamp(pct, 0, 1)));
    ring.classList.toggle("over", pct >= 1);
    byId("ringPct").textContent = fa(pct * 100) + "٪";
    byId("goalTarget").textContent = fa(Math.round(goal / 1e6)) + " م.ت";
    byId("goalLeft").textContent = pct >= 1 ? "هدف محقق شد" : fa(Math.round((goal - DAY.rev) / 1e6)) + " م.ت";
    const cum = cumAt(DAY.today.rev, hf);
    const full = sum(DAY.today.rev);
    const forecast = cum > full * 0.05 ? DAY.rev * (full / cum) : goal;
    byId("goalForecast").textContent = fa(Math.round(forecast / 1e6)) + " م.ت";
    if (charts.hero) { charts.hero.data.datasets[1].data = heroToday(); charts.hero.update("none"); }
  }
  function heroToday() {
    const hf = nowHF(), cur = Math.floor(hf);
    const pts = [];
    let c = 0;
    for (let h = 0; h <= cur; h++) { pts.push({ x: h, y: +(c / 1e9).toFixed(3) }); c += DAY.liveR[h]; }
    pts.push({ x: hf, y: +(DAY.rev / 1e9).toFixed(3) });
    return pts;
  }
  function heroYest() {
    const pts = [];
    let c = 0;
    for (let h = 0; h <= 24; h++) { pts.push({ x: h, y: +(c / 1e9).toFixed(3) }); if (h < 24) c += DAY.yest.rev[h]; }
    return pts;
  }

  function paintFinStats() {
    const tr = sum(REVENUE), tp = sum(PROFIT);
    byId("finSub").textContent = `${MONTH_NAMES[0]} تا ${MONTH_NAMES[5]} ${toFaDigits(LAST_M.y)} · میلیارد تومان`;
    byId("finStats").innerHTML = `<div class="stat"><b>${fa(tr)}</b><span>جمع درآمد ۶ ماه</span></div><div class="stat"><b>${fa(tp, 1)}</b><span>جمع سود خالص</span></div><div class="stat"><b>${fa((tp / tr) * 100, 1)}٪</b><span>حاشیه سود</span></div>`;
  }
  function paintSubs() {
    const rev = REVENUE[5];
    byId("subsSub").textContent = `سهم از درآمد ${MONTH_NAMES[5]} · ${fa(rev)} میلیارد تومان`;
    byId("shareBar").innerHTML = SUBS.map((s) => `<i style="flex:${s.share};background:${s.color}"></i>`).join("");
    byId("subsList").innerHTML = SUBS.map(
      (s) => `<div class="sub-row"><i class="sub-dot" style="background:${s.color}"></i><div class="sub-name"><b>${s.name}</b><span>${s.sector}</span></div><div class="sub-val num">${fa((rev * s.share) / 100, 1)} م.ت<small>${fa(s.share)}٪ سهم</small></div>${dchip(s.growth)}</div>`
    ).join("");
  }
  const urgency = (p) => (p.status === "done" ? 1e6 + -p.off : p.status === "late" ? p.off - 1000 : p.off);
  function projRow(p) {
    const s = STAT[p.status];
    const j = jShift(p.off);
    const rel = relDays(p.off, p.status);
    return `<tr class="clickable" tabindex="0" role="button" data-pid="${p.id}" aria-label="جزئیات ${p.name}">
      <td><div class="proj-name">${p.name}</div><div class="proj-team">${p.team}</div></td>
      <td data-label="وضعیت"><span class="status-badge ${s.cls}">${s.label}</span></td>
      <td data-label="پیشرفت" class="prog" style="min-width:130px"><span class="num" style="font-weight:700">${fa(p.progress)}٪</span><div class="bar"><i style="width:${p.progress}%"></i></div></td>
      <td data-label="موعد" class="due"><b class="num">${fmtJ(j)}</b><span class="${p.status === "late" ? "late" : ""}">${rel}</span></td></tr>`;
  }
  function paintProjects() {
    const sorted = PROJECTS.slice().sort((a, b) => urgency(a) - urgency(b));
    byId("projectsTable").innerHTML = sorted.slice(0, 5).map(projRow).join("");
    byId("projectsTableFull").innerHTML = sorted.map(projRow).join("");
    const a = PROJECTS.filter((p) => p.status !== "done").length;
    byId("projSub").textContent = `${fa(a)} پروژه فعال از ${fa(PROJECTS.length)} پروژه · روی هر ردیف بزنید تا جزئیات را ببینید`;
  }
  let newestClient = false;
  function clientCard(c, isNew) {
    const day = Math.floor((Date.now() - c.at) / 86400000);
    const g = gShift(-day);
    const j = g2j(g.y, g.m, g.d);
    return `<div class="client-card ${isNew ? "new" : ""}"><div class="avatar" aria-hidden="true">${c.name.trim().slice(0, 1)}</div><div class="client-info"><b>${c.name}</b><span>مسئول: ${c.person}</span></div><div class="client-val"><b class="num">${c.value}</b><span class="num">${day === 0 ? "امروز" : fmtJ(j)}</span></div></div>`;
  }
  function paintClients() {
    byId("clientsGrid").innerHTML = CLIENTS.slice(0, 6).map((c, i) => clientCard(c, newestClient && i === 0)).join("");
    byId("clientsGridFull").innerHTML = CLIENTS.map((c, i) => clientCard(c, newestClient && i === 0)).join("");
    byId("clientsSub").textContent = `${fa(CLIENTS.length)} قرارداد اخیر · ${fa(newClientsMTD)} مشتری جدید در ${FA_MONTHS[JT[1] - 1]} ماه`;
    newestClient = false;
  }
  function paintTeams() {
    byId("teamsDetail").innerHTML = TEAMS.map(
      (t) => `<div class="team-row"><div class="team-top"><b>${t.name}</b><span style="display:flex;gap:8px;align-items:center"><b class="num" style="color:var(--accent-ink)">${fa(t.score)}٪</b>${dchip(t.d, 0, "")}</span></div><div class="bar"><i style="width:${t.score}%"></i></div><div class="team-meta">${fa(t.members)} نفر عضو تیم · سرپرست: ${t.lead}</div></div>`
    ).join("");
    byId("teamsSub").textContent = `امتیاز عملکرد ${FA_MONTHS[JT[1] - 1]} از ۱۰۰`;
  }
  function paintSalesRibbon() {
    const g = (REVENUE[5] / REVENUE[0] - 1) * 100;
    const items = [
      ["فروش ۶ ماه گذشته", `${fa(sum(REVENUE))}<small>میلیارد تومان</small>`, dchip(g) + '<span style="font-size:.7rem;color:var(--faint)">رشد نیم‌سال</span>'],
      ["میانگین ارزش سفارش", `${fa(7.4, 1)}<small>میلیون تومان</small>`, dchip(4.2)],
      ["نرخ تبدیل سرنخ‌ها", `${fa(31)}٪`, dchip(-1.1)],
      ["مشتریان بازگشتی", `${fa(68)}٪`, dchip(5)],
    ];
    byId("salesRibbon").innerHTML = items.map(([l, v, f]) => `<div class="seg"><div class="seg-label">${l}</div><div class="seg-value num">${v}</div><div class="seg-foot">${f}</div></div>`).join("");
    byId("salesSub").textContent = `${MONTH_NAMES[0]} تا ${MONTH_NAMES[5]} ${toFaDigits(LAST_M.y)}`;
  }
  function paintReports() {
    byId("repSub").textContent = `${MONTH_NAMES[0]} تا ${MONTH_NAMES[5]} ${toFaDigits(LAST_M.y)} · درآمد، هزینه و سود خالص`;
    byId("reportBody").innerHTML = REVENUE.map(
      (r, i) => `<tr><td><b>${MONTH_NAMES[i]}</b></td><td data-label="درآمد" class="num">${fa(r, 1)}</td><td data-label="هزینه" class="num">${fa(COST[i], 1)}</td><td data-label="سود خالص" class="num" style="font-weight:800">${fa(PROFIT[i], 1)}</td><td data-label="حاشیه سود" class="num">${fa((PROFIT[i] / r) * 100, 1)}٪</td></tr>`
    ).join("");
  }
  // خروجی گرفتن گزارش به صورت CSV
  function exportCSV() {
    const rows = [["ماه", "درآمد (میلیارد تومان)", "هزینه", "سود خالص", "حاشیه سود (درصد)"]];
    REVENUE.forEach((r, i) => rows.push([MONTH_NAMES[i], r, COST[i], PROFIT[i], ((PROFIT[i] / r) * 100).toFixed(1)]));
    const blob = new Blob(["\ufeff" + rows.map((r) => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ariana-financial-report-${JT[0]}-${String(JT[1]).padStart(2, "0")}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("گزارش مالی دانلود شد");
  }

  const FEED = [];
  const CHANNELS = ["فروشگاه آنلاین آریانا", "نمایندگی مشهد", "نمایندگی اصفهان", "نمایندگی تبریز", "نمایندگی شیراز", "پنل شرکتی", "نمایندگی تهران — ولیعصر", "نمایندگی کرج"];
  const ICO = {
    order: ["i-bag", "var(--accent-dim)", "var(--accent-ink)"],
    pay: ["i-dollar", "var(--gold-dim)", "var(--c2)"],
    client: ["i-userplus", "color-mix(in srgb,var(--c3) 18%,transparent)", "var(--c3)"],
    project: ["i-flag", "color-mix(in srgb,var(--c5) 18%,transparent)", "var(--c5)"],
  };
  function pushFeed(ev, silent) {
    FEED.unshift(ev);
    if (FEED.length > 40) FEED.pop();
    if (!silent) paintFeed(true);
  }
  function paintFeed(isNew) {
    byId("feedList").innerHTML = FEED.slice(0, 14).map((e, i) => {
      const ic = ICO[e.type];
      return `<li class="feed-item ${isNew && i === 0 ? "new" : ""}"><div class="feed-ico" style="background:${ic[1]};color:${ic[2]}"><svg class="icon"><use href="#${ic[0]}"/></svg></div><div class="feed-txt"><b>${e.title}</b><span>${e.sub}</span></div><div class="feed-val num">${e.val || ""}<small>${relTime(e.at)}</small></div></li>`;
    }).join("");
  }
  const fmtMoney = (v) => (v >= 1e9 ? fa(v / 1e9, 2) + " میلیارد" : v >= 1e6 ? fa(v / 1e6, v >= 1e8 ? 0 : 1) + " میلیون" : fa(Math.round(v / 1e3)) + " هزار");
  function orderValue() {
    if (Math.random() < 0.02) return rnd(30e6, 150e6);
    return Math.exp(Math.log(4.2e6) + 0.75 * gauss());
  }
  // یه سفارش جدید اضافه میکنه و داشبورد رو آپدیت میکنه
  function addOrder(at) {
    const v = orderValue();
    const h = tehranNow().h;
    DAY.rev += v; DAY.orders++; DAY.liveO[h]++; DAY.liveR[h] += v;
    orderNo++;
    pushFeed({ type: "order", at: at || Date.now(), title: `سفارش #${toFaDigits(orderNo)}`, sub: CHANNELS[Math.floor(Math.random() * CHANNELS.length)], val: fmtMoney(v) + " ت" }, !!at);
    if (!at) { paintHero(); paintKpis(); updateHourChart(); lastTouch(); }
  }
  function lastTouch() { byId("sysUpdated").textContent = `${pad2(tehranNow().h)}:${pad2(tehranNow().mi)}`; }
  function orderGap() {
    const hf = nowHF();
    const perSec = (CONFIG.dailyOrders * DAY.today.wf * W[Math.floor(hf)]) / WS / 3600;
    return clamp(-Math.log(1 - Math.random()) / Math.max(perSec, 1e-4), 6, 150) * 1000;
  }
  // حلقه سفارش های جدید، فاصله بینشون رندومه
  function orderLoop() { addOrder(); setTimeout(orderLoop, orderGap()); }
  function eventLoop() {
    const r = Math.random();
    const now = Date.now();
    if (r < 0.3) {
      const p = CLIENT_POOL[poolIdx++ % CLIENT_POOL.length];
      CLIENTS.unshift({ name: p[0], person: p[1], value: p[2], ago: 0, at: now });
      newClientsMTD++;
      newestClient = true;
      pushFeed({ type: "client", at: now, title: "مشتری جدید ثبت شد", sub: p[0], val: p[2] });
      addNotif({ type: "info", title: "مشتری جدید", body: `«${p[0]}» با ارزش ${p[2]} تومان پیوست.` });
      paintClients(); paintKpis(); buildSearchIndex();
    } else if (r < 0.7) {
      const c = CLIENTS[Math.floor(Math.random() * Math.min(CLIENTS.length, 6))];
      const v = rnd(60e6, 380e6);
      pushFeed({ type: "pay", at: now, title: "پرداخت قسط دریافت شد", sub: c.name, val: fmtMoney(v) + " ت" });
    } else {
      const act = PROJECTS.filter((p) => p.status !== "done");
      const p = act[Math.floor(Math.random() * act.length)];
      p.progress = Math.min(99, p.progress + 1 + Math.floor(Math.random() * 3));
      pushFeed({ type: "project", at: now, title: "به‌روزرسانی پروژه", sub: p.name, val: fa(p.progress) + "٪" });
      paintProjects(); paintKpis();
    }
    lastTouch();
    setTimeout(eventLoop, rnd(...CONFIG.eventGapMs));
  }

  const NOTIFS = [];
  const NI = { success: ["i-check", "var(--up-dim)", "var(--up)"], warn: ["i-warn", "var(--down-dim)", "var(--down)"], info: ["i-info", "var(--gold-dim)", "var(--c2)"] };
  function addNotif(n, ago) {
    NOTIFS.unshift(Object.assign({ id: "n" + Math.random().toString(36).slice(2, 8), at: Date.now() - (ago || 0), unread: !ago }, n));
    paintNotifs();
  }
  function paintNotifs() {
    const unread = NOTIFS.filter((n) => n.unread).length;
    const b = byId("notifCount");
    b.style.display = unread ? "grid" : "none";
    b.textContent = unread > 9 ? "۹+" : fa(unread);
    byId("notifList").innerHTML = NOTIFS.length
      ? NOTIFS.map((n) => { const ic = NI[n.type]; return `<div class="notif-item ${n.unread ? "unread" : ""}" data-nid="${n.id}"><div class="notif-ico" style="background:${ic[1]};color:${ic[2]}"><svg class="icon"><use href="#${ic[0]}"/></svg></div><div class="notif-txt"><b>${n.title}</b><p>${n.body}</p><span class="num">${relTime(n.at)}</span></div></div>`; }).join("")
      : '<div class="empty">اعلان جدیدی وجود ندارد</div>';
  }
  function seedNotifs() {
    const late = PROJECTS.filter((p) => p.status === "late").sort((a, b) => a.off - b.off);
    const lp = late.find((p) => p.name.includes("کمپین")) || late[0];
    const c = CLIENTS[3];
    const H = 3600000;
    addNotif({ type: "info", title: "مشتری جدید", body: `«${c.name}» با ارزش ${c.value} تومان پیوست.` }, 3 * H);
    addNotif({ type: "warn", title: "پروژه در تأخیر", body: `«${lp.name}» ${fa(-lp.off)} روز از موعد عقب افتاده است.` }, 1 * H);
    addNotif({ type: "success", title: `سود ${FA_MONTHS[LAST_M.m]} نهایی شد`, body: `سود خالص ${FA_MONTHS[LAST_M.m]} ${toFaDigits(LAST_M.y)} برابر ${fa(PROFIT[5], 1)} میلیارد تومان ثبت شد.` }, 0.2 * H);
    NOTIFS.forEach((n) => (n.unread = true));
    addNotif({ type: "success", title: "گزارش هفتگی آماده شد", body: "گزارش عملکرد هفته گذشته برای مطالعه آماده است." }, 26 * H);
    NOTIFS[0].unread = false;
    NOTIFS.sort((a, b) => b.at - a.at);
    paintNotifs();
  }

  // نمودارها (Chart.js)
  let charts = {};
  const built = new Set();
  let metric = "revenue";
  function tipOpts() {
    return { rtl: true, textDirection: "rtl", backgroundColor: css("--surface-3"), titleColor: css("--text"), bodyColor: css("--muted"), borderColor: css("--line"), borderWidth: 1, padding: 12, cornerRadius: 12, displayColors: false, titleFont: { weight: 700 } };
  }
  const axisBase = () => ({ grid: { color: css("--grid") }, ticks: { color: css("--muted"), callback: (v) => fa(v) }, border: { display: false } });
  const noGrid = () => ({ grid: { display: false }, ticks: { color: css("--muted") }, border: { display: false } });
  function gradient(ctx, color, h, a) {
    const g = ctx.getContext("2d").createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(color, a)); g.addColorStop(1, rgba(color, 0));
    return g;
  }
  function mk(id, cfg) {
    const el = byId(id);
    if (!el || !window.Chart) return;
    if (charts[id]) charts[id].destroy();
    Chart.defaults.font.family = "Vazirmatn, system-ui, sans-serif";
    Chart.defaults.font.size = 12;
    Chart.defaults.animation = S.animations ? { duration: 700 } : false;
    charts[id] = new Chart(el, cfg);
    charts[id].__id = id;
    if (id === "heroChart") charts.hero = charts[id];
  }
  function buildHero() {
    const acc = css("--accent");
    const el = byId("heroChart");
    if (!el) return;
    mk("heroChart", {
      type: "line",
      data: { datasets: [
        { label: "دیروز", data: heroYest(), borderColor: "rgba(255,255,255,.38)", borderDash: [5, 5], borderWidth: 1.6, pointRadius: 0, tension: 0.35, fill: false },
        { label: "امروز", data: heroToday(), borderColor: acc, backgroundColor: gradient(el, acc, 200, 0.4), borderWidth: 3, tension: 0.3, fill: true, pointRadius: (c) => (c.dataIndex === c.dataset.data.length - 1 ? 5 : 0), pointBackgroundColor: acc, pointBorderColor: "#fff", pointBorderWidth: 2 },
      ] },
      options: {
        responsive: true, maintainAspectRatio: false, parsing: false, interaction: { intersect: false, mode: "nearest", axis: "x" },
        plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { callbacks: { title: (i) => `ساعت ${fa(Math.floor(i[0].parsed.x))}:${pad2(Math.floor((i[0].parsed.x % 1) * 60))}`, label: (i) => `${i.dataset.label}: ${fa(i.parsed.y, 2)} میلیارد تومان` } }) },
        scales: {
          x: { type: "linear", min: 0, max: 24, grid: { display: false }, border: { display: false }, ticks: { stepSize: 3, color: "#a9b7e6", callback: (v) => fa(v) + ":۰۰" } },
          y: { beginAtZero: true, grid: { color: "rgba(160,190,255,.12)" }, border: { display: false }, ticks: { color: "#a9b7e6", maxTicksLimit: 4, callback: (v) => fa(v) } },
        },
      },
    });
  }
  function buildFin() {
    const el = byId("finChart");
    if (!el) return;
    const col = metric === "cost" ? css("--c4") : metric === "profit" ? css("--c2") : css("--accent");
    const data = metric === "revenue" ? REVENUE : metric === "cost" ? COST : PROFIT;
    const ds = [{ label: { revenue: "درآمد", cost: "هزینه", profit: "سود خالص" }[metric], data, borderColor: col, backgroundColor: gradient(el, col, 280, 0.32), borderWidth: 3, tension: 0.38, fill: true, pointRadius: 4.5, pointBackgroundColor: col, pointBorderColor: css("--surface"), pointBorderWidth: 2, pointHoverRadius: 7 }];
    if (metric === "revenue") ds.push({ label: "هدف ماهانه", data: TARGET, borderColor: css("--faint"), borderDash: [6, 5], borderWidth: 1.6, pointRadius: 0, tension: 0.38, fill: false });
    mk("finChart", {
      type: "line",
      data: { labels: MONTH_NAMES, datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, interaction: { intersect: false, mode: "index" },
        plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { displayColors: true, callbacks: { label: (i) => ` ${i.dataset.label}: ${fa(i.parsed.y, 1)} میلیارد تومان` } }) },
        scales: { x: noGrid(), y: Object.assign(axisBase(), { position: "left" }) },
      },
    });
  }
  function buildSales() {
    mk("salesBar", {
      type: "bar",
      data: { labels: MONTH_NAMES, datasets: [{ label: "تعداد سفارش", data: ORDERS_M, backgroundColor: ORDERS_M.map((_, i) => (i === 5 ? css("--accent") : rgba(css("--accent"), 0.45))), borderRadius: 10, maxBarThickness: 56 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { callbacks: { label: (i) => ` ${fa(i.parsed.y)} سفارش` } }) }, scales: { x: noGrid(), y: axisBase() } },
    });
    mk("salesHour", { type: "bar", data: hourData(), options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { callbacks: { title: (i) => `ساعت ${i[0].label}`, label: (i) => ` ${fa(i.parsed.y)} سفارش` } }) }, scales: { x: Object.assign(noGrid(), { ticks: { color: css("--muted"), maxRotation: 0, autoSkip: true, maxTicksLimit: 12 } }), y: axisBase() } } });
  }
  function hourData() {
    const cur = tehranNow().h;
    const acc = css("--accent");
    return {
      labels: Array.from({ length: 24 }, (_, h) => fa(h)),
      datasets: [{ label: "سفارش", data: Array.from({ length: 24 }, (_, h) => (h <= cur ? DAY.liveO[h] : DAY.today.orders[h])), backgroundColor: Array.from({ length: 24 }, (_, h) => (h < cur ? acc : h === cur ? css("--c2") : rgba(acc, 0.25))), borderRadius: 6, maxBarThickness: 26 }],
    };
  }
  function updateHourChart() {
    const c = charts.salesHour;
    if (!c) return;
    const d = hourData();
    c.data.datasets[0].data = d.datasets[0].data;
    c.data.datasets[0].backgroundColor = d.datasets[0].backgroundColor;
    c.update("none");
  }
  function buildTeams() {
    mk("teamsChart", {
      type: "bar",
      data: { labels: TEAMS.map((t) => t.name), datasets: [{ label: "امتیاز", data: TEAMS.map((t) => t.score), backgroundColor: TEAMS.map((_, i) => rgba(css(`--c${[1, 2, 3, 5, 4][i]}`), 0.85)), borderRadius: 10, maxBarThickness: 34 }] },
      options: { indexAxis: "y", responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { callbacks: { label: (i) => ` ${fa(i.parsed.x)} از ۱۰۰` } }) }, scales: { x: Object.assign(axisBase(), { min: 0, max: 100 }), y: { grid: { display: false }, border: { display: false }, ticks: { color: css("--text") } } } },
    });
  }
  function buildReport() {
    mk("reportChart", {
      type: "bar",
      data: { labels: MONTH_NAMES, datasets: [
        { label: "هزینه", data: COST, backgroundColor: rgba(css("--c4"), 0.8), borderRadius: 6, stack: "s", maxBarThickness: 60 },
        { label: "سود خالص", data: PROFIT, backgroundColor: css("--accent"), borderRadius: 6, stack: "s", maxBarThickness: 60 },
      ] },
      options: { responsive: true, maintainAspectRatio: false, interaction: { mode: "index", intersect: false }, plugins: { legend: { display: false }, tooltip: Object.assign(tipOpts(), { displayColors: true, callbacks: { label: (i) => ` ${i.dataset.label}: ${fa(i.parsed.y, 1)} میلیارد`, footer: (items) => `درآمد: ${fa(sum(items.map((x) => x.parsed.y)), 1)} میلیارد` } }) }, scales: { x: Object.assign(noGrid(), { stacked: true }), y: Object.assign(axisBase(), { stacked: true }) } },
    });
  }
  const BUILDERS = { dashboard: () => { buildHero(); buildFin(); }, sales: buildSales, teams: buildTeams, reports: buildReport };
  // نمودار هر صفحه فقط وقتی بازش کردی ساخته میشه، سرعت بهتر میشه
  function ensureCharts(page) {
    if (!BUILDERS[page]) return;
    if (!built.has(page)) { BUILDERS[page](); built.add(page); }
    else Object.values(charts).forEach((c) => c && c.resize && c.resize());
  }
  function rebuildCharts() {
    Object.values(charts).forEach((c) => c && c.destroy && c.destroy());
    charts = {};
    built.clear();
    ensureCharts(currentPage);
  }

  // عنوان هر صفحه
  const META = {
    dashboard: ["داشبورد مدیریتی", () => `نمای کلی عملکرد هلدینگ — امروز، ${todayLabel()}`],
    market: ["بازار زنده", () => "نرخ ارز، طلا و سکه — به تومان"],
    sales: ["فروش", () => "تحلیل فروش و سفارش‌های ۶ ماه اخیر و امروز"],
    teams: ["عملکرد تیم‌ها", () => "مقایسه عملکرد واحدهای سازمانی"],
    projects: ["پروژه‌ها", () => "پیگیری وضعیت و موعد پروژه‌ها"],
    clients: ["مشتریان جدید", () => "قراردادهای ثبت‌شده اخیر"],
    reports: ["گزارش‌های مالی", () => "درآمد، هزینه و سود خالص"],
    settings: ["تنظیمات", () => "شخصی‌سازی ظاهر و رفتار پنل"],
  };
  let currentPage = "dashboard";
  // عوض کردن صفحه و هش آدرس
  function goToPage(name, noHash) {
    if (!META[name]) name = "dashboard";
    currentPage = name;
    $$(".page").forEach((p) => p.classList.toggle("active", p.dataset.page === name));
    $$(".nav-item").forEach((n) => { const on = n.dataset.page === name; n.classList.toggle("active", on); if (on) n.setAttribute("aria-current", "page"); else n.removeAttribute("aria-current"); });
    $$(".bn-item[data-page]").forEach((n) => n.classList.toggle("active", n.dataset.page === name));
    byId("moreBtn").classList.toggle("active", ["teams", "clients", "reports", "settings"].includes(name));
    byId("pageTitle").textContent = META[name][0];
    byId("pageSub").textContent = META[name][1]();
    closeSheets();
    closeNotif();
    window.scrollTo({ top: 0 });
    if (!noHash) try { history.replaceState(null, "", "#" + name); } catch (e) {}
    setTimeout(() => ensureCharts(name), 30);
  }
  $$(".nav-item, .bn-item[data-page], .more-item[data-page], [data-go]").forEach((el) => {
    el.addEventListener("click", (e) => { e.preventDefault(); goToPage(el.dataset.page || el.dataset.go); });
  });
  window.addEventListener("hashchange", () => goToPage(location.hash.slice(1), true));

  const backdrop = byId("backdrop");
  let notifOpen = false;
  function closeSheets() {
    $$(".sheet").forEach((s) => s.classList.remove("show"));
    if (!notifOpen) backdrop.classList.remove("show");
  }
  function openSheet(id) { closeNotif(); byId(id).classList.add("show"); backdrop.classList.add("show"); }
  function openNotif() { notifOpen = true; byId("notifPanel").classList.add("show"); backdrop.classList.add("show"); }
  function closeNotif() { notifOpen = false; byId("notifPanel").classList.remove("show"); if (!$(".sheet.show")) backdrop.classList.remove("show"); }
  backdrop.addEventListener("click", () => { closeSheets(); closeNotif(); });
  byId("moreBtn").addEventListener("click", () => openSheet("moreSheet"));
  byId("notifBtn").addEventListener("click", (e) => { e.stopPropagation(); notifOpen ? closeNotif() : openNotif(); });
  byId("markAllReadBtn").addEventListener("click", () => { NOTIFS.forEach((n) => (n.unread = false)); paintNotifs(); toast("همه اعلان‌ها خوانده شد"); });
  byId("notifList").addEventListener("click", (e) => {
    const it = e.target.closest(".notif-item");
    const n = it && NOTIFS.find((x) => x.id === it.dataset.nid);
    if (n && n.unread) { n.unread = false; paintNotifs(); }
  });
  function openProject(id) {
    const p = PROJECTS.find((x) => x.id === id);
    if (!p) return;
    const t = TEAMS.find((x) => x.name === p.team);
    const j = jShift(p.off);
    byId("pName").textContent = p.name;
    byId("pTeam").textContent = "تیم مسئول: " + p.team;
    byId("pStatus").textContent = STAT[p.status].label;
    byId("pProg").textContent = fa(p.progress) + "٪";
    byId("pDue").textContent = `${FA_DOW[dowOf(gShift(p.off))]} ${fmtJ(j, true)} (${relDays(p.off, p.status)})`;
    byId("pTeam2").textContent = p.team;
    byId("pLead").textContent = t ? t.lead : "—";
    byId("pBar").style.width = p.progress + "%";
    openSheet("projectSheet");
    setTimeout(() => byId("pClose").focus(), 300);
  }
  byId("pClose").addEventListener("click", closeSheets);
  document.addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-pid]");
    if (tr) openProject(tr.dataset.pid);
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("tr[data-pid]")) { e.preventDefault(); openProject(e.target.dataset.pid); }
  });

  // جستجو
  let searchIndex = [];
  function buildSearchIndex() {
    searchIndex = [];
    PROJECTS.forEach((p) => searchIndex.push({ type: "پروژه", label: p.name, sub: p.team, page: "projects", icon: "i-brief" }));
    CLIENTS.forEach((c) => searchIndex.push({ type: "مشتری", label: c.name, sub: c.person, page: "clients", icon: "i-user" }));
    TEAMS.forEach((t) => searchIndex.push({ type: "تیم", label: t.name, sub: "سرپرست: " + t.lead, page: "teams", icon: "i-users" }));
    SUBS.forEach((s) => searchIndex.push({ type: "زیرمجموعه", label: s.name, sub: s.sector, page: "dashboard", icon: "i-grid" }));
    MK.forEach((m) => searchIndex.push({ type: "بازار", label: m.name, sub: m.sub, page: "market", icon: "i-activity" }));
    Object.keys(META).forEach((k) => searchIndex.push({ type: "صفحه", label: META[k][0], sub: META[k][1](), page: k, icon: "i-search" }));
  }
  function runSearch(q) {
    q = norm(q.trim());
    if (!q) return [];
    return searchIndex.filter((i) => norm(i.label).includes(q) || norm(i.sub || "").includes(q)).slice(0, 9);
  }
  function renderResults(box, res) {
    if (!res.length) { box.innerHTML = '<div class="empty">چیزی پیدا نشد. نام پروژه، مشتری یا ارز را امتحان کنید.</div>'; return; }
    const groups = {};
    res.forEach((r) => (groups[r.type] = groups[r.type] || []).push(r));
    box.innerHTML = Object.keys(groups).map((t) => `<div class="res-group">${t}</div>` + groups[t].map((r) => `<div class="res-item" role="button" tabindex="0" data-page="${r.page}"><div class="res-ico"><svg class="icon"><use href="#${r.icon}"/></svg></div><div class="res-txt"><b>${r.label}</b><span>${r.sub}</span></div></div>`).join("")).join("");
  }
  const dIn = byId("desktopSearchInput"), dRes = byId("desktopResults"), mIn = byId("mobileSearchInput"), mRes = byId("mobileResults");
  dIn.addEventListener("input", () => { if (!dIn.value.trim()) { dRes.classList.remove("show"); return; } renderResults(dRes, runSearch(dIn.value)); dRes.classList.add("show"); });
  dIn.addEventListener("focus", () => { if (dIn.value.trim()) dRes.classList.add("show"); });
  mIn.addEventListener("input", () => { if (!mIn.value.trim()) { mRes.innerHTML = ""; return; } renderResults(mRes, runSearch(mIn.value)); });
  function closeSearch() { byId("searchOverlay").classList.remove("show"); mIn.value = ""; mRes.innerHTML = ""; dRes.classList.remove("show"); }
  [dRes, mRes].forEach((box) => box.addEventListener("click", (e) => { const it = e.target.closest(".res-item"); if (it) { goToPage(it.dataset.page); closeSearch(); dIn.value = ""; } }));
  document.addEventListener("click", (e) => { if (!byId("desktopSearchWrap").contains(e.target)) dRes.classList.remove("show"); });
  byId("mobileSearchBtn").addEventListener("click", () => { byId("searchOverlay").classList.add("show"); setTimeout(() => mIn.focus(), 280); });
  byId("closeSearchBtn").addEventListener("click", closeSearch);

  // تغییر حالت تیره/روشن، نمودارها باید دوباره ساخته بشن تا رنگشون عوض شه
  function setTheme(mode) { S.theme = mode; applySettings(); persist(); setTimeout(rebuildCharts, 40); toast(mode === "dark" ? "حالت تیره فعال شد" : "حالت روشن فعال شد"); }
  $$(".theme-opt").forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.mode)));
  byId("quickTheme").addEventListener("click", () => setTheme(S.theme === "dark" ? "light" : "dark"));
  $$(".accent-swatch").forEach((b) => b.addEventListener("click", () => { S.accent = b.dataset.accent; applySettings(); persist(); setTimeout(rebuildCharts, 40); toast("رنگ اصلی تغییر کرد"); }));
  byId("fsMinus").addEventListener("click", () => { S.fontSize = Math.max(0, S.fontSize - 1); applySettings(); persist(); });
  byId("fsPlus").addEventListener("click", () => { S.fontSize = Math.min(FS_VALUES.length - 1, S.fontSize + 1); applySettings(); persist(); });
  byId("swAnim").addEventListener("click", () => { S.animations = !S.animations; applySettings(); persist(); rebuildCharts(); });
  byId("swAuto").addEventListener("click", () => {
    S.autosave = !S.autosave;
    applySettings();
    if (S.autosave) persist(); else { try { localStorage.removeItem(SKEY); } catch (e) {} }
    toast(S.autosave ? "ذخیره خودکار فعال شد" : "ذخیره خودکار غیرفعال شد");
  });
  $$("[data-notif]").forEach((b) => b.addEventListener("click", () => { S.notif[b.dataset.notif] = !S.notif[b.dataset.notif]; applySettings(); persist(); }));
  byId("saveProfileBtn").addEventListener("click", () => {
    S.name = byId("profName").value.trim() || S.name;
    S.role = byId("profRole").value.trim() || S.role;
    applyProfile(); persist(); toast("اطلاعات پروفایل به‌روزرسانی شد");
  });
  byId("miniProfileBtn").addEventListener("click", () => goToPage("settings"));
  byId("exportBtn").addEventListener("click", exportCSV);
  byId("finChips").addEventListener("click", (e) => {
    const b = e.target.closest(".seg-btn");
    if (!b) return;
    $$("#finChips .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    metric = b.dataset.metric;
    buildFin();
  });
  byId("convDir").addEventListener("click", (e) => {
    const b = e.target.closest(".seg-btn");
    if (!b) return;
    $$("#convDir .seg-btn").forEach((x) => x.classList.toggle("active", x === b));
    convDir = b.dataset.dir;
    convert();
  });
  byId("convAmt").addEventListener("input", convert);
  byId("convCur").addEventListener("change", convert);
  // Esc بستن پنجره ها، Ctrl+K جستجو
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeSheets(); closeNotif(); closeSearch(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); (innerWidth > 760 ? dIn : byId("mobileSearchBtn")).focus(); if (innerWidth <= 760) byId("mobileSearchBtn").click(); }
  });
  window.addEventListener("resize", () => { clearTimeout(window._rt); window._rt = setTimeout(() => Object.values(charts).forEach((c) => c && c.resize && c.resize()), 150); });

  // ---- شروع برنامه ----
  applySettings();
  applyProfile();
  buildMarketUI();
  seedHistoryFeed();
  function seedHistoryFeed() {
    const r = mulberry32(dayKey(gShift(0)) + 5);
    for (let i = 9; i >= 1; i--) {
      const at = Date.now() - i * (35000 + r() * 40000);
      const v = Math.exp(Math.log(4.2e6) + 0.75 * gauss(r));
      pushFeed({ type: "order", at, title: `سفارش #${toFaDigits(orderNo - i)}`, sub: CHANNELS[Math.floor(r() * CHANNELS.length)], val: fmtMoney(v) + " ت" }, true);
    }
    const c = CLIENTS[0];
    pushFeed({ type: "client", at: Date.now() - 7 * 60000, title: "مشتری جدید ثبت شد", sub: c.name, val: c.value }, true);
    pushFeed({ type: "pay", at: Date.now() - 4 * 60000, title: "پرداخت قسط دریافت شد", sub: CLIENTS[1].name, val: "۱۸۰ میلیون ت" }, true);
    FEED.sort((a, b) => b.at - a.at);
  }
  seedNotifs();
  buildSearchIndex();
  paintKpis();
  paintHero(false);
  paintFinStats();
  paintSubs();
  paintProjects();
  paintClients();
  paintTeams();
  paintSalesRibbon();
  paintReports();
  paintFeed(false);
  paintReserves();
  convert();
  const startHash = location.hash.slice(1);
  goToPage(META[startHash] ? startHash : "dashboard", true);
  byId("sysUpdated").textContent = `${pad2(tehranNow().h)}:${pad2(tehranNow().mi)}`;

  // ساعت بالا هر ثانیه آپدیت میشه، اگه روز عوض شد صفحه رفرش میشه
  const dayAtLoad = dayKey(gShift(0));
  setInterval(() => {
    const t = tehranNow();
    byId("clockTime").textContent = `${pad2(t.h)}:${pad2(t.mi)}`;
    if (t.y * 10000 + t.m * 100 + t.d !== dayAtLoad) location.reload();
    const now = Date.now();
    MK.forEach((m) => { if (now >= m.next) { tickMarket(m); m.next = now + rnd(...CONFIG.marketTickMs); } });
  }, 1000);
  byId("clockTime").textContent = `${pad2(T.h)}:${pad2(T.mi)}`;
  setInterval(() => { paintFeed(false); paintNotifs(); paintGreeting(); paintHero(false); paintKpis(); }, 30000);
  setTimeout(orderLoop, rnd(4000, 9000));
  setTimeout(eventLoop, rnd(40000, 90000));
  if (window.Chart) ensureCharts(currentPage);
  else window.addEventListener("load", () => ensureCharts(currentPage));
})();
