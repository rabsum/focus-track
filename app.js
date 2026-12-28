(function () {
  "use strict";
  const STORE_KEY = "focus-track-stats-v1";
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const resultBox = document.getElementById("result-box");
  const btnStart = document.getElementById("btn-start");

  let level = 1, balls = [], picks = new Set(), phase = "idle", phaseEnd = 0, rafId = null;

  function loadStats() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || { played: 0, bestLvl: 1 }; }
    catch (_) { return { played: 0, bestLvl: 1 }; }
  }
  function saveStats(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (_) {}
    document.getElementById("st-played").textContent = String(st.played);
    document.getElementById("st-lvl").textContent = String(st.bestLvl);
    document.getElementById("st-best").textContent = `L${st.bestLvl}`;
  }

  function spawnBalls() {
    const count = Math.min(12, 7 + level);
    const targets = Math.min(5, 2 + Math.ceil(level / 2));
    const speed = 1.6 + Math.min(2.6, level * 0.35);
    const out = [];
    for (let i = 0; i < count; i++) {
      let x = 60, y = 60;
      for (let t = 0; t < 40; t++) {
        x = 36 + Math.random() * (canvas.width - 72);
        y = 36 + Math.random() * (canvas.height - 72);
        if (out.every((b) => Math.hypot(b.x - x, b.y - y) > 48)) break;
      }
      const a = Math.random() * Math.PI * 2;
      out.push({ x, y, r: 19, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, target: i < targets });
    }
    return { out, targets };
  }

  function draw() {
    ctx.fillStyle = "#091220"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    balls.forEach((b, idx) => {
      let fill = "#64748b", ring = "#94a3b8";
      if (phase === "cue" && b.target) { fill = "#34d399"; ring = "#a7f3d0"; }
      else if (phase === "pick" && picks.has(idx)) { fill = "#fbbf24"; ring = "#fde68a"; }
      else if (phase === "done") {
        if (b.target && picks.has(idx)) { fill = "#34d399"; ring = "#a7f3d0"; }
        else if (b.target) { fill = "#38bdf8"; ring = "#bae6fd"; }
        else if (picks.has(idx)) { fill = "#fb7185"; ring = "#fecdd3"; }
      }
      ctx.fillStyle = fill; ctx.strokeStyle = ring; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }

  function step() {
    const now = performance.now();
    if (phase === "cue") {
      draw();
      if (now >= phaseEnd) {
        phase = "move";
        phaseEnd = now + 4500;
        statusEl.textContent = "Track your targets through the drift...";
      }
      rafId = requestAnimationFrame(step);
      return;
    }
    if (phase === "move") {
      for (const b of balls) {
        b.x += b.vx; b.y += b.vy;
        if (b.x < b.r + 8 || b.x > canvas.width - b.r - 8) b.vx *= -1;
        if (b.y < b.r + 8 || b.y > canvas.height - b.r - 8) b.vy *= -1;
      }
      draw();
      if (now >= phaseEnd) {
        phase = "pick";
        const tgtCount = balls.filter((b) => b.target).length;
        statusEl.textContent = `Motion stopped! Tap all ${tgtCount} original target dots.`;
        return;
      }
      rafId = requestAnimationFrame(step);
    }
  }

  function startRound() {
    if (rafId) cancelAnimationFrame(rafId);
    const { out, targets } = spawnBalls();
    balls = out; picks = new Set();
    phase = "cue"; phaseEnd = performance.now() + 1800;
    document.getElementById("lvl-val").textContent = String(level);
    document.getElementById("tgt-val").textContent = String(targets);
    resultBox.classList.add("hidden");
    btnStart.textContent = "Restart";
    statusEl.textContent = `Memorize the ${targets} glowing emerald targets...`;
    step();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (phase !== "pick") return;
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const hit = balls.findIndex((b) => Math.hypot(b.x - px, b.y - py) <= b.r + 12);
    if (hit === -1) return;
    if (picks.has(hit)) picks.delete(hit); else picks.add(hit);
    const need = balls.filter((b) => b.target).length;
    draw();
    if (picks.size >= need) {
      phase = "done";
      const hits = Array.from(picks).filter((i) => balls[i].target).length;
      const st = loadStats(); st.played += 1;
      if (hits === need) {
        level += 1;
        st.bestLvl = Math.max(st.bestLvl, level);
        resultBox.textContent = `Perfect! ${hits}/${need} tracked. Ready for Level ${level}.`;
        btnStart.textContent = `Level ${level}`;
        statusEl.textContent = "Every target tracked cleanly!";
      } else {
        resultBox.textContent = `Found ${hits}/${need} targets. Blue = missed, Coral = decoy.`;
        btnStart.textContent = "Retry Level";
        statusEl.textContent = "Group the targets into a mental triangle while they drift.";
      }
      saveStats(st);
      resultBox.classList.remove("hidden");
      draw();
    }
  });

  btnStart.addEventListener("click", startRound);
  document.getElementById("btn-share").addEventListener("click", () => {
    const st = loadStats();
    navigator.clipboard?.writeText(`Focus Track — Best Level ${st.bestLvl}\nhttps://rabsum.github.io/focus-track/`).then(() => { statusEl.textContent = "Result copied to clipboard!"; }, () => {});
  });

  saveStats(loadStats());
  const { out } = spawnBalls(); balls = out; draw();
})();
