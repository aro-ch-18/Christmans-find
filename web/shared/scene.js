// North Pole scene: falling snow (canvas) + Santa's sleigh with reindeer (SVG).
// All art is drawn here in code. Names are set with textContent only.
(function () {
  const CSS = `
  .np-root{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:2147483647}
  .np-snow{position:absolute;inset:0;width:100%;height:100%}
  .np-sleigh{position:absolute;left:0;top:0;width:min(46vw,520px);will-change:transform;filter:drop-shadow(0 6px 10px rgba(0,0,0,.25))}
  .np-leg{transform-box:fill-box;transform-origin:50% 0;animation:np-gallop .42s ease-in-out infinite alternate}
  .np-leg.b{animation-delay:-.21s}
  @keyframes np-gallop{from{transform:rotate(-28deg)}to{transform:rotate(24deg)}}
  .np-nose{animation:np-glow 1s ease-in-out infinite alternate}
  @keyframes np-glow{from{opacity:.55}to{opacity:1}}
  .np-gift{position:absolute;width:64px;will-change:transform}
  .np-tag{position:absolute;transform:translate(-50%,0);background:#fff8ec;color:#7a1f1f;border:2px solid #c9a227;
    border-radius:10px;padding:8px 14px;font:600 18px/1.25 Georgia,'Times New Roman',serif;white-space:nowrap;
    box-shadow:0 8px 24px rgba(0,0,0,.25);opacity:0;transition:opacity .6s ease}
  .np-tag small{display:block;font:500 12px/1.3 system-ui,sans-serif;color:#2f5d3a;letter-spacing:.04em;text-transform:uppercase}
  .np-tag .np-hint{margin-top:4px;color:#7a1f1f;text-transform:none;letter-spacing:0}
  .np-click{pointer-events:auto;cursor:pointer}
  .np-gift.np-click{animation:np-wiggle 1.2s ease-in-out infinite}
  @keyframes np-wiggle{0%,80%,100%{filter:none}90%{filter:drop-shadow(0 0 10px #ffe9a8)}}
  .np-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,86vw);background:#fff8ec;color:#3a1a1a;
    border:3px solid #c9a227;border-radius:16px;padding:22px 24px 18px;box-shadow:0 20px 60px rgba(0,0,0,.4);cursor:default;
    font:500 18px/1.45 Georgia,'Times New Roman',serif}
  .np-card small{display:block;font:600 12px/1.3 system-ui,sans-serif;color:#2f5d3a;letter-spacing:.06em;text-transform:uppercase;margin-bottom:8px}
  .np-card p{margin:0 0 14px;white-space:pre-wrap;overflow-wrap:anywhere}
  .np-card button{font:600 14px system-ui,sans-serif;background:#7a1f1f;color:#fff;border:0;border-radius:8px;padding:7px 16px;cursor:pointer}
  `;

  const DEER = (x, y) => `<g transform="translate(${x} ${y})">
      <path d="M14 44 q-10 -8 -4 -16" stroke="#6b4423" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g class="np-leg"><rect x="18" y="52" width="5" height="26" rx="2.5" fill="#5e3b1e"/></g>
      <g class="np-leg b"><rect x="26" y="52" width="5" height="26" rx="2.5" fill="#6b4423"/></g>
      <g class="np-leg b"><rect x="50" y="52" width="5" height="26" rx="2.5" fill="#5e3b1e"/></g>
      <g class="np-leg"><rect x="58" y="52" width="5" height="26" rx="2.5" fill="#6b4423"/></g>
      <ellipse cx="40" cy="46" rx="30" ry="13" fill="#8b5a2b"/>
      <ellipse cx="42" cy="51" rx="20" ry="6" fill="#c9a27a" opacity=".55"/>
      <path d="M60 42 L72 20 L80 22 L72 46 Z" fill="#8b5a2b"/>
      <ellipse cx="80" cy="20" rx="12" ry="8" fill="#8b5a2b" transform="rotate(12 80 20)"/>
      <path d="M74 12 l-6 -12 M71 6 l-8 -2 M80 11 l4 -13 M83 3 l7 -3" stroke="#d9c3a0" stroke-width="3" fill="none" stroke-linecap="round"/>
      <ellipse cx="72" cy="15" rx="3" ry="5" fill="#6b4423" transform="rotate(-30 72 15)"/>
      <circle cx="81" cy="17" r="1.8" fill="#1d1d1d"/>
      <rect x="56" y="36" width="16" height="6" rx="3" fill="#b8282b" transform="rotate(-50 64 39)"/>
      <circle cx="63" cy="44" r="3" fill="#e8c547"/>
</g>`;

  const SLEIGH_SVG = `
<svg viewBox="0 0 380 130" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <radialGradient id="np-noseglow"><stop offset="0" stop-color="#ff5a4e" stop-opacity=".9"/><stop offset="1" stop-color="#ff5a4e" stop-opacity="0"/></radialGradient>
    <linearGradient id="np-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d33a32"/><stop offset="1" stop-color="#8f1d1a"/></linearGradient>
  </defs>
  <!-- harness -->
  <path d="M112 62 C150 70 170 60 196 58 C230 56 250 60 300 58" stroke="#c9a227" stroke-width="2" fill="none"/>
  <!-- back reindeer -->
  ${DEER(168, 22)}
  <!-- lead reindeer, red nose -->
  ${DEER(272, 14)}
  <circle class="np-nose" cx="364" cy="38" r="12" fill="url(#np-noseglow)"/>
  <circle cx="363" cy="38" r="4" fill="#e3261c"/>
  <!-- sack of gifts -->
  <path d="M18 56 Q10 30 30 22 Q42 18 48 30 Q54 46 46 58 Z" fill="#7a5230"/>
  <rect x="24" y="12" width="14" height="14" rx="2" fill="#2f7d4a" transform="rotate(-12 31 19)"/>
  <rect x="36" y="16" width="12" height="12" rx="2" fill="#2d5fa8" transform="rotate(14 42 22)"/>
  <!-- Santa -->
  <ellipse cx="72" cy="46" rx="18" ry="16" fill="#c8322d"/>
  <rect x="56" y="44" width="32" height="5" fill="#1f1f1f"/>
  <rect x="69" y="43" width="7" height="7" rx="1" fill="#e8c547"/>
  <circle cx="74" cy="24" r="10" fill="#f2c7a2"/>
  <path d="M64 26 Q64 42 74 44 Q86 42 84 26 Q74 32 64 26 Z" fill="#fbfbf7"/>
  <path d="M63 20 Q70 4 88 10 Q80 12 84 20 Z" fill="#c8322d"/>
  <rect x="62" y="18" width="24" height="5" rx="2.5" fill="#fbfbf7"/>
  <circle cx="90" cy="11" r="4" fill="#fbfbf7"/>
  <circle cx="78" cy="23" r="1.4" fill="#2a1a10"/>
  <path d="M86 44 Q98 40 104 50" stroke="#c8322d" stroke-width="7" fill="none" stroke-linecap="round"/>
  <!-- sleigh body -->
  <path d="M6 54 Q4 44 16 44 L96 44 Q112 44 118 34 Q124 30 124 40 Q122 62 104 80 L22 80 Q8 78 6 54 Z" fill="url(#np-red)"/>
  <path d="M12 58 Q60 64 112 54" stroke="#e8c547" stroke-width="3" fill="none"/>
  <path d="M30 80 L28 94 M92 80 L94 94" stroke="#c9a227" stroke-width="4" stroke-linecap="round"/>
  <path d="M0 96 L110 96 Q128 96 128 84" stroke="#c9a227" stroke-width="5" fill="none" stroke-linecap="round"/>
</svg>`;

  const GIFT_SVG = (color, ribbon) => `
<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect x="6" y="24" width="52" height="36" rx="4" fill="${color}"/>
  <rect x="2" y="16" width="60" height="12" rx="3" fill="${color}" stroke="rgba(0,0,0,.15)"/>
  <rect x="28" y="16" width="8" height="44" fill="${ribbon}"/>
  <path d="M32 16 C20 2 8 10 18 16 Z M32 16 C44 2 56 10 46 16 Z" fill="${ribbon}"/>
</svg>`;

  const GIFT_COLORS = [['#2f7d4a', '#e8c547'], ['#2d5fa8', '#fbfbf7'], ['#c8322d', '#e8c547'], ['#6b3fa0', '#f5b6c8']];

  function create(root) {
    if (!document.getElementById('np-style')) {
      const s = document.createElement('style');
      s.id = 'np-style';
      s.textContent = CSS;
      document.head.appendChild(s);
    }
    const layer = document.createElement('div');
    layer.className = 'np-root';
    const canvas = document.createElement('canvas');
    canvas.className = 'np-snow';
    layer.appendChild(canvas);
    (root || document.body).appendChild(layer);
    const ctx = canvas.getContext('2d');

    let W = 0, H = 0, dpr = 1;
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    // ---- snow ----
    const flakes = [];
    const sparkles = [];
    let snowLevel = 0; // 0..1
    function targetFlakes() { return Math.round(snowLevel * Math.min(260, (W * H) / 7000)); }
    function newFlake(top) {
      const r = Math.random() * 2.6 + 0.8;
      return { x: Math.random() * W, y: top ? -10 : Math.random() * H, r, vy: 0.35 + r * 0.32, phase: Math.random() * 6.28, a: 0.55 + Math.random() * 0.45 };
    }

    // ---- sleigh + gifts ----
    let flight = null; // {el, t0, dur, gifted, name, gift, msg}
    const gifts = [];
    let card = null; // the open message card, if any

    let raf = 0;
    function busy() { return snowLevel > 0 || flakes.length > 0 || flight || gifts.length || sparkles.length; }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }

    function frame(now) {
      raf = 0;
      ctx.clearRect(0, 0, W, H);
      const want = targetFlakes();
      while (flakes.length < want) flakes.push(newFlake(flakes.length > want * 0.5));
      const t = now / 1000;
      for (let i = flakes.length - 1; i >= 0; i--) {
        const f = flakes[i];
        f.y += f.vy;
        f.x += Math.sin(t * 0.8 + f.phase) * 0.35 + 0.15;
        if (f.y > H + 6 || f.x > W + 6) {
          if (flakes.length > want) { flakes.splice(i, 1); continue; }
          Object.assign(f, newFlake(true));
        }
        ctx.globalAlpha = f.a;
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(70,95,135,.55)'; // soft rim so flakes show on white apps too
        ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); ctx.stroke();
      }

      if (flight) stepFlight(now);

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const p = sparkles[i];
        p.life -= 1 / 60; p.x += p.vx; p.y += p.vy; p.vy += 0.02;
        if (p.life <= 0) { sparkles.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * p.life, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;

      for (let i = gifts.length - 1; i >= 0; i--) {
        const g = gifts[i];
        if (g.y < g.floor) {
          g.vy += 0.35; g.y = Math.min(g.floor, g.y + g.vy); g.rot += g.spin;
          if (g.y >= g.floor) { g.rot = 0; g.tag.style.opacity = '1'; g.landed = now; if (window.NorthPoleSound) NorthPoleSound.gift(); }
        } else if (g.opened || now - g.landed > g.life) {
          g.el.remove(); g.tag.remove(); gifts.splice(i, 1); continue;
        } else if (now - g.landed > g.life - 700) {
          g.tag.style.opacity = '0'; g.el.style.opacity = '0'; g.el.style.transition = 'opacity .6s';
        }
        g.el.style.transform = `translate(${g.x - 32}px, ${g.y - 64}px) rotate(${g.rot}deg)`;
      }

      if (busy()) raf = requestAnimationFrame(frame);
    }

    function stepFlight(now) {
      const f = flight;
      const p = (now - f.t0) / f.dur;
      const w = f.el.getBoundingClientRect().width || 400;
      if (p >= 1) { f.el.remove(); flight = null; return; }
      const x = -w + p * (W + w);
      const baseY = H * 0.18;
      const y = baseY + Math.sin(p * Math.PI * 2) * H * 0.04 - Math.sin(p * Math.PI) * H * 0.05;
      const tilt = Math.cos(p * Math.PI * 2) * -3;
      f.el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
      // sparkle trail from the runners
      const h = w * (130 / 380);
      for (let k = 0; k < 2; k++) {
        sparkles.push({ x: x + w * 0.05 + Math.random() * 10, y: y + h * 0.72 + Math.random() * 8, vx: -0.6 - Math.random(), vy: Math.random() * 0.6 - 0.3,
          r: 2 + Math.random() * 2.5, life: 1, c: Math.random() < 0.6 ? '#ffe9a8' : '#ffffff' });
      }
      if (f.gift && !f.gifted && p > 0.42) {
        f.gifted = true;
        dropGift(x + w * 0.12, y + h * 0.4, f.name, f.msg);
      }
    }

    function dropGift(x, y, name, msg) {
      const [c, r] = GIFT_COLORS[Math.floor(Math.random() * GIFT_COLORS.length)];
      const el = document.createElement('div');
      el.className = 'np-gift';
      el.innerHTML = GIFT_SVG(c, r); // static art only, no user text
      const tag = document.createElement('div');
      tag.className = 'np-tag';
      const small = document.createElement('small');
      small.textContent = 'Special delivery';
      tag.appendChild(small);
      tag.appendChild(document.createTextNode(name ? `Merry Christmas, ${name}!` : 'Merry Christmas!'));
      const floor = H - 24;
      // A gift with a message can be clicked, and stays longer so people have time to click it.
      // A gift without a message is only decoration and lets clicks pass through.
      const g = { el, tag, x: 0, y, vy: -2, floor, rot: 0, spin: (Math.random() - 0.5) * 6, landed: 0, life: msg ? 30000 : 6500, opened: false };
      if (msg) {
        const hint = document.createElement('small');
        hint.className = 'np-hint';
        hint.textContent = '🎁 Click the gift to open it';
        tag.appendChild(hint);
        el.classList.add('np-click');
        el.addEventListener('click', () => { if (g.landed) openCard(g, msg); });
      }
      const landX = Math.max(190, Math.min(W - 190, x));
      tag.style.left = landX + 'px';
      tag.style.top = (floor - 64 - 70) + 'px';
      layer.appendChild(el); layer.appendChild(tag);
      g.x = landX;
      gifts.push(g);
    }

    function closeCard() { if (card) { card.remove(); card = null; } }

    function openCard(g, msg) {
      g.opened = true;
      closeCard();
      card = document.createElement('div');
      card.className = 'np-card np-click';
      const small = document.createElement('small');
      small.textContent = 'A message from the North Pole';
      const p = document.createElement('p');
      p.textContent = msg; // plain text only
      const btn = document.createElement('button');
      btn.textContent = 'Close';
      btn.addEventListener('click', closeCard);
      card.append(small, p, btn);
      layer.appendChild(card);
      const mine = card;
      setTimeout(() => { if (card === mine) closeCard(); }, 60000);
      if (window.NorthPoleSound) NorthPoleSound.gift();
      kick();
    }

    return {
      setSnow(level) { snowLevel = Math.max(0, Math.min(1, level)); kick(); },
      // Fly across once, taking `dur` ms, and drop a gift for `name`.
      // `startAt` (epoch ms) keeps the flight on the shared clock even if the timer fired late.
      // opts.gift: drop a gift on this flight. opts.msg: the message inside the gift.
      fly(name, dur, line, startAt, opts = {}) {
        if (flight) flight.el.remove();
        const el = document.createElement('div');
        el.className = 'np-sleigh';
        el.innerHTML = SLEIGH_SVG; // static art only
        el.style.transform = 'translate(-9999px,0)';
        layer.appendChild(el);
        const late = startAt ? Math.max(0, Date.now() - startAt) : 0;
        flight = { el, t0: performance.now() - late, dur, gifted: false, name, gift: opts.gift !== false, msg: opts.msg || '' };
        if (window.NorthPoleSound) NorthPoleSound.flight(dur, line || 0);
        kick();
      },
      isBusy: () => !!busy(),
      // True while a gift with a message is waiting to be clicked, or its card is open.
      isHolding: () => !!card || gifts.some((g) => g.life > 6500),
    };
  }

  // Turn a run message into this screen's timeline.
  // run: {start: epoch ms, slot: ms per screen, order: [{desk, name, screens}], msg}.
  // A laptop with two side-by-side displays gets two slots in a row, one per display.
  // opts.screen: which of this laptop's displays this page is on (0 = leftmost).
  function schedule(scene, run, myDesk, opts) {
    const timers = [];
    let live = true;
    const at = (ms, fn) => { const d = ms - Date.now(); if (d > -2000) timers.push(setTimeout(fn, Math.max(0, d))); };
    const screensOf = (o) => o.screens || 1;
    const total = run.order.reduce((n, o) => n + screensOf(o), 0);
    const end = run.start + total * run.slot;
    const idx = run.order.findIndex((o) => o.desk === myDesk);
    const scr = opts.screen || 0;
    const tail = 9000; // time for the last gift tag to fade
    at(run.start - 1500, () => { scene.setSnow(0.35); opts.onActive && opts.onActive(true); });
    if (idx >= 0 && scr < screensOf(run.order[idx])) {
      const seg = run.order.slice(0, idx).reduce((n, o) => n + screensOf(o), 0) + scr; // this screen's place in the route
      const mine = run.start + seg * run.slot;
      at(mine - 2500, () => scene.setSnow(1));
      // The reindeer's nose enters on the left at `mine` and reaches the right edge exactly one
      // slot later, when it enters the next screen. So Santa looks like one sleigh crossing
      // from screen to screen. The flight lasts a bit longer than a slot so the sleigh's
      // tail can leave this screen while the nose is already on the next one.
      const W = window.innerWidth, w = Math.min(W * 0.46, 520); // matches .np-sleigh width
      const dur = run.slot * (W + w) / W;
      // Each screen sings the next line of the song. The gift drops on the laptop's first screen.
      at(mine, () => scene.fly(run.order[idx].name, dur, seg, mine, { gift: scr === 0, msg: run.msg }));
      at(mine + run.slot + 2500, () => scene.setSnow(0.35));
    }
    at(end, () => scene.setSnow(0));
    // Stay visible while a gift with a message waits to be clicked or its card is open.
    const finish = () => {
      if (!live) return;
      if (scene.isHolding()) { timers.push(setTimeout(finish, 1000)); return; }
      opts.onActive && opts.onActive(false);
    };
    at(end + tail, finish);
    return () => { live = false; timers.forEach(clearTimeout); };
  }

  window.NorthPoleScene = { create, schedule };
})();
