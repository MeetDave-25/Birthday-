{
const $ = (s) => document.querySelector(s);
const EV = window.EVENT;
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = (area) => ({
  get(k, d) { try { return JSON.parse(window[area].getItem("adda." + k)) ?? d; } catch { return d; } },
  set(k, v) { try { window[area].setItem("adda." + k, JSON.stringify(v)); } catch {} },
});
const keep = store("localStorage"), draft = store("sessionStorage"); // personal details only last for this tab
const when = () => {
  const [y, m, d] = EV.date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

/* ---------- page content from event.js ---------- */
$("#facts").textContent = [when(), EV.time, EV.venue].filter(Boolean).join(" · ");
$("#foot").textContent = [EV.name, when(), EV.time, EV.venue, EV.contact].filter(Boolean).join(" · ");
$("#note").textContent = EV.scheduleNote;
$("#day").innerHTML = EV.schedule.map(([t, h, p]) => `<li><p class="time">${esc(t)}</p><div><h3>${esc(h)}</h3><p>${esc(p)}</p></div></li>`).join("");
$("#cards").innerHTML = EV.skills.map((s) => `<li>${drawArt(s.art)}<div><b>${esc(s.name)}</b><p>${esc(s.text)}</p><p><button type="button" data-k="teach" data-id="${s.id}" aria-label="Teach ${esc(s.name)}">I'll teach</button><button type="button" data-k="learn" data-id="${s.id}" aria-label="Learn ${esc(s.name)}">I'll learn</button></p></div></li>`).join("");
for (const k of ["teach", "learn"]) $(`#${k}Chips`).insertAdjacentHTML("beforeend", EV.skills.map((s) => `<label><input type="checkbox" id="${k}-${s.id}" data-k="${k}" data-id="${s.id}"><span>${esc(s.name)}</span></label>`).join(""));

/* ---------- rangoli board ---------- */
const board = $("#board"), g = board.getContext("2d"), R = 450;
let strokes = keep.get("rangoli", null), past = [], live = null, anim = 0;
const pen = { c: PIGMENTS[1][1], t: "petal", n: 8 };
const WIDTH = { line: .022, petal: .09, dot: .026 };
const paint = () => Rangoli.paint(g, R, R, R, strokes);
const settle = () => { cancelAnimationFrame(anim); anim = 0; };
const changed = () => { keep.set("rangoli", strokes); drawPass(); $("#undo").disabled = !past.length; };
const swap = (next) => { settle(); past.push(strokes); strokes = next; };

function reveal() { // sprinkle the pattern on, piece by piece
  settle();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return paint();
  Rangoli.paint(g, R, R, R, []);
  const todo = strokes.flatMap((s) => s.p.map((_, i) => [s, i])); let k = 0;
  const step = Math.max(1, Math.ceil(todo.length / 80));
  const tick = () => {
    g.save(); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.translate(R, R);
    for (let j = 0; j < step && k < todo.length; j++, k++) Rangoli.piece(g, R, ...todo[k]);
    g.restore();
    anim = k < todo.length ? requestAnimationFrame(tick) : 0;
  };
  tick();
}
const spot = (e) => { const b = board.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 2 - 1, (e.clientY - b.top) / b.height * 2 - 1].map((v) => +v.toFixed(4)); };
function add(p) {
  live.p.push(p);
  g.save(); g.beginPath(); g.arc(R, R, R, 0, 7); g.clip(); g.translate(R, R);
  Rangoli.piece(g, R, live, live.p.length - 1); g.restore();
}
board.addEventListener("pointerdown", (e) => {
  if (e.button || live) return;
  const mid = anim; settle(); if (mid) paint();
  board.setPointerCapture(e.pointerId);
  live = { ...pen, w: WIDTH[pen.t], p: [], id: e.pointerId };
  add(spot(e));
});
board.addEventListener("pointermove", (e) => {
  if (!live || live.id !== e.pointerId) return;
  const p = spot(e), q = live.p.at(-1);
  if (Math.hypot(p[0] - q[0], p[1] - q[1]) > (live.t === "line" ? .012 : live.w * 1.7)) add(p);
});
const lift = (e) => {
  if (!live || live.id !== e.pointerId) return;
  const { id, ...s } = live; live = null;
  past.push(strokes); strokes = [...strokes, s]; changed();
};
board.addEventListener("pointerup", lift); board.addEventListener("pointercancel", lift);

$("#bowls").innerHTML = PIGMENTS.map(([n, c]) => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="${n}" title="${n}"></button>`).join("");
const press = () => {
  for (const b of $("#bowls").children) b.setAttribute("aria-pressed", b.dataset.c === pen.c);
  for (const b of $("#stamps").children) b.setAttribute("aria-pressed", b.dataset.t === pen.t);
};
$("#bowls").addEventListener("click", (e) => { const c = e.target.dataset.c; if (c) { pen.c = c; press(); } });
$("#stamps").addEventListener("click", (e) => { const t = e.target.dataset.t; if (t) { pen.t = t; press(); } });
$("#undo").addEventListener("click", () => { if (past.length) { settle(); strokes = past.pop(); paint(); changed(); } });
$("#clear").addEventListener("click", () => { swap([]); paint(); changed(); });
$("#fresh").addEventListener("click", () => { swap(Rangoli.make()); pen.n = strokes[0].n; reveal(); changed(); });

/* ---------- skills: the cards and the form stay in step ---------- */
const picks = { teach: [], learn: [], ...keep.get("skills", {}) };
let role = keep.get("role", "learn");
const doing = (k) => role === k || role === "both";
const chosen = (k) => EV.skills.filter((s) => picks[k].includes(s.id));
function showPicks() {
  for (const k of ["teach", "learn"]) {
    $(`#${k}Part`).hidden = !doing(k);
    for (const s of EV.skills) {
      const on = doing(k) && picks[k].includes(s.id);
      $(`#${k}-${s.id}`).checked = on;
      $(`#cards [data-k=${k}][data-id="${s.id}"]`).setAttribute("aria-pressed", on);
    }
  }
  $(`#role-${role}`).checked = true;
  keep.set("skills", picks); keep.set("role", role); drawPass();
}
function toggle(k, id, on) {
  if (!doing(k)) role = picks[role].length ? "both" : k; // picking from the cards also sets the role
  const other = k === "teach" ? "learn" : "teach";
  picks[k] = picks[k].filter((x) => x !== id);
  if (on) { picks[k].push(id); picks[other] = picks[other].filter((x) => x !== id); } // nobody teaches and learns the same skill
  showPicks();
}
$("#cards").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) toggle(b.dataset.k, b.dataset.id, b.getAttribute("aria-pressed") !== "true"); });
for (const k of ["teach", "learn"]) $(`#${k}Chips`).addEventListener("change", (e) => toggle(k, e.target.dataset.id, e.target.checked));
document.querySelector(".roles").addEventListener("change", (e) => { role = e.target.value; showPicks(); });
for (const a of document.querySelectorAll("[data-role]")) a.addEventListener("click", () => { role = a.dataset.role; showPicks(); });

/* ---------- badge ---------- */
function drawPass() {
  const c = $("#pass"), x = c.getContext("2d"), W = c.width, H = c.height;
  const text = (t, px, y, size, color, font = "Modak", align = "center", max = W - 120) => {
    x.fillStyle = color; x.textAlign = align;
    do { x.font = `${font === "Modak" ? 400 : 700} ${size}px ${font === "Modak" ? "Modak" : '"Baloo 2"'}, sans-serif`; } while (x.measureText(t).width > max && --size > 16);
    x.fillText(t, px, y);
  };
  x.clearRect(0, 0, W, H);
  x.fillStyle = P.sun; x.beginPath(); x.roundRect(0, 0, W, H, 44); x.fill();
  x.save(); x.clip();
  for (let i = 0; i < 9; i++) { x.fillStyle = [P.rani, "#fff", P.ink][i % 3]; x.beginPath(); x.moveTo(i * 100, 0); x.lineTo(i * 100 + 100, 0); x.lineTo(i * 100 + 100, 38); x.lineTo(i * 100 + 50, 78); x.lineTo(i * 100, 38); x.fill(); x.fillStyle = P.sun; x.beginPath(); x.arc(i * 100 + 50, 34, 11, 0, 7); x.fill(); }
  text(EV.name, W / 2, 182, 120, P.rani);
  x.fillStyle = "#fff"; x.beginPath(); x.arc(W / 2, 508, 302, 0, 7); x.fill();
  Rangoli.paint(x, W / 2, 508, 288, strokes);
  x.fillStyle = P.rani; x.fillRect(0, 850, W, H);
  text($("#name").value.trim() || "Your name here", W / 2, 955, 84, "#fff");
  text({ teach: "Teacher", learn: "Learner", both: "Teacher and learner" }[role], W / 2, 1018, 44, P.sun, "b");
  let y = 1090;
  for (const [k, label] of [["teach", "Teaches"], ["learn", "Learns"]]) if (doing(k)) {
    const list = [...chosen(k).map((s) => s.name.split(",")[0]), $(`#${k}Other`).value.trim()].filter(Boolean);
    const lines = []; x.font = '700 34px "Baloo 2", sans-serif';
    for (const item of list.length ? list : ["Still choosing"]) { const l = lines.at(-1); if (l && x.measureText(`${l}, ${item}`).width < W - 330) lines[lines.length - 1] = `${l}, ${item}`; else lines.push(item); }
    if (lines.length > 2) { lines.length = 2; lines[1] += "…"; }
    text(label, 80, y, 34, P.sun, "b", "left");
    for (const l of lines) { text(l, 250, y, 34, "#fff", "b", "left", W - 320); y += 42; }
    y += 6;
  }
  text([when(), EV.time].join(" · "), W / 2, 1284, 30, "#fff", "b");
  x.restore();
  x.globalCompositeOperation = "destination-out"; // ticket notches and perforation
  for (const e of [0, W]) { x.beginPath(); x.arc(e, 850, 30, 0, 7); x.fill(); }
  for (let i = 60; i < W - 40; i += 30) { x.beginPath(); x.arc(i, 850, 5, 0, 7); x.fill(); }
  x.globalCompositeOperation = "source-over";
}
if (EV.preview) $("#download").hidden = true, $("#download").style.display = "none";
$("#download").addEventListener("click", () => $("#pass").toBlob((b) => {
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(b), download: "art-adda-badge.png" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}));

/* ---------- registration ---------- */
const form = $("#form"), status = $("#status"), fields = ["name", "phone", "group", "teachOther", "plan", "seats", "needs", "learnOther", "notes"];
const val = (f) => $("#" + f).value.trim();
const saved = draft.get("form", {});
for (const f of fields) if (saved[f]) $("#" + f).value = saved[f];
form.addEventListener("input", (e) => { e.target.setCustomValidity?.(""); draft.set("form", Object.fromEntries(fields.map((f) => [f, $("#" + f).value]))); drawPass(); });
const complain = (f, msg) => { const el = $("#" + f); el.setCustomValidity(msg); el.reportValidity(); };

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!val("name")) return complain("name", "Please enter your name.");
  if (val("phone").replace(/\D/g, "").length < 10) return complain("phone", "Please enter a full number with at least 10 digits.");
  if (!val("group")) return complain("group", "Please enter your class or course.");
  for (const k of ["teach", "learn"]) if (doing(k) && !chosen(k).length && !val(k + "Other")) {
    status.textContent = k === "teach" ? "Choose at least one skill you can teach, or write your own." : "Choose at least one skill you want to learn, or write your own.";
    $(`#${k}-${EV.skills[0].id}`).focus(); return;
  }
  if (!EV.save.url) { status.textContent = "This is a preview, so nothing was sent. Your badge is ready to look at."; return; }
  const btn = $("#send"); btn.disabled = true; status.textContent = "Registering you…";
  const T = doing("teach"), L = doing("learn");
  let ok = false;
  try {
    const res = await fetch(`${EV.save.url}/rest/v1/adda_registrations`, {
      method: "POST",
      headers: { apikey: EV.save.anonKey, Authorization: `Bearer ${EV.save.anonKey}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        name: val("name"), phone: val("phone"), class_name: val("group"), role,
        teach: T ? chosen("teach").map((s) => s.id) : [], teach_other: (T && val("teachOther")) || null,
        plan: (T && val("plan")) || null, seats: T ? +val("seats") : null, needs: (T && val("needs")) || null,
        learn: L ? chosen("learn").map((s) => s.id) : [], learn_other: (L && val("learnOther")) || null,
        notes: val("notes") || null,
      }),
    });
    ok = res.ok;
  } catch {}
  if (!ok) { btn.disabled = false; status.textContent = "That didn't save. Your answers are still here, so please try again in a minute."; return; }
  btn.textContent = "Registered"; draft.set("form", {});
  status.textContent = `You're in, ${val("name")}. Download your badge and show it when you arrive.`;
});

/* ---------- start ---------- */
if (!Array.isArray(strokes)) strokes = Rangoli.make(true);
pen.n = strokes[0]?.n || 8;
$("#undo").disabled = true;
press(); showPicks(); reveal();
Promise.all([document.fonts.load("40px Modak"), document.fonts.load('700 30px "Baloo 2"')]).then(drawPass, () => {});
}
