import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const validGames = [
  "Tic Tac Toe",
  "Chess Battle",
  "Brain Battle",
  "Rock Paper Scissors",
  "Word Battle",
  "Ludo",
];

router.use(requireAuth);

// Game start activity (+5 XP)
router.post("/game", async (req, res) => {
  try {
    const gameName = String(req.body.gameName || "");
    if (!validGames.includes(gameName)) {
      return res.status(400).json({ message: "Unknown game." });
    }

    req.user.gamesPlayed += 1;
    req.user.xp += 5;
    req.user.gameHistory.push({ gameName, result: "played", xpEarned: 5 });
    if (req.user.gameHistory.length > 50) {
      req.user.gameHistory = req.user.gameHistory.slice(-50);
    }

    await req.user.save();
    res.json({ user: req.user.publicProfile() });
  } catch (error) {
    res.status(500).json({ message: "Could not save game activity." });
  }
});

// Daily reward (+20 XP, once per UTC day)
router.post("/daily", async (req, res) => {
  try {
    const now = new Date();
    const last = req.user.lastDailyReward;
    const alreadyClaimed =
      last &&
      last.getUTCFullYear() === now.getUTCFullYear() &&
      last.getUTCMonth() === now.getUTCMonth() &&
      last.getUTCDate() === now.getUTCDate();

    if (alreadyClaimed) {
      return res.status(409).json({
        message: "Your daily reward has already been claimed. Come back tomorrow.",
      });
    }

    req.user.lastDailyReward = now;
    req.user.xp += 20;
    await req.user.save();

    res.json({
      user: req.user.publicProfile(),
      message: "Daily reward claimed: +20 XP!",
    });
  } catch (error) {
    res.status(500).json({ message: "Could not claim daily reward." });
  }
});

// Game end result (Win +50 XP, Loss/Draw +10 XP) + per-game stats sync
router.post("/result", async (req, res) => {
  try {
    const { gameName, result } = req.body;
    if (!validGames.includes(gameName) || !["won", "lost", "draw"].includes(result)) {
      return res.status(400).json({ message: "Invalid game result." });
    }

    if (result === "won") {
      req.user.gamesWon += 1;
      req.user.xp += 50;
    } else if (result === "lost") {
      req.user.gamesLost += 1;
      req.user.xp += 10;
    } else if (result === "draw") {
      req.user.gamesDrawn += 1;
      req.user.xp += 10;
    }

    let gameStats = req.user.gameProgress.find((item) => item.gameName === gameName);
    if (!gameStats) {
      req.user.gameProgress.push({
        gameName,
        unlockedLevel: 1,
        wins: 0,
        losses: 0,
        draws: 0,
        levelWins: {},
      });
      gameStats = req.user.gameProgress[req.user.gameProgress.length - 1];
    }

    if (result === "won") {
      gameStats.wins += 1;
      gameStats.unlockedLevel = Math.max(
        gameStats.unlockedLevel || 1,
        Math.min(100, Math.floor(gameStats.wins / 3) + 1)
      );
    } else if (result === "lost") {
      gameStats.losses += 1;
    } else if (result === "draw") {
      gameStats.draws += 1;
    }

    req.user.gameHistory.push({
      gameName,
      result,
      xpEarned: result === "won" ? 50 : 10,
    });
    if (req.user.gameHistory.length > 50) {
      req.user.gameHistory = req.user.gameHistory.slice(-50);
    }

    await req.user.save();
    res.json({ user: req.user.publicProfile() });
  } catch (error) {
    res.status(500).json({ message: "Could not save game result." });
  }
});

// Read saved progress for one game
router.get("/progress", async (req, res) => {
  const gameName = String(req.query.gameName || "");
  if (!validGames.includes(gameName)) {
    return res.status(400).json({ message: "Choose a valid game." });
  }

  const progress = req.user.gameProgress.find((item) => item.gameName === gameName) || {
    gameName,
    wins: 0,
    losses: 0,
    draws: 0,
    unlockedLevel: 1,
    levelWins: {},
  };

  res.json({ progress });
});

// Save per-game progress permanently
router.post("/progress", async (req, res) => {
  try {
    const { gameName, level, outcome } = req.body;
    if (!validGames.includes(gameName)) {
      return res.status(400).json({ message: "Unknown game." });
    }
    if (!Number.isInteger(level) || level < 1 || level > 100) {
      return res.status(400).json({ message: "Invalid level." });
    }
    if (!["won", "lost", "draw", "played"].includes(outcome)) {
      return res.status(400).json({ message: "Invalid outcome." });
    }

    let progress = req.user.gameProgress.find((item) => item.gameName === gameName);
    if (!progress) {
      req.user.gameProgress.push({
        gameName,
        unlockedLevel: 1,
        wins: 0,
        losses: 0,
        draws: 0,
        levelWins: {},
      });
      progress = req.user.gameProgress[req.user.gameProgress.length - 1];
    }

    if (outcome === "won") {
      progress.wins += 1;
      const key = String(level);
      const currentWins = Number(progress.levelWins.get(key) || 0) + 1;
      progress.levelWins.set(key, currentWins);
      if (currentWins >= 3) {
        progress.unlockedLevel = Math.max(progress.unlockedLevel, Math.min(100, level + 1));
      }
    } else if (outcome === "lost") {
      progress.losses += 1;
    } else if (outcome === "draw") {
      progress.draws += 1;
    }

    await req.user.save();
    res.json({ user: req.user.publicProfile(), progress });
  } catch (error) {
    res.status(500).json({ message: "Could not save progress." });
  }
});

// Global ("All") and Per-Game Leaderboard
router.get("/leaderboard", async (req, res) => {
  try {
    const gameName = String(req.query.gameName || "All");
    const User = req.user.constructor;

    if (gameName === "All") {
      const players = await User.find({})
        .select("username xp level gamesWon gamesPlayed")
        .sort({ xp: -1, gamesWon: -1 })
        .limit(20)
        .lean();

      const rows = players.map((p, index) => ({
        rank: index + 1,
        username: p.username,
        wins: p.gamesWon || 0,
        level: p.level || 1,
        xp: p.xp || 0,
      }));

      return res.json({ gameName: "All", leaderboard: rows });
    }

    if (!validGames.includes(gameName)) {
      return res.status(400).json({ message: "Choose a valid game." });
    }

    const players = await User.find({ "gameProgress.gameName": gameName })
      .select("username xp gameProgress")
      .lean();

    const rows = players
      .map((player) => {
        const stats = player.gameProgress.find((item) => item.gameName === gameName);
        return {
          username: player.username,
          wins: stats?.wins || 0,
          level: stats?.unlockedLevel || 1,
          xp: player.xp || 0,
        };
      })
      .sort((a, b) => b.wins - a.wins || b.xp - a.xp)
      .slice(0, 20)
      .map((item, index) => ({ rank: index + 1, ...item }));

    res.json({ gameName, leaderboard: rows });
  } catch (error) {
    res.status(500).json({ message: "Could not load leaderboard." });
  }
});

export default router;