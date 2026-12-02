import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
const $ = id => document.getElementById(id);

const CATS = {
  s: ["Startups, grants & VC", "#ffb3d1"], j: ["Jobs & career", "#c9b3ff"], a: ["AI & vibe coding", "#a8e6ff"],
  m: ["Money & investing", "#b9f2d0"], c: ["Content & personal brand", "#ffd9a8"], x: ["Mindset & goals", "#f7c6ff"],
  l: ["Life, Paris & fun", "#ffe9a8"], p: ["Privacy & safety", "#d6dcff"], q: ["Unsorted", "#e6d6e0"]
};
const CACHE = "etm-cache-v2";
let rows = [];
try { rows = JSON.parse(localStorage.getItem(CACHE) || "[]"); } catch (e) { rows = []; }
let tab = "board", fcat = "", q = "";

const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cache = () => { try { localStorage.setItem(CACHE, JSON.stringify(rows)); } catch (e) {} };
const byId = id => rows.find(r => r.id === id);

// sky stars
{ let s = 7, h = ""; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 34; i++) h += `<use href="#st" transform="translate(${(rnd() * 1200) | 0} ${(rnd() * 800) | 0}) scale(${(.4 + rnd() * 1.1).toFixed(2)})"/>`;
  $("stars").innerHTML = h; }

// ---------- auth ----------
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  show(!!session);
  sb.auth.onAuthStateChange((_e, s) => show(!!s));
}
function show(signedIn) {
  $("login").hidden = signedIn; $("app").hidden = !signedIn; $("stats").hidden = !signedIn;
  if (signedIn) { render(); load(); if (pre) { pre = null; $("addF").requestSubmit(); } }
}
$("loginF").addEventListener("submit", async e => {
  e.preventDefault();
  $("loginMsg").textContent = "Sending…";
  const { error } = await sb.auth.signInWithOtp({ email: $("email").value.trim(), options: { emailRedirectTo: location.origin + location.pathname } });
  $("loginMsg").textContent = error ? "Couldn't send it: " + error.message : "Check your inbox and tap the link (open it on this device).";
});
$("out").addEventListener("click", async () => { await sb.auth.signOut(); rows = []; cache(); });

// ---------- data ----------
async function load() {
  $("sync").textContent = "Syncing…";
  const { data, error } = await sb.from("reels").select("*").order("created_at", { ascending: false }).order("id", { ascending: true }).limit(5000);
  if (error) { $("sync").textContent = "Offline, showing your last copy"; return; }
  rows = data; cache(); render();
  $("sync").textContent = "Synced " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
async function patch(id, o) {
  const r = byId(id); if (!r) return;
  const before = { ...r }; Object.assign(r, o); cache(); render();
  const { error } = await sb.from("reels").update(o).eq("id", id);
  if (error) { Object.assign(r, before); cache(); render(); $("sync").textContent = "Couldn't save that, try again"; }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("app").hidden) load(); });

$("addF").addEventListener("submit", async e => {
  e.preventDefault();
  const link = $("addI").value.trim(); if (!link) return;
  $("addMsg").textContent = "Adding…";
  const { data, error } = await sb.rpc("add_reel", { link });
  if (error) { $("addMsg").textContent = error.message.includes("Instagram") ? "That doesn't look like a reel or post link." : "Couldn't add it: " + error.message; return; }
  $("addI").value = "";
  $("addMsg").textContent = data.already_there ? "Already on your board ✨" : "Added! It'll be sorted in the next daily pass ✨";
  if (!data.already_there) { tab = "q"; }
  load();
});

// ---------- view ----------
const tilt = id => ((id * 37) % 7 - 3) * .7 + "deg";
const star = '<svg viewBox="-12 -12 24 24"><use href="#st" fill="#fff"/></svg>';
function card(r, mode) {
  const c = CATS[r.cat] || CATS.q;
  let b = `<a class="go" href="${esc(r.url)}" target="_blank" rel="noopener">Open reel</a>`;
  if (mode === "todo") b += `<button data-a="doing" data-id="${r.id}">Start</button><button data-a="done" data-id="${r.id}">Done</button>`;
  if (mode === "doing") b += `<button data-a="done" data-id="${r.id}">Done</button><button data-a="todo" data-id="${r.id}">Back</button>`;
  if (mode === "done") b += `<button data-a="todo" data-id="${r.id}">Undo</button>`;
  if (mode === "lib" || mode === "q") b += `<button data-a="pull" data-id="${r.id}">Add to board</button>`;
  if (mode === "q") b += `<button data-a="lib" data-id="${r.id}">To library</button>`;
  if (mode !== "z") b += `<button data-a="z" data-id="${r.id}">Let go</button>`; else b += `<button data-a="back" data-id="${r.id}">Bring back</button>`;
  const words = r.transcript || r.caption;
  return `<article class="pc ${mode === "done" ? "done" : ""}" style="--r:${tilt(r.id)};--c:${c[1]}">
 <div class="ph" style="background:${c[1]}">${star}<i>${esc(c[0])}</i></div>
 <div class="cap">${esc(r.title || "Untitled reel")}</div>
 ${r.action && (r.bucket === "d" || mode === "z") ? `<p class="act">${esc(r.action)}</p>` : ""}
 <div class="acct">${r.acct ? "@" + esc(r.acct) : ""}${r.dm ? '<span class="tag">DM</span>' : ""}${!r.sorted ? '<span class="tag new">sorting soon</span>' : ""}</div>
 ${words ? `<details><summary>${r.transcript ? "What's said" : "Caption"}</summary><p>${esc(words)}</p></details>` : ""}
 <div class="btns">${b}</div></article>`;
}
const match = r => (!fcat || r.cat === fcat) && (!q || [r.title, r.acct, r.action, r.caption, r.transcript].join(" ").toLowerCase().includes(q));

function render() {
  const board = rows.filter(r => r.bucket === "d"), lib = rows.filter(r => r.bucket === "n" || r.bucket === "k");
  const mys = rows.filter(r => r.bucket === "q"), gone = rows.filter(r => r.bucket === "z");
  const dms = rows.filter(r => r.dm && r.bucket !== "z" && r.bucket !== "q");
  const done = board.filter(r => r.status === "done").length;
  $("arc").setAttribute("stroke-dashoffset", 239 - 239 * (board.length ? done / board.length : 0));
  $("ringT").innerHTML = `${done}/${board.length}<small>done</small>`;
  $("sub").textContent = rows.length ? `${rows.length} saved reels. Pull things onto your board, move them to done, let the rest float away.` : "Your saved reels, turned into moves.";
  const tabs = [["board", "Action board", board.length], ["lib", "Library", lib.length], ["q", "Inbox & DMs", mys.length + dms.length], ["z", "Let go", gone.length]];
  $("tabs").innerHTML = tabs.map(t => `<button role="tab" data-t="${t[0]}" aria-selected="${tab === t[0]}">${t[1]}<span>${t[2]}</span></button>`).join("");
  const used = new Set((tab === "board" ? board : tab === "lib" ? lib : tab === "q" ? mys.concat(dms) : gone).map(r => r.cat));
  const chips = `<button class="chip" data-c="" aria-pressed="${!fcat}">All</button>` + Object.entries(CATS).filter(([k]) => used.has(k)).map(([k, v]) => `<button class="chip" data-c="${k}" style="--c:${v[1]}" aria-pressed="${fcat === k}">${esc(v[0])}</button>`).join("");
  document.querySelectorAll("#tools .chip").forEach(e => e.remove());
  $("tools").insertAdjacentHTML("afterbegin", chips);
  let h = "";
  if (!rows.length) h = '<div class="empty">Loading your board…</div>';
  else if (tab === "board") {
    const cols = [["todo", "Dreaming"], ["doing", "Doing"], ["done", "Done"]];
    h = `<div class="board">` + cols.map(([k, n]) => {
      const xs = board.filter(r => (r.status || "todo") === k && match(r));
      if (k === "done") xs.sort((a, b) => (b.done_at || "").localeCompare(a.done_at || ""));
      return `<section class="col"><h2>${n}<span>${xs.length}</span></h2><div class="stackc">${xs.map(r => card(r, k)).join("") || '<div class="empty">' + (k === "done" ? "Your first win goes here" : "Nothing here yet") + "</div>"}</div></section>`;
    }).join("") + `</div>`;
  } else if (tab === "lib") {
    const L = lib.filter(match);
    h = `<p class="hint">Things to learn from and ideas to keep. Pull anything onto the board when you're ready to act.</p>`;
    for (const [bk, n] of [["n", "To learn"], ["k", "Keep for later"]]) { const xs = L.filter(r => r.bucket === bk); if (xs.length) h += `<h2 class="sec">${n}</h2><div class="grid">${xs.map(r => card(r, "lib")).join("")}</div>`; }
    if (!L.length) h += '<div class="empty">No matches</div>';
  } else if (tab === "q") {
    const M = mys.filter(match), D = dms.filter(match);
    h = `<h2 class="sec">Inbox</h2><p class="hint">New reels and ones with no useful caption. The daily sorter reads them (transcribing the video when there's no caption) and files them for you. You can also sort them yourself.</p><div class="grid">${M.map(r => card(r, "q")).join("") || '<div class="empty">Inbox zero ✨</div>'}</div>`;
    h += `<h2 class="sec">Links waiting in your DMs</h2><p class="hint">These creators send the real resource by DM after you comment.</p><div class="grid">${D.map(r => card(r, r.bucket === "d" ? (r.status || "todo") : "lib")).join("") || '<div class="empty">All caught</div>'}</div>`;
  } else {
    const G = gone.filter(match);
    h = `<p class="hint">Ads, dated stock picks, memes. Released with love; bring anything back if you miss it.</p><div class="grid bub">${G.map(r => card(r, "z")).join("") || '<div class="empty">Nothing let go</div>'}</div>`;
  }
  $("view").innerHTML = h;
}
function burst(x, y) {
  for (let i = 0; i < 12; i++) { const e = document.createElement("div"); e.className = "burst"; e.textContent = "♥"; const a = i / 12 * 6.283, d = 50 + Math.random() * 50; e.style.left = x + "px"; e.style.top = y + "px"; e.style.setProperty("--dx", Math.cos(a) * d + "px"); e.style.setProperty("--dy", Math.sin(a) * d + "px"); document.body.appendChild(e); setTimeout(() => e.remove(), 950); }
}
document.addEventListener("click", e => {
  const t = e.target.closest("[data-t]"); if (t) { tab = t.dataset.t; fcat = ""; render(); return; }
  const c = e.target.closest("[data-c]"); if (c) { fcat = c.dataset.c; render(); return; }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const id = +b.dataset.id, a = b.dataset.a;
  if (a === "done") { burst(e.clientX, e.clientY); patch(id, { bucket: "d", status: "done", sorted: true }); }
  else if (a === "doing" || a === "todo") patch(id, { bucket: "d", status: a, sorted: true });
  else if (a === "pull") patch(id, { bucket: "d", status: "todo", sorted: true });
  else if (a === "lib") patch(id, { bucket: "k", sorted: true });
  else if (a === "z") patch(id, { bucket: "z", sorted: true });
  else if (a === "back") patch(id, { bucket: "k" });
});
$("q").addEventListener("input", e => { q = e.target.value.trim().toLowerCase(); render(); });
$("sparkBtn").addEventListener("click", e => {
  const pool = rows.filter(r => r.bucket === "d" && r.status !== "done");
  const box = $("today");
  if (!pool.length) { $("todayT").textContent = "Everything on your board is done. Pull something new from the library."; $("todayB").innerHTML = ""; box.classList.add("on"); return; }
  const r = pool[Math.floor(Math.random() * pool.length)];
  $("todayT").textContent = "Today: " + (r.action || r.title) + (r.action ? " (" + r.title + ")" : "");
  $("todayB").innerHTML = `<a class="go" href="${esc(r.url)}" target="_blank" rel="noopener">Open reel</a><button data-a="doing" data-id="${r.id}">Start it</button>`;
  box.classList.add("on"); burst(e.clientX, e.clientY);
});

// Opened from the iPhone Shortcut / share: ?add=<link>
var pre = new URLSearchParams(location.search).get("add");
if (pre) { $("addI").value = pre; history.replaceState(null, "", location.pathname); }

boot();
