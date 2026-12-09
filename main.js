(() => {
  "use strict";

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel) => document.querySelector(sel);
  const root = document.documentElement;

  /* ------------------------------------------------------------ accent */
  // Bali's in-game default first; the GUI's Accent setting takes any color.
  const ACCENTS = ["#2bb5c9", "#8b5cf6", "#f43f5e", "#22c55e", "#f59e0b"];
  let accentRGB = [43, 181, 201];

  function setAccent(hex, save) {
    root.style.setProperty("--accent", hex);
    const n = parseInt(hex.slice(1), 16);
    accentRGB = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    document.querySelectorAll(".swatch").forEach((s) => s.setAttribute("aria-checked", String(s.dataset.c === hex)));
    if (save) try { localStorage.setItem("bali-accent", hex); } catch (e) { /* private mode */ }
  }

  const swatches = $("#swatches");
  for (const c of ACCENTS) {
    const b = document.createElement("button");
    b.className = "swatch";
    b.type = "button";
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", "Accent " + c);
    b.dataset.c = c;
    b.style.setProperty("--c", c);
    b.addEventListener("click", () => setAccent(c, true));
    swatches.appendChild(b);
  }
  let saved = null;
  try { saved = localStorage.getItem("bali-accent"); } catch (e) { /* ignore */ }
  setAccent(ACCENTS.includes(saved) ? saved : ACCENTS[0], false);

  /* ------------------------------------------------------------ nav */
  const nav = $("#nav");
  const onScroll = () => nav.classList.toggle("scrolled", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ------------------------------------------------------------ hero: pixel water */
  (function waves() {
    const canvas = $("#waves");
    const hero = $("#hero");
    const ctx = canvas.getContext("2d");
    const GAP = 26;
    let w = 0, h = 0, visible = true, raf = 0;
    const mouse = { x: -1e4, y: -1e4 };
    const ripples = [];
    const start = performance.now();

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const r = canvas.getBoundingClientRect();
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw(now) {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = `rgb(${accentRGB[0]},${accentRGB[1]},${accentRGB[2]})`;
      for (let i = ripples.length - 1; i >= 0; i--) if (t - ripples[i].t > 2) ripples.splice(i, 1);
      for (let y = GAP / 2; y < h; y += GAP) {
        const fade = 1 - y / h;
        for (let x = GAP / 2; x < w; x += GAP) {
          // three slow waves crossing: 0..1
          let v = (Math.sin(x * 0.011 + t * 0.9) + Math.sin(y * 0.017 - t * 0.7) + Math.sin((x + y) * 0.006 + t * 0.45) + 3) / 6;
          // glow around the cursor
          const dx = x - mouse.x, dy = y - mouse.y;
          let m = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 200);
          // rings from clicks
          for (const r of ripples) {
            const age = t - r.t;
            const d = Math.hypot(x - r.x, y - r.y);
            const k = Math.max(0, 1 - Math.abs(d - age * 380) / 38) * (1 - age / 2);
            if (k > m) m = k;
          }
          const a = (0.05 + v * v * 0.32 + m * 0.65) * (0.2 + 0.8 * fade);
          if (a < 0.02) continue;
          const s = 1 + v * 1.6 + m * 2;
          ctx.globalAlpha = Math.min(a, 1);
          ctx.fillRect(x - s / 2, y - s / 2 + Math.sin(x * 0.018 + t * 1.3) * 4 * v, s, s);
        }
      }
      ctx.globalAlpha = 1;
    }

    function loop(now) {
      draw(now);
      if (visible && !document.hidden && !reduced) raf = requestAnimationFrame(loop);
      else raf = 0;
    }
    function kick() { if (!raf && !reduced) raf = requestAnimationFrame(loop); }

    resize();
    window.addEventListener("resize", () => { resize(); if (reduced) draw(start); });
    hero.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
    hero.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
    hero.addEventListener("pointerdown", (e) => {
      const r = canvas.getBoundingClientRect();
      ripples.push({ x: e.clientX - r.left, y: e.clientY - r.top, t: (performance.now() - start) / 1000 });
    });
    // an idle ripple now and then
    setInterval(() => {
      if (!visible || document.hidden || ripples.length > 2) return;
      ripples.push({ x: w * (0.15 + Math.random() * 0.7), y: h * (0.15 + Math.random() * 0.5), t: (performance.now() - start) / 1000 });
    }, 3800);
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) kick(); }).observe(hero);
    document.addEventListener("visibilitychange", kick);
    if (reduced) draw(start); else kick();
  })();

  /* ------------------------------------------------------------ headline scramble */
  (function scramble() {
    const el = $("#scramble");
    if (!el || reduced) return;
    const text = el.textContent;
    const glyphs = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&";
    // each letter settles at its own moment within the first 0.9 s
    const at = [...text].map((ch) => (ch === " " ? 0 : 150 + Math.random() * 750));
    const t0 = performance.now();
    let done = false;
    const finish = () => { done = true; el.textContent = text; };
    setTimeout(finish, 1200);
    (function tick(now) {
      if (done) return;
      const ms = (now || performance.now()) - t0;
      let out = "";
      for (let i = 0; i < text.length; i++) out += ms >= at[i] ? text[i] : glyphs[(Math.random() * glyphs.length) | 0];
      el.textContent = out;
      if (ms < 950) requestAnimationFrame(tick); else finish();
    })();
  })();

  /* ------------------------------------------------------------ arraylist (the in-game HUD's module list) */
  function arrayList(ul) {
    const lines = new Map();
    const lineH = () => parseFloat(getComputedStyle(ul).getPropertyValue("--line-h")) || 17;
    // entries: [{ name, info }], drawn longest first like the game does
    return function render(entries) {
      const sorted = [...entries].sort((a, b) => label(b).length - label(a).length || a.name.localeCompare(b.name));
      const keep = new Set(sorted.map((e) => e.name));
      for (const [name, li] of lines) {
        if (keep.has(name)) continue;
        lines.delete(name);
        li.classList.add("leave");
        setTimeout(() => li.remove(), reduced ? 0 : 400);
      }
      const step = lineH() + 1;
      sorted.forEach((e, i) => {
        let li = lines.get(e.name);
        if (!li) {
          li = document.createElement("li");
          li.classList.add("enter");
          ul.appendChild(li);
          lines.set(e.name, li);
          void li.offsetWidth; // start from the "enter" state, then slide in
          li.classList.remove("enter");
        }
        const text = label(e);
        if (li.dataset.text !== text) {
          li.dataset.text = text;
          li.textContent = e.name;
          if (e.info) {
            const i2 = document.createElement("i");
            const b = document.createElement("b");
            b.textContent = e.info;
            i2.append(" [", b, "]");
            li.append(i2);
          }
        }
        li.style.top = i * step + "px";
      });
      ul.style.height = sorted.length * step + "px";
    };
  }
  function label(e) { return e.info ? `${e.name} [${e.info}]` : e.name; }

  /* ------------------------------------------------------------ hero HUD */
  (function hud() {
    const render = arrayList($("#heroList"));
    const pool = [
      { name: "AutoCrystal", info: "enemy" }, { name: "Surround" }, { name: "AutoTotem", info: "12" },
      { name: "AutoMine" }, { name: "PacketMine" }, { name: "ElytraFly", info: "Boost" }, { name: "Velocity" },
      { name: "AntiPiston" }, { name: "Nametags" }, { name: "HoleESP" }, { name: "Sprint" }, { name: "ElytraRecast" },
      { name: "AutoArmor" }, { name: "Criticals" }, { name: "Phase" }, { name: "FootESP" },
    ];
    const on = new Set(["AutoCrystal", "Surround", "AutoTotem", "PacketMine", "ElytraFly", "Nametags", "Sprint"]);
    const draw = () => render(pool.filter((m) => on.has(m.name)));
    draw();

    const xyz = $("#xyz"), nether = $("#nether"), tps = $("#tps"), ping = $("#ping"), fps = $("#fps");
    let x = 1204.5, y = 241.0, z = -3381.2, t = 0;
    function stats() {
      t += 1;
      x += 2.7; z -= 1.9; y = 241 + Math.sin(t / 6) * 3;
      xyz.textContent = `${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`;
      nether.textContent = `${(x / 8).toFixed(1)} ${(z / 8).toFixed(1)}`;
      if (t % 4 === 0) {
        tps.textContent = (19.6 + Math.random() * 0.4).toFixed(1);
        ping.textContent = 38 + Math.round(Math.random() * 22) + "ms";
        fps.textContent = 228 + Math.round(Math.random() * 30);
      }
    }
    stats();
    if (reduced) return;
    setInterval(stats, 250);
    setInterval(() => {
      if (document.hidden) return;
      const pick = pool[(Math.random() * pool.length) | 0];
      if (on.has(pick.name) && on.size > 5) on.delete(pick.name);
      else if (on.size < 10) on.add(pick.name);
      draw();
    }, 1500);

    // tilt toward the cursor
    const tilt = $("#tilt .screen");
    const hero = $("#hero");
    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty("--ry", `${(-8 + px * 10).toFixed(2)}deg`);
      tilt.style.setProperty("--rx", `${(4 - py * 8).toFixed(2)}deg`);
    });
    hero.addEventListener("pointerleave", () => { tilt.style.removeProperty("--ry"); tilt.style.removeProperty("--rx"); });
  })();

  /* ------------------------------------------------------------ click GUI */
  const gui = (function clickGui() {
    const data = window.BALI_MODULES || [];
    const panels = $("#guiPanels");
    const desc = $("#guiDesc");
    const search = $("#guiSearch");
    const render = arrayList($("#guiList"));
    const on = new Set(["AutoCrystal", "AutoTotem", "Surround", "AutoMine", "PacketMine", "Nametags", "HUD"]);
    const rows = new Map();
    const IDLE = "Hover a module to see what it does";

    const total = data.reduce((n, c) => n + c.modules.length, 0);
    document.querySelectorAll("[data-total]").forEach((el) => { el.textContent = total; el.dataset.count && (el.dataset.count = total); });

    function idle() { desc.textContent = IDLE; desc.classList.add("idle"); }
    function show(m) { desc.textContent = m.desc; desc.classList.remove("idle"); }
    idle();

    data.forEach((cat, i) => {
      const panel = document.createElement("div");
      panel.className = "panel";
      panel.style.setProperty("--i", i);
      const head = document.createElement("button");
      head.type = "button";
      head.className = "panel-head";
      head.setAttribute("aria-expanded", "true");
      const title = document.createElement("span");
      title.textContent = cat.title;
      const count = document.createElement("span");
      count.textContent = cat.modules.length;
      head.append(title, count);
      head.addEventListener("click", () => {
        const closed = panel.classList.toggle("closed");
        head.setAttribute("aria-expanded", String(!closed));
      });
      const list = document.createElement("div");
      list.className = "panel-rows";
      for (const m of cat.modules) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "mod";
        b.textContent = m.name;
        b.setAttribute("aria-pressed", String(on.has(m.name)));
        b.title = m.desc;
        b.addEventListener("click", () => {
          if (on.has(m.name)) on.delete(m.name); else on.add(m.name);
          b.setAttribute("aria-pressed", String(on.has(m.name)));
          sync();
          show(m);
        });
        b.addEventListener("pointerenter", () => show(m));
        b.addEventListener("focus", () => show(m));
        b.addEventListener("pointerleave", idle);
        list.appendChild(b);
        rows.set(m.name.toLowerCase(), { el: b, panel, count, cat });
      }
      panel.append(head, list);
      panels.appendChild(panel);
    });

    function sync() { render([...on].map((name) => ({ name }))); }
    sync();

    function filter() {
      const q = search.value.trim().toLowerCase();
      const shown = new Map();
      for (const [name, r] of rows) {
        const hit = !q || name.includes(q);
        r.el.classList.toggle("hidden", !hit);
        if (hit) shown.set(r.panel, (shown.get(r.panel) || 0) + 1);
      }
      for (const [, r] of rows) {
        const n = shown.get(r.panel) || 0;
        r.panel.classList.toggle("empty", n === 0);
        r.count.textContent = n;
        if (q && n) r.panel.classList.remove("closed");
      }
    }
    search.addEventListener("input", filter);

    return {
      find(name) {
        search.value = name;
        filter();
        const r = rows.get(name.toLowerCase());
        $("#modules").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        if (r) {
          r.el.classList.remove("flash");
          void r.el.offsetWidth;
          r.el.classList.add("flash");
          const m = r.cat.modules.find((x) => x.name === name);
          if (m) show(m);
        }
      },
    };
  })();

  document.querySelectorAll(".chip[data-find]").forEach((c) => c.addEventListener("click", () => gui.find(c.dataset.find)));

  /* ------------------------------------------------------------ feature card spotlight */
  document.querySelectorAll(".card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  /* ------------------------------------------------------------ background: cursor-lit grid */
  const lit = $("#bgLit");
  if (lit && window.matchMedia("(pointer: fine)").matches) {
    let px = 0, py = 0, queued = false;
    window.addEventListener("pointermove", (e) => {
      px = e.clientX;
      py = e.clientY;
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        lit.style.setProperty("--mx", px + "px");
        lit.style.setProperty("--my", py + "px");
        lit.classList.add("on");
      });
    }, { passive: true });
    document.addEventListener("pointerleave", () => lit.classList.remove("on"));
  }

  /* ------------------------------------------------------------ reveal + count up */
  function countUp(el) {
    const end = Number(el.dataset.count);
    if (!end || reduced) return;
    const t0 = performance.now();
    (function step(now) {
      const p = Math.min(1, (now - t0) / 1100);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  const reveals = document.querySelectorAll(".reveal");
  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.classList.add("in");
        en.target.querySelectorAll("[data-count]").forEach(countUp);
        io.unobserve(en.target);
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    reveals.forEach((el) => io.observe(el));
  }
})();
