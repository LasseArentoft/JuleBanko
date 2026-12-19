// Flip 7 – pointtavle (grundspillet)
(() => {
  "use strict";

  const STORAGE_KEY = "flip7-state-v1";
  const PLAYER_COLORS = ["#e63946", "#2a9d8f", "#ffb703", "#457b9d", "#8338ec", "#fb8500", "#06d6a0", "#ef476f", "#118ab2", "#8d6e63", "#43aa8b", "#f15bb5"];
  const NUM_COLORS = ["#6c757d", "#3a86ff", "#06a77d", "#8338ec", "#ef476f", "#fb8500", "#2a9d8f", "#d62828", "#5e60ce", "#c1121f", "#0077b6", "#9c6644", "#e85d04"];
  const MODS = [2, 4, 6, 8, 10];

  // ---------- Tilstand ----------
  let state = load() || freshState();

  function freshState(players = []) {
    return { players, target: 200, rounds: [], phase: players.length ? "board" : "setup", draft: null };
  }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (s && Array.isArray(s.players) && Array.isArray(s.rounds)) return s;
    } catch (e) {}
    return null;
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  // ---------- Pointberegning ----------
  function isTouched(e) { return !!(e && (e.bust || e.nums.length || e.mods.length || e.x2)); }
  function emptyEntry() { return { nums: [], mods: [], x2: false, bust: false }; }

  function points(e) {
    if (!e || e.bust) return 0;
    let sum = e.nums.reduce((a, b) => a + b, 0);
    if (e.x2) sum *= 2;                       // x2 gælder kun nummerkortene
    sum += e.mods.reduce((a, b) => a + b, 0); // derefter +2 … +10
    if (e.nums.length === 7) sum += 15;       // Flip 7-bonus til sidst
    return sum;
  }
  function isAllBust(r) { return !!r && state.players.every(p => r[p.id] && r[p.id].bust); }
  function isFlip7(e) { return e && !e.bust && e.nums.length === 7; }

  function breakdown(e) {
    if (e.bust) return "Bust – ingen point i denne runde.";
    if (!e.nums.length && !e.mods.length && !e.x2) return "Tryk på de kort, spilleren har foran sig.";
    const parts = [];
    const sum = e.nums.reduce((a, b) => a + b, 0);
    if (e.nums.length) parts.push(e.nums.length > 1 ? `${e.nums.join(" + ")} = ${sum}` : `${sum}`);
    if (e.x2) parts.push(e.nums.length ? `× 2 = ${sum * 2}` : "× 2 (giver intet uden nummerkort)");
    e.mods.forEach(m => parts.push(`+${m}`));
    if (e.nums.length === 7) parts.push("<b>+15 Flip 7!</b>");
    return parts.join("  ");
  }

  function totals(upTo = state.rounds.length) {
    const t = {};
    state.players.forEach(p => (t[p.id] = 0));
    state.rounds.slice(0, upTo).forEach(r => {
      state.players.forEach(p => (t[p.id] += points(r[p.id])));
    });
    return t;
  }

  function winnerInfo() {
    if (!state.rounds.length) return null;
    const t = totals();
    const max = Math.max(...state.players.map(p => t[p.id]));
    if (max < state.target) return null;
    const winners = state.players.filter(p => t[p.id] === max);
    return { winners, score: max };
  }

  // ---------- Hjælpere ----------
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const colorOf = p => p.color || PLAYER_COLORS[0];
  const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  function show(view) {
    ["setupView", "boardView", "roundView"].forEach(v => ($(v).hidden = v !== view));
    $("menuBtn").hidden = false;
    window.scrollTo(0, 0);
  }

  function render() {
    if (state.phase === "setup") renderSetup();
    else if (state.phase === "round" && state.draft) renderRound();
    else renderBoard();
    if (typeof keepAwake === "function") keepAwake();
  }

  // ---------- Opsætning ----------
  function renderSetup() {
    show("setupView");
    $("roundInfo").textContent = "Pointtavle";
    const list = $("setupPlayers");
    list.innerHTML = state.players.map((p, i) => `
      <li>
        <span class="dot" style="background:${colorOf(p)}"></span>
        <span class="name">${esc(p.name)}</span>
        <button type="button" data-up="${i}" aria-label="Flyt ${esc(p.name)} op" ${i === 0 ? "disabled" : ""}>↑</button>
        <button type="button" data-remove="${i}" aria-label="Fjern ${esc(p.name)}">✕</button>
      </li>`).join("");
    $("startBtn").disabled = state.players.length < 2;
    $("setupHint").hidden = state.players.length >= 2;
    $("targetInput").value = state.target;
  }

  $("addPlayerForm").addEventListener("submit", e => {
    e.preventDefault();
    const input = $("playerName");
    const name = input.value.trim();
    if (!name) return;
    const used = new Set(state.players.map(p => p.color));
    const color = PLAYER_COLORS.find(c => !used.has(c)) || PLAYER_COLORS[state.players.length % PLAYER_COLORS.length];
    state.players.push({ id: uid(), name, color });
    input.value = "";
    input.focus();
    save(); renderSetup();
  });

  $("setupPlayers").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.remove != null) state.players.splice(+b.dataset.remove, 1);
    if (b.dataset.up != null) {
      const i = +b.dataset.up;
      [state.players[i - 1], state.players[i]] = [state.players[i], state.players[i - 1]];
    }
    save(); renderSetup();
  });

  $("targetInput").addEventListener("change", e => {
    const v = parseInt(e.target.value, 10);
    state.target = v >= 10 ? v : 200;
    save();
  });

  $("startBtn").addEventListener("click", () => {
    if (state.players.length < 2) return;
    state.phase = "board";
    save(); render();
  });

  // ---------- Stilling ----------
  function renderBoard() {
    show("boardView");
    const n = state.rounds.length;
    $("roundInfo").textContent = n ? `${n} ${n === 1 ? "runde" : "runder"} · mål ${state.target}` : `Mål: ${state.target} point`;

    const t = totals();
    const last = n ? state.rounds[n - 1] : null;
    const sorted = [...state.players].sort((a, b) => t[b.id] - t[a.id]);
    const top = n ? t[sorted[0].id] : null;

    $("scoreboard").innerHTML = sorted.map((p, i) => {
      const e = last && last[p.id];
      let lastTxt = "Ingen runder endnu", cls = "";
      if (e) {
        if (isAllBust(last)) { lastTxt = "Sidste runde: alle bust 💥"; cls = "bust"; }
        else if (e.bust) { lastTxt = "Sidste runde: bust 💥"; cls = "bust"; }
        else if (isFlip7(e)) { lastTxt = `Sidste runde: +${points(e)} · Flip 7! 🎉`; cls = "flip7"; }
        else lastTxt = `Sidste runde: +${points(e)}`;
      }
      const pct = Math.min(100, (t[p.id] / state.target) * 100);
      const togo = Math.max(0, state.target - t[p.id]);
      const rank = sorted.findIndex(q => t[q.id] === t[p.id]) + 1;
      return `
        <li class="score-card ${n && t[p.id] === top ? "leader" : ""}" style="--pc:${colorOf(p)}">
          <span class="rank">${rank}</span>
          <span class="name">${esc(p.name)}</span>
          <span class="total">${t[p.id]}</span>
          <span></span>
          <span class="last ${cls}">${lastTxt}</span>
          <span class="bar"><i style="width:${pct}%"></i></span>
          <span class="togo">${togo ? `${togo} til mål` : "Nået målet!"}</span>
        </li>`;
    }).join("");

    const win = winnerInfo();
    const banner = $("winnerBanner");
    if (win) {
      const names = win.winners.map(p => esc(p.name)).join(" og ");
      banner.innerHTML = `<span class="trophy">🏆</span>${win.winners.length > 1 ? "Uafgjort!" : "Vinderen er"}<strong>${names}</strong>med ${win.score} point`;
      banner.hidden = false;
      $("allBustBtn").hidden = true;
      $("newRoundBtn").textContent = "Spil igen";
    } else {
      banner.hidden = true;
      $("allBustBtn").hidden = false;
      $("newRoundBtn").textContent = `Indtast runde ${n + 1}`;
    }

    renderHistory();
  }

  function renderHistory() {
    const panel = $("historyPanel");
    if (!state.rounds.length) { panel.hidden = true; return; }
    panel.hidden = false;
    const ps = state.players;
    const head = `<thead><tr><th>Runde</th>${ps.map(p => `<th style="color:${colorOf(p)}">${esc(p.name)}</th>`).join("")}</tr></thead>`;
    const body = state.rounds.map((r, i) => `<tr data-round="${i}"${isAllBust(r) ? ' class="all-bust"' : ""}><td>${i + 1}${isAllBust(r) ? " 💥" : ""}</td>${ps.map(p => {
      const e = r[p.id];
      if (!e) return "<td>–</td>";
      if (e.bust) return `<td class="bust">💥</td>`;
      return `<td class="${isFlip7(e) ? "flip7" : ""}">${points(e)}</td>`;
    }).join("")}</tr>`).reverse().join("");
    const t = totals();
    const foot = `<tfoot><tr><td>I alt</td>${ps.map(p => `<td>${t[p.id]}</td>`).join("")}</tr></tfoot>`;
    $("historyTable").innerHTML = head + `<tbody>${body}</tbody>` + foot;
  }

  $("historyTable").addEventListener("click", e => {
    const tr = e.target.closest("tr[data-round]");
    if (tr) startRound(+tr.dataset.round);
  });

  $("newRoundBtn").addEventListener("click", () => {
    if (winnerInfo()) { rematch(); return; }
    startRound(null);
  });

  // ---------- Indtast runde ----------
  function startRound(editIndex) {
    const entries = {};
    state.players.forEach(p => {
      const src = editIndex != null ? state.rounds[editIndex][p.id] : null;
      entries[p.id] = src ? JSON.parse(JSON.stringify(src)) : emptyEntry();
    });
    state.draft = { editIndex, current: 0, entries };
    state.phase = "round";
    enterRoundHistory();
    save(); render();
  }

  function cur() {
    const d = state.draft;
    const p = state.players[d.current];
    return { d, p, e: d.entries[p.id] };
  }

  function renderRound() {
    show("roundView");
    const { d, p, e } = cur();
    const roundNo = d.editIndex != null ? d.editIndex + 1 : state.rounds.length + 1;
    $("roundInfo").textContent = d.editIndex != null ? `Retter runde ${roundNo}` : `Runde ${roundNo}`;

    // Spiller-faner
    $("playerTabs").innerHTML = state.players.map((q, i) => {
      const qe = d.entries[q.id];
      const touched = isTouched(qe);
      const cls = [i === d.current ? "active" : "", touched ? "done" : "", qe.bust ? "is-bust" : ""].join(" ");
      return `<button class="tab ${cls}" data-i="${i}" style="--pc:${colorOf(q)}">${esc(q.name)}<span class="pts">${qe.bust ? "💥" : points(qe)}</span></button>`;
    }).join("");
    const activeTab = $("playerTabs").querySelector(".active");
    if (activeTab) activeTab.scrollIntoView({ block: "nearest", inline: "center" });

    $("entryName").innerHTML = esc(p.name) + (isFlip7(e) ? '<span class="flip7-badge">Flip 7!</span>' : "");
    $("entryName").style.color = colorOf(p);
    $("entryPoints").textContent = points(e);
    $("entryBreakdown").innerHTML = breakdown(e);

    $("bustBtn").setAttribute("aria-pressed", String(e.bust));
    $("cardArea").classList.toggle("disabled", e.bust);

    const full = e.nums.length >= 7;
    $("numGrid").innerHTML = Array.from({ length: 13 }, (_, n) => {
      const on = e.nums.includes(n);
      return `<button class="card" data-num="${n}" aria-pressed="${on}" style="--cc:${NUM_COLORS[n]}" ${!on && full ? "disabled" : ""} aria-label="Nummerkort ${n}">${n}</button>`;
    }).join("");

    $("modGrid").innerHTML =
      `<button class="card x2" data-x2 aria-pressed="${e.x2}" aria-label="Gange 2">×2</button>` +
      MODS.map(m => `<button class="card plus" data-mod="${m}" aria-pressed="${e.mods.includes(m)}" aria-label="Plus ${m}">+${m}</button>`).join("");

    const last = d.current === state.players.length - 1;
    $("nextBtn").textContent = last ? (d.editIndex != null ? "Gem ændringer" : "Gem runde") : `Næste: ${state.players[d.current + 1].name}`;
  }

  $("playerTabs").addEventListener("click", e => {
    const b = e.target.closest(".tab");
    if (!b) return;
    state.draft.current = +b.dataset.i;
    save(); renderRound();
  });

  $("numGrid").addEventListener("click", e => {
    const b = e.target.closest("[data-num]");
    if (!b || b.disabled) return;
    const { e: en } = cur();
    const n = +b.dataset.num;
    const i = en.nums.indexOf(n);
    if (i >= 0) en.nums.splice(i, 1);
    else if (en.nums.length < 7) en.nums.push(n);
    en.nums.sort((a, b) => a - b);
    if (en.nums.length === 7) vibrate([30, 40, 30]); else vibrate(10);
    save(); renderRound();
  });

  $("modGrid").addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b) return;
    const { e: en } = cur();
    if (b.hasAttribute("data-x2")) en.x2 = !en.x2;
    else {
      const m = +b.dataset.mod;
      const i = en.mods.indexOf(m);
      if (i >= 0) en.mods.splice(i, 1); else en.mods.push(m);
      en.mods.sort((a, b) => a - b);
    }
    vibrate(10);
    save(); renderRound();
  });

  $("bustBtn").addEventListener("click", () => {
    const { e } = cur();
    e.bust = !e.bust;
    vibrate(e.bust ? 40 : 10);
    save(); renderRound();
  });

  $("nextBtn").addEventListener("click", () => {
    const d = state.draft;
    if (d.current < state.players.length - 1) {
      d.current++;
      save(); renderRound();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    // Er der spillere uden kort? Så spørg, før runden gemmes.
    const missing = state.players.filter(p => !isTouched(d.entries[p.id]));
    if (missing.length) {
      const names = missing.map(p => p.name);
      const list = names.length > 1 ? names.slice(0, -1).join(", ") + " og " + names[names.length - 1] : names[0];
      const msg = `${list} har ingen kort tastet ind.\n\nGem alligevel med 0 point?`;
      if (!confirm(msg)) {
        d.current = state.players.indexOf(missing[0]);
        save(); renderRound();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }
    // Gem runden
    const round = {};
    state.players.forEach(p => (round[p.id] = d.entries[p.id]));
    if (d.editIndex != null) state.rounds[d.editIndex] = round;
    else state.rounds.push(round);
    state.draft = null;
    state.phase = "board";
    leaveRoundHistory();
    save(); render();
    if (winnerInfo()) vibrate([60, 60, 120]);
  });

  // Returnerer true, hvis runden blev annulleret.
  function cancelRound() {
    const d = state.draft;
    if (!d) return true;
    const touched = Object.values(d.entries).some(isTouched);
    if (d.editIndex == null && touched && !confirm("Vil du kassere det, du har tastet i denne runde?")) return false;
    state.draft = null;
    state.phase = "board";
    save(); render();
    return true;
  }

  $("cancelRoundBtn").addEventListener("click", () => {
    if (cancelRound()) leaveRoundHistory();
  });

  // ---------- Tilbage-knap (Android/browser) ----------
  // Når man taster en runde, ligger der et ekstra trin i browserens historik,
  // så "tilbage" fører til stillingen i stedet for at lukke siden.
  let ignorePop = false;
  function enterRoundHistory() {
    if (!(history.state && history.state.flip7Round)) history.pushState({ flip7Round: true }, "");
  }
  function leaveRoundHistory() {
    if (history.state && history.state.flip7Round) { ignorePop = true; history.back(); }
  }
  window.addEventListener("popstate", () => {
    if (ignorePop) { ignorePop = false; return; }
    if (state.phase === "round" && !cancelRound()) history.pushState({ flip7Round: true }, "");
  });

  // ---------- Hold skærmen tændt ----------
  let wakeLock = null;
  async function keepAwake() {
    if (!("wakeLock" in navigator)) return;
    if (state.phase === "setup") {
      if (wakeLock) { try { await wakeLock.release(); } catch (e) {} wakeLock = null; }
      return;
    }
    if (wakeLock || document.visibilityState !== "visible") return;
    try {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } catch (e) { wakeLock = null; }
  }
  document.addEventListener("visibilitychange", keepAwake);
  document.addEventListener("pointerdown", keepAwake, { passive: true });

  // ---------- Alle bust ----------
  let toastTimer = null;
  let busy = false;

  $("allBustBtn").addEventListener("click", () => {
    if (busy || winnerInfo()) return;
    busy = true;
    const roundNo = state.rounds.length + 1;
    vibrate([90, 40, 140]);
    playGlassSound();
    shatter(() => {
      // Registrér runden, mens ruden hænger i stumper – så ses stillingen, når skårene falder.
      const round = {};
      state.players.forEach(p => (round[p.id] = { nums: [], mods: [], x2: false, bust: true }));
      state.rounds.push(round);
      state.draft = null;
      state.phase = "board";
      save(); render();
    }, () => {
      busy = false;
      showToast(`Runde ${roundNo}: alle bust 💥`, () => {
        if (state.rounds.length === roundNo && isAllBust(state.rounds[roundNo - 1])) {
          state.rounds.pop(); save(); render();
        }
      });
    });
  });

  function showToast(text, onUndo) {
    const t = $("toast");
    $("toastText").textContent = text;
    t.hidden = false;
    clearTimeout(toastTimer);
    $("toastUndo").onclick = () => { t.hidden = true; clearTimeout(toastTimer); onUndo(); };
    toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
  }

  // ---------- Effekt: ruden knuses ----------
  function shatter(onCracked, onDone) {
    const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cv = $("fx");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cv.classList.add("on");

    const ix = W * (0.4 + Math.random() * 0.2), iy = H * (0.36 + Math.random() * 0.12);
    const maxR = Math.hypot(Math.max(ix, W - ix), Math.max(iy, H - iy)) * 1.15;

    // Revner: eger ud fra slagpunktet og ringe imellem dem
    const N = 14 + Math.floor(Math.random() * 5);
    const angles = [];
    for (let i = 0; i < N; i++) angles.push((i + 0.15 + Math.random() * 0.7) / N * Math.PI * 2);
    const ringBase = [0, 0.06, 0.16, 0.3, 0.5, 0.75, 1.0];
    const pts = angles.map(a => ringBase.map((r, k) => {
      const j = k === 0 ? 0 : (k === ringBase.length - 1 ? 0 : (Math.random() - 0.5) * 0.08);
      const rr = (r + j) * maxR;
      const aj = a + (k ? (Math.random() - 0.5) * 0.12 : 0);
      return [ix + Math.cos(aj) * rr, iy + Math.sin(aj) * rr];
    }));

    const shards = [];
    for (let i = 0; i < N; i++) {
      const A = pts[i], B = pts[(i + 1) % N];
      for (let k = 0; k < ringBase.length - 1; k++) {
        const poly = [A[k], B[k], B[k + 1], A[k + 1]];
        const cx = poly.reduce((s, p) => s + p[0], 0) / 4, cy = poly.reduce((s, p) => s + p[1], 0) / 4;
        const dx = cx - ix, dy = cy - iy, d = Math.hypot(dx, dy) || 1;
        const sp = 120 + Math.random() * 260;
        shards.push({
          poly: poly.map(p => [p[0] - cx, p[1] - cy]), cx, cy,
          vx: dx / d * sp + (Math.random() - 0.5) * 120,
          vy: dy / d * sp * 0.6 - 150 - Math.random() * 250,
          rot: 0, vr: (Math.random() - 0.5) * 9,
          delay: k * 0.045 + Math.random() * 0.08,
          shine: Math.random()
        });
      }
    }

    document.body.classList.remove("shake"); void document.body.offsetWidth;
    document.body.classList.add("shake");
    setTimeout(() => document.body.classList.remove("shake"), 500);

    const T_CRACK = reduce ? 0 : 0.22, T_HOLD = reduce ? 0.5 : 0.55, T_END = reduce ? 1.1 : 2.3;
    let cracked = false, start = null;

    function drawPoly(s, x, y, rot, alpha) {
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha = alpha;
      ctx.beginPath();
      s.poly.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = s.shine > 0.8 ? "rgba(235,245,255,0.42)" : "rgba(190,220,255,0.22)";
      ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.stroke();
      ctx.restore();
    }

    function drawText(t) {
      // "ALLE BUST!" springer frem og forsvinder igen
      const appear = Math.min(1, Math.max(0, (t - 0.12) / 0.25));
      const fade = t > T_END - 0.5 ? Math.max(0, (T_END - t) / 0.5) : 1;
      if (appear <= 0 || fade <= 0) return;
      const ease = 1 - Math.pow(1 - appear, 3);
      const scale = 0.4 + ease * 0.6 + Math.sin(appear * Math.PI) * 0.18;
      ctx.font = `100px "Lilita One", system-ui, sans-serif`;
      const w100 = ctx.measureText("ALLE BUST!").width || 520;
      const size = Math.min(84, 100 * (W * 0.78) / (w100 * 1.2)); // plads til at "poppe" uden at blive skåret af
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(W / 2, iy); ctx.rotate(-0.08); ctx.scale(scale, scale);
      ctx.font = `${size}px "Lilita One", system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = size * 0.18; ctx.strokeStyle = "#1b1b2f"; ctx.strokeText("ALLE BUST!", 0, 0);
      ctx.fillStyle = "#ff4d5a"; ctx.fillText("ALLE BUST!", 0, 0);
      ctx.restore();
    }

    function frame(ts) {
      if (start === null) start = ts;
      const t = (ts - start) / 1000;
      ctx.clearRect(0, 0, W, H);

      // Hvidt glimt ved slaget
      if (t < 0.25) { ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - t / 0.25)})`; ctx.fillRect(0, 0, W, H); }

      if (t < T_HOLD) {
        // Revnerne løber ud fra slagpunktet
        const grow = T_CRACK ? Math.min(1, t / T_CRACK) : 1;
        const R = maxR * (1 - Math.pow(1 - grow, 2));
        ctx.save();
        ctx.fillStyle = "rgba(200,225,255,0.10)"; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = "rgba(255,255,255,0.95)"; ctx.lineCap = "round";
        for (let i = 0; i < N; i++) {
          ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(ix, iy);
          for (let k = 1; k < ringBase.length; k++) {
            const p = pts[i][k], d = Math.hypot(p[0] - ix, p[1] - iy);
            if (d > R) { const q = pts[i][k - 1], dq = Math.hypot(q[0] - ix, q[1] - iy), f = (R - dq) / (d - dq); ctx.lineTo(q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f); break; }
            ctx.lineTo(p[0], p[1]);
          }
          ctx.stroke();
          ctx.lineWidth = 1.3;
          for (let k = 1; k < ringBase.length - 1; k++) {
            const a = pts[i][k], b = pts[(i + 1) % N][k];
            if (Math.hypot(a[0] - ix, a[1] - iy) > R) break;
            ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
          }
        }
        // Lille knusningspunkt i midten
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath(); ctx.arc(ix, iy, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        if (!cracked) { cracked = true; onCracked(); }
        // Skårene falder
        const tf = t - T_HOLD;
        for (const s of shards) {
          const u = Math.max(0, tf - s.delay);
          const x = s.cx + s.vx * u;
          const y = s.cy + s.vy * u + 0.5 * 2600 * u * u;
          const a = Math.max(0, 1 - u / 1.3);
          if (a <= 0 || y > H + 300) continue;
          drawPoly(s, x, y, s.vr * u, reduce ? Math.max(0, 1 - tf / 0.4) : a);
        }
      }
      drawText(t);

      if (t < T_END) requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, W, H); cv.classList.remove("on"); onDone(); }
    }
    requestAnimationFrame(frame);
  }

  // ---------- Lyd: glas der splintres ----------
  let audioCtx = null;
  function playGlassSound() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const ac = audioCtx, now = ac.currentTime;
      const master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);

      // Knas: filtreret støj
      const len = Math.floor(ac.sampleRate * 0.9);
      const buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const noise = ac.createBufferSource(); noise.buffer = buf;
      const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2200;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, now); ng.gain.exponentialRampToValueAtTime(0.9, now + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
      noise.connect(hp).connect(ng).connect(master); noise.start(now);

      // Dump bump
      const o = ac.createOscillator(), og = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(140, now); o.frequency.exponentialRampToValueAtTime(50, now + 0.18);
      og.gain.setValueAtTime(0.6, now); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      o.connect(og).connect(master); o.start(now); o.stop(now + 0.25);

      // Klirrende skår
      for (let i = 0; i < 18; i++) {
        const t0 = now + 0.04 + Math.random() * (i < 8 ? 0.25 : 0.9);
        const osc = ac.createOscillator(), g = ac.createGain();
        osc.type = "triangle"; osc.frequency.value = 2400 + Math.random() * 4800;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06 + Math.random() * 0.06, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08 + Math.random() * 0.18);
        osc.connect(g).connect(master); osc.start(t0); osc.stop(t0 + 0.3);
      }
    } catch (e) {}
  }

  // ---------- Baggrund: svævende kort ----------
  (function buildBackground() {
    const bg = $("bg");
    if (!bg) return;
    const labels = ["7", "12", "3", "×2", "0", "9", "+10", "5", "11", "1", "+4", "8", "6", "10"];
    bg.innerHTML = labels.map((l, i) => {
      const w = 54 + Math.round(Math.random() * 60);
      const d = 26 + Math.random() * 22;
      const style = [
        `--x:${Math.round((i / labels.length) * 92 + Math.random() * 6 - 4)}%`,
        `--w:${w}px`, `--d:${d.toFixed(1)}s`, `--delay:${(-Math.random() * d).toFixed(1)}s`,
        `--r0:${Math.round(Math.random() * 60 - 30)}deg`, `--r1:${Math.round(Math.random() * 120 - 60)}deg`,
        `--o:${(0.16 + Math.random() * 0.16).toFixed(2)}`, `--y:${Math.round(Math.random() * 90)}%`,
        `--c:${NUM_COLORS[i % NUM_COLORS.length]}`
      ].join(";");
      return `<div class="bg-card" style="${style}">${l}</div>`;
    }).join("");
  })();

  // ---------- Menu ----------
  const menu = $("menuDialog");
  $("menuBtn").addEventListener("click", () => {
    $("undoRoundBtn").disabled = !state.rounds.length || state.phase === "round";
    // Under opsætningen giver kun reglerne mening
    const inSetup = state.phase === "setup";
    ["undoRoundBtn", "rematchBtn", "newGameBtn"].forEach(id => ($(id).hidden = inSetup));
    menu.showModal();
  });

  $("undoRoundBtn").addEventListener("click", () => {
    if (!state.rounds.length) return;
    if (!confirm(`Slet runde ${state.rounds.length}?`)) return;
    state.rounds.pop();
    menu.close(); save(); render();
  });

  function rematch() {
    const target = state.target || 200;
    state = freshState(state.players.map(p => ({ ...p })));
    state.target = target;
    save(); render();
  }

  $("rematchBtn").addEventListener("click", () => {
    if (state.rounds.length && !winnerInfo() && !confirm("Starte forfra med de samme spillere? Den nuværende stilling slettes.")) return;
    menu.close();
    rematch();
  });

  $("newGameBtn").addEventListener("click", () => {
    if (state.rounds.length && !winnerInfo() && !confirm("Starte et helt nyt spil? Spillere og stilling slettes.")) return;
    const target = state.target;
    state = freshState();
    state.target = target;
    menu.close(); save(); render();
  });

  $("rulesBtn").addEventListener("click", () => { menu.close(); $("rulesDialog").showModal(); });

  // Luk ark ved tryk udenfor
  document.querySelectorAll("dialog").forEach(dlg =>
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); }));

  if (state.phase === "round" && state.draft) enterRoundHistory();
  render();
})();
