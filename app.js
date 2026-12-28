"use strict";
const $ = s => document.querySelector(s), root = document.documentElement;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PAGES = { HUD: ["On screen", "Info while you play"], VISUALS: ["Visuals", "How the game looks"], GAMEPLAY: ["Gameplay", "Small helpers"], CHAT: ["Chat", "Chat and player list"], PERFORMANCE: ["Performance", "Make the game run faster"] };
const THEMES = { ember: "dusk", midnight: "night", ocean: "dawn", forest: "dawn", donut: "dusk", coal: "night" };
const title = s => s[0].toUpperCase() + s.slice(1);
const nameOf = Object.fromEntries(MODULES.map(m => [m[1], m[2]]));

// ---- What's switched on
const small = innerWidth < 720;
const on = new Set(small ? ["fps", "clock", "cps"] : ["fps", "clock", "coordinates", "keystrokes", "cps", "session"]);
let active = "", before = null;
function flip(id) { on.has(id) ? on.delete(id) : on.add(id); active = ""; changed(); }
function use(profile) { before = [new Set(on), active]; on.clear(); profile[2].forEach(i => on.add(i)); active = profile[0]; changed(); }
function undo() { if (!before) return; on.clear(); before[0].forEach(i => on.add(i)); active = before[1]; before = null; changed(); }

// ---- The boxes on the top screen. Real numbers where a web page has them, examples where it doesn't.
const started = performance.now(), frames = [], clicks = [[], []], held = new Set(), mouse = { x: innerWidth / 2, y: innerHeight / 2 };
const two = n => String(n).padStart(2, "0");
const hms = s => (s >= 3600 ? Math.floor(s / 3600) + ":" + two(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ":" + two(Math.floor(s % 60));
const turn = () => Math.round((mouse.x / innerWidth - .5) * 180);
const LIVE = {
  fps: () => Math.round(1000 / average(frames)) || 60,
  frame_time: () => average(frames).toFixed(1) + " ms",
  lows: () => Math.round(1000 / Math.max(...frames.slice(-100), 1)),
  clock: () => { const d = new Date(); return two(d.getHours()) + ":" + two(d.getMinutes()); },
  date: () => new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }),
  session: () => hms((performance.now() - started) / 1000),
  cps: () => clicks.map(c => c.filter(t => performance.now() - t < 1000).length).join(" | "),
  angle: () => turn().toFixed(1) + " / " + ((mouse.y / innerHeight - .5) * 90).toFixed(1),
  direction: () => turn() < -45 ? "West (-X)" : turn() > 45 ? "East (+X)" : "North (-Z)",
  coordinates: () => Math.round(mouse.x / 8) + ", 64, " + Math.round(mouse.y / 8),
  server: () => location.hostname || "your computer"
};
const LABEL = { coordinates: "XYZ" };
const average = a => a.length ? a.slice(-60).reduce((x, y) => x + y, 0) / Math.min(60, a.length) : 16.7;
const boxes = new Map(), hud = $("#hud");
function makeBox(m) {
  const id = m[1], box = el("div", { className: "box" });
  if (id === "keystrokes") {
    box.classList.add("keys");
    for (const [k, col] of [["W", "3/5"], ["A", "1/3"], ["S", "3/5"], ["D", "5/7"], ["LMB", "1/4"], ["RMB", "4/7"]]) { const s = el("span", { textContent: k }); s.dataset.k = k; s.style.gridColumn = col; box.append(s); }
  } else if (id === "graph") { box.classList.add("graph"); for (let i = 0; i < 40; i++) box.append(el("i")); }
  else if (id === "compass") box.classList.add("ribbon");
  else { const examples = { armour: ["Armour", "92%"], effects: ["Speed 2", "1:24"], stopwatch: ["Timer", "0:00.0"], inventory: ["Bag", "14 / 36"] }[id]; const label = LABEL[id] ?? examples?.[0] ?? m[5]; if (label) box.append(el("b", { textContent: label })); box.append(el("span", { textContent: examples?.[1] ?? m[6] })); }
  box.addEventListener("pointerdown", e => {
    e.preventDefault(); const r = box.getBoundingClientRect(), h = hud.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; box.setPointerCapture(e.pointerId);
    const go = e => place(box, Math.min(h.width - r.width, Math.max(0, e.clientX - h.left - dx)), Math.min(h.height - r.height, Math.max(0, e.clientY - h.top - dy)));
    const drag = e => { box.moved = true; go(e); };
    box.addEventListener("pointermove", drag); box.addEventListener("lostpointercapture", () => box.removeEventListener("pointermove", drag), { once: true });
  });
  return box;
}
const place = (b, x, y) => { b.style.translate = x + "px " + y + "px"; };
function arrange() {
  // Down the right side, starting a new column before the words begin.
  const w = hud.clientWidth, h = hud.clientHeight, room = small ? h * .42 : h - 90; let x = w - 16, y = 78, col = 0;
  for (const b of boxes.values()) {
    if (b.moved) continue;
    if (y + b.offsetHeight > room && col) { x -= col + 8; y = 78; col = 0; }
    b.style.visibility = x - b.offsetWidth < (small ? 8 : w * .3) ? "hidden" : "";
    place(b, x - b.offsetWidth, y); y += b.offsetHeight + 7; col = Math.max(col, b.offsetWidth);
  }
}
function changed() {
  for (const m of MODULES) if (m[0] === "HUD") {
    const has = boxes.has(m[1]);
    if (on.has(m[1]) && !has) { const b = makeBox(m); boxes.set(m[1], b); hud.append(b); } else if (!on.has(m[1]) && has) { boxes.get(m[1]).remove(); boxes.delete(m[1]); }
  }
  tickHud(); arrange();
  $(".warm").classList.toggle("on", on.has("warm")); $(".low").classList.toggle("on", on.has("low_health")); $(".cross").classList.toggle("on", on.has("crosshair"));
  if (menu.open) draw();
  drawPicks();
}
function tickHud() {
  for (const [id, b] of boxes) {
    if (LIVE[id]) { const s = b.lastChild, t = String(LIVE[id]()); if (s.textContent !== t) s.textContent = t; }
    if (id === "graph") [...b.children].forEach((bar, i) => { const ms = frames[frames.length - 40 + i] ?? 16; bar.style.height = Math.min(100, ms * 2.4) + "%"; bar.style.background = ms < 17.5 ? "#a4e6b4" : ms < 34 ? "#ffb35c" : "#f0605a"; });
    if (id === "compass") { const p = ["NW", "N", "NE", "E", "SE"], at = Math.round(turn() / 45); b.textContent = [-1, 0, 1].map(i => p[Math.min(4, Math.max(0, at + 1 + i))]).join("  ·  "); }
  }
}
setInterval(() => { tickHud(); }, 250);
const light = (k, down) => { const s = boxes.get("keystrokes")?.querySelector(`[data-k="${k}"]`); s?.classList.toggle("down", down); };
addEventListener("pointerdown", e => { if (e.button === 0 || e.button === 2) { const i = e.button ? 1 : 0; clicks[i].push(performance.now()); if (clicks[i].length > 60) clicks[i].shift(); light(i ? "RMB" : "LMB", true); tickHud(); } });
addEventListener("pointerup", () => { light("LMB", false); light("RMB", false); });
addEventListener("resize", arrange);

// ---- Keys
const menu = $("#menu"), typing = () => /INPUT/.test(document.activeElement?.tagName) && document.activeElement.type === "search";
addEventListener("keydown", e => {
  if (e.code === "ShiftRight" && !e.repeat) { $("h1 kbd").classList.add("down"); toggleMenu(); }
  if (typing() || e.metaKey || e.ctrlKey) return;
  const k = e.key.toUpperCase(); if ("WASD".includes(k)) light(k, true);
  if (k === "C" && !menu.open) root.style.setProperty("--zoom", 1.9);
});
addEventListener("keyup", e => { if (e.code === "ShiftRight") $("h1 kbd").classList.remove("down"); const k = e.key.toUpperCase(); if ("WASD".includes(k)) light(k, false); if (k === "C") root.style.setProperty("--zoom", 1); });
addEventListener("blur", () => { root.style.setProperty("--zoom", 1); "WASD".split("").forEach(k => light(k, false)); });

// ---- The menu
let page = "ALL", settings = { corners: 100, clear: 0, across: 3 };
function toggleMenu(to) {
  if (menu.open) return menu.close();
  if (to) page = to;
  scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); // so you can see what changes
  $("#search").value = ""; draw(); menu.showModal(); $("#side [aria-current=true]")?.focus();
}
document.querySelectorAll("[data-open]").forEach(b => b.onclick = () => toggleMenu());
$("#shut").onclick = () => menu.close();
menu.addEventListener("click", e => { if (e.target === menu) menu.close(); });
$("#move").onclick = () => { menu.close(); hud.classList.add("moving"); setTimeout(() => hud.classList.remove("moving"), 4000); };
$("#search").oninput = () => draw();
function card(name, about, lit, click, toggle = true) {
  const b = el("button", { className: "card" + (lit ? " on" : ""), onclick: click }, el("b", { textContent: name }), el("span", { textContent: about }));
  b.dataset.key = name; b.setAttribute("aria-pressed", lit); if (toggle) b.append(el("i", { className: "tog" })); return b;
}
function choice(name, options, picked, pick) {
  return el("div", { className: "set" }, el("span", { textContent: name }), el("div", { className: "opts" }, ...options.map(o => { const b = el("button", { textContent: title(String(o)), onclick: () => { pick(o); draw(); } }); b.dataset.key = name + o; b.setAttribute("aria-pressed", o === picked); return b; })));
}
function slider(name, key, max, step) {
  const i = el("input", { type: "range", min: 0, max, step, value: settings[key], oninput: () => { settings[key] = +i.value; style(); } }); i.setAttribute("aria-label", name);
  return el("div", { className: "set" }, el("span", { textContent: name }), i);
}
function style() { root.style.setProperty("--round", settings.corners / 100); root.style.setProperty("--solid", 100 - settings.clear + "%"); $("#cards").style.setProperty("--across", settings.across); }
function draw() {
  const focus = document.activeElement?.dataset?.key, wanted = $("#search").value.trim().toLowerCase(), scroll = $("#cards").scrollTop, side = [];
  const tab = (id, name, count, gap) => { const b = el("button", { className: gap ? "gap" : "", onclick: () => { page = id; $("#search").value = ""; draw(); $("#cards").scrollTop = 0; } }, name); if (count != null) b.append(el("small", { textContent: count })); b.dataset.key = "tab" + id; b.setAttribute("aria-current", !wanted && page === id); side.push(b); };
  tab("ALL", "Everything", on.size); for (const p in PAGES) tab(p, PAGES[p][0], MODULES.filter(m => m[0] === p && on.has(m[1])).length); tab("PROFILES", "Profiles", null, true); tab("SETTINGS", "Settings");
  $("#side").replaceChildren(...side);
  let head, about, cards;
  if (wanted || page === "ALL" || PAGES[page]) {
    const list = MODULES.filter(m => wanted ? (m[2] + " " + m[3]).toLowerCase().includes(wanted) : page === "ALL" || m[0] === page);
    head = wanted ? "Search" : page === "ALL" ? "Everything" : PAGES[page][0]; about = wanted ? list.length + " found" : page === "ALL" ? "Click a card to switch it on or off" : PAGES[page][1];
    cards = list.map(m => card(m[2], m[3], on.has(m[1]), () => flip(m[1]))); if (!cards.length) cards = [el("p", { className: "none", textContent: "Nothing called that. Try a shorter word, like \"fire\"." })];
  } else if (page === "PROFILES") {
    head = "Profiles"; about = "Switch everything at once"; cards = PROFILES.map(p => card(p[0], p[1], active === p[0], () => use(p), false)); if (before) cards.push(card("Undo", "Go back to how it was", false, undo, false));
  } else {
    head = "Settings"; about = "Themes, colours and keys";
    cards = [choice("Theme", Object.keys(THEMES), root.dataset.theme, wear), slider("Round corners", "corners", 150, 10), slider("See-through menu", "clear", 60, 5), choice("Cards in a row", [3, 2], settings.across, n => { settings.across = n; style(); }), choice("Menu key", ["Right Shift"], "Right Shift", () => {})];
  }
  $("#title").textContent = head; $("#about").textContent = about; $("#cards").replaceChildren(...cards); $("#cards").scrollTop = scroll;
  if (focus) [...menu.querySelectorAll("[data-key]")].find(e => e.dataset.key === focus)?.focus({ preventScroll: true });
}

// ---- Themes
function wear(theme) {
  root.dataset.theme = theme; root.dataset.sky = THEMES[theme]; try { localStorage.theme = theme; } catch {}
  document.querySelectorAll(".swatch").forEach(s => s.setAttribute("aria-pressed", s.dataset.name === theme));
  $("meta[name=theme-color]").content = getComputedStyle(root).getPropertyValue("--plum").trim(); emberColour = null;
}
for (const t in THEMES) {
  const mini = el("span", { className: "mini" }, el("aside", {}, ...Array.from({ length: 6 }, () => el("i"))), el("div", {}, ...Array.from({ length: 9 }, () => el("i")))); mini.dataset.theme = t; mini.setAttribute("aria-hidden", true);
  const b = el("button", { className: "swatch", onclick: () => wear(t) }, mini, el("b", { textContent: title(t) })); b.dataset.name = t; $("#swatches").append(b);
}

// ---- Embers
let emberColour = null; const canvas = $("#embers"), ink = canvas.getContext("2d"), sparks = Array.from({ length: small ? 26 : 60 }, () => ({ x: Math.random(), y: Math.random(), s: 1 + Math.random() * 2.4, v: .02 + Math.random() * .05, p: Math.random() * 6 }));
let last = performance.now(), seen = true; new IntersectionObserver(e => seen = e[0].isIntersecting).observe($(".game"));
function frame(now) {
  const ms = now - last; last = now; if (ms < 500) { frames.push(ms); if (frames.length > 200) frames.shift(); }
  if (seen && !calm) {
    const d = Math.min(2, devicePixelRatio), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    ink.setTransform(d, 0, 0, d, 0, 0); ink.clearRect(0, 0, w, h); emberColour ??= getComputedStyle(root).getPropertyValue("--glow"); ink.fillStyle = emberColour;
    const amount = on.has("insane_fps") ? 0 : on.has("particles") ? sparks.length * .3 : sparks.length;
    for (let i = 0; i < amount; i++) { const s = sparks[i], t = Math.min(ms, 60) / 1000; s.y -= s.v * t; s.p += t; if (s.y < -.03) { s.y = 1.03; s.x = Math.random(); } ink.globalAlpha = Math.min(1, s.y * 1.6) * (.45 + .4 * Math.sin(s.p * 3)); const x = (s.x + Math.sin(s.p) * .012) * w; ink.fillRect(x, s.y * h, s.s, s.s); }
    ink.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; if (!calm && seen && e.pointerType === "mouse") { root.style.setProperty("--mx", (.5 - e.clientX / innerWidth) * 22 + "px"); root.style.setProperty("--my", (.5 - e.clientY / innerHeight) * 14 + "px"); } }, { passive: true });
addEventListener("scroll", () => $(".bar").classList.toggle("on", scrollY > 40), { passive: true });

// ---- Trailers: one at a time, and the button at the top starts the first
const films = [...document.querySelectorAll("video")];
films.forEach(f => f.addEventListener("play", () => films.forEach(o => o !== f && o.pause())));
$("#watch").addEventListener("click", e => {
  e.preventDefault(); const f = films[0], r = f.getBoundingClientRect();
  scrollTo({ top: scrollY + r.top - Math.max(80, (innerHeight + 64 - r.height) / 2), behavior: calm ? "auto" : "smooth" });
  f.focus({ preventScroll: true }); f.play().catch(() => {});
});

// ---- The lists further down
function drawAll() {
  const wanted = $("#find").value.trim().toLowerCase();
  const groups = Object.entries(PAGES).map(([p, [name, about]]) => [name, about, MODULES.filter(m => m[0] === p && (m[2] + " " + m[3] + " " + name).toLowerCase().includes(wanted))]).filter(g => g[2].length);
  $("#all").replaceChildren(...(groups.length ? groups.map(([name, about, list]) => el("div", { className: "group" }, el("h3", {}, name, el("small", { textContent: about })), el("ul", {}, ...list.map(m => el("li", {}, el("b", { textContent: m[2] }), el("span", { textContent: m[3] })))))) : [el("p", { textContent: "Nothing called that yet. It could be a good idea for a new one." })]));
}
$("#find").oninput = drawAll; drawAll();
let looking = 0;
function drawPicks() {
  const p = PROFILES[looking], has = Object.entries(PAGES).map(([id, [name]]) => [name, MODULES.filter(m => m[0] === id && p[2].includes(m[1]))]).filter(g => g[1].length); let i = 0;
  if (drawPicks.shown !== looking) {
    $("#picks").replaceChildren(...PROFILES.map((q, n) => { const b = el("button", { className: "pick", onclick: () => { looking = n; drawPicks(); $("#picks").children[n].focus(); } }, el("b", { textContent: q[0] }), el("span", { textContent: q[1] })); b.setAttribute("aria-pressed", n === looking); return b; }));
    $("#pickout").replaceChildren(...has.flatMap(([name, list]) => [el("h3", { textContent: name }), el("div", { className: "chips" }, ...list.map(m => { const s = el("span", { textContent: m[2] }); s.style.setProperty("--i", i++); return s; }))]), el("button", { className: "btn", textContent: "Try " + p[0] + " on the screen above", onclick: () => { use(PROFILES[looking]); scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); } }));
    drawPicks.shown = looking;
  }
}
const SHOTS = [["home", "Home", "Pick any Minecraft version and press play. Speed mods like Sodium are one click away."], ["mods", "Mods", "Thousands of mods, resource packs and shaders from Modrinth. If a mod needs another one, that's added too."], ["servers", "Servers", "See who's online right now on the servers you play on."], ["folders", "Folders", "Every folder in one place, so you never have to dig for your mods or worlds again."]];
function shot(n) { const [id, name, text] = SHOTS[n]; $("#page").src = "app-" + id + ".webp"; $("#page").alt = "The " + name + " page of the Emberloft launcher"; $("#pagetext").textContent = text; [...$("#tabs").children].forEach((t, i) => { t.setAttribute("aria-selected", i === n); t.tabIndex = i === n ? 0 : -1; }); }
SHOTS.forEach(([, name], n) => { const b = el("button", { textContent: name, onclick: () => shot(n), onkeydown: e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const to = (n + d + SHOTS.length) % SHOTS.length; shot(to); $("#tabs").children[to].focus(); } } }); b.setAttribute("role", "tab"); $("#tabs").append(b); }); shot(0);
for (const v of "26.4.1 26.4 26.3 26.2 26.1.2 26.1.1 26.1 1.21.11 1.21.10 1.21.9 1.21.8 1.21.7 1.21.6 1.21.5 1.21.4 1.21.3 1.21.2 1.21.1 1.21 1.20.6 1.20.5 1.20.4 1.20.3 1.20.2 1.20.1 1.20".split(" ")) { const yes = ["26.4.1", "1.21.11", "1.21.1", "1.20.1"].includes(v), s = el("span", { textContent: v, className: yes ? "on" : "" }); if (yes) s.title = "Tested in the game"; $("#versions").append(s); }

let kept = "ember"; try { kept = localStorage.theme in THEMES ? localStorage.theme : "ember"; } catch {}
wear(kept); style(); changed(); document.fonts?.ready.then(arrange);
