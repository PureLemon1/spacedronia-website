// Animated deep-space starfield: stars shine once, fade out completely, relocate, and repeat

export function initStarfield() {
  const canvas = document.getElementById('starfield-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stars = [];
  let lastTime = 0;

  function spawnStar(w, h, stagger = false) {
    const tint = Math.random();
    const duration = 2400 + Math.random() * 4200; // 2.4s to 6.6s single shine cycle
    const delay = 200 + Math.random() * 3200;     // dark pause before appearing at new spot
    const totalCycle = duration + delay;

    return {
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.4 + 0.4,
      maxAlpha: Math.random() * 0.65 + 0.3,
      duration,
      delay,
      age: stagger ? Math.random() * totalCycle : 0,
      color:
        tint < 0.14
          ? '255, 200, 128'
          : tint < 0.28
            ? '130, 232, 224'
            : '220, 235, 255',
    };
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.min(240, Math.max(60, Math.floor((canvas.width * canvas.height) / 6200)));
    stars = Array.from({ length: count }, () => spawnStar(canvas.width, canvas.height, true));
  }

  function drawStatic() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      ctx.fillStyle = `rgba(${s.color}, ${(s.maxAlpha * 0.6).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now) {
    if (!lastTime) lastTime = now;
    const dt = Math.min(100, Math.max(0, now - lastTime));
    lastTime = now;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.age += dt;

      if (s.age >= s.delay + s.duration) {
        stars[i] = spawnStar(canvas.width, canvas.height, false);
        continue;
      }

      if (s.age <= s.delay) continue;

      const t = (s.age - s.delay) / s.duration; // 0 -> 1
      const glow = Math.pow(Math.sin(t * Math.PI), 1.35); // smooth fade in -> peak shine -> fade out to 0
      const a = s.maxAlpha * glow;
      if (a <= 0.005) continue;

      ctx.fillStyle = `rgba(${s.color}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (0.75 + 0.35 * glow), 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', () => {
    resize();
    if (reducedMotion) drawStatic();
  });

  resize();
  if (reducedMotion) {
    drawStatic();
  } else {
    requestAnimationFrame(draw);
  }
}
