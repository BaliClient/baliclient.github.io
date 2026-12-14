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
    document.dispatchEvent(new CustomEvent("bali-accent", { detail: hex })); // the GUI's ClickGUI > Accent follows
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
  setAccent(saved && /^#[0-9a-f]{6}$/i.test(saved) ? saved.toLowerCase() : ACCENTS[0], false); // any color from the GUI's Accent picker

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
  // The in-game ClickGUI in its three styles (ClickGUI > Style): Modern (one window), Panels (the same look, a panel
  // per category) and Legacy (the old panels). Every module's real settings come from modules.js, which the
  // sitedump gametest writes from the mod itself, along with when each setting is shown.
  const gui = (function clickGui() {
    const data = window.BALI_MODULES || [];
    const box = $("#gui");
    const view = $("#guiView");
    const desc = $("#guiDesc");
    const search = $("#guiSearch");
    const styleSwitch = $("#styleSwitch");
    const renderList = arrayList($("#guiList"));
    const ICONS = ["☠", "➶", "◎", "☻", "✦", "≡"].map((c) => c + "︎");
    const IDLE = "Hover a module or a setting to see what it does";
    const version = ((($(".badge") || {}).textContent || "").match(/\d+\.\d+\.\d+/) || [""])[0];

    const total = data.reduce((n, c) => n + c.modules.length, 0);
    document.querySelectorAll("[data-total]").forEach((el) => { el.textContent = total; el.dataset.count && (el.dataset.count = total); });

    /* ---- state */
    const mods = new Map(); // name -> { m, cat, ci, on, drawn, key, vals }
    data.forEach((cat, ci) => cat.modules.forEach((m) => {
      const vals = new Map();
      for (const s of m.settings || []) vals.set(s.n, Array.isArray(s.v) ? [...s.v] : s.v);
      mods.set(m.name, { m, cat, ci, on: false, drawn: m.drawn !== false, key: m.key || "none", vals });
    }));
    for (const n of ["AutoCrystal", "AutoTotem", "Surround", "AutoMine", "PacketMine", "Nametags", "HUD"]) if (mods.has(n)) mods.get(n).on = true;

    let style = "Modern", cat = 0, selected = mods.has("AutoCrystal") ? "AutoCrystal" : null, q = "";
    const expanded = new Set(), folded = new Set();
    let live = new Map(); // "Module/Setting" -> [update(value)]
    let liveRows = new Map(); // module -> [{ s, el }] for visibility
    const cg = mods.get("ClickGUI");

    /* ---- helpers */
    function el(tag, cls, text) {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      if (tag === "button") e.type = "button";
      return e;
    }
    function idle() { desc.textContent = IDLE; desc.classList.add("idle"); }
    function show(text) { desc.textContent = text; desc.classList.remove("idle"); }
    function hover(node, text) {
      node.addEventListener("pointerenter", () => show(text()));
      node.addEventListener("focus", () => show(text()));
      node.addEventListener("pointerleave", idle);
    }
    function visible(st, s) {
      if (s.hidden) return false;
      if (!s.c) return true;
      const cur = s.c.s.map((n) => String(st.vals.get(n)));
      return s.c.ok.some((row) => row.every((v, i) => v === cur[i]));
    }
    function fmtNum(s, v) { // NumberSetting.displayValue
      if (s.step >= 1 && Number.isInteger(v)) return String(v);
      let t = v.toFixed(2);
      if (t.endsWith("0")) t = t.slice(0, -1);
      return t;
    }
    function snap(s, v) {
      const n = Math.round((v - s.min) / s.step) * s.step + s.min;
      return Math.min(s.max, Math.max(s.min, Number(n.toFixed(6))));
    }
    function watch(st, n, f) {
      const k = st.m.name + "/" + n;
      if (!live.has(k)) live.set(k, []);
      live.get(k).push(f);
      f(st.vals.get(n));
    }
    function setVal(st, s, v) {
      st.vals.set(s.n, v);
      for (const f of live.get(st.m.name + "/" + s.n) || []) f(v);
      for (const r of liveRows.get(st.m.name) || []) r.el.classList.toggle("hidden", !visible(st, r.s));
      if (st === cg) clickGuiChanged(s.n, v);
    }
    function setting(st, n) { return (st.m.settings || []).find((s) => s.n === n); }
    function setOn(st, v) {
      st.on = v;
      view.querySelectorAll("[data-on]").forEach((e) => { if (e.dataset.on === st.m.name) e.classList.toggle("on", v); });
      view.querySelectorAll("[data-sw]").forEach((e) => { if (e.dataset.sw === st.m.name) e.setAttribute("aria-checked", String(v)); });
      counts();
      sync();
    }
    function counts() {
      view.querySelectorAll("[data-cat-count]").forEach((e) => {
        const c = data[Number(e.dataset.catCount)];
        const on = c.modules.filter((m) => mods.get(m.name).on).length;
        const f = e.dataset.fmt;
        e.textContent = f === "pill" ? (on ? on : "") : f === "of" ? `${on} of ${c.modules.length} on` : `${on}/${c.modules.length}`;
      });
    }
    function sw(st) {
      const s = el("span", "sw");
      s.dataset.on = st.m.name;
      s.classList.toggle("on", st.on);
      s.append(el("i"));
      return s;
    }
    function matches() {
      const out = [];
      for (const c of data) for (const m of c.modules) if (m.name.toLowerCase().includes(q)) out.push(mods.get(m.name));
      return out;
    }

    /* ---- the enum dropdown */
    let menu = null;
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    function openMenu(anchor, options, cur, pick) {
      closeMenu();
      menu = el("div", "dd-menu");
      menu.setAttribute("role", "listbox");
      for (const o of options) {
        const b = el("button", "dd-item" + (o === cur ? " cur" : ""), o);
        b.setAttribute("role", "option");
        b.addEventListener("click", (e) => { e.stopPropagation(); pick(o); closeMenu(); anchor.focus(); });
        menu.append(b);
      }
      box.append(menu);
      const r = anchor.getBoundingClientRect(), g = box.getBoundingClientRect();
      menu.style.minWidth = r.width + "px";
      let top = r.bottom - g.top + 4;
      if (top + menu.offsetHeight > g.height - 8) top = r.top - g.top - menu.offsetHeight - 4;
      menu.style.top = Math.max(8, top) + "px";
      menu.style.left = Math.max(8, Math.min(r.right - g.left - menu.offsetWidth, g.width - menu.offsetWidth - 8)) + "px";
      (menu.querySelector(".cur") || menu.firstChild).focus({ preventScroll: true });
    }
    document.addEventListener("click", closeMenu);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
    view.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);

    /* ---- key binds */
    function keyName(e) {
      const c = e.code || "";
      if (/^Key[A-Z]$/.test(c)) return c.slice(3);
      if (/^Digit\d$/.test(c)) return c.slice(5);
      if (/^F\d+$/.test(c)) return c;
      const mod = c.match(/^(Shift|Control|Alt|Meta)(Left|Right)$/);
      if (mod) return `${mod[2]} ${mod[1] === "Meta" ? "Super" : mod[1]}`;
      if (c.startsWith("Numpad")) return "Keypad " + c.slice(6);
      if (c.startsWith("Arrow")) return c.slice(5);
      const named = { Space: "Space", Enter: "Enter", Tab: "Tab", CapsLock: "Caps Lock", Insert: "Insert", Home: "Home", End: "End", PageUp: "Page Up", PageDown: "Page Down" };
      return named[c] || (e.key && e.key.length === 1 ? e.key.toUpperCase() : e.key || c);
    }
    let capturing = null;
    function capture(st, btn, label) {
      if (capturing) capturing();
      const before = label.textContent;
      label.textContent = "press a key…";
      btn.classList.add("capturing");
      const done = (name) => {
        cleanup();
        if (name != null) st.key = name;
        for (const f of live.get(st.m.name + "/#key") || []) f(st.key);
        if (name == null) label.textContent = before;
      };
      const onKey = (e) => {
        e.preventDefault();
        e.stopPropagation();
        done(e.key === "Escape" ? null : e.key === "Backspace" || e.key === "Delete" ? "none" : keyName(e));
      };
      const onDown = (e) => {
        if (e.button >= 3) { e.preventDefault(); done("Mouse " + (e.button + 1)); } else if (!btn.contains(e.target)) done(null);
      };
      function cleanup() {
        capturing = null;
        btn.classList.remove("capturing");
        window.removeEventListener("keydown", onKey, true);
        window.removeEventListener("mousedown", onDown, true);
      }
      capturing = () => done(null);
      window.addEventListener("keydown", onKey, true);
      window.addEventListener("mousedown", onDown, true);
    }

    /* ---- setting rows (shared by every style) */
    function settingRow(st, s) {
      const row = el("div", "set set-" + s.t);
      hover(row, () => (s.d ? `${s.n}: ${s.d}` : st.m.desc));
      const name = el("span", "set-name", s.n);
      if (s.t === "bool") {
        const b = el("button", "set-line");
        b.setAttribute("role", "switch");
        const k = el("span", "sw");
        k.append(el("i"));
        b.append(name, k);
        b.addEventListener("click", () => setVal(st, s, !st.vals.get(s.n)));
        watch(st, s.n, (v) => { k.classList.toggle("on", !!v); b.setAttribute("aria-checked", String(!!v)); });
        row.append(b);
      } else if (s.t === "num") {
        const top = el("div", "set-line");
        const out = el("span", "set-val");
        top.append(name, out);
        const r = el("input", "slider");
        Object.assign(r, { type: "range", min: s.min, max: s.max, step: s.step });
        r.setAttribute("aria-label", s.n);
        r.addEventListener("input", () => setVal(st, s, snap(s, parseFloat(r.value))));
        watch(st, s.n, (v) => {
          out.textContent = fmtNum(s, v);
          if (parseFloat(r.value) !== v) r.value = v;
          r.style.setProperty("--p", ((v - s.min) / (s.max - s.min || 1)) * 100 + "%");
        });
        row.append(top, r);
      } else if (s.t === "enum") {
        const line = el("div", "set-line");
        const b = el("button", "dd");
        b.setAttribute("aria-haspopup", "listbox");
        b.setAttribute("aria-label", s.n);
        const t = el("span");
        b.append(t, el("i", "caret"));
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          if (menu) { closeMenu(); return; }
          openMenu(b, s.o, st.vals.get(s.n), (v) => setVal(st, s, v));
        });
        b.addEventListener("contextmenu", (e) => { // right click cycles, like in game
          e.preventDefault();
          setVal(st, s, s.o[(s.o.indexOf(st.vals.get(s.n)) + 1) % s.o.length]);
        });
        watch(st, s.n, (v) => { t.textContent = v; });
        line.append(name, b);
        row.append(line);
      } else if (s.t === "color") {
        const line = el("label", "set-line");
        const b = el("span", "color-btn");
        const chip = el("i");
        const hex = el("span");
        const input = el("input");
        input.type = "color";
        input.setAttribute("aria-label", s.n);
        b.append(chip, hex, input);
        input.addEventListener("input", () => {
          const a = String(st.vals.get(s.n) || "#FFFFFFFF").slice(1, 3);
          setVal(st, s, ("#" + a + input.value.slice(1)).toUpperCase());
        });
        watch(st, s.n, (v) => {
          const rgb = String(v).slice(3);
          chip.style.background = "#" + rgb + String(v).slice(1, 3);
          hex.textContent = "#" + rgb;
          input.value = "#" + rgb.toLowerCase();
        });
        line.append(name, b);
        row.append(line);
      } else if (s.t === "text") {
        const line = el("label", "set-line");
        const input = el("input", "text-in");
        input.maxLength = s.max || 256;
        input.spellcheck = false;
        input.setAttribute("aria-label", s.n);
        input.addEventListener("input", () => setVal(st, s, input.value));
        watch(st, s.n, (v) => { if (input.value !== v) input.value = v; });
        line.append(name, input);
        row.append(line);
      } else {
        const line = el("div", "set-line");
        const v = st.vals.get(s.n);
        const list = Array.isArray(v) ? v.map((x) => String(x).replace(/^minecraft:/, "")) : [];
        const chip = el("span", "chip-n", Array.isArray(v) ? `${list.length} block${list.length === 1 ? "" : "s"}` : String(v));
        if (list.length) chip.title = list.join(", ");
        line.append(name, chip);
        row.append(line);
      }
      row.classList.toggle("hidden", !visible(st, s));
      if (!liveRows.has(st.m.name)) liveRows.set(st.m.name, []);
      liveRows.get(st.m.name).push({ s, el: row });
      return row;
    }
    function bindRow(st, pill) {
      const b = el("button", pill ? "pillbtn" : "set-line");
      const k = el(pill ? "b" : "span", pill ? null : "set-val");
      b.append(pill ? "Bind " : el("span", "set-name", "Bind"), k);
      b.addEventListener("click", (e) => { e.stopPropagation(); capture(st, b, k); });
      watch(st, "#key", () => { k.textContent = st.key; });
      hover(b, () => `Bind: the key that toggles ${st.m.name}. Click, then press a key (Backspace clears)`);
      if (pill) return b;
      const row = el("div", "set set-bind");
      row.append(b);
      return row;
    }
    function drawnRow(st, pill) {
      const b = el("button", pill ? "pillbtn" : "set-line");
      b.setAttribute("role", "switch");
      const k = pill ? el("i", "dot") : el("span", "sw");
      if (!pill) k.append(el("i"));
      if (pill) b.append(k, "Shown in HUD"); else b.append(el("span", "set-name", "Shown in HUD"), k);
      const upd = () => {
        k.classList.toggle("on", st.drawn);
        b.classList.toggle("on", st.drawn);
        b.setAttribute("aria-checked", String(st.drawn));
      };
      b.addEventListener("click", () => {
        st.drawn = !st.drawn;
        for (const f of live.get(st.m.name + "/#drawn") || []) f();
        sync();
      });
      watch(st, "#drawn", upd);
      hover(b, () => `Shown in HUD: list ${st.m.name} in the HUD's module list while it's on`);
      if (pill) return b;
      const row = el("div", "set set-drawn");
      row.append(b);
      return row;
    }
    function settingsList(st) {
      const list = el("div", "sets");
      for (const s of st.m.settings || []) list.append(settingRow(st, s));
      return list;
    }

    /* ---- Modern: one window */
    let detail = null;
    function renderModern() {
      const w = el("div", "mw");
      const side = el("aside", "mw-side");
      const logo = el("div", "mw-logo rgbp", "Bali");
      logo.append(el("small", null, version));
      const nav = el("nav", "mw-cats");
      nav.setAttribute("aria-label", "Categories");
      data.forEach((c, i) => {
        const b = el("button", "mw-cat rgbp" + (i === cat && !q ? " cur" : ""));
        const pill = el("b", "pill");
        pill.dataset.catCount = i;
        pill.dataset.fmt = "pill";
        b.append(el("i", "ico", ICONS[i % ICONS.length]), el("span", null, c.title), pill);
        b.addEventListener("click", () => { cat = i; q = ""; search.value = ""; render(); });
        nav.append(b);
      });
      side.append(logo, nav);

      const list = el("section", "mw-list");
      const head = el("header", "mw-head");
      const items = q ? matches() : data[cat].modules.map((m) => mods.get(m.name));
      const sub = el("span");
      if (q) sub.textContent = `${items.length} found`;
      else { sub.dataset.catCount = cat; sub.dataset.fmt = "of"; }
      head.append(el("h4", null, q ? "Search" : data[cat].title), sub);
      const rows = el("div", "mw-rows");
      for (const st of items) rows.append(modernRow(st, !!q));
      if (!items.length) rows.append(el("p", "mw-empty", "No modules match"));
      list.append(head, rows);

      detail = el("section", "mw-detail");
      fillDetail();
      w.append(side, list, detail);
      return w;
    }
    function modernRow(st, withCat) {
      const b = el("button", "mrow rgbp" + (st.on ? " on" : "") + (selected === st.m.name ? " cur" : ""));
      b.dataset.on = st.m.name;
      b.dataset.mod = st.m.name;
      const name = el("span", "mrow-name", st.m.name);
      if (withCat) name.append(el("small", null, st.cat.title));
      b.append(name, sw(st));
      b.addEventListener("click", (e) => { if (e.target.closest(".sw")) setOn(st, !st.on); else select(st); });
      b.addEventListener("contextmenu", (e) => { e.preventDefault(); select(st); });
      hover(b, () => st.m.desc);
      return b;
    }
    function select(st) {
      selected = st.m.name;
      view.querySelectorAll(".mrow").forEach((r) => r.classList.toggle("cur", r.dataset.mod === selected));
      if (detail) fillDetail();
      phases();
    }
    function fillDetail() {
      live = new Map();
      liveRows = new Map();
      detail.replaceChildren();
      const st = mods.get(selected);
      if (!st) { detail.append(el("p", "mw-empty", "Pick a module to see its settings")); return; }
      const head = el("header", "mw-dhead");
      const big = el("button", "big-sw");
      big.setAttribute("role", "switch");
      big.setAttribute("aria-label", "Turn " + st.m.name + " on or off");
      big.dataset.sw = st.m.name;
      big.setAttribute("aria-checked", String(st.on));
      big.append(sw(st));
      big.addEventListener("click", () => setOn(st, !st.on));
      head.append(el("h4", null, st.m.name), big);
      const pills = el("div", "pills");
      pills.append(bindRow(st, true), drawnRow(st, true));
      const sets = el("div", "mw-sets");
      if ((st.m.settings || []).length) sets.append(settingsList(st));
      else sets.append(el("p", "mw-empty", "No settings"));
      detail.append(head, el("p", "mw-desc", st.m.desc), pills, sets);
    }

    /* ---- Panels and Legacy: a panel per category */
    function renderPanels(legacy) {
      live = new Map();
      liveRows = new Map();
      const w = el("div", "pw" + (legacy ? " legacy" : ""));
      const panels = []; // [element, estimated height]
      data.forEach((c, i) => {
        const items = c.modules.map((m) => mods.get(m.name)).filter((st) => !q || st.m.name.toLowerCase().includes(q));
        if (q && !items.length) return;
        const p = el("div", "pp rgbp");
        p.style.setProperty("--i", i);
        const open = !!q || !folded.has(i);
        const h = el("button", "pp-head");
        h.setAttribute("aria-expanded", String(open));
        const count = el("b", "pp-count");
        if (q) count.textContent = items.length;
        else { count.dataset.catCount = i; count.dataset.fmt = "slash"; }
        h.append(el("i", "ico", ICONS[i % ICONS.length]), el("span", "pp-title", c.title), count);
        const fold = (e) => {
          e.preventDefault();
          if (q) return;
          if (folded.has(i)) folded.delete(i); else folded.add(i);
          render();
        };
        h.addEventListener("click", fold);
        h.addEventListener("contextmenu", fold);
        const body = el("div", "pp-body");
        if (open) {
          for (const st of items) {
            body.append(panelRow(st));
            if (expanded.has(st.m.name)) body.append(panelSettings(st, false));
          }
        }
        p.append(h, body);
        panels.push([p, 40 + items.length * 31]); // by size unfolded, so folding or opening settings never moves other panels
      });
      if (!panels.length) {
        w.append(el("p", "mw-empty", "No modules match"));
        return w;
      }
      // columns, each panel under the shortest so far (as the game lays Panels out the first time)
      const gap = legacy ? 10 : 12, cols = Math.min(panels.length, panelColumns());
      const col = [];
      for (let k = 0; k < cols; k++) {
        const c = el("div", "pcol");
        w.append(c);
        col.push([c, 0]);
      }
      for (const [p, est] of panels) {
        const c = col.reduce((a, b) => (b[1] < a[1] ? b : a));
        c[0].append(p);
        c[1] += est + gap;
      }
      return w;
    }
    function panelColumns() {
      const legacy = style === "Legacy", gap = legacy ? 10 : 12, width = view.clientWidth || 900;
      const w = width < 520 ? 160 : legacy ? 164 : 196;
      return Math.max(1, Math.floor((width + gap) / (w + gap)));
    }
    let lastCols = 0;
    window.addEventListener("resize", () => requestAnimationFrame(() => {
      if (style === "Modern") return;
      const n = panelColumns();
      if (n !== lastCols) render();
    }));
    function panelRow(st) {
      const name = st.m.name;
      const b = el("button", "prow rgbp" + (st.on ? " on" : "") + (expanded.has(name) ? " open" : ""));
      b.dataset.on = name;
      b.dataset.mod = name;
      b.setAttribute("aria-expanded", String(expanded.has(name)));
      b.append(el("span", "prow-name", name), sw(st));
      b.addEventListener("click", () => setOn(st, !st.on));
      b.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        const next = b.nextElementSibling;
        if (expanded.has(name)) {
          expanded.delete(name);
          if (next && next.classList.contains("pp-sets") && !next.classList.contains("closing")) close(next);
        } else {
          expanded.add(name);
          b.after(panelSettings(st, true));
        }
        b.classList.toggle("open", expanded.has(name));
        b.setAttribute("aria-expanded", String(expanded.has(name)));
        phases();
      });
      hover(b, () => st.m.desc);
      return b;
    }
    function panelSettings(st, animate) {
      const s = el("div", "pp-sets");
      s.append(settingsList(st), bindRow(st, false), drawnRow(st, false));
      if (animate && !reduced) {
        requestAnimationFrame(() => s.animate([{ height: "0px", opacity: 0 }, { height: s.offsetHeight + "px", opacity: 1 }], { duration: 200, easing: "cubic-bezier(.2,.7,.2,1)" }));
      }
      return s;
    }
    function close(s) {
      if (reduced) { s.remove(); return; }
      s.classList.add("closing");
      s.animate([{ height: s.offsetHeight + "px", opacity: 1 }, { height: "0px", opacity: 0 }], { duration: 160, easing: "ease-in", fill: "forwards" }).onfinish = () => s.remove();
      setTimeout(() => s.remove(), 260); // if the animation never finishes (background tab)
    }

    /* ---- render + style */
    function render() {
      closeMenu();
      detail = null;
      view.replaceChildren(style === "Modern" ? renderModern() : renderPanels(style === "Legacy"));
      view.dataset.style = style;
      lastCols = style === "Modern" ? 0 : panelColumns();
      counts();
      phases();
    }
    function setStyle(s) {
      style = s;
      styleSwitch.querySelectorAll("button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.style === s)));
      try { localStorage.setItem("bali-style", s); } catch (e) { /* ignore */ }
      render();
    }
    styleSwitch.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      if (cg && setting(cg, "Style")) setVal(cg, setting(cg, "Style"), b.dataset.style);
      else setStyle(b.dataset.style);
    }));

    /* ---- ClickGUI's own settings drive this GUI: Style, Accent, RGB */
    function hsv(hex) {
      const n = parseInt(hex.slice(-6), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      let h = 0;
      if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return [((h / 6) + 1) % 1, max ? d / max : 0, max];
    }
    function rgb() {
      const on = !!(cg && cg.vals.get("RGB"));
      box.classList.toggle("rgb", on);
      if (!on) return;
      let [h, s, v] = hsv(String(cg.vals.get("Accent") || "#FF2BB5C9"));
      if (s < 0.12) s = 0.65; // a grey accent still gives a rainbow, as in game
      if (v < 0.2) v = 0.9;
      const l = v * (1 - s / 2), sl = l === 0 || l === 1 ? 0 : (v - l) / Math.min(l, 1 - l);
      box.style.setProperty("--h0", (h * 360).toFixed(1));
      box.style.setProperty("--rgb-s", (sl * 100).toFixed(1) + "%");
      box.style.setProperty("--rgb-l", (l * 100).toFixed(1) + "%");
      box.style.setProperty("--rgb-speed", cg.vals.get("RGB Speed") || 1);
      box.style.setProperty("--wave", cg.vals.get("RGB Wave") ?? 0.5);
      phases();
    }
    // with RGB on, every part gets its own place in the rainbow (in game: (x + y) / 400 in the GUI, line / 20 in the HUD)
    function phases() {
      if (!box.classList.contains("rgb")) return;
      const g = box.getBoundingClientRect();
      view.querySelectorAll(".rgbp").forEach((e) => {
        const r = e.getBoundingClientRect();
        e.style.setProperty("--ph", ((r.left - g.left + r.top - g.top) / 800).toFixed(3));
      });
    }
    let syncing = false;
    function clickGuiChanged(n, v) {
      if (n === "Style") setStyle(v);
      else if (n === "Accent") {
        const hex = "#" + String(v).slice(3).toLowerCase();
        if (!syncing) { syncing = true; setAccent(hex, true); syncing = false; }
        rgb();
      } else if (n.startsWith("RGB")) rgb();
    }
    document.addEventListener("bali-accent", (e) => { // the swatches above
      if (syncing || !cg || !setting(cg, "Accent")) return;
      syncing = true;
      setVal(cg, setting(cg, "Accent"), ("#FF" + e.detail.slice(1)).toUpperCase());
      syncing = false;
    });
    window.addEventListener("resize", phases);
    view.addEventListener("scroll", () => requestAnimationFrame(phases), true);

    /* ---- HUD list */
    function sync() {
      renderList([...mods.values()].filter((st) => st.on && st.drawn).map((st) => ({ name: st.m.name })));
      const lis = [...$("#guiList").children].filter((li) => !li.classList.contains("leave"));
      lis.sort((a, b) => parseFloat(a.style.top) - parseFloat(b.style.top));
      lis.forEach((li, i) => { li.classList.add("rgbp"); li.style.setProperty("--ph", (i / 20).toFixed(3)); });
    }

    /* ---- search */
    search.addEventListener("input", () => { q = search.value.trim().toLowerCase(); render(); });

    /* ---- start */
    if (cg) {
      const acc = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
      if (/^#[0-9a-f]{6}$/i.test(acc) && setting(cg, "Accent")) cg.vals.set("Accent", ("#FF" + acc.slice(1)).toUpperCase());
    }
    let savedStyle = null;
    try { savedStyle = localStorage.getItem("bali-style"); } catch (e) { /* ignore */ }
    const startStyle = ["Modern", "Panels", "Legacy"].includes(savedStyle) ? savedStyle : "Modern";
    if (cg) cg.vals.set("Style", startStyle);
    idle();
    setStyle(startStyle);
    sync();

    return {
      find(name) {
        const st = mods.get(name);
        search.value = name;
        q = name.toLowerCase();
        if (st) { selected = name; cat = st.ci; }
        render();
        $("#modules").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        const row = view.querySelector(`[data-mod="${name}"]`);
        if (row) {
          row.classList.remove("flash");
          void row.offsetWidth;
          row.classList.add("flash");
        }
        if (st) show(st.m.desc);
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
