import { useEffect, useRef } from "react";

const COLORS = ["#00e5ff", "#a855f7", "#ffe66d", "#00f5a0", "#ff4c68", "#ff8a27"];

function ConfettiCanvas() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const pieces = Array.from({ length: 110 }, () => ({
      x: width * (0.2 + Math.random() * 0.6),
      y: height * 0.25 + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 11 - 4,
      size: Math.random() * 7 + 5,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      rotation: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.22,
      life: 1,
    }));

    let frameId;
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      let alive = false;

      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.26;
        p.vx *= 0.99;
        p.rotation += p.vr;
        p.life -= 0.008;

        if (p.life > 0 && p.y < height + 30) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      }

      if (alive) frameId = requestAnimationFrame(draw);
    };

    frameId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener("resize", onResize);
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