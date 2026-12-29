import { useEffect, useRef } from 'react';

export function DottedWavesCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let mouseX = -9999;
    let mouseY = -9999;
    let smx = -9999;
    let smy = -9999;
    let velX = 0;
    let velY = 0;
    const ripples: Array<{ x: number; y: number; radius: number; alpha: number }> = [];
    let rafId = 0;
    let phase = 0.6;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = clientX - rect.left;
      mouseY = clientY - rect.top;
      if (smx < -5000) {
        smx = mouseX;
        smy = mouseY;
      }
    };

    const onPointerMove = (e: PointerEvent) => updatePointer(e.clientX, e.clientY);
    const onMouseLeave = () => {
      mouseX = -9999;
      mouseY = -9999;
    };
    const onClick = (e: MouseEvent) => {
      if (reduced) return;
      const rect = canvas.getBoundingClientRect();
      const rx = e.clientX - rect.left;
      const ry = e.clientY - rect.top;
      if (ry >= -60 && ry <= h + 60) {
        ripples.push({ x: rx, y: ry, radius: 0, alpha: 1 });
      }
    };


    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onMouseLeave);
    window.addEventListener('click', onClick);

    const draw = () => {
      const midnight = document.documentElement.dataset.theme === 'midnight';
      const magenta = midnight ? '224,54,126' : '230,62,133';
      const cyan = midnight ? '34,152,222' : '0,120,191';
      const ink = midnight ? '107,120,166' : '28,28,94';
      ctx.clearRect(0, 0, w, h);

      if (mouseX > -5000 && !reduced) {
        const nextX = smx + (mouseX - smx) * 0.24;
        const nextY = smy + (mouseY - smy) * 0.24;
        velX = (nextX - smx) * 0.5;
        velY = (nextY - smy) * 0.5;
        smx = nextX;
        smy = nextY;
      } else {
        smx = -9999;
        smy = -9999;
        velX *= 0.85;
        velY *= 0.85;
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].radius += 7;
        ripples[i].alpha *= 0.955;
        if (ripples[i].alpha < 0.03) ripples.splice(i, 1);
      }

      const gapX = 12;
      const gapY = 12;
      const cols = Math.ceil(w / gapX) + 2;
      const rows = Math.ceil(h / gapY) + 2;
      const influenceR = 220;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = c * gapX - gapX * 0.5;
          const by = r * gapY - gapY * 0.5;
          const waveA = Math.sin(c * 0.24 + phase) * 5.5;
          const waveB = Math.cos(r * 0.3 - phase * 0.78) * 4.5;
          let xOffset = 0;
          let yOffset = waveA + waveB;
          let extraScale = 0;
          let cursorBoost = 0;

          if (smx > -5000) {
            const dx = smx - bx;
            const dy = smy - by;
            const dist = Math.hypot(dx, dy);
            if (dist < influenceR && dist > 0.01) {
              const force = Math.pow(1 - dist / influenceR, 1.35);
              const pull = Math.min(dist * 0.52, 26) * force;
              xOffset += (dx / dist) * pull + velX * force * 0.85;
              yOffset += (dy / dist) * pull + velY * force * 0.85;
              extraScale += force * 0.35;
              cursorBoost = force;
            }
          }

          for (let k = 0; k < ripples.length; k++) {
            const rp = ripples[k];
            const d = Math.hypot(bx - rp.x, by - rp.y);
            const band = Math.abs(d - rp.radius);
            if (band < 40) {
              const pulse = (1 - band / 40) * rp.alpha;
              yOffset -= pulse * 8;
              extraScale += pulse * 0.25;
              cursorBoost = Math.max(cursorBoost, pulse);
            }
          }

          const norm = Math.max(0, Math.min(1, (yOffset + 10) / 20));
          const radius = 0.4 + norm * 0.28 + extraScale;
          const alpha = Math.min(0.95, 0.2 + norm * 0.32 + cursorBoost * 0.45);

          if (cursorBoost > 0.3 || norm > 0.78) {
            ctx.fillStyle = `rgba(${magenta}, ${alpha.toFixed(2)})`;
          } else if (cursorBoost > 0.08 || norm > 0.45) {
            ctx.fillStyle = `rgba(${cyan}, ${alpha.toFixed(2)})`;
          } else {
            ctx.fillStyle = `rgba(${ink}, ${alpha.toFixed(2)})`;
          }

          ctx.beginPath();
          ctx.arc(bx + xOffset, by + yOffset, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduced) {
        phase += 0.028;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const redraw = () => {
      resize();
      if (reduced) draw();
    };
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    const themeObserver = reduced ? new MutationObserver(draw) : null;
    themeObserver?.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    resize();
    draw();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      themeObserver?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onMouseLeave);
      window.removeEventListener('click', onClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-0 w-full h-full pointer-events-none mix-blend-multiply opacity-70 riso-waves-mask"
    />
  );
}
