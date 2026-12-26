import { getAvatarByUrl, PlayerAvatar } from "./AvatarSystem.jsx";
import { EIGHT_LEVELS } from "./GameSetupWizard.jsx";

const GAME_ICONS = {
  "Tic Tac Toe": "⭕",
  "Chess Battle": "♟️",
  "Brain Battle": "🧠",
  "Rock Paper Scissors": "✊",
  "Word Battle": "🔤",
  Ludo: "🎲",
};

function getRankTitle(level = 1) {
  if (level >= 20) return "Mythic Legend";
  if (level >= 15) return "Grandmaster";
  if (level >= 10) return "Pro Striker";
  if (level >= 5) return "Rising Star";
  return "Arcade Rookie";
}

function getHighestGameStats(gameProgress = []) {
  if (!Array.isArray(gameProgress) || gameProgress.length === 0) return null;

  const sorted = [...gameProgress].sort((a, b) => {
    const lvlDiff = (b.unlockedLevel || 1) - (a.unlockedLevel || 1);
    if (lvlDiff !== 0) return lvlDiff;
    return (b.wins || 0) - (a.wins || 0);
  });

  return sorted[0];
}

export default function HomeProfileCard({ player, onOpenProfile, onQuickLaunch }) {
  if (!player) return null;

  const xp = player.xp || 0;
  const level = player.level || 1;
  const wins = player.gamesWon || 0;
  const played = player.gamesPlayed || 0;
  const winRate = played > 0 ? Math.min(100, Math.round((wins / played) * 100)) : 0;

  const avatarMeta = getAvatarByUrl(player.avatarUrl);
  const highestGame = getHighestGameStats(player.gameProgress);
  const highestLvlNum = highestGame ? Math.max(1, highestGame.unlockedLevel || 1) : 1;
  const highestTier = EIGHT_LEVELS[Math.min(highestLvlNum, EIGHT_LEVELS.length) - 1];

  const joinedLabel = player.createdAt
    ? new Date(player.createdAt).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
      })
    : "2026";

  return (
    <div className="hero-command-card home-profile-pro">
      {/* Header: Avatar + Name + Rank + Level */}
      <div className="cmd-head">
        <button
          type="button"
          className="home-avatar-trigger"
          onClick={onOpenProfile}
          title="Change Avatar or Edit Profile"
        >
          <PlayerAvatar avatarUrl={player.avatarUrl} username={player.username} size={66} />
          <span className="home-avatar-edit">🎨</span>
        </button>

        <div className="home-identity">
          <span className="eyebrow">
            {getRankTitle(level)} · SINCE {joinedLabel.toUpperCase()}
          </span>
          <h3>{player.username}</h3>
          <small className="home-avatar-tag">
            {avatarMeta ? `✦ ${avatarMeta.name}` : "✦ GameVerse Player"}
          </small>
        </div>

        <span className="cmd-level-badge">LVL {level}</span>
      </div>

      {/* Player Description / Bio */}
      <div className="home-bio-box">
        <div className="home-bio-top">
          <span className="eyebrow">PLAYER BIO</span>
          <button type="button" className="bio-edit-link" onClick={onOpenProfile}>
            {player.bio ? "✏️ Edit" : "＋ Add Bio"}
          </button>
        </div>
        <p className={player.bio ? "home-bio-text" : "home-bio-empty"}>
          {player.bio
            ? `"${player.bio}"`
            : "Apna gaming bio add karo — profile mein jaakar apna status ya motto likho."}
        </p>
      </div>

      {/* Highest Game Level Spotlight */}
      <div className="highest-level-box">
        <div className="highest-level-icon">
          {highestGame ? GAME_ICONS[highestGame.gameName] || "🎮" : "🏆"}
        </div>
        <div className="highest-level-info">
          <span className="eyebrow">HIGHEST GAME LEVEL</span>
          {highestGame ? (
            <>
              <strong>
                {highestGame.gameName} · Level {highestLvlNum}
              </strong>
              <small>
                {highestTier?.badge} {highestTier?.name} · {highestGame.wins || 0} wins
              </small>
            </>
          ) : (
            <>
              <strong>Level 1 · Ready to Rank</strong>
              <small>Koi bhi game jeet kar apna highest level unlock karo!</small>
            </>
          )}
        </div>
        {highestGame && (
          <button
            type="button"
            className="highest-play-btn"
            onClick={() => onQuickLaunch(highestGame.gameName)}
            title={`Play ${highestGame.gameName}`}
          >
            Play →
          </button>
        )}
      </div>

      {/* XP Bar */}
      <div className="cmd-xp-wrap">
        <div className="cmd-xp-meta">
          <span>NEXT LEVEL PROGRESS</span>
          <b>{xp % 100} / 100 XP</b>
        </div>
        <div className="progress-track">
          <div style={{ width: `${xp % 100}%` }} />
        </div>
      </div>

      {/* 4 Detailed Stats */}
      <div className="cmd-stats-grid four-col">
        <div>
          <b>{xp}</b>
          <span>Total XP</span>
        </div>
        <div>
          <b>{wins}</b>
          <span>Wins</span>
        </div>
        <div>
          <b>{played}</b>
          <span>Played</span>
        </div>
        <div>
          <b>{winRate}%</b>
          <span>Win Rate</span>
        </div>
      </div>

      {/* Achievements Preview (if unlocked) */}
      {player.achievements?.length > 0 && (
        <div className="home-badges-row">
          {player.achievements.slice(0, 3).map((badge) => (
            <span key={badge}>🏅 {badge}</span>
          ))}
        </div>
      )}

      {/* Quick Launch Row */}
      <div className="cmd-quick-play">
        <span className="eyebrow">QUICK LAUNCH</span>
        <div className="cmd-quick-row">
          <button type="button" onClick={() => onQuickLaunch("Chess Battle")}>
            ♟️ Chess
          </button>
          <button type="button" onClick={() => onQuickLaunch("Ludo")}>
            🎲 Ludo
          </button>
          <button type="button" onClick={() => onQuickLaunch("Tic Tac Toe")}>
            ⭕ TTT
          </button>
        </div>
      </div>
    </div>
  );
}