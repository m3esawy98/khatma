// ختمة — كل البيانات بتتحفظ على الجهاز (localStorage)
const JUZ_NAMES = [
  "الحمد لله", "سيقول", "تلك الرسل", "كل الطعام", "والمحصنات", "لا يحب الله",
  "لتجدن", "ولو أننا", "قال الملأ", "واعلموا", "إنما السبيل", "وما من دابة",
  "وما أبرئ", "الر", "سبحان الذي", "قال ألم", "اقترب", "قد أفلح",
  "وقال الذين", "فما كان جواب", "ولا تجادلوا", "ومن يقنت", "وما أنزلنا", "فمن أظلم",
  "إليه يرد", "حم", "قال فما خطبكم", "قد سمع الله", "تبارك", "عم",
];

const KEY = "khatma.v1";
const RING_LEN = 2 * Math.PI * 86;

const defaultState = () => ({
  current: {},        // { "1": "2026-12-12T..." }  الأجزاء المقروءة في الختمة الحالية
  khatmas: [],        // [{ no, startedAt, finishedAt }]
  baseKhatmas: 0,     // ختمات سابقة قبل استخدام التطبيق
  log: [],            // كل تسجيلات القراءة (لحساب الأيام المتتالية والإجمالي)
  startedAt: new Date().toISOString(),
});

let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    return s ? { ...defaultState(), ...s } : defaultState();
  } catch { return defaultState(); }
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }

const $ = (id) => document.getElementById(id);
const toArabic = (n) => Number(n).toLocaleString("ar-EG");
const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("ar-EG", { day: "numeric", month: "long", year: "numeric" });

const totalKhatmas = () => state.baseKhatmas + state.khatmas.length;

function streakDays() {
  const days = new Set(state.log.map((l) => l.at.slice(0, 10)));
  let d = new Date();
  const key = (x) => x.toISOString().slice(0, 10);
  if (!days.has(key(d))) d.setDate(d.getDate() - 1); // لو لسه ماقرأتش النهارده
  let n = 0;
  while (days.has(key(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// ===== render =====
function buildGrid() {
  const grid = $("grid");
  grid.innerHTML = "";
  JUZ_NAMES.forEach((name, i) => {
    const b = document.createElement("button");
    b.className = "juz";
    b.dataset.n = i + 1;
    b.innerHTML = `<span class="n">${toArabic(i + 1)}</span><span class="name">${name}</span>`;
    b.addEventListener("click", () => toggle(i + 1));
    grid.appendChild(b);
  });
}

function render() {
  const done = Object.keys(state.current).length;
  $("doneCount").textContent = toArabic(done);
  $("ringFg").style.strokeDashoffset = RING_LEN * (1 - done / 30);
  $("khatmaCount").textContent = toArabic(totalKhatmas());
  $("totalJuz").textContent = toArabic(state.log.length);
  $("streak").textContent = toArabic(streakDays());
  $("currentKhatmaNo").textContent = toArabic(totalKhatmas() + 1);

  document.querySelectorAll(".juz").forEach((b) => {
    const n = b.dataset.n;
    b.classList.toggle("done", !!state.current[n]);
    b.title = state.current[n] ? `قُرئ في ${fmtDate(state.current[n])}` : "";
  });

  const next = nextJuz();
  $("nextBtn").textContent = next ? `سجّل الجزء ${toArabic(next)}` : "اكتملت";

  const h = $("history");
  if (!state.khatmas.length) {
    h.innerHTML = `<li class="empty">${state.baseKhatmas ? `${toArabic(state.baseKhatmas)} ختمة سابقة · ` : ""}لسه مفيش ختمات مسجّلة هنا</li>`;
  } else {
    h.innerHTML = [...state.khatmas].reverse().map((k) =>
      `<li><span class="badge">الختمة ${toArabic(k.no)}</span><span class="date">${fmtDate(k.finishedAt)}</span></li>`
    ).join("") + (state.baseKhatmas ? `<li class="empty">+ ${toArabic(state.baseKhatmas)} ختمة سابقة</li>` : "");
  }
}

function nextJuz() {
  for (let i = 1; i <= 30; i++) if (!state.current[i]) return i;
  return null;
}

// ===== actions =====
function toggle(n) {
  const now = new Date().toISOString();
  if (state.current[n]) {
    delete state.current[n];
    // نشيل آخر تسجيل للجزء ده من السجل
    for (let i = state.log.length - 1; i >= 0; i--) {
      if (state.log[i].juz === n && !state.log[i].khatmaClosed) { state.log.splice(i, 1); break; }
    }
    toast(`تم إلغاء الجزء ${toArabic(n)}`);
  } else {
    state.current[n] = now;
    state.log.push({ juz: n, at: now });
    haptic();
    const el = document.querySelector(`.juz[data-n="${n}"]`);
    el?.classList.remove("pop"); void el?.offsetWidth; el?.classList.add("pop");
    toast(`ما شاء الله! الجزء ${toArabic(n)} · ${JUZ_NAMES[n - 1]}`, () => toggle(n));
  }
  save();
  render();
  if (Object.keys(state.current).length === 30) setTimeout(completeKhatma, 500);
}

function completeKhatma() {
  const dates = Object.values(state.current).sort();
  const no = totalKhatmas() + 1;
  state.khatmas.push({ no, startedAt: dates[0], finishedAt: new Date().toISOString() });
  state.log.forEach((l) => (l.khatmaClosed = true));
  state.current = {};
  save();
  render();
  $("toast").classList.remove("show");
  $("celebrateNo").textContent = toArabic(no);
  $("celebrate").hidden = false;
  haptic([30, 60, 30, 60, 80]);
}

let toastTimer;
function toast(msg, undo) {
  const t = $("toast");
  t.innerHTML = `<span>${msg}</span>`;
  if (undo) {
    const b = document.createElement("button");
    b.textContent = "تراجع";
    b.onclick = () => { t.classList.remove("show"); undo(); };
    t.appendChild(b);
  }
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2800);
}

function haptic(p = 12) { try { navigator.vibrate?.(p); } catch {} }

// ===== events =====
$("nextBtn").onclick = () => { const n = nextJuz(); if (n) toggle(n); };
$("celebrateOk").onclick = () => { $("celebrate").hidden = true; render(); };
$("menuBtn").onclick = () => ($("menu").hidden = false);
$("menuClose").onclick = () => ($("menu").hidden = true);
$("menu").onclick = (e) => { if (e.target.id === "menu") $("menu").hidden = true; };

$("exportBtn").onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `khatma-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};

$("importInput").onchange = async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try {
    const data = JSON.parse(await f.text());
    if (!data || typeof data.current !== "object" || !Array.isArray(data.khatmas)) throw 0;
    state = { ...defaultState(), ...data };
    save(); render();
    $("menu").hidden = true;
    toast("تم استيراد النسخة الاحتياطية");
  } catch { toast("الملف ده مش نسخة احتياطية صحيحة"); }
  e.target.value = "";
};

$("setKhatmasBtn").onclick = () => {
  const v = prompt("عدد الختمات اللي خلّصتها قبل ما تستخدم التطبيق:", state.baseKhatmas);
  if (v === null) return;
  const n = parseInt(v, 10);
  if (isNaN(n) || n < 0) return toast("اكتب رقم صحيح");
  state.baseKhatmas = n;
  save(); render();
  $("menu").hidden = true;
};

$("resetBtn").onclick = () => {
  if (!confirm("متأكد؟ هيتمسح كل التقدم وعدد الختمات.")) return;
  state = defaultState();
  save(); render();
  $("menu").hidden = true;
};

buildGrid();
render();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js"));
}
