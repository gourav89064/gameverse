import { playClick } from "./sound.js";

export const EIGHT_LEVELS = [
  { level: 1, name: "Beginner", badge: "🌱", tier: "tier-easy" },
  { level: 2, name: "Novice", badge: "⚡", tier: "tier-easy" },
  { level: 3, name: "Casual", badge: "🎯", tier: "tier-mid" },
  { level: 4, name: "Skilled", badge: "🛡️", tier: "tier-mid" },
  { level: 5, name: "Pro", badge: "🔥", tier: "tier-hard" },
  { level: 6, name: "Expert", badge: "💎", tier: "tier-hard" },
  { level: 7, name: "Master", badge: "⚔️", tier: "tier-elite" },
  { level: 8, name: "Grandmaster", badge: "👑", tier: "tier-elite" },
];

export default function GameSetupWizard({
  step,
  totalSteps,
  heading,
  subtitle,
  options = [],
  isLevelStep = false,
  levelMeta,
  onPick,
  onBackStep,
}) {
  return (
    <div className="setup-stage" key={`step-${step}-${heading}`}>
      <div className="setup-card pro-setup-box">
        <div className="setup-top">
          {step > 1 ? (
            <button
              type="button"
              className="btn ghost setup-back"
              onClick={() => {
                playClick();
                onBackStep?.();
              }}
            >
              ← Back
            </button>
          ) : (
            <span className="setup-pill-badge">🎮 MATCH SETUP</span>
          )}

          <div className="setup-dots" aria-label={`Step ${step} of ${totalSteps}`}>
            {Array.from({ length: totalSteps }, (_, i) => (
              <span
                key={i}
                className={`setup-dot ${
                  i + 1 === step ? "active" : i + 1 < step ? "done" : ""
                }`}
              />
            ))}
          </div>
        </div>

        <div className="setup-step-tag">
          STEP {step} OF {totalSteps}
        </div>
        <h2 className="setup-heading">{heading}</h2>
        {subtitle && <p className="setup-sub">{subtitle}</p>}

        {isLevelStep ? (
          <div className="setup-level-grid">
            {EIGHT_LEVELS.map((item, idx) => (
              <button
                key={item.level}
                type="button"
                style={{ animationDelay: `${idx * 45}ms` }}
                className={`setup-level-btn ${item.tier}`}
                onClick={() => {
                  playClick();
                  onPick(item.level);
                }}
              >
                <span className="lvl-badge">{item.badge}</span>
                <strong>LEVEL {item.level}</strong>
                <small>{item.name}</small>
                {levelMeta && <em>{levelMeta(item.level)}</em>}
              </button>
            ))}
          </div>
        ) : (
          <div
            className={`setup-options-grid count-${
              options.length === 3 ? 3 : options.length >= 4 ? 4 : 2
            }`}
          >
            {options.map((opt, idx) => (
              <button
                key={String(opt.value)}
                type="button"
                style={{ animationDelay: `${idx * 60}ms` }}
                className={`setup-option-btn ${opt.accent ? `accent-${opt.accent}` : ""}`}
                onClick={() => {
                  playClick();
                  onPick(opt.value);
                }}
              >
                {opt.boardPreview ? (
                  <div className="mini-board-preview">
                    <span style={{ background: opt.boardPreview[0] }} />
                    <span style={{ background: opt.boardPreview[1] }} />
                    <span style={{ background: opt.boardPreview[1] }} />
                    <span style={{ background: opt.boardPreview[0] }} />
                  </div>
                ) : opt.piecePreview ? (
                  <div className="mini-piece-preview">
                    <span
                      style={{
                        color: opt.piecePreview[0],
                        textShadow: `0 0 8px ${opt.piecePreview[2] || "#000"}`,
                      }}
                    >
                      ♚&#xFE0E;
                    </span>
                    <span
                      style={{
                        color: opt.piecePreview[1],
                        textShadow: `0 0 8px ${opt.piecePreview[3] || "#fff"}`,
                      }}
                    >
                      ♚&#xFE0E;
                    </span>
                  </div>
                ) : (
                  <span className="opt-icon">{opt.icon}</span>
                )}
                <strong>{opt.label}</strong>
                {opt.desc && <small>{opt.desc}</small>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}