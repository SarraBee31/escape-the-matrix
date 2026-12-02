import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
const $ = id => document.getElementById(id);

const CATS = {
  s: ["Startups, grants & VC", "#ffb3d1"], j: ["Jobs & career", "#c9b3ff"], a: ["AI & vibe coding", "#a8e6ff"],
  m: ["Money & investing", "#b9f2d0"], c: ["Content & personal brand", "#ffd9a8"], x: ["Mindset & goals", "#f7c6ff"],
  l: ["Life, Paris & fun", "#ffe9a8"], p: ["Privacy & safety", "#d6dcff"], q: ["Unsorted", "#e6d6e0"]
};
const SIZES = { s: "tiny", m: "medium", l: "big" };
const BUCKETS = { d: "Action board", n: "To learn", k: "Keep", z: "Let go", q: "Inbox" };
const CACHE = "etm-cache-v3", ROUTE = "etm-route", LIBF = "etm-libfilter";
let rows = [], goals = [];
try { rows = JSON.parse(localStorage.getItem(CACHE) || "[]"); } catch (e) { rows = []; }
let fcat = "", q = "", libf = "nk", signedIn = false, proofFor = null;
try { libf = localStorage.getItem(LIBF) || "all"; } catch (e) {}
if (libf === "nk") libf = "all";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const cache = () => store(CACHE, JSON.stringify(rows));
const byId = id => rows.find(r => r.id === id);
const route = () => (location.hash.replace(/^#\/?/, "") || "board").split("/");

// sky stars
{ let s = 7, h = ""; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) h += `<use href="#st" transform="translate(${(rnd() * 1200) | 0} ${(rnd() * 800) | 0}) scale(${(.4 + rnd() * 1.1).toFixed(2)})"/>`;
  $("stars").innerHTML = h; }

// ---------- auth ----------
async function boot() {
  if (!location.hash) { let r = ""; try { r = localStorage.getItem(ROUTE) || ""; } catch (e) {} if (r) history.replaceState(null, "", "#" + r); }
  const { data: { session } } = await sb.auth.getSession();
  show(!!session);
  sb.auth.onAuthStateChange((ev, s) => { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT" || ev === "INITIAL_SESSION") show(!!s); });
}
function show(on) {
  if (on === signedIn && on) return;
  signedIn = on;
  $("login").hidden = on; $("app").hidden = !on; $("stats").hidden = !on;
  if (on) { render(); load(); if (pre) { const p = pre; pre = null; addReel(p); } }
}
$("pwF").addEventListener("submit", async e => {
  e.preventDefault();
  const email = $("email").value.trim(), password = $("pw").value;
  if (!password) { $("loginMsg").textContent = "Type your password, or use the email link below."; return; }
  $("loginMsg").textContent = "Signing in…";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  $("loginMsg").textContent = error ? (error.message.includes("Invalid") ? "That email and password don't match. No password yet? Use the link below." : error.message) : "";
});
$("linkBtn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  if (!email) { $("loginMsg").textContent = "Type your email first."; $("email").focus(); return; }
  $("loginMsg").textContent = "Sending…";
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
  $("loginMsg").textContent = error ? "Couldn't send it: " + error.message : "Check your inbox and tap the link. Then set a password under Account so the home-screen app can sign in.";
});

// ---------- data ----------
async function load() {
  $("sync").textContent = "Syncing…";
  const { data, error } = await sb.from("reels").select("*").order("created_at", { ascending: false }).order("id").limit(5000);
  if (error) { $("sync").textContent = "Offline, showing your last copy"; return; }
  rows = data; cache();
  const g = await sb.from("goals").select("*").order("level").order("id");
  if (!g.error) goals = g.data;
  render();
  $("sync").textContent = "Synced " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
async function patch(id, o) {
  const r = byId(id); if (!r) return false;
  const before = { ...r }; Object.assign(r, o); cache(); render();
  const { error } = await sb.from("reels").update(o).eq("id", id);
  if (error) { Object.assign(r, before); cache(); render(); $("sync").textContent = "Couldn't save that, try again"; return false; }
  return true;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && signedIn) load(); });

async function addReel(link) {
  $("addMsg").textContent = "Adding…";
  const { data, error } = await sb.rpc("add_reel", { link });
  if (error) { $("addMsg").textContent = error.message.includes("Instagram") ? "That doesn't look like a reel or post link." : "Couldn't add it: " + error.message; return; }
  $("addI").value = "";
  $("addMsg").textContent = data.already_there ? "Already on your board ✨" : "Added to your Inbox! Tonight's sort will summarise and file it ✨";
  await load();
  location.hash = data.already_there ? "#/reel/" + data.id : "#/inbox";
}
$("addF").addEventListener("submit", e => { e.preventDefault(); const l = $("addI").value.trim(); if (l) addReel(l); });

// ---------- proof ----------
function askProof(id) {
  const r = byId(id); if (!r) return;
  proofFor = id;
  $("proofFor").textContent = r.action ? `${r.action} (${r.title})` : r.title;
  $("proofImg").value = ""; $("proofNote").value = r.proof_note || ""; $("proofPrev").hidden = true; $("proofMsg").textContent = "";
  $("proofLbl").textContent = "Add a screenshot or photo of what you did";
  $("proofD").showModal();
}
$("proofImg").addEventListener("change", () => {
  const f = $("proofImg").files[0]; if (!f) return;
  $("proofPrev").src = URL.createObjectURL(f); $("proofPrev").hidden = false; $("proofLbl").textContent = "Change photo";
});
$("proofCancel").addEventListener("click", () => $("proofD").close());
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || file), "image/jpeg", .82));
  } catch (e) { return file; }
}
$("proofF").addEventListener("submit", async e => {
  e.preventDefault();
  const f = $("proofImg").files[0], id = proofFor;
  if (!f) { $("proofMsg").textContent = "Add a screenshot first, that's the deal 💅"; return; }
  $("proofOk").disabled = true; $("proofMsg").textContent = "Uploading…";
  const blob = await shrink(f);
  const path = `${id}/${Date.now()}.jpg`;
  const { error } = await sb.storage.from("proofs").upload(path, blob, { contentType: "image/jpeg", upsert: false });
  $("proofOk").disabled = false;
  if (error) { $("proofMsg").textContent = "Upload failed: " + error.message; return; }
  const ok = await patch(id, { bucket: "d", status: "done", sorted: true, proof_path: path, proof_note: $("proofNote").value.trim() || null });
  if (ok) { $("proofD").close(); burst(innerWidth / 2, innerHeight / 3); const r = byId(id); $("sync").textContent = `+${pts(r)} points ✨`; }
});
const urlCache = {};
async function proofUrl(path) {
  if (urlCache[path]) return urlCache[path];
  const { data } = await sb.storage.from("proofs").createSignedUrl(path, 3600);
  return (urlCache[path] = data?.signedUrl);
}

// ---------- view helpers ----------
const tilt = id => ((id * 37) % 7 - 3) * .7 + "deg";
const star = '<svg viewBox="-12 -12 24 24"><use href="#st" fill="#fff"/></svg>';
const lines = s => String(s || "").split(/\n+/).map(x => x.trim()).filter(Boolean);
function summaryHtml(s) {
  let h = "", inList = false;
  for (const l of lines(s)) {
    const m = l.match(/^[-•*]\s*(.*)$/) || l.match(/^\d+[.)]\s*(.*)$/);
    if (m) { if (!inList) { h += "<ul>"; inList = true; } h += `<li>${esc(m[1])}</li>`; }
    else { if (inList) { h += "</ul>"; inList = false; } h += `<p>${esc(l)}</p>`; }
  }
  return h + (inList ? "</ul>" : "");
}
const when = t => new Date(t).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const bySlot = (a, b) => (a.scheduled_at || "9").localeCompare(b.scheduled_at || "9");
const teaser = s => { const l = lines(s).map(x => x.replace(/^[-•*]\s*|^\d+[.)]\s*/, "")); return l.slice(0, 2).join(" · "); };

function buttons(r, mode) {
  let b = "";
  const st = r.bucket === "d" ? (r.status || "todo") : null;
  const lane = st === "doing" ? "week" : (r.horizon || "later");
  if (st && st !== "done" && route()[0] === "plan") {
    const i = HZ.findIndex(x => x[0] === lane);
    if (i > 0) b += `<button data-hz="${HZ[i - 1][0]}" data-id="${r.id}">↑ ${HZ[i - 1][1]}</button>`;
    if (i < HZ.length - 1 && st !== "doing") b += `<button data-hz="${HZ[i + 1][0]}" data-id="${r.id}">↓</button>`;
    b += `<button data-a="z" data-id="${r.id}">Let go</button><a class="ghost" href="${esc(r.url)}" target="_blank" rel="noopener">Watch ↗</a>`;
    return b;
  }
  if (st === "todo") b += `<button data-a="doing" data-id="${r.id}">Start</button><button data-a="done" data-id="${r.id}">Done</button>`;
  if (st === "doing") b += `<button data-a="done" data-id="${r.id}">Done</button><button data-a="todo" data-id="${r.id}">Back</button>`;
  if (st === "done") b += `<button data-a="todo" data-id="${r.id}">Undo</button>`;
  if (r.bucket !== "d" && r.bucket !== "z") b += `<button data-a="pull" data-id="${r.id}">Add to plan</button>`;
  if (r.bucket === "q") b += `<button data-a="lib" data-id="${r.id}">To library</button>`;
  if (r.bucket !== "z") b += `<button data-a="z" data-id="${r.id}">Let go</button>`; else b += `<button data-a="back" data-id="${r.id}">Bring back</button>`;
  b += `<a class="ghost" href="${esc(r.url)}" target="_blank" rel="noopener">Watch ↗</a>`;
  return b;
}
function card(r) {
  const c = CATS[r.cat] || CATS.q;
  const t = r.summary ? teaser(r.summary) : "";
  return `<article class="pc ${r.status === "done" && r.bucket === "d" ? "done" : ""}" style="--r:${tilt(r.id)};--c:${c[1]}">
 <a class="open" href="#/reel/${r.id}" aria-label="Open ${esc(r.title || "reel")}">
 <div class="ph" style="background:${c[1]}">${star}<i>${esc(c[0])}</i></div>
 <div class="cap">${esc(r.title || "Untitled reel")}</div>
 ${r.action && r.bucket === "d" ? `<p class="act">${r.size ? `<span class="sz sz-${r.size}" aria-hidden="true"></span>` : "→"} ${esc(r.action)}</p>` : ""}
 ${t ? `<p class="teaser">${esc(t)}</p>` : ""}
 ${r.scheduled_at && r.status !== "done" && r.bucket === "d" ? `<p class="when">📅 ${esc(when(r.scheduled_at))}</p>` : ""}
 <div class="acct">${r.acct ? "@" + esc(r.acct) : ""}${r.dm ? '<span class="tag">DM</span>' : ""}${!r.sorted ? '<span class="tag new">sorting soon</span>' : ""}${r.proof_path ? '<span class="tag ok">proof ✓</span>' : ""}</div>
 </a>
 <div class="btns">${buttons(r, "card")}</div></article>`;
}
const match = r => (!fcat || r.cat === fcat) && (!q || [r.title, r.acct, r.action, r.summary, r.caption, r.transcript].join(" ").toLowerCase().includes(q));
function chips(list) {
  const used = new Set(list.map(r => r.cat));
  if (fcat && !used.has(fcat)) fcat = "";
  return `<button class="chip" data-c="" aria-pressed="${!fcat}">All</button>` + Object.entries(CATS).filter(([k]) => used.has(k)).map(([k, v]) => `<button class="chip" data-c="${k}" style="--c:${v[1]}" aria-pressed="${fcat === k}">${esc(v[0])}</button>`).join("");
}
const grid = xs => `<div class="grid">${xs.map(card).join("")}</div>`;

// ---------- pages ----------
const PTS = { s: 1, m: 3, l: 8 };
const pts = r => PTS[r.size] || 1;
const HZ = [["week", "This week"], ["month", "This month"], ["quarter", "This quarter"], ["later", "Someday"]];
const monday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
function streakWeeks(done) {
  let n = 0, w = monday();
  for (;;) {
    const a = w.getTime(), b = a + 7 * 864e5;
    if (done.some(r => r.done_at && +new Date(r.done_at) >= a && +new Date(r.done_at) < b)) { n++; w = new Date(a - 7 * 864e5); } else break;
  }
  return n;
}
function render() {
  if (!signedIn) return;
  let [page, arg] = route();
  if (page === "board") page = "plan";
  if (page !== "reel" && page !== "account") store(ROUTE, "/" + page);
  const acts = rows.filter(r => r.bucket === "d");
  const open = acts.filter(r => r.status !== "done"), done = acts.filter(r => r.status === "done");
  const week = open.filter(r => r.horizon === "week" || r.status === "doing");
  const inbox = rows.filter(r => r.bucket === "q"), dms = rows.filter(r => r.dm && r.bucket !== "z" && r.bucket !== "q");
  const lib = rows.filter(r => r.bucket !== "q");
  const score = done.reduce((a, r) => a + pts(r), 0);
  const wk = +monday(), weekScore = done.filter(r => r.done_at && +new Date(r.done_at) >= wk).reduce((a, r) => a + pts(r), 0);
  const weekDone = done.filter(r => r.done_at && +new Date(r.done_at) >= wk).length;
  $("arc").setAttribute("stroke-dashoffset", 239 - 239 * Math.min(1, (week.length + weekDone) ? weekDone / (week.length + weekDone) : 0));
  $("ringT").innerHTML = `${score}<small>points</small>`;
  $("sub").textContent = `${rows.length} saved reels · ${open.length} moves on your plan`;
  const tabs = [["plan", "Action board", open.length], ["today", "Dashboard", week.length], ["library", "Library", lib.length], ["inbox", "Inbox & DMs", inbox.length + dms.length]];
  $("tabs").innerHTML = tabs.map(t => `<a href="#/${t[0]}" aria-current="${page === t[0] ? "page" : "false"}">${t[1]}<span>${t[2]}</span></a>`).join("");
  const showTools = page === "library" || page === "inbox" || page === "plan";
  $("pageTools").hidden = page === "reel" || page === "account" || page === "today";
  $("tools").hidden = !showTools;
  document.querySelectorAll("#tools .chip").forEach(e => e.remove());
  const V = $("view");
  if (!rows.length) { V.innerHTML = '<div class="empty">Loading your board…</div>'; return; }
  let h = "";
  if (page === "reel") { V.innerHTML = detail(byId(+arg)); hydrateProof(); window.scrollTo(0, 0); return; }
  if (page === "account") { V.innerHTML = account(); return; }

  if (page === "today") {
    const todo = week.filter(r => r.status !== "doing").sort(bySlot), doing = week.filter(r => r.status === "doing").sort(bySlot);
    const receipts = done.filter(r => r.proof_path).sort((a, b) => (b.done_at || "").localeCompare(a.done_at || ""));
    const byCat = Object.entries(CATS).map(([k, v]) => [v, done.filter(r => r.cat === k).reduce((a, r) => a + pts(r), 0)]).filter(x => x[1]);
    h = `<h2 class="pagetitle">This week</h2>
    <div class="scores"><div class="score"><b>${weekScore}</b><span>points this week</span></div><div class="score"><b>${score}</b><span>points in total</span></div><div class="score"><b>${streakWeeks(done)}</b><span>week streak</span></div><div class="score"><b>${done.length}</b><span>moves done</span></div></div>
    ${week.length ? "" : `<div class="nextstep"><b>Nothing planned this week.</b><p>Start tiny: I'll pick 3 small moves from your action board.</p><div class="btns"><button class="go" data-pick3>Pick 3 tiny moves</button><a href="#/plan">Choose myself</a></div></div>`}
    <div class="board two"><section class="col"><h2>To do<span>${todo.length}</span></h2><div class="stackc">${todo.map(card).join("") || '<div class="empty">All started ✨</div>'}</div></section>
    <section class="col"><h2>Doing<span>${doing.length}</span></h2><div class="stackc">${doing.map(card).join("") || '<div class="empty">Tap Start on one</div>'}</div></section></div>
    ${byCat.length ? `<h2 class="sec">Points by theme</h2><div class="bars">${byCat.map(([v, n]) => `<div class="bar"><span>${esc(v[0])}</span><i style="--w:${Math.round(100 * n / Math.max(...byCat.map(x => x[1])))}%;--c:${v[1]}"></i><b>${n}</b></div>`).join("")}</div>` : ""}
    <h2 class="sec">Receipts wall</h2>${receipts.length ? `<div class="wall">${receipts.map(r => `<a href="#/reel/${r.id}" class="rcpt"><img data-proof="${esc(r.proof_path)}" alt=""><span>${esc(r.title)}</span></a>`).join("")}</div>` : '<p class="hint">Your proofs land here when you finish a move.</p>'}`;
    V.innerHTML = h; hydrateProof(); return;
  }
  if (page === "plan") {
    $("tools").insertAdjacentHTML("afterbegin", chips(open));
    const G = goals.filter(g => g.level === "year" || g.level === "quarter");
    h = `<h2 class="pagetitle">Action board</h2>
    <section class="goals">${G.length ? G.map(g => `<div class="goal"><small>${g.level === "year" ? "This year" : "This quarter"}</small><b>${esc(g.title)}</b>${g.why ? `<p>${esc(g.why)}</p>` : ""}</div>`).join("") : `<div class="goal ghost"><small>Your goals</small><b>Coming soon</b><p>Once your library is summarised, we'll find your year and quarter goals in what you saved. Each move here will then hang off a goal.</p></div>`}</section>
    <p class="hint">Your road map, from someday to this week. Move things closer when you're ready; this week's moves show on your dashboard.</p>
    <div class="road">` + HZ.map(([k, n]) => { const xs = open.filter(r => (r.status === "doing" ? "week" : r.horizon || "later") === k && match(r)); return `<section class="lane"><h2>${n}<span>${xs.length}</span></h2><div class="stackc">${xs.map(r => card(r, k)).join("") || '<div class="empty">Empty</div>'}</div></section>`; }).join("") + `</div>`;
  } else if (page === "library") {
    const pool = libf === "all" ? lib.filter(r => r.bucket !== "z") : lib.filter(r => libf.includes(r.bucket));
    $("tools").insertAdjacentHTML("afterbegin", chips(pool));
    const L = pool.filter(match);
    h = `<h2 class="pagetitle">Library</h2><p class="hint">Everything you saved, by theme. Tap a card for what's inside.</p>
    <div class="seg">${[["all", "Everything"], ["d", "Actionable"], ["n", "To learn"], ["k", "Keep"], ["z", "Let go"]].map(([k, n]) => `<button data-lf="${k}" aria-pressed="${libf === k}">${n}</button>`).join("")}</div>`;
    for (const [k, v] of Object.entries(CATS)) { const xs = L.filter(r => r.cat === k); if (xs.length) h += `<h2 class="sec" style="--c:${v[1]}"><span class="dot"></span>${esc(v[0])} <small>${xs.length}</small></h2>${grid(xs)}`; }
    if (!L.length) h += '<div class="empty">No matches</div>';
  } else {
    $("tools").insertAdjacentHTML("afterbegin", chips(inbox.concat(dms)));
    const M = inbox.filter(match), D = dms.filter(match);
    h = `<h2 class="pagetitle">Inbox</h2><p class="hint">What arrives from Instagram before it's filed. Each evening the sorter reads, summarises and files these. You can also file them yourself.</p>${M.length ? grid(M) : '<div class="empty">Inbox zero ✨</div>'}`;
    h += `<h2 class="sec">Links waiting in your DMs</h2><p class="hint">These creators send the real resource by DM after you comment.</p>${D.length ? grid(D) : '<div class="empty">All caught</div>'}`;
  }
  V.innerHTML = h;
}

function detail(r) {
  if (!r) return `<p class="empty">That reel isn't here any more. <a href="#/board">Back to the board</a></p>`;
  const c = CATS[r.cat] || CATS.q;
  const st = r.bucket === "d" ? ({ todo: "Dreaming", doing: "Doing", done: "Done" }[r.status || "todo"]) : BUCKETS[r.bucket];
  const back = r.bucket === "d" ? (r.horizon === "week" || r.status === "doing" ? "today" : "plan") : r.bucket === "q" ? "inbox" : "library";
  return `<article class="detail" style="--c:${c[1]}">
  <a class="back" href="#/${back}">← ${esc({ plan: "Action board", today: "Dashboard", inbox: "Inbox", library: "Library" }[back])}</a>
  <div class="dhead"><span class="pill" style="background:${c[1]}">${esc(c[0])}</span><span class="pill soft">${esc(st)}</span>${r.dm ? '<span class="tag">DM resource</span>' : ""}</div>
  <h2 class="dtitle">${esc(r.title || "Untitled reel")}</h2>
  <p class="acct">${r.acct ? "@" + esc(r.acct) : ""}</p>
  ${r.scheduled_at && r.status !== "done" && r.bucket === "d" ? `<p class="when big">📅 Booked in your calendar: ${esc(when(r.scheduled_at))}</p>` : ""}
  ${r.action && r.bucket === "d" ? `<div class="nextstep"><b>Your next step</b>${r.size ? ` <span class="sz sz-${r.size}" aria-hidden="true"></span>` : ""}<p>${esc(r.action)}</p></div>` : ""}
  <section class="sum"><h3>What's inside</h3>${r.summary ? summaryHtml(r.summary) : `<p class="hint">${r.summarized ? "Nothing more to it than the title." : "The summary arrives with the next evening sort (I'll read the caption, or transcribe the video if there isn't one)."}</p>`}</section>
  ${r.proof_path || r.proof_note ? `<section class="proof"><h3>Your proof</h3>${r.proof_path ? `<img data-proof="${esc(r.proof_path)}" alt="Your proof for this action">` : ""}${r.proof_note ? `<p>${esc(r.proof_note)}</p>` : ""}${r.done_at ? `<p class="hint">Done ${new Date(r.done_at).toLocaleDateString([], { day: "numeric", month: "long" })}</p>` : ""}</section>` : ""}
  <div class="btns big"><a class="go" href="${esc(r.url)}" target="_blank" rel="noopener">Watch the reel ↗</a>${buttons(r, "detail").replace(/<a class="ghost"[^]*?<\/a>/, "")}</div>
  ${r.transcript ? `<details><summary>Full transcript</summary><p>${esc(r.transcript)}</p></details>` : ""}
  ${r.caption ? `<details><summary>Original caption</summary><p>${esc(r.caption)}</p></details>` : ""}
  </article>`;
}
async function hydrateProof() {
  for (const img of document.querySelectorAll("img[data-proof]")) { const u = await proofUrl(img.dataset.proof); if (u) img.src = u; }
}
function account() {
  return `<article class="detail"><a class="back" href="#/board">← Action board</a><h2 class="dtitle">Account</h2>
  <form id="setPw" class="stack"><p>Set a password so the home-screen app can sign you in and stay signed in.</p>
  <input id="newPw" type="password" autocomplete="new-password" minlength="8" required placeholder="New password (8+ characters)">
  <button class="spark" type="submit">Save password</button><p class="hint" id="pwMsg"></p></form>
  <p><button class="linkb" id="out">Sign out</button></p></article>`;
}

function burst(x, y) {
  for (let i = 0; i < 12; i++) { const e = document.createElement("div"); e.className = "burst"; e.textContent = "♥"; const a = i / 12 * 6.283, d = 50 + Math.random() * 50; e.style.left = x + "px"; e.style.top = y + "px"; e.style.setProperty("--dx", Math.cos(a) * d + "px"); e.style.setProperty("--dy", Math.sin(a) * d + "px"); document.body.appendChild(e); setTimeout(() => e.remove(), 950); }
}
document.addEventListener("click", e => {
  const c = e.target.closest("[data-c]"); if (c) { fcat = c.dataset.c; render(); return; }
  const hz = e.target.closest("[data-hz]"); if (hz) { patch(+hz.dataset.id, { horizon: hz.dataset.hz }); return; }
  if (e.target.closest("[data-pick3]")) {
    const pool = rows.filter(r => r.bucket === "d" && r.status !== "done" && r.status !== "doing" && r.horizon !== "week").sort((a, b) => (PTS[a.size] || 2) - (PTS[b.size] || 2) || Math.random() - .5).slice(0, 3);
    pool.forEach(r => patch(r.id, { horizon: "week" })); burst(e.clientX, e.clientY); return;
  }
  const lf = e.target.closest("[data-lf]"); if (lf) { libf = lf.dataset.lf; store(LIBF, libf); fcat = ""; render(); return; }
  if (e.target.closest("#out")) { sb.auth.signOut(); rows = []; cache(); return; }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const id = +b.dataset.id, a = b.dataset.a;
  if (a === "done") askProof(id);
  else if (a === "doing") { burst(e.clientX, e.clientY); patch(id, { bucket: "d", status: "doing", horizon: "week", sorted: true }); }
  else if (a === "todo") patch(id, { bucket: "d", status: "todo", sorted: true });
  else if (a === "pull") patch(id, { bucket: "d", status: "todo", horizon: "later", sorted: true });
  else if (a === "lib") patch(id, { bucket: "k", sorted: true });
  else if (a === "z") patch(id, { bucket: "z", sorted: true });
  else if (a === "back") patch(id, { bucket: "k" });
});
document.addEventListener("submit", async e => {
  if (e.target.id !== "setPw") return;
  e.preventDefault();
  $("pwMsg").textContent = "Saving…";
  const { error } = await sb.auth.updateUser({ password: $("newPw").value });
  $("pwMsg").textContent = error ? "Couldn't save: " + error.message : "Saved ✨ Use it to sign in on the home-screen app.";
  if (!error) $("newPw").value = "";
});
$("q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); render(); });
window.addEventListener("hashchange", render);
$("sparkBtn").addEventListener("click", e => {
  let pool = rows.filter(r => r.bucket === "d" && r.status !== "done" && (r.horizon === "week" || r.status === "doing"));
  if (!pool.length) pool = rows.filter(r => r.bucket === "d" && r.status !== "done" && r.size === "s");
  if (!pool.length) pool = rows.filter(r => r.bucket === "d" && r.status !== "done");
  const box = $("today");
  if (!pool.length) { $("todayT").textContent = "Everything on your board is done. Pull something new from the library."; $("todayB").innerHTML = ""; box.classList.add("on"); return; }
  const r = pool[Math.floor(Math.random() * pool.length)];
  $("todayT").textContent = "Today: " + (r.action || r.title) + (r.action ? " (" + r.title + ")" : "");
  $("todayB").innerHTML = `<a class="go" href="#/reel/${r.id}">See what's inside</a><button data-a="doing" data-id="${r.id}">Start it</button>`;
  box.classList.add("on"); burst(e.clientX, e.clientY);
});

// Opened from the iPhone Shortcut: ?add=<link>
var pre = new URLSearchParams(location.search).get("add");
if (pre) history.replaceState(null, "", location.pathname + location.hash);

boot();
