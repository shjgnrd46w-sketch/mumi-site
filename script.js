/* ===== НАСТРОЙКИ: меняйте здесь ===== */
const CONFIG = {
  telegram: "gqhhl",                       // ник в Telegram без @
  reviewsLink: "https://t.me/baluitesss",  // канал с отзывами
  daysAhead: 14,                           // на сколько дней вперёд можно записаться
  // График: день недели (0 = вс, 1 = пн ... 6 = сб) -> [начало, конец] в часах. 24 = полночь
  schedule: {
    1: [13, 24], 2: [18, 24], 3: [18, 24], 4: [13, 24],
    5: [18, 24], 6: [18, 24], 0: [13, 24]
  },
  // Услуги: [название, цена]. Третий элемент "info" = просто строка без записи
  groups: [
    { title: "Кератин и ботокс", note: "Итоговая цена зависит от густоты волос.",
      items: [["30-35 см", "2500-3000 ₽"], ["40-45 см", "3500-4000 ₽"], ["50-55 см", "4500-5000 ₽"], ["60-65 см", "5500-6000 ₽"], ["70-75 см", "6500-7000 ₽"]],
      extras: [["Густота от 6-9", "+400 ₽"], ["Густота от 9-13", "+800 ₽"]] },
    { title: "Холодное и горячее восстановление", note: "",
      items: [["30-35 см", "2000 ₽"], ["40-45 см", "3500 ₽"], ["50-55 см", "4000 ₽"], ["60-65 см", "4500 ₽"], ["70-75 см", "5000 ₽"]],
      extras: [["Прямой срез к горячей процедуре", "бесплатно"]] },
    { title: "Другие услуги", note: "",
      items: [["Пилинг кожи головы", "3500 ₽"], ["Полировка волос", "5000 ₽"], ["Прямой срез вне процедуры", "600 ₽"]],
      extras: [] }
  ]
};
/* ===================================== */

const $ = s => document.querySelector(s);
const DAY_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const pad = n => String(n).padStart(2, "0");
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dlabel = d => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
const hhmm = h => (h === 24 ? "00:00" : pad(h) + ":00");

/* ---------- Брони (хранятся в браузере клиента) ---------- */
const STORE = "mumi_bookings";
const loadB = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } };
const saveB = list => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) {} };
let bookings = loadB();

/* ---------- График работы ---------- */
function renderHours() {
  const today = new Date().getDay();
  $("#hours").innerHTML = DAY_ORDER.map(d => {
    const [a, b] = CONFIG.schedule[d];
    return `<li class="${d === today ? "today" : ""}"><span>${DAY_SHORT[d]}</span><span>${hhmm(a)}-${hhmm(b)}</span></li>`;
  }).join("");
  $("#ftHours").innerHTML = DAY_ORDER.map(d => {
    const [a, b] = CONFIG.schedule[d];
    return `<li>${DAY_SHORT[d]}: ${hhmm(a)}-${hhmm(b)}</li>`;
  }).join("");
}

/* ---------- Список услуг ---------- */
function renderServices() {
  $("#list").innerHTML = CONFIG.groups.map((g, gi) => {
    const rows = g.items.map((it, ii) => {
      const key = gi + "-" + ii;
      const b = [...bookings].reverse().find(x => x.k === key);
      const badge = b ? `<span class="badge">Забронировано: ${dlabel(new Date(b.d + "T00:00"))}, ${b.t}<button data-cancel="${b.d}|${b.t}">отменить</button></span>` : "";
      return `<div class="row"><span class="lbl">${it[0]}</span>${badge}<button class="pricebtn ${b ? "booked" : ""}" data-book data-key="${key}"><span>${it[1]}</span><small>${b ? "изменить" : "записаться"}</small></button></div>`;
    }).join("");
    const ex = g.extras.map(e => `<div class="row info"><span class="lbl">${e[0]}</span><b>${e[1]}</b></div>`).join("");
    return `<div class="group rv in"><h3>${g.title}</h3>${g.note ? `<p class="note">${g.note}</p>` : ""}<div class="list">${rows}${ex}</div></div>`;
  }).join("");
}

/* ---------- Окно записи ---------- */
const modal = $("#modal");
let selDate = null, selTime = null;

function fillSelect() {
  $("#f-srv").innerHTML = CONFIG.groups.map((g, gi) =>
    `<optgroup label="${g.title}">` + g.items.map((it, ii) => `<option value="${gi}-${ii}">${it[0]} (${it[1]})</option>`).join("") + "</optgroup>").join("");
}

function renderDays() {
  const out = [], now = new Date();
  for (let i = 0; i < CONFIG.daysAhead; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (CONFIG.schedule[d.getDay()]) out.push(d);
  }
  $("#days").innerHTML = out.map(d => `<button type="button" class="chip ${dkey(d) === selDate ? "sel" : ""}" data-day="${dkey(d)}">${DAY_SHORT[d.getDay()]}<small>${dlabel(d)}</small></button>`).join("");
}

function renderSlots() {
  const box = $("#slots");
  if (!selDate) { box.innerHTML = ""; return; }
  const d = new Date(selDate + "T00:00"), [a, b] = CONFIG.schedule[d.getDay()], now = new Date();
  const isToday = dkey(now) === selDate;
  let html = "";
  for (let h = a; h < b; h++) {
    const t = hhmm(h);
    const taken = bookings.some(x => x.d === selDate && x.t === t);
    const past = isToday && h <= now.getHours();
    html += `<button type="button" class="chip ${taken ? "taken" : ""} ${t === selTime ? "sel" : ""}" data-time="${t}" ${taken || past ? "disabled" : ""}>${t}${taken ? "<small>Забронировано</small>" : ""}</button>`;
  }
  box.innerHTML = html || "<small>Нет свободного времени</small>";
}

function openModal(key) {
  if (key) $("#f-srv").value = key;
  selTime = null;
  renderDays();
  const firstDay = document.querySelector("#days .chip");
  if (!selDate && firstDay) selDate = firstDay.dataset.day;
  renderDays(); renderSlots();
  modal.classList.add("open");
}

document.addEventListener("click", e => {
  const bk = e.target.closest("[data-book]");
  if (bk) { e.preventDefault(); openModal(bk.dataset.key); return; }
  const dc = e.target.closest("[data-day]");
  if (dc) { selDate = dc.dataset.day; selTime = null; renderDays(); renderSlots(); return; }
  const tc = e.target.closest("[data-time]");
  if (tc && !tc.disabled) { selTime = tc.dataset.time; renderSlots(); return; }
  const cn = e.target.closest("[data-cancel]");
  if (cn) { const [d, t] = cn.dataset.cancel.split("|"); bookings = bookings.filter(x => !(x.d === d && x.t === t)); saveB(bookings); renderServices(); toast("Бронь отменена"); }
});

$("#close").onclick = () => modal.classList.remove("open");
modal.addEventListener("click", e => { if (e.target === modal) modal.classList.remove("open"); });
addEventListener("keydown", e => { if (e.key === "Escape") { modal.classList.remove("open"); $("#lb").classList.remove("open"); } });

function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove("show"), 3800);
}

$("#send").onclick = () => {
  const name = $("#f-name").value.trim();
  if (!name) { $("#f-name").focus(); toast("Введите имя"); return; }
  if (!selDate || !selTime) { toast("Выберите дату и время"); return; }
  const key = $("#f-srv").value, [gi, ii] = key.split("-").map(Number);
  const g = CONFIG.groups[gi], it = g.items[ii];
  const when = `${dlabel(new Date(selDate + "T00:00"))}, ${selTime}`;
  const text = `Здравствуйте! Хочу записаться.\nИмя: ${name}\nУслуга: ${g.title}, ${it[0]} (${it[1]})\nДата: ${when}`;
  bookings.push({ d: selDate, t: selTime, k: key });
  saveB(bookings);
  window.open(`https://t.me/${CONFIG.telegram}?text=${encodeURIComponent(text)}`, "_blank");
  modal.classList.remove("open");
  renderServices();
  toast("Забронировано: " + when);
};

/* ---------- Ссылки ---------- */
$("#tgReviews").href = CONFIG.reviewsLink;
$("#ftCh").href = CONFIG.reviewsLink;
$("#ftTg").href = "https://t.me/" + CONFIG.telegram;

/* ---------- Анимации ---------- */
// заголовок по словам
const title = $("#title");
title.innerHTML = title.textContent.split(" ").map((w, i) => `<span style="animation-delay:${0.2 + i * 0.18}s">${w}</span>`).join(" ");

// волны волос
let d = "";
for (let i = 0; i < 26; i++) {
  const x = i * 48 - 20, c = (i % 2 ? 1 : -1) * (40 + (i % 5) * 14);
  d += `<path d="M${x} -20 C ${x + c} 220, ${x - c} 520, ${x + c * 0.4} 840" stroke-width="${i % 3 ? 1 : 1.6}" opacity="${0.16 + (i % 4) * 0.05}" style="animation-delay:${i * 0.07}s,${i * 0.2}s;animation-duration:3.2s,${7 + (i % 5)}s"/>`;
}
$("#strands").innerHTML = d;

// бегущая строка (дублируем для бесшовного цикла)
$("#track").innerHTML += $("#track").innerHTML;

// заставка
function startSite() {
  $("#loader").classList.add("done");
  document.body.classList.add("ready");
  setTimeout(() => $("#loader").remove(), 1200);
}
addEventListener("load", () => setTimeout(startSite, 1500));
setTimeout(() => { if ($("#loader")) startSite(); }, 4500);

// прокрутка: меню, полоса, параллакс
const nav = $("#nav"), bar = $("#progress"), strandsBox = $("#strandsBox"), heroIn = $("#heroIn");
let ticking = false;
function onScroll() {
  const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
  nav.classList.toggle("solid", y > 40);
  bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  if (y < innerHeight * 1.2) {
    strandsBox.style.transform = `translateY(${y * 0.22}px)`;
    heroIn.style.transform = `translateY(${y * 0.12}px)`;
    heroIn.style.opacity = Math.max(0, 1 - y / (innerHeight * 0.9));
  }
  ticking = false;
}
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });

// появление блоков
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll(".rv:not(.in)").forEach((el, i) => { el.style.transitionDelay = (i % 3) * 0.08 + "s"; io.observe(el); });

// счётчики
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  co.unobserve(e.target);
  const n = +e.target.dataset.count, plus = "plus" in e.target.dataset;
  let k = 0;
  const step = () => { k += Math.ceil(n / 40); if (k >= n) { e.target.textContent = n + (plus ? "+" : ""); return; } e.target.textContent = k; requestAnimationFrame(step); };
  step();
}), { threshold: 0.6 });
document.querySelectorAll("[data-count]").forEach(el => co.observe(el));

// плавная шторка при переходе по ссылкам меню
const wipe = $("#wipe");
document.addEventListener("click", e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.hasAttribute("data-book") || a.getAttribute("href") === "#") return;
  const target = document.querySelector(a.getAttribute("href"));
  if (!target) return;
  e.preventDefault();
  wipe.classList.remove("out"); wipe.classList.add("in");
  setTimeout(() => {
    target.scrollIntoView({ behavior: "instant" });
    wipe.classList.remove("in"); wipe.classList.add("out");
    setTimeout(() => wipe.classList.remove("out"), 520);
  }, 470);
});

// фото: увеличение
$("#gal").addEventListener("click", e => {
  const im = e.target.closest("img");
  if (!im) return;
  $("#lbimg").src = im.src; $("#lb").classList.add("open");
});
$("#lb").onclick = () => $("#lb").classList.remove("open");

// видео
const vid = $("#vid"), vbox = $("#vbox");
$("#play").onclick = () => { vid.controls = true; vid.play(); vbox.classList.add("playing"); };
vid.addEventListener("pause", () => { if (!vid.ended) vbox.classList.remove("playing"); });

/* ---------- Запуск ---------- */
renderHours();
renderServices();
fillSelect();
onScroll();
