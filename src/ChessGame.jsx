import { useEffect, useMemo, useState } from "react";
import { Chess } from "chess.js";
import GameSetupWizard, { EIGHT_LEVELS } from "./GameSetupWizard.jsx";
import WinCelebration from "./WinCelebration.jsx";
import { playCapture, playClick, playLose, playMove, playWin } from "./sound.js";

// \uFE0E forces crisp text glyph (prevents OS emoji override so colours always work!)
const CHESS_GLYPHS = {
  k: "♚\uFE0E",
  q: "♛\uFE0E",
  r: "♜\uFE0E",
  b: "♝\uFE0E",
  n: "♞\uFE0E",
  p: "♟\uFE0E",
};

const BOARD_THEMES = {
  wood: {
    label: "Classic Wood",
    light: "#f0d9b5",
    dark: "#b58863",
    line: "rgba(62, 39, 20, 0.45)",
    frame: "#6b4423",
  },
  green: {
    label: "Tournament Green",
    light: "#eeeed2",
    dark: "#769656",
    line: "rgba(32, 54, 24, 0.42)",
    frame: "#3f5e2c",
  },
  bw: {
    label: "Black & White",
    light: "#f8fafc",
    dark: "#64748b",
    line: "rgba(15, 23, 42, 0.52)",
    frame: "#334155",
  },
  neon: {
    label: "Royal Neon",
    light: "#e5dcf8",
    dark: "#5b3b8c",
    line: "rgba(24, 12, 52, 0.5)",
    frame: "#7c3aed",
  },
};

const PIECE_PACKS = {
  bw: {
    wName: "White",
    bName: "Black",
    wColor: "#ffffff",
    wStroke: "#111827",
    wShadow: "0 2px 4px rgba(0,0,0,0.85)",
    bColor: "#111827",
    bStroke: "#f8fafc",
    bShadow: "0 0 4px rgba(255,255,255,0.65)",
  },
  br: {
    wName: "Blue",
    bName: "Red",
    wColor: "#0ea5e9",
    wStroke: "#ffffff",
    wShadow: "0 2px 8px rgba(2,132,199,0.8)",
    bColor: "#ef4444",
    bStroke: "#ffffff",
    bShadow: "0 2px 8px rgba(220,38,38,0.8)",
  },
};

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const CENTER_SQ = new Set(["d4", "e4", "d5", "e5"]);
const INNER_SQ = new Set(["c3", "d3", "e3", "f3", "c4", "f4", "c5", "f5", "c6", "d6", "e6", "f6"]);

function evaluateBoard(chess, aiColor) {
  if (chess.isCheckmate()) return chess.turn() === aiColor ? -99999 : 99999;
  if (chess.isDraw()) return 0;

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const sq = `${"abcdefgh"[c]}${8 - r}`;
      let val = PIECE_VALUES[piece.type] || 0;
      if (CENTER_SQ.has(sq)) val += 24;
      else if (INNER_SQ.has(sq)) val += 10;
      if (piece.type === "p") {
        val += piece.color === "w" ? (6 - r) * 8 : (r - 1) * 8;
      }
      score += piece.color === aiColor ? val : -val;
    }
  }
  return score;
}

function alphaBeta(chess, depth, alpha, beta, maximizing, aiColor) {
  if (depth === 0 || chess.isGameOver()) return evaluateBoard(chess, aiColor);
  const moves = chess.moves({ verbose: true });
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  if (maximizing) {
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.max(best, alphaBeta(chess, depth - 1, alpha, beta, false, aiColor));
      chess.undo();
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      chess.move(m);
      best = Math.min(best, alphaBeta(chess, depth - 1, alpha, beta, true, aiColor));
      chess.undo();
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickChessAIMove(fen, level, aiColor) {
  const sim = new Chess(fen);
  const moves = sim.moves({ verbose: true });
  if (!moves.length) return null;

  if (level <= 2) {
    const captures = moves.filter((m) => m.captured);
    if (captures.length && Math.random() < (level === 1 ? 0.15 : 0.4)) {
      return captures[Math.floor(Math.random() * captures.length)];
    }
    return moves[Math.floor(Math.random() * moves.length)];
  }

  if (level <= 4) {
    const randomness = level === 3 ? 65 : 22;
    let bestScore = -Infinity;
    let chosen = moves[0];
    for (const m of moves) {
      let score = Math.random() * randomness;
      if (m.captured) score += PIECE_VALUES[m.captured] || 100;
      sim.move(m);
      if (sim.isCheckmate()) score += 50000;
      else if (sim.isCheck()) score += 40;
      sim.undo();
      if (score > bestScore) {
        bestScore = score;
        chosen = m;
      }
    }
    return chosen;
  }

  const depth = level >= 7 ? 2 : 1;
  const noise = [0, 0, 0, 0, 38, 16, 8, 0][level - 1];
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const m of moves) {
    sim.move(m);
    const score = alphaBeta(sim, depth, -Infinity, Infinity, false, aiColor) + Math.random() * noise;
    sim.undo();
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [m];
    } else if (Math.abs(score - bestScore) < 2) {
      bestMoves.push(m);
    }
  }
  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export default function ChessGame({ onResult }) {
  // Steps: 1 = Classic Board Style, 2 = Piece Colour Pack, 3 = Side, 4 = Level 1-8, 5 = Playing
  const [step, setStep] = useState(1);
  const [boardTheme, setBoardTheme] = useState("wood");
  const [colorPack, setColorPack] = useState("bw");
  const [playerSide, setPlayerSide] = useState("w");
  const [level, setLevel] = useState(3);

  const [fen, setFen] = useState(() => new Chess().fen());
  const [historyFens, setHistoryFens] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [selected, setSelected] = useState(null);
  const [thinking, setThinking] = useState(false);
  const [captured, setCaptured] = useState({ w: [], b: [] });
  const [outcome, setOutcome] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const aiSide = playerSide === "w" ? "b" : "w";
  const chess = useMemo(() => new Chess(fen), [fen]);
  const board = chess.board();
  const isPlaying = step === 5;
  const isMyTurn = isPlaying && !outcome && chess.turn() === playerSide && !thinking;

  const activeTheme = BOARD_THEMES[boardTheme] || BOARD_THEMES.wood;
  const activePack = PIECE_PACKS[colorPack] || PIECE_PACKS.bw;

  const legalTargets = useMemo(() => {
    if (!selected || !isMyTurn) return [];
    return chess.moves({ square: selected, verbose: true }).map((m) => m.to);
  }, [chess, selected, isMyTurn]);

  function resetMatch(nextLevel = level) {
    setLevel(nextLevel);
    setFen(new Chess().fen());
    setHistoryFens([]);
    setLastMove(null);
    setSelected(null);
    setThinking(false);
    setCaptured({ w: [], b: [] });
    setOutcome(null);
    setModalOpen(false);
  }

  useEffect(() => {
    if (!isPlaying || outcome || chess.isGameOver() || chess.turn() !== aiSide) return;
    setThinking(true);
    const timer = window.setTimeout(() => {
      const nextGame = new Chess(fen);
      const aiMove = pickChessAIMove(fen, level, aiSide);
      if (!aiMove) {
        setThinking(false);
        return;
      }
      const executed = nextGame.move(aiMove);
      if (executed?.captured) {
        playCapture();
        setCaptured((prev) => ({ ...prev, [aiSide]: [...prev[aiSide], executed.captured] }));
      } else {
        playMove();
      }
      setLastMove({ from: executed.from, to: executed.to });
      setFen(nextGame.fen());
      setThinking(false);

      if (nextGame.isGameOver()) {
        const res = nextGame.isCheckmate() ? "lost" : "draw";
        setOutcome(res);
        setModalOpen(true);
        if (res === "lost") playLose();
        onResult?.(res);
      }
    }, 420);
    return () => window.clearTimeout(timer);
  }, [isPlaying, fen, aiSide, level, outcome]);

  function clickSquare(square) {
    if (!isMyTurn) return;
    const piece = chess.get(square);

    if (selected && legalTargets.includes(square)) {
      const nextGame = new Chess(fen);
      try {
        const executed = nextGame.move({ from: selected, to: square, promotion: "q" });
        setHistoryFens((prev) => [...prev, { fen, captured }]);
        setSelected(null);
        setLastMove({ from: executed.from, to: executed.to });
        if (executed.captured) {
          playCapture();
          setCaptured((prev) => ({
            ...prev,
            [playerSide]: [...prev[playerSide], executed.captured],
          }));
        } else {
          playMove();
        }
        setFen(nextGame.fen());
        if (nextGame.isGameOver()) {
          const res = nextGame.isCheckmate() ? "won" : "draw";
          setOutcome(res);
          setModalOpen(true);
          if (res === "won") playWin();
          onResult?.(res);
        }
      } catch {
        setSelected(null);
      }
    } else if (piece?.color === playerSide) {
      playClick();
      setSelected(square);
    } else {
      setSelected(null);
    }
  }

  function undoMove() {
    if (!historyFens.length || thinking) return;
    playClick();
    const prev = historyFens[historyFens.length - 1];
    setFen(prev.fen);
    setCaptured(prev.captured);
    setHistoryFens((h) => h.slice(0, -1));
    setLastMove(null);
    setSelected(null);
    setOutcome(null);
    setModalOpen(false);
  }

  const inCheckKingSq = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turnColor = chess.turn();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === "k" && p.color === turnColor) {
          return `${"abcdefgh"[c]}${8 - r}`;
        }
      }
    }
    return null;
  }, [chess, board]);

  // ===== STEP-BY-STEP SETUP =====
  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={4}
        heading="Choose Board Style"
        subtitle="Classic Wood, Tournament Green, Black & White ya Royal Neon box style select karo."
        options={[
          { value: "wood", label: "Classic Wood", desc: "Warm wooden chess boxes", boardPreview: ["#f0d9b5", "#b58863"] },
          { value: "green", label: "Classic Green", desc: "Pro tournament board", boardPreview: ["#eeeed2", "#769656"] },
          { value: "bw", label: "Black & White", desc: "High-contrast monochrome", boardPreview: ["#f8fafc", "#64748b"] },
          { value: "neon", label: "Royal Neon", desc: "Arcade purple theme", boardPreview: ["#e5dcf8", "#5b3b8c"] },
        ]}
        onPick={(val) => {
          setBoardTheme(val);
          setStep(2);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <GameSetupWizard
        step={2}
        totalSteps={4}
        heading="Choose Piece Colours"
        subtitle="Apne chess pieces ka colour pack select karo."
        onBackStep={() => setStep(1)}
        options={[
          {
            value: "bw",
            label: "Black & White",
            desc: "Classic White vs Black pieces",
            piecePreview: ["#ffffff", "#111827", "#000", "#fff"],
            accent: "bw",
          },
          {
            value: "br",
            label: "Blue & Red",
            desc: "Vibrant Blue vs Red pieces",
            piecePreview: ["#0ea5e9", "#ef4444", "#0284c7", "#dc2626"],
            accent: "br",
          },
        ]}
        onPick={(val) => {
          setColorPack(val);
          setStep(3);
        }}
      />
    );
  }

  if (step === 3) {
    const isBW = colorPack === "bw";
    return (
      <GameSetupWizard
        step={3}
        totalSteps={4}
        heading="Choose Your Side"
        subtitle={isBW ? "White pehli chaal chalta hai." : "Blue pehli chaal chalta hai."}
        onBackStep={() => setStep(2)}
        options={[
          {
            value: "w",
            icon: isBW ? "♔\uFE0E" : "🔵",
            label: isBW ? "Play White" : "Play Blue",
            desc: "First move advantage",
            accent: isBW ? "bw" : "blue",
          },
          {
            value: "b",
            icon: isBW ? "♚\uFE0E" : "🔴",
            label: isBW ? "Play Black" : "Play Red",
            desc: "Second move counter-play",
            accent: isBW ? "dark" : "red",
          },
        ]}
        onPick={(val) => {
          setPlayerSide(val);
          setStep(4);
        }}
      />
    );
  }

  if (step === 4) {
    return (
      <GameSetupWizard
        step={4}
        totalSteps={4}
        heading="Select AI Level"
        subtitle="Level select karte hi Full-Screen Chess match shuru hoga."
        onBackStep={() => setStep(3)}
        isLevelStep
        onPick={(lvl) => {
          resetMatch(lvl);
          setStep(5);
        }}
      />
    );
  }

  // ===== FULL GAME VIEW =====
  const sideName = (s) => (s === "w" ? activePack.wName : activePack.bName);
  const pieceStyle = (color) =>
    color === "w"
      ? {
          color: activePack.wColor,
          WebkitTextStroke: `1.4px ${activePack.wStroke}`,
          textShadow: activePack.wShadow,
        }
      : {
          color: activePack.bColor,
          WebkitTextStroke: `1px ${activePack.bStroke}`,
          textShadow: activePack.bShadow,
        };

  const levelName = EIGHT_LEVELS[level - 1]?.name || "";
  const statusText = outcome
    ? outcome === "won"
      ? "🏆 Checkmate! You Win (+50 XP)"
      : outcome === "draw"
      ? "🤝 Draw (+10 XP)"
      : "Checkmate — AI Wins (+10 XP)"
    : thinking
    ? `AI (Lvl ${level}) thinking...`
    : chess.isCheck()
    ? `⚠️ Check! Your move (${sideName(playerSide)})`
    : `Your turn · ${sideName(playerSide)}`;

  return (
    <div className="fullview-stage">
      <div className="fullview-hud">
        <div className="hud-pill">
          <span>🤖 AI · Lvl {level} ({sideName(aiSide)})</span>
          <div className="hud-captured">
            {captured[aiSide].map((p, i) => (
              <span key={i} style={pieceStyle(playerSide)}>
                {CHESS_GLYPHS[p]}
              </span>
            ))}
          </div>
        </div>

        <div className="hud-status">{statusText}</div>

        <div className="hud-pill">
          <span>👤 You ({sideName(playerSide)})</span>
          <div className="hud-captured">
            {captured[playerSide].map((p, i) => (
              <span key={i} style={pieceStyle(aiSide)}>
                {CHESS_GLYPHS[p]}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Fixed 8x8 Chess Board with crisp grid lines & instant live theme/color switching */}
      <div
        className="chess-board-fixed fullview-board"
        style={{ borderColor: activeTheme.frame }}
      >
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (_, c) => {
            const actualR = playerSide === "b" ? 7 - r : r;
            const actualC = playerSide === "b" ? 7 - c : c;
            const piece = board[actualR][actualC];
            const square = `${"abcdefgh"[actualC]}${8 - actualR}`;
            const isLight = (actualR + actualC) % 2 === 0;
            const isLast = lastMove && (lastMove.from === square || lastMove.to === square);
            const isLegal = legalTargets.includes(square);
            const isCaptureTarget = isLegal && !!piece;

            return (
              <button
                key={square}
                type="button"
                onClick={() => clickSquare(square)}
                style={{
                  backgroundColor: isLight ? activeTheme.light : activeTheme.dark,
                  border: `1px solid ${activeTheme.line}`,
                }}
                className={`chess-sq ${isLight ? "sq-light" : "sq-dark"} ${
                  selected === square ? "sq-selected" : ""
                } ${isLast ? "sq-last" : ""} ${
                  inCheckKingSq === square ? "sq-check" : ""
                } ${isLegal ? (isCaptureTarget ? "sq-capture" : "sq-legal") : ""}`}
              >
                {c === 0 && (
                  <span className="sq-rank" style={{ color: isLight ? "#1e293b" : "#f8fafc" }}>
                    {8 - actualR}
                  </span>
                )}
                {r === 7 && (
                  <span className="sq-file" style={{ color: isLight ? "#1e293b" : "#f8fafc" }}>
                    {"abcdefgh"[actualC]}
                  </span>
                )}
                {piece ? (
                  <span className="chess-piece" style={pieceStyle(piece.color)}>
                    {CHESS_GLYPHS[piece.type]}
                  </span>
                ) : null}
              </button>
            );
          })
        )}
      </div>

      {/* Slim Bottom Bar with Quick Board & Piece Colour Toggles */}
      <div className="fullview-actions">
        <button className="btn ghost" onClick={undoMove} disabled={!historyFens.length || thinking}>
          ↶ Undo
        </button>
        <button className="btn primary" onClick={() => { playClick(); resetMatch(level); }}>
          ↻ Restart
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            playClick();
            const keys = Object.keys(BOARD_THEMES);
            setBoardTheme(keys[(keys.indexOf(boardTheme) + 1) % keys.length]);
          }}
        >
          🎨 {activeTheme.label}
        </button>
        <button
          className="btn ghost"
          onClick={() => {
            playClick();
            setColorPack((p) => (p === "bw" ? "br" : "bw"));
          }}
        >
          ♟ {colorPack === "bw" ? "B&W" : "Blue/Red"}
        </button>
        <button className="btn ghost" onClick={() => { playClick(); setStep(1); }}>
          ⚙ Setup
        </button>
      </div>

      {modalOpen && outcome && (
        <WinCelebration
          outcome={outcome}
          title={
            outcome === "won"
              ? `LEVEL ${level} CLEARED!`
              : outcome === "draw"
              ? "GAME DRAWN"
              : "CHECKMATE — AI WINS"
          }
          subtitle={`${levelName} · Playing ${sideName(playerSide)}`}
          primaryLabel={outcome === "won" && level < 8 ? `Next: Level ${level + 1} →` : "↻ Play Again"}
          onPrimary={() => resetMatch(outcome === "won" && level < 8 ? level + 1 : level)}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}