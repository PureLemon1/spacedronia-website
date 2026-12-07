// Lightweight animated deep-space starfield matching Spacedronia's night & solar map screens

export function initStarfield() {
  const canvas = document.getElementById('starfield-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let stars = [];

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.min(280, Math.floor((canvas.width * canvas.height) / 5200));
    stars = Array.from({ length: count }, () => {
      const tint = Math.random();
      return {
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.35 + 0.3,
        alpha: Math.random() * 0.65 + 0.2,
        speed: Math.random() * 0.014 + 0.004,
        phase: Math.random() * Math.PI * 2,
        color: tint < 0.14 ? '255, 200, 128' : tint < 0.28 ? '130, 232, 224' : '220, 235, 255',
      };
    });
  }

  function draw(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of stars) {
      const a = Math.max(0.08, Math.min(1, s.alpha + Math.sin(time * s.speed * 0.05 + s.phase) * 0.22));
      ctx.fillStyle = `rgba(${s.color}, ${a})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }

  window.addEventListener('resize', resize);
  resize();
  requestAnimationFrame(draw);
}
