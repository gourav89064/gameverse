import { useEffect, useMemo, useRef, useState } from "react";
import GameSetupWizard, { EIGHT_LEVELS } from "./GameSetupWizard.jsx";
import WinCelebration from "./WinCelebration.jsx";
import {
  playBonus,
  playCapture,
  playClick,
  playDice,
  playHome,
  playLose,
  playMove,
  playStep,
  playTick,
  playWin,
} from "./sound.js";

const TURN_DURATION_MS = 12000; // 12s Ludo King style turn timer

const OUTER_TRACK = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

const HOME_PATHS = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

// Classic directional arrows pointing into each home lane
const HOME_ENTRY_ARROWS = {
  "7-0": { arrow: "→", color: "#e63946" },
  "0-7": { arrow: "↓", color: "#2a9d5c" },
  "7-14": { arrow: "←", color: "#d99b00" },
  "14-7": { arrow: "↑", color: "#2563eb" },
};

const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const START_CELL_COLORS = { 0: "red", 13: "green", 26: "yellow", 39: "blue" };

const ALL_PLAYERS = [
  { id: 0, name: "Red", color: "red", start: 0 },
  { id: 1, name: "Green", color: "green", start: 13 },
  { id: 2, name: "Yellow", color: "yellow", start: 26 },
  { id: 3, name: "Blue", color: "blue", start: 39 },
];

const DICE_PIPS = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace3D({ value, rolling }) {
  const pips = DICE_PIPS[value] || DICE_PIPS[6];
  return (
    <div className={`dice-3d ${rolling ? "dice-tumble" : ""}`} aria-label={`Dice ${value || ""}`}>
      {Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className={`dice-pip ${pips.includes(i) ? "on" : ""} ${
            value === 6 ? "pip-six" : ""
          }`}
        />
      ))}
    </div>
  );
}

function buildSeats(playerCount, chosenColor) {
  const idx = Math.max(0, ALL_PLAYERS.findIndex((p) => p.color === chosenColor));
  if (playerCount === 2) return [ALL_PLAYERS[idx], ALL_PLAYERS[(idx + 2) % 4]];
  if (playerCount === 3) {
    return [ALL_PLAYERS[idx], ALL_PLAYERS[(idx + 1) % 4], ALL_PLAYERS[(idx + 2) % 4]];
  }
  return [
    ALL_PLAYERS[idx],
    ALL_PLAYERS[(idx + 1) % 4],
    ALL_PLAYERS[(idx + 2) % 4],
    ALL_PLAYERS[(idx + 3) % 4],
  ];
}

function getTokenCoord(player, progress) {
  if (progress < 0 || progress >= 56) return null;
  if (progress <= 50) return OUTER_TRACK[(player.start + progress) % 52];
  return HOME_PATHS[player.color][progress - 51];
}

function getLegalTokens(seatTokens, diceVal) {
  const list = [];
  for (let t = 0; t < 4; t++) {
    const pos = seatTokens[t];
    if (pos === -1 ? diceVal === 6 : pos + diceVal <= 56) list.push(t);
  }
  return list;
}

function chooseBotToken(seats, tokens, turnIdx, diceVal, level) {
  const player = seats[turnIdx];
  const legal = getLegalTokens(tokens[turnIdx], diceVal);
  if (!legal.length) return -1;
  if (legal.length === 1) return legal[0];

  const smartChance = [0.12, 0.24, 0.38, 0.52, 0.68, 0.82, 0.93, 1.0][level - 1];
  if (Math.random() > smartChance) return legal[Math.floor(Math.random() * legal.length)];

  let bestToken = legal[0];
  let bestScore = -Infinity;

  for (const t of legal) {
    const pos = tokens[turnIdx][t];
    const nextPos = pos === -1 ? 0 : pos + diceVal;
    let score = nextPos * 1.1;

    if (nextPos === 56) score += 220;
    if (nextPos >= 51 && pos <= 50) score += 120;
    if (pos === -1) score += 105;

    if (nextPos <= 50) {
      const nextTrack = (player.start + nextPos) % 52;
      if (SAFE_INDICES.has(nextTrack)) score += 60;
      else {
        for (let p = 0; p < seats.length; p++) {
          if (p === turnIdx) continue;
          for (let ot = 0; ot < 4; ot++) {
            const oPos = tokens[p][ot];
            if (oPos >= 0 && oPos <= 50 && (seats[p].start + oPos) % 52 === nextTrack) {
              score += 195;
            }
          }
        }
      }
      if (pos >= 0 && pos <= 50 && SAFE_INDICES.has((player.start + pos) % 52)) {
        score -= 22;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestToken = t;
    }
  }
  return bestToken;
}

export default function LudoGame({ onResult }) {
  // Steps: 1 = Mode, 2 = Player Count, 3 = Colour, 4 = AI Level (AI only), 5 = Playing
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState("ai");
  const [playerCount, setPlayerCount] = useState(2);
  const [playerColor, setPlayerColor] = useState("red");
  const [level, setLevel] = useState(3);
  const [fastSpeed, setFastSpeed] = useState(false);

  const [tokens, setTokens] = useState(() => [[-1, -1, -1, -1], [-1, -1, -1, -1]]);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState(null);
  const [displayDice, setDisplayDice] = useState(6);
  const [rolling, setRolling] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [hopping, setHopping] = useState(null);
  const [trailCell, setTrailCell] = useState(null);
  const [captureCell, setCaptureCell] = useState(null);
  const [boardShake, setBoardShake] = useState(false);
  const [banner, setBanner] = useState(null); // { text, tone }
  const [sixStreak, setSixStreak] = useState(0);
  const [message, setMessage] = useState("Tap your dice to start!");
  const [winnerIdx, setWinnerIdx] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [timerPct, setTimerPct] = useState(100);

  const runIdRef = useRef(0);
  const tokensRef = useRef(tokens);
  const actionsRef = useRef({});
  const lastTickSecRef = useRef(null);

  useEffect(() => {
    tokensRef.current = tokens;
  }, [tokens]);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
    };
  }, []);

  const seats = useMemo(() => buildSeats(playerCount, playerColor), [playerCount, playerColor]);
  const current = seats[turn] || seats[0];
  const isPlaying = step === 5;
  const isBotTurn = isPlaying && mode === "ai" && turn !== 0 && winnerIdx === null;

  function showBanner(text, tone = "info") {
    setBanner({ text, tone, id: Date.now() });
    window.setTimeout(() => {
      setBanner((prev) => (prev && prev.text === text ? null : prev));
    }, 1250);
  }

  function startMatch(
    nextMode = mode,
    nextCount = playerCount,
    nextColor = playerColor,
    nextLevel = level
  ) {
    runIdRef.current += 1;
    const freshTokens = Array.from({ length: nextCount }, () => [-1, -1, -1, -1]);
    tokensRef.current = freshTokens;

    setMode(nextMode);
    setPlayerCount(nextCount);
    setPlayerColor(nextColor);
    setLevel(nextLevel);
    setTokens(freshTokens);
    setTurn(0);
    setDice(null);
    setDisplayDice(6);
    setRolling(false);
    setAnimating(false);
    setHopping(null);
    setTrailCell(null);
    setCaptureCell(null);
    setBoardShake(false);
    setBanner(null);
    setSixStreak(0);
    setWinnerIdx(null);
    setModalOpen(false);
    setTimerPct(100);

    const first = buildSeats(nextCount, nextColor)[0];
    setMessage(`${first.name}'s turn — Tap the dice!`);
    setStep(5);
  }

  function isMovable(seatIdx, tokenIdx) {
    if (!isPlaying || animating || winnerIdx !== null || seatIdx !== turn || dice === null) {
      return false;
    }
    const pos = tokens[seatIdx]?.[tokenIdx];
    if (pos === undefined) return false;
    return pos === -1 ? dice === 6 : pos + dice <= 56;
  }

  function executeMove(tokenIdx, rolledVal = dice) {
    const liveTokens = tokensRef.current;
    if (!isPlaying || animating || winnerIdx !== null || rolledVal === null) return;
    const oldPos = liveTokens[turn]?.[tokenIdx];
    if (oldPos === undefined) return;
    if (oldPos === -1 && rolledVal !== 6) return;
    if (oldPos >= 0 && oldPos + rolledVal > 56) return;

    const activeRun = ++runIdRef.current;
    const movingSeat = turn;
    const seatObj = seats[movingSeat];
    const targetPos = oldPos === -1 ? 0 : oldPos + rolledVal;
    const hopDelay = fastSpeed ? 95 : 155;
    const stepTargets =
      oldPos === -1
        ? [0]
        : Array.from({ length: rolledVal }, (_, i) => oldPos + i + 1);

    setAnimating(true);
    setDice(null);
    setHopping({ seatIdx: movingSeat, tokenIdx });

    let stepIdx = 0;

    function doNextHop() {
      if (runIdRef.current !== activeRun) return;
      const posNow = stepTargets[stepIdx];

      const stepBoard = tokensRef.current.map((r) => [...r]);
      stepBoard[movingSeat][tokenIdx] = posNow;
      tokensRef.current = stepBoard;
      setTokens(stepBoard);

      const coord = getTokenCoord(seatObj, posNow);
      if (coord) setTrailCell(`${coord[0]}-${coord[1]}`);
      playStep();

      stepIdx += 1;
      if (stepIdx < stepTargets.length) {
        window.setTimeout(doNextHop, hopDelay);
      } else {
        window.setTimeout(() => {
          if (runIdRef.current !== activeRun) return;
          setHopping(null);
          setTrailCell(null);

          const finalBoard = tokensRef.current.map((r) => [...r]);
          finalBoard[movingSeat][tokenIdx] = targetPos;

          let capturedName = null;
          let captureKey = null;

          if (targetPos <= 50) {
            const trackCell = (seatObj.start + targetPos) % 52;
            if (!SAFE_INDICES.has(trackCell)) {
              for (let p = 0; p < seats.length; p++) {
                if (p === movingSeat) continue;
                for (let t = 0; t < 4; t++) {
                  const otherPos = finalBoard[p][t];
                  if (
                    otherPos >= 0 &&
                    otherPos <= 50 &&
                    (seats[p].start + otherPos) % 52 === trackCell
                  ) {
                    finalBoard[p][t] = -1;
                    capturedName = seats[p].name;
                    const cCoord = OUTER_TRACK[trackCell];
                    captureKey = `${cCoord[0]}-${cCoord[1]}`;
                  }
                }
              }
            }
          }

          tokensRef.current = finalBoard;
          setTokens(finalBoard);
          setAnimating(false);

          const wonGame = finalBoard[movingSeat].every((p) => p === 56);
          const reachedHome = targetPos === 56;

          if (capturedName) {
            playCapture();
            setCaptureCell(captureKey);
            setBoardShake(true);
            showBanner(`💥 ${seatObj.name.toUpperCase()} CUT ${capturedName.toUpperCase()}!`, "capture");
            window.setTimeout(() => {
              setBoardShake(false);
              setCaptureCell(null);
            }, 620);
          } else if (reachedHome) {
            playHome();
            showBanner(`🏠 ${seatObj.name.toUpperCase()} TOKEN HOME!`, "home");
          } else {
            playMove();
          }

          if (wonGame) {
            setWinnerIdx(movingSeat);
            setModalOpen(true);
            const isHumanWin = mode === "local" || movingSeat === 0;
            if (isHumanWin) playWin();
            else playLose();
            setMessage(`🏆 ${seatObj.name} wins Ludo!`);
            onResult?.(isHumanWin ? "won" : "lost");
            return;
          }

          const extraTurn = rolledVal === 6 || Boolean(capturedName) || reachedHome;
          const nextTurn = extraTurn ? movingSeat : (movingSeat + 1) % seats.length;
          if (!extraTurn) setSixStreak(0);

          setTurn(nextTurn);
          setTimerPct(100);
          setMessage(
            extraTurn
              ? `${seatObj.name} gets a BONUS TURN!${
                  capturedName ? " 💥" : reachedHome ? " 🏠" : " 🎲"
                }`
              : `${seats[nextTurn].name}${mode === "ai" && nextTurn !== 0 ? " (AI)" : ""}'s turn.`
          );
        }, 120);
      }
    }

    doNextHop();
  }

  function rollDice() {
    if (!isPlaying || animating || winnerIdx !== null || dice !== null || rolling) return;
    const activeRun = runIdRef.current;
    playDice();
    setRolling(true);

    // Realistic rapid dice face tumbling before landing
    let ticks = 0;
    const tumbleId = window.setInterval(() => {
      ticks += 1;
      setDisplayDice(Math.floor(Math.random() * 6) + 1);
      if (ticks >= 6) window.clearInterval(tumbleId);
    }, 52);

    window.setTimeout(() => {
      window.clearInterval(tumbleId);
      if (runIdRef.current !== activeRun) return;

      const val = Math.floor(Math.random() * 6) + 1;
      setDisplayDice(val);
      setRolling(false);

      // Classic rule: Three 6s in a row forfeits turn
      const nextStreak = val === 6 ? sixStreak + 1 : 0;
      if (nextStreak >= 3) {
        setSixStreak(0);
        playLose();
        showBanner("🚫 THREE 6s! TURN LOST", "warn");
        const nextTurn = (turn + 1) % seats.length;
        setTurn(nextTurn);
        setTimerPct(100);
        setMessage(`${current.name} rolled three 6s! → ${seats[nextTurn].name}'s turn.`);
        return;
      }
      setSixStreak(nextStreak);

      if (val === 6) {
        playBonus();
        showBanner("🎲 SIX! BONUS TURN", "six");
      }

      const legalMoves = getLegalTokens(tokensRef.current[turn], val);

      if (!legalMoves.length) {
        setDice(val);
        setMessage(`${current.name} rolled ${val} — No legal move.`);
        window.setTimeout(() => {
          if (runIdRef.current !== activeRun) return;
          setDice(null);
          const nextTurn = (turn + 1) % seats.length;
          setTurn(nextTurn);
          setTimerPct(100);
          setMessage(
            `${seats[nextTurn].name}${mode === "ai" && nextTurn !== 0 ? " (AI)" : ""}'s turn.`
          );
        }, 650);
        return;
      }

      setDice(val);

      // Ludo King signature UX: if human has only 1 distinct choice, auto-move smoothly!
      if (!isBotTurn) {
        const distinctPositions = new Set(legalMoves.map((t) => tokensRef.current[turn][t]));
        if (legalMoves.length === 1 || distinctPositions.size === 1) {
          setMessage(`${current.name} rolled ${val} — Moving pawn...`);
          window.setTimeout(() => {
            if (runIdRef.current === activeRun) {
              actionsRef.current.executeMove?.(legalMoves[0], val);
            }
          }, 280);
          return;
        }
      }

      setMessage(
        isBotTurn
          ? `${current.name} (AI) rolled ${val}...`
          : `${current.name} rolled ${val}! Tap a glowing pawn.`
      );
    }, 340);
  }

  // Keep latest handlers in ref so timers never trigger stale closures
  actionsRef.current = { rollDice, executeMove };

  // Ludo King Outer Border Line Timer (Green -> Yellow -> Red + Tick Warning)
  useEffect(() => {
    if (!isPlaying || winnerIdx !== null || animating || rolling) return;
    setTimerPct(100);
    lastTickSecRef.current = null;
    const startedAt = Date.now();

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.max(0, 100 - (elapsed / TURN_DURATION_MS) * 100);
      setTimerPct(pct);

      const secLeft = Math.ceil((pct / 100) * (TURN_DURATION_MS / 1000));
      if (!isBotTurn && secLeft <= 3 && secLeft > 0 && lastTickSecRef.current !== secLeft) {
        lastTickSecRef.current = secLeft;
        playTick();
      }

      if (pct <= 0) {
        window.clearInterval(interval);
        if (!isBotTurn) {
          if (dice === null) {
            actionsRef.current.rollDice?.();
          } else {
            const autoPick = chooseBotToken(seats, tokensRef.current, turn, dice, 1);
            if (autoPick >= 0) actionsRef.current.executeMove?.(autoPick, dice);
          }
        }
      }
    }, 55);

    return () => window.clearInterval(interval);
  }, [isPlaying, turn, dice, winnerIdx, animating, rolling, isBotTurn, seats]);

  // Automate AI turns
  useEffect(() => {
    if (!isBotTurn || rolling || animating) return;
    if (dice === null) {
      const t = window.setTimeout(() => actionsRef.current.rollDice?.(), fastSpeed ? 280 : 440);
      return () => window.clearTimeout(t);
    } else {
      const t = window.setTimeout(() => {
        const picked = chooseBotToken(seats, tokensRef.current, turn, dice, level);
        if (picked >= 0) actionsRef.current.executeMove?.(picked, dice);
      }, fastSpeed ? 280 : 450);
      return () => window.clearTimeout(t);
    }
  }, [isBotTurn, dice, rolling, animating, turn, level, seats, fastSpeed]);

  const cellMap = useMemo(() => {
    const map = {};
    seats.forEach((seat, seatIdx) => {
      (tokens[seatIdx] || []).forEach((pos, tokenIdx) => {
        const coord = getTokenCoord(seat, pos);
        if (!coord) return;
        const key = `${coord[0]}-${coord[1]}`;
        if (!map[key]) map[key] = [];
        map[key].push({ seatIdx, tokenIdx, color: seat.color });
      });
    });
    return map;
  }, [seats, tokens]);

  const trackLookup = useMemo(() => {
    const map = {};
    OUTER_TRACK.forEach(([r, c], idx) => {
      map[`${r}-${c}`] = idx;
    });
    return map;
  }, []);

  const homeLaneLookup = useMemo(() => {
    const map = {};
    Object.entries(HOME_PATHS).forEach(([color, coords]) => {
      coords.forEach(([r, c]) => {
        map[`${r}-${c}`] = color;
      });
    });
    return map;
  }, []);

  // ===== STEP-BY-STEP SETUP =====
  const totalSteps = mode === "ai" ? 4 : 3;

  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={4}
        heading="Choose Ludo Mode"
        subtitle="AI bots ke saath khelo ya friends ke saath Pass & Play."
        options={[
          { value: "ai", icon: "🤖", label: "Play vs AI", desc: "8-Level smart Ludo bots" },
          { value: "local", icon: "👥", label: "Pass & Play", desc: "2 to 4 local players" },
        ]}
        onPick={(val) => {
          setMode(val);
          setStep(2);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <GameSetupWizard
        step={2}
        totalSteps={totalSteps}
        heading="Select Players"
        subtitle="2 Players opposite corners se khelte hain."
        onBackStep={() => setStep(1)}
        options={[
          { value: 2, icon: "2️⃣", label: "2 Players", desc: "1 vs 1 Classic Duel" },
          { value: 3, icon: "3️⃣", label: "3 Players", desc: "Three-way Race" },
          { value: 4, icon: "4️⃣", label: "4 Players", desc: "Full 4-Corner Ludo" },
        ]}
        onPick={(val) => {
          setPlayerCount(val);
          setStep(3);
        }}
      />
    );
  }

  if (step === 3) {
    return (
      <GameSetupWizard
        step={3}
        totalSteps={totalSteps}
        heading={mode === "ai" ? "Choose Your Colour" : "Choose Starting Colour"}
        subtitle="Apna Ludo token colour select karo."
        onBackStep={() => setStep(2)}
        options={[
          { value: "red", icon: "🔴", label: "Red", desc: "Top-Left Corner", accent: "red" },
          { value: "green", icon: "🟢", label: "Green", desc: "Top-Right Corner", accent: "green" },
          { value: "yellow", icon: "🟡", label: "Yellow", desc: "Bottom-Right Corner", accent: "yellow" },
          { value: "blue", icon: "🔵", label: "Blue", desc: "Bottom-Left Corner", accent: "blue" },
        ]}
        onPick={(val) => {
          setPlayerColor(val);
          if (mode === "ai") setStep(4);
          else startMatch(mode, playerCount, val, level);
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
        subtitle="Level choose karte hi Pro Classic Ludo start ho jayega."
        onBackStep={() => setStep(3)}
        isLevelStep
        onPick={(lvl) => startMatch("ai", playerCount, playerColor, lvl)}
      />
    );
  }

  // ===== 4 CORNER PLAYER BOXES (OUTER LINE TIMER + ACTIVE DICE TRANSFER) =====
  function renderSideBox(color, alignRight = false) {
    const seatIdx = seats.findIndex((s) => s.color === color);

    // Unused corner stays as a clean blank box
    if (seatIdx === -1) {
      return (
        <div className={`ludo-corner-box corner-blank ${alignRight ? "align-right" : ""}`}>
          <span className="blank-slot-text">OPEN SLOT</span>
        </div>
      );
    }

    const seat = seats[seatIdx];
    const isActive = seatIdx === turn && winnerIdx === null;
    const homeCount = (tokens[seatIdx] || []).filter((p) => p === 56).length;
    const secLeft = Math.ceil((timerPct / 100) * (TURN_DURATION_MS / 1000));
    const isDanger = isActive && timerPct <= 25;
    const isWarn = isActive && timerPct > 25 && timerPct <= 50;
    const timerColor = isDanger ? "#ff3b5c" : isWarn ? "#facc15" : "#00f5a0";
    const canTapDice = isActive && !isBotTurn && !rolling && !animating && dice === null;

    return (
      <div
        className={`ludo-corner-box corner-${color} ${isActive ? "corner-active" : ""} ${
          isDanger ? "corner-danger" : ""
        } ${alignRight ? "align-right" : ""}`}
      >
        {/* Outer Border Line Timer (Green = Safe, Yellow = Warning, Red = Hurry!) */}
        {isActive && (
          <svg className="box-timer-svg" viewBox="0 0 240 72" preserveAspectRatio="none">
            <rect x="2.5" y="2.5" width="235" height="67" rx="14" ry="14" className="timer-track-rect" />
            <rect
              x="2.5"
              y="2.5"
              width="235"
              height="67"
              rx="14"
              ry="14"
              pathLength="100"
              stroke={timerColor}
              strokeDasharray="100"
              strokeDashoffset={100 - timerPct}
              className={`timer-progress-rect ${isDanger ? "timer-danger-glow" : ""}`}
            />
          </svg>
        )}

        <div className="corner-player-meta">
          <div className="corner-name-row">
            <i className={`token-dot ${color}`} />
            <strong>
              {seat.name}
              {mode === "ai" ? (seatIdx === 0 ? " (You)" : " (AI)") : ""}
            </strong>
          </div>
          <div className="corner-sub-row">
            <span>🏠 {homeCount}/4</span>
            {isActive && (
              <span className={`corner-sec-badge ${isDanger ? "danger" : isWarn ? "warn" : "safe"}`}>
                {isDanger ? `⚡ ${secLeft}s` : `${secLeft}s`}
              </span>
            )}
          </div>
        </div>

        {/* Active player receives the 3D interactive Dice inside their box */}
        {isActive ? (
          <button
            type="button"
            className={`corner-dice-btn ${canTapDice ? "dice-ready" : ""} ${
              isDanger && canTapDice ? "dice-urgent" : ""
            }`}
            disabled={!canTapDice}
            onClick={rollDice}
            title={canTapDice ? "Tap to roll dice!" : ""}
          >
            <DiceFace3D value={dice ?? displayDice} rolling={rolling} />
          </button>
        ) : (
          <div className="corner-idle-slot" title="Waiting for turn">
            <span />
          </div>
        )}
      </div>
    );
  }

  function renderYard(color, gridArea) {
    const seatIdx = seats.findIndex((s) => s.color === color);
    const activeSeat = seatIdx >= 0;
    const isTurnNow = activeSeat && seatIdx === turn && winnerIdx === null;

    return (
      <div className={`ludo-yard yard-${color} ${isTurnNow ? "yard-active" : ""}`} style={{ gridArea }}>
        <div className="ludo-yard-inner">
          {[0, 1, 2, 3].map((t) => {
            const inBase = activeSeat && tokens[seatIdx]?.[t] === -1;
            const movable = activeSeat && inBase && !isBotTurn && isMovable(seatIdx, t);
            return (
              <div key={t} className="yard-slot">
                {inBase && (
                  <button
                    type="button"
                    disabled={!movable}
                    onClick={() => executeMove(t)}
                    className={`ludo-pawn pawn-3d pawn-${color} ${movable ? "pawn-movable" : ""}`}
                  >
                    {t + 1}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="fullview-stage ludo-pro-stage">
      {/* Top Corner Boxes: Red (Left) & Green (Right) */}
      <div className="ludo-dock-row">
        {renderSideBox("red", false)}
        {renderSideBox("green", true)}
      </div>

      {/* Classic 15x15 Board with Floating Arcade Callout Banner */}
      <div className={`ludo-board-shell ${boardShake ? "board-shake" : ""}`}>
        {banner && (
          <div key={banner.id} className={`ludo-callout tone-${banner.tone}`}>
            {banner.text}
          </div>
        )}

        <div className="classic-ludo-board ludo-docked-board">
          {renderYard("red", "1 / 1 / 7 / 7")}
          {renderYard("green", "1 / 10 / 7 / 16")}
          {renderYard("yellow", "10 / 10 / 16 / 16")}
          {renderYard("blue", "10 / 1 / 16 / 7")}

          <div className="ludo-center-home" style={{ gridArea: "7 / 7 / 10 / 10" }}>
            <div className="center-tri tri-red" />
            <div className="center-tri tri-green" />
            <div className="center-tri tri-yellow" />
            <div className="center-tri tri-blue" />
            <span className="center-crown">🏆</span>
          </div>

          {Array.from({ length: 15 }, (_, r) =>
            Array.from({ length: 15 }, (_, c) => {
              const inYardOrCenter =
                (r < 6 && c < 6) ||
                (r < 6 && c >= 9) ||
                (r >= 9 && c >= 9) ||
                (r >= 9 && c < 6) ||
                (r >= 6 && r <= 8 && c >= 6 && c <= 8);
              if (inYardOrCenter) return null;

              const key = `${r}-${c}`;
              const trackIdx = trackLookup[key];
              const laneColor = homeLaneLookup[key];
              const startColor = trackIdx !== undefined ? START_CELL_COLORS[trackIdx] : null;
              const isSafe = trackIdx !== undefined && SAFE_INDICES.has(trackIdx);
              const entryArrow = HOME_ENTRY_ARROWS[key];
              const isTouched = trailCell === key;
              const isCapturedBurst = captureCell === key;
              const pawns = cellMap[key] || [];

              return (
                <div
                  key={key}
                  style={{ gridRow: r + 1, gridColumn: c + 1 }}
                  className={`classic-cell ${laneColor ? `lane-${laneColor}` : ""} ${
                    startColor ? `start-${startColor}` : ""
                  } ${isSafe ? "cell-safe" : ""} ${isTouched ? "cell-touched" : ""} ${
                    isCapturedBurst ? "cell-captured-burst" : ""
                  }`}
                >
                  {isSafe && pawns.length === 0 && <span className="safe-star">★</span>}
                  {!isSafe && entryArrow && pawns.length === 0 && (
                    <span className="entry-arrow" style={{ color: entryArrow.color }}>
                      {entryArrow.arrow}
                    </span>
                  )}
                  {pawns.length > 0 && (
                    <div className={`pawn-cluster count-${Math.min(pawns.length, 4)}`}>
                      {pawns.map((p) => {
                        const movable = !isBotTurn && isMovable(p.seatIdx, p.tokenIdx);
                        const isHoppingNow =
                          hopping &&
                          hopping.seatIdx === p.seatIdx &&
                          hopping.tokenIdx === p.tokenIdx;
                        return (
                          <button
                            key={`${p.seatIdx}-${p.tokenIdx}`}
                            type="button"
                            disabled={!movable}
                            onClick={() => executeMove(p.tokenIdx)}
                            className={`ludo-pawn pawn-3d pawn-${p.color} ${
                              movable ? "pawn-movable" : ""
                            } ${isHoppingNow ? "pawn-hopping" : ""}`}
                          >
                            {p.tokenIdx + 1}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Corner Boxes: Blue (Left) & Yellow (Right) */}
      <div className="ludo-dock-row">
        {renderSideBox("blue", false)}
        {renderSideBox("yellow", true)}
      </div>

      {/* Slim Control Strip with Speed Toggle */}
      <div className="fullview-actions ludo-mini-footer">
        <span className="hud-status">{message}</span>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            className="btn ghost"
            style={{ padding: "7px 11px" }}
            onClick={() => {
              playClick();
              setFastSpeed((s) => !s);
            }}
            title="Toggle Pawn Hop Speed"
          >
            {fastSpeed ? "⚡ 2x" : "🐢 1x"}
          </button>
          <button
            className="btn ghost"
            style={{ padding: "7px 11px" }}
            onClick={() => {
              playClick();
              startMatch();
            }}
          >
            ↻
          </button>
          <button
            className="btn ghost"
            style={{ padding: "7px 11px" }}
            onClick={() => {
              playClick();
              setStep(1);
            }}
          >
            ⚙ Setup
          </button>
        </div>
      </div>

      {modalOpen && winnerIdx !== null && (
        <WinCelebration
          outcome={mode === "local" || winnerIdx === 0 ? "won" : "lost"}
          title={`${seats[winnerIdx]?.name.toUpperCase()} WINS LUDO!`}
          subtitle={
            mode === "ai" && winnerIdx === 0
              ? `Defeated Level ${level} (${EIGHT_LEVELS[level - 1]?.name}) AI!`
              : "All 4 tokens reached the center trophy!"
          }
          primaryLabel={
            mode === "ai" && winnerIdx === 0 && level < 8
              ? `Next: Level ${level + 1} →`
              : "↻ Play Again"
          }
          onPrimary={() =>
            startMatch(
              mode,
              playerCount,
              playerColor,
              mode === "ai" && winnerIdx === 0 && level < 8 ? level + 1 : level
            )
          }
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}