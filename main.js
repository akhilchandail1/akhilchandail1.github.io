// Reveal on scroll.
const reveals = document.querySelectorAll('[data-reveal]');
const io = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
}), { rootMargin: '0px 0px -8% 0px' });
reveals.forEach((el) => io.observe(el));

// Hero point cloud of India, drawn from the data behind the india-civ project.
const DATA = 'https://akhilchandail1.github.io/india-civ/data/world.json';

async function cloud() {
  const box = document.getElementById('cloud');
  const canvas = document.getElementById('points');
  const ctx = canvas.getContext('2d');
  const res = await fetch(DATA);
  if (!res.ok) throw new Error(`world.json ${res.status}`);
  const world = await res.json();

  const { radius: R, cols } = world.grid;
  const W = Math.sqrt(3) * R;
  const centre = (i) => {
    const row = Math.floor(i / cols);
    return [(i % cols) * W + (row % 2 ? W / 2 : 0), row * 1.5 * R];
  };
  const land = [];
  world.owner.forEach((o, i) => { if (o >= 0) land.push(i); });
  const xs = land.map((i) => centre(i)[0]);
  const ys = land.map((i) => centre(i)[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
  const span = maxY - minY;
  const maxElev = Math.max(...land.map((i) => world.elev[i]));
  const maxPop = Math.max(...land.map((i) => world.pop[i]));
  const height = {
    terrain: (i) => Math.sqrt(Math.max(0, world.elev[i]) / maxElev) * 0.17,
    pop: (i) => Math.pow(world.pop[i] / maxPop, 0.5) * 0.32,
  };

  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const PER = window.innerWidth < 700 ? 8 : 14;
  const pts = [];
  for (const i of land) {
    const [cx, cy] = centre(i);
    for (let k = 0; k < PER; k++) {
      const x = (cx + (rand() - 0.5) * W - midX) / span;
      const y = (cy + (rand() - 0.5) * 1.6 * R - midY) / span;
      const scatter = 0.85 + rand() * 0.3;
      pts.push({ x, y, i, scatter, z: height.terrain(i) * scatter });
    }
  }

  const css = getComputedStyle(document.documentElement);
  const token = (n) => css.getPropertyValue(n).trim();
  const colours = [token('--point-lo'), token('--point-mid'), token('--point-hi'), token('--color-accent')];

  const marks = [...box.querySelectorAll('.callout')].map((el) => {
    const i = Number(el.dataset.cell);
    const [cx, cy] = centre(i);
    return { el, i, x: (cx - midX) / span, y: (cy - midY) / span, z: height.terrain(i) };
  });

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let layer = 'terrain', paused = still.matches, visible = true, clock = 2.6, last = 0, frame = 0;
  let tiltX = 0, tiltY = 0, aimX = 0, aimY = 0, w = 0, h = 0, wide = true;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = box.clientWidth; h = box.clientHeight;
    wide = window.matchMedia('(min-width: 60.01rem)').matches;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project(x, y, z, yaw, pitch) {
    const rx = x * Math.cos(yaw) - y * Math.sin(yaw);
    const ry = x * Math.sin(yaw) + y * Math.cos(yaw);
    const sy = ry * Math.cos(pitch) - z * Math.sin(pitch);
    const depth = ry * Math.sin(pitch) + z * Math.cos(pitch);
    const f = 2.4 / (2.4 - depth);
    const size = Math.min(h * 1.04, w * (wide ? 0.62 : 1.02));
    const ox = wide ? Math.min(w * 0.71, w / 2 + 380) : w / 2;
    return [ox + rx * f * size, h * 0.53 + sy * f * size, depth, f];
  }

  function draw() {
    const yaw = Math.sin(clock * 0.16) * 0.2 + tiltX;
    const pitch = 0.74 + tiltY;
    const sweep = ((clock % 7) / 7) * 1.5 - 0.75;
    const target = height[layer];
    ctx.clearRect(0, 0, w, h);
    const buckets = [[], [], [], []];
    let moving = false;
    for (const p of pts) {
      const goal = target(p.i) * p.scatter;
      if (Math.abs(goal - p.z) > 0.0005) { p.z += still.matches ? goal - p.z : (goal - p.z) * 0.09; moving = true; }
      const [sx, sy, , f] = project(p.x, p.y, p.z, yaw, pitch);
      const lit = Math.abs(p.y - sweep);
      let tone = p.z > 0.075 ? 2 : p.z > 0.04 ? 1 : 0;
      if (lit < 0.012) tone = 3; else if (lit < 0.055) tone = 2;
      buckets[tone].push(sx, sy, (tone === 0 ? 1.25 : 1.55) * f * f);
    }
    buckets.forEach((b, t) => {
      ctx.fillStyle = colours[t];
      ctx.globalAlpha = t === 0 ? 0.9 : 1;
      for (let k = 0; k < b.length; k += 3) ctx.fillRect(b[k], b[k + 1], b[k + 2], b[k + 2]);
    });
    ctx.globalAlpha = 1;
    for (const m of marks) {
      m.z += (target(m.i) - m.z) * (still.matches ? 1 : 0.09);
      const [sx, sy] = project(m.x, m.y, m.z, yaw, pitch);
      m.el.hidden = false;
      m.el.style.transform = `translate(${sx}px, ${sy}px)`;
    }
    return moving;
  }

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    if (!paused) clock += dt;
    tiltX += (aimX - tiltX) * 0.06; tiltY += (aimY - tiltY) * 0.06;
    const moving = draw();
    if (visible && (!paused || moving)) frame = requestAnimationFrame(tick);
  }
  const run = () => { if (!frame) { last = 0; frame = requestAnimationFrame(tick); } };

  resize(); draw(); run();
  new ResizeObserver(() => { resize(); draw(); }).observe(box);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); }).observe(box);
  box.parentElement.addEventListener('pointermove', (e) => {
    if (paused || e.pointerType !== 'mouse') return;
    aimX = (e.clientX / window.innerWidth - 0.5) * 0.22;
    aimY = (e.clientY / window.innerHeight - 0.5) * 0.14;
  });

  const controls = document.getElementById('controls');
  const pause = document.getElementById('pause');
  controls.hidden = false;
  const label = () => { pause.textContent = paused ? 'Play' : 'Pause'; pause.setAttribute('aria-pressed', String(paused)); };
  label();
  pause.addEventListener('click', () => { paused = !paused; label(); run(); });
  controls.addEventListener('change', (e) => { layer = e.target.value; run(); });
}

cloud().catch((err) => {
  console.warn('Point cloud unavailable:', err);
  document.getElementById('cloud').hidden = true;
});
