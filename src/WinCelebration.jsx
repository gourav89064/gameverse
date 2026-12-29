import { useEffect, useRef } from "react";

const COLORS = ["#00e5ff", "#a855f7", "#ffe66d", "#00f5a0", "#ff4c68", "#ff8a27"];

function ConfettiCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const pieces = [];

    const spawnBurst = (originX, originY, count, spreadX, upMin, upMax) => {
      for (let i = 0; i < count; i++) {
        const isSpark = Math.random() < 0.35;
        pieces.push({
          x: originX + (Math.random() - 0.5) * 40,
          y: originY + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * spreadX,
          vy: -(Math.random() * (upMax - upMin) + upMin),
          size: isSpark ? Math.random() * 4 + 3 : Math.random() * 7 + 5,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.24,
          isSpark,
          life: 1,
          decay: isSpark ? 0.014 : 0.0085,
        });
      }
    };

    // Wave 1: Left cannon, right cannon, and center burst
    spawnBurst(width * 0.15, height * 0.55, 35, 14, 9, 16);
    spawnBurst(width * 0.85, height * 0.55, 35, 14, 9, 16);
    spawnBurst(width * 0.5, height * 0.3, 45, 13, 5, 12);

    // Wave 2: Quick follow-up burst for arcade finish
    const wave2Timer = window.setTimeout(() => {
      spawnBurst(width * 0.5, height * 0.24, 35, 15, 6, 13);
    }, 320);

    let frameId;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.isSpark ? 0.18 : 0.25;
        p.vx *= 0.988;
        p.rotation += p.vr;
        p.life -= p.decay;

        if (p.life > 0 && p.y < height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.fillStyle = p.color;

          if (p.isSpark) {
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.rotate(p.rotation);
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.58);
          }

          ctx.restore();
        }
      }

      if (alive) frameId = requestAnimationFrame(draw);
    };

    frameId = requestAnimationFrame(draw);

    return () => {
      window.clearTimeout(wave2Timer);
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="confetti-canvas" />;
}

export default function WinCelebration({
  outcome, // "won" | "lost" | "draw"
  title,
  subtitle,
  primaryLabel = "↻ Play Again",
  onPrimary,
  onDismiss,
}) {
  useEffect(() => {
    if (!outcome || typeof navigator === "undefined" || !navigator.vibrate) return;
    if (outcome === "won") navigator.vibrate([40, 30, 70]);
    else if (outcome === "draw") navigator.vibrate(25);
  }, [outcome]);

  if (!outcome) return null;

  const isWin = outcome === "won";
  const isDraw = outcome === "draw";
  const icon = isWin ? "🏆" : isDraw ? "🤝" : "💪";
  const xpText = isWin ? "+50 XP" : "+10 XP";

  return (
    <div className="result-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onDismiss?.()}>
      {isWin && <ConfettiCanvas />}
      <div className={`result-modal-card ${outcome}`}>
        <div className="result-modal-icon">{icon}</div>
        <span className="result-xp-pill">⭐ {xpText} SAVED</span>
        <h3>{title || (isWin ? "VICTORY!" : isDraw ? "MATCH DRAW" : "NICE TRY!")}</h3>
        {subtitle && <p>{subtitle}</p>}
        <div className="result-modal-actions">
          <button className="btn primary" onClick={onPrimary}>
            {primaryLabel}
          </button>
          {onDismiss && (
            <button className="btn ghost" onClick={onDismiss}>
              View Board
            </button>
          )}
        </div>
      </div>
    </div>
  );
}