(() => {
  'use strict';

  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let particles = [];
  let rafId = null;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticles() {
    const count = Math.max(18, Math.min(48, Math.floor((width * height) / 36000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      alpha: 0.16 + Math.random() * 0.26
    }));
  }

  function drawStaticOrFrame(stepMotion) {
    ctx.clearRect(0, 0, width, height);

    for (const p of particles) {
      if (stepMotion) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;
        if (p.y < -10) p.y = height + 10;
        if (p.y > height + 10) p.y = -10;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(56, 189, 248, ${p.alpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  function loop() {
    if (reducedMotionQuery.matches) {
      drawStaticOrFrame(false);
      rafId = null;
      return;
    }

    drawStaticOrFrame(true);
    rafId = requestAnimationFrame(loop);
  }

  function start() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    resizeCanvas();
    createParticles();
    if (reducedMotionQuery.matches) {
      drawStaticOrFrame(false);
    } else {
      loop();
    }
  }

  window.addEventListener('resize', start, { passive: true });
  reducedMotionQuery.addEventListener('change', start);

  start();
})();
