import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import AccountPanel from "./AccountPanel.jsx";
import OnlineArena from "./OnlineArena.jsx";
import WinCelebration from "./WinCelebration.jsx";
import GameSetupWizard, { EIGHT_LEVELS } from "./GameSetupWizard.jsx";
import ChessGame from "./ChessGame.jsx";
import LudoGame from "./LudoGame.jsx";
import { PlayerAvatar } from "./AvatarSystem.jsx";
import HomeProfileCard from "./HomeProfileCard.jsx";
import { api, clearSession, getSavedUser, getToken } from "./account.js";
import {
  isSoundMuted,
  playClick,
  playLose,
  playMove,
  playWin,
  toggleSoundMute,
} from "./sound.js";
import "./App.css";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");

const GAME_LIST = [
  { name: "Tic Tac Toe", category: "Strategy", icon: "⭕", mode: "Pick X/O · 8 AI Levels", color: "purple" },
  { name: "Chess Battle", category: "Strategy", icon: "♟️", mode: "B&W / Blue-Red · 8 Levels", color: "blue" },
  { name: "Brain Battle", category: "Quiz", icon: "🧠", mode: "5 Subjects · 8 Speed Levels", color: "pink" },
  { name: "Rock Paper Scissors", category: "Casual", icon: "✊", mode: "8 AI Levels · Best of 5", color: "orange" },
  { name: "Word Battle", category: "Puzzle", icon: "🔤", mode: "Solo / 2P · 8 Word Levels", color: "green" },
  { name: "Ludo", category: "Casual", icon: "🎲", mode: "Classic 15×15 · 8 AI Levels", color: "cyan" },
];

// ================= UX HELPERS (COLD-START, SKELETON, EMPTY STATE) =================

function ServerWakeBanner() {
  const [status, setStatus] = useState("idle"); // idle | waking | failed

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const slowTimer = window.setTimeout(() => {
      if (active) setStatus("waking");
    }, 2500);

    const timeoutTimer = window.setTimeout(() => controller.abort(), 55000);

    fetch(`${API_BASE}/api/health`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("Server error");
        if (active) setStatus("idle");
      })
      .catch(() => {
        if (active) setStatus("failed");
      })
      .finally(() => {
        window.clearTimeout(slowTimer);
        window.clearTimeout(timeoutTimer);
      });

    return () => {
      active = false;
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      controller.abort();
    };
  }, []);

  if (status === "idle") return null;

  return (
    <div
      role="status"
      style={{
        position: "fixed",
        top: "12px",
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        padding: "8px 16px",
        borderRadius: "999px",
        fontSize: "13px",
        fontWeight: 600,
        color: "#e2f8ff",
        background: status === "failed" ? "rgba(220, 38, 38, 0.92)" : "rgba(15, 23, 42, 0.94)",
        border: "1px solid rgba(56, 189, 248, 0.45)",
        boxShadow: "0 0 18px rgba(56, 189, 248, 0.25)",
        backdropFilter: "blur(8px)",
        maxWidth: "90vw",
        textAlign: "center",
      }}
    >
      {status === "waking"
        ? "⚡ Waking up game server... first load can take 30–40s"
        : "Server took too long to respond. Refresh in a few seconds."}
    </div>
  );
}

function LeaderboardSkeleton() {
  return (
    <div aria-label="Loading leaderboard">
      <div className="podium-grid">
        {[1, 2, 3].map((n) => (
          <div key={n} className="podium-card" style={{ opacity: 0.75 }}>
            <div className="gv-skeleton" style={{ width: "36px", height: "36px", borderRadius: "50%", margin: "0 auto 10px" }} />
            <div className="gv-skeleton" style={{ width: "65%", height: "16px", margin: "0 auto 8px" }} />
            <div className="gv-skeleton" style={{ width: "45%", height: "12px", margin: "0 auto 10px" }} />
            <div className="gv-skeleton" style={{ width: "55%", height: "18px", margin: "0 auto" }} />
          </div>
        ))}
      </div>
      <div className="lb-table" style={{ marginTop: "16px" }}>
        {[1, 2, 3].map((n) => (
          <div key={n} className="lb-row" style={{ opacity: 0.7 }}>
            <div className="gv-skeleton" style={{ width: "28px", height: "14px" }} />
            <div className="gv-skeleton" style={{ width: "120px", height: "14px" }} />
            <div className="gv-skeleton" style={{ width: "52px", height: "14px" }} />
            <div className="gv-skeleton" style={{ width: "64px", height: "14px" }} />
            <div className="gv-skeleton" style={{ width: "68px", height: "14px" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

function LeaderboardEmptyState({ gameName, onPlay }) {
  return (
    <div
      style={{
        textAlign: "center",
        padding: "32px 20px",
        borderRadius: "16px",
        background: "rgba(255, 255, 255, 0.03)",
        border: "1px dashed rgba(56, 189, 248, 0.35)",
      }}
    >
      <div style={{ fontSize: "32px", marginBottom: "8px" }}>🏆</div>
      <h3 style={{ margin: "0 0 6px" }}>No Champions Here Yet</h3>
      <p className="small-help" style={{ margin: "0 auto 16px", maxWidth: "420px" }}>
        {gameName === "All"
          ? "Play your first match to claim the #1 spot on the global leaderboard!"
          : `No recorded matches for ${gameName} yet. Win a game to become #1!`}
      </p>
      <button className="btn primary" onClick={onPlay}>
        {gameName === "All" ? "Explore Games →" : `Play ${gameName} →`}
      </button>
    </div>
  );
}

// ================= 1. TIC TAC TOE (STEP-BY-STEP + FULL VIEW) =================

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function tttWinner(b) {
  for (const line of WIN_LINES) {
    const [a, c, d] = line;
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line };
  }
  return b.every(Boolean) ? { winner: "draw", line: null } : null;
}

function minimax(board, isAI, aiSym, humanSym) {
  const result = tttWinner(board);
  if (result?.winner === aiSym) return 10;
  if (result?.winner === humanSym) return -10;
  if (result?.winner === "draw") return 0;
  let best = isAI ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i]) continue;
    board[i] = isAI ? aiSym : humanSym;
    const score = minimax(board, !isAI, aiSym, humanSym);
    board[i] = null;
    best = isAI ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function chooseTttMove(board, level, aiSym, humanSym) {
  const open = board.map((v, i) => (v ? null : i)).filter((v) => v !== null);
  if (!open.length) return -1;
  const smartRate = [0.08, 0.2, 0.34, 0.48, 0.62, 0.76, 0.9, 1.0][level - 1];
  if (Math.random() > smartRate) return open[Math.floor(Math.random() * open.length)];
  let best = -Infinity;
  let moves = [];
  for (const i of open) {
    board[i] = aiSym;
    const score = minimax(board, false, aiSym, humanSym);
    board[i] = null;
    if (score > best) {
      best = score;
      moves = [i];
    } else if (score === best) {
      moves.push(i);
    }
  }
  return moves[Math.floor(Math.random() * moves.length)];
}

function TicTacToe({ onResult }) {
  // Steps: 1 = Pick X/O, 2 = Pick Level 1-8, 3 = Playing
  const [step, setStep] = useState(1);
  const [humanSym, setHumanSym] = useState("X");
  const [level, setLevel] = useState(1);
  const [board, setBoard] = useState(Array(9).fill(null));
  const [score, setScore] = useState({ you: 0, ai: 0, draw: 0 });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const aiSym = humanSym === "X" ? "O" : "X";

  function startRound(nextLevel = level, nextHuman = humanSym) {
    setLevel(nextLevel);
    setHumanSym(nextHuman);
    setBoard(Array(9).fill(null));
    setResult(null);
    setModalOpen(false);
    setBusy(nextHuman === "O");
    setStep(3);
  }

  useEffect(() => {
    if (step !== 3 || humanSym !== "O" || result) return;
    if (board.some(Boolean)) return;
    setBusy(true);
    const t = window.setTimeout(() => {
      const next = Array(9).fill(null);
      const move = chooseTttMove(next, level, "X", "O");
      if (move >= 0) {
        next[move] = "X";
        playMove();
      }
      setBoard(next);
      setBusy(false);
    }, 360);
    return () => window.clearTimeout(t);
  }, [step, humanSym, board, level, result]);

  function finish(nextBoard) {
    const outcome = tttWinner(nextBoard);
    if (!outcome) return false;
    setResult(outcome);
    setBusy(false);
    setModalOpen(true);

    if (outcome.winner === humanSym) {
      playWin();
      setScore((s) => ({ ...s, you: s.you + 1 }));
      onResult?.("won");
    } else if (outcome.winner === aiSym) {
      playLose();
      setScore((s) => ({ ...s, ai: s.ai + 1 }));
      onResult?.("lost");
    } else {
      setScore((s) => ({ ...s, draw: s.draw + 1 }));
      onResult?.("draw");
    }
    return true;
  }

  function play(index) {
    if (board[index] || result || busy) return;
    playMove();
    const next = [...board];
    next[index] = humanSym;
    setBoard(next);
    if (finish(next)) return;
    setBusy(true);
    window.setTimeout(() => {
      const afterAI = [...next];
      const move = chooseTttMove(afterAI, level, aiSym, humanSym);
      if (move >= 0) {
        afterAI[move] = aiSym;
        playMove();
      }
      setBoard(afterAI);
      finish(afterAI);
      if (!tttWinner(afterAI)) setBusy(false);
    }, 340);
  }

  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={2}
        heading="Choose Your Symbol"
        subtitle="X pehli chaal chalta hai, O dusri."
        options={[
          { value: "X", icon: "❌", label: "Play as X", desc: "First move advantage", accent: "blue" },
          { value: "O", icon: "⭕", label: "Play as O", desc: "AI moves first", accent: "purple" },
        ]}
        onPick={(val) => {
          setHumanSym(val);
          setStep(2);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <GameSetupWizard
        step={2}
        totalSteps={2}
        heading="Select AI Level"
        subtitle="Level 8 (Grandmaster) unbeaten Minimax AI hai."
        onBackStep={() => setStep(1)}
        isLevelStep
        onPick={(lvl) => {
          setScore({ you: 0, ai: 0, draw: 0 });
          startRound(lvl, humanSym);
        }}
      />
    );
  }

  const winLine = result?.line || null;
  const modalOutcome = result
    ? result.winner === humanSym
      ? "won"
      : result.winner === aiSym
      ? "lost"
      : "draw"
    : null;

  return (
    <div className="fullview-stage">
      <div className="fullview-hud">
        <div className="hud-pill">YOU ({humanSym}): <b>{score.you}</b></div>
        <div className="hud-status">
          {result
            ? result.winner === humanSym
              ? "🎉 You Win! (+50 XP)"
              : result.winner === aiSym
              ? "AI Wins (+10 XP)"
              : "Draw (+10 XP)"
            : busy
            ? `AI (Lvl ${level}) thinking...`
            : `Level ${level} · Your turn (${humanSym})`}
        </div>
        <div className="hud-pill">AI ({aiSym}): <b>{score.ai}</b> · Draw: <b>{score.draw}</b></div>
      </div>

      <div className="ttt-board fullview-ttt">
        {board.map((cell, i) => (
          <button
            key={i}
            className={`ttt-cell ${cell === "X" ? "x" : cell === "O" ? "o" : ""} ${
              winLine?.includes(i) ? "winner-cell" : ""
            }`}
            disabled={!!cell || !!result || busy}
            onClick={() => play(i)}
          >
            {cell}
          </button>
        ))}
        {winLine && (
          <div className={`win-line line-${WIN_LINES.findIndex((l) => l === winLine)}`} />
        )}
      </div>

      <div className="fullview-actions">
        <button className="btn primary" onClick={() => { playClick(); startRound(level, humanSym); }}>
          ↻ Play Again
        </button>
        <button className="btn ghost" onClick={() => { playClick(); setStep(1); }}>
          ⚙ Change Symbol / Level
        </button>
      </div>

      {modalOpen && (
        <WinCelebration
          outcome={modalOutcome}
          title={modalOutcome === "won" ? `LEVEL ${level} CLEARED!` : modalOutcome === "draw" ? "MATCH DRAW" : "AI WINS"}
          subtitle={`Level ${level} (${EIGHT_LEVELS[level - 1]?.name}) · Playing as ${humanSym}`}
          primaryLabel={modalOutcome === "won" && level < 8 ? `Next: Level ${level + 1} →` : "↻ Play Again"}
          onPrimary={() => startRound(modalOutcome === "won" && level < 8 ? level + 1 : level, humanSym)}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 2. BRAIN BATTLE (STEP-BY-STEP + FULL VIEW) =================

const QUESTION_BANK = {
  Maths: [
    ["What is 12 × 8?", ["86", "96", "108", "88"], 1, "12 × 8 = 96."],
    ["What is the square of 9?", ["18", "72", "81", "99"], 2, "9 × 9 = 81."],
    ["What is 25% of 200?", ["25", "40", "50", "75"], 2, "One quarter of 200 is 50."],
    ["Next prime number after 7?", ["8", "9", "10", "11"], 3, "11 is prime."],
    ["How many sides does a hexagon have?", ["5", "6", "7", "8"], 1, "Hexagon has 6 sides."],
    ["What is 144 ÷ 12?", ["10", "11", "12", "14"], 2, "144 ÷ 12 = 12."],
    ["What is 3² + 4²?", ["12", "25", "49", "7"], 1, "9 + 16 = 25."],
    ["Which is the smallest fraction?", ["1/2", "1/3", "1/4", "1/5"], 3, "1/5 is 0.2."],
    ["Perimeter of a 5 cm square?", ["10 cm", "15 cm", "20 cm", "25 cm"], 2, "4 × 5 = 20 cm."],
    ["0.5 as a percentage is:", ["5%", "25%", "50%", "100%"], 2, "0.5 × 100 = 50%."],
  ],
  Science: [
    ["Which planet is the Red Planet?", ["Venus", "Mars", "Jupiter", "Mercury"], 1, "Mars has iron-rich red dust."],
    ["Gas absorbed by plants for photosynthesis?", ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], 2, "Plants absorb CO₂."],
    ["Chemical formula of water?", ["CO₂", "H₂O", "O₂", "NaCl"], 1, "Water is H₂O."],
    ["Which organ pumps blood?", ["Lungs", "Brain", "Heart", "Kidney"], 2, "Heart pumps blood."],
    ["Water boils at sea level at:", ["50°C", "75°C", "100°C", "150°C"], 2, "Boiling point is 100°C."],
    ["Force pulling objects toward Earth?", ["Friction", "Gravity", "Magnetism", "Pressure"], 1, "Gravity attracts objects."],
    ["Closest star to Earth?", ["Sirius", "The Sun", "Polaris", "Vega"], 1, "The Sun is our closest star."],
    ["Plant part that absorbs water?", ["Flower", "Leaf", "Root", "Fruit"], 2, "Roots absorb water."],
    ["Chambers in a human heart?", ["2", "3", "4", "5"], 2, "There are 4 chambers."],
    ["State with fixed shape & volume?", ["Solid", "Liquid", "Gas", "Plasma"], 0, "Solids keep fixed shape."],
  ],
  English: [
    ["Plural of child?", ["Childs", "Childes", "Children", "Childrens"], 2, "Plural is children."],
    ["Which word is a noun?", ["Quickly", "Beautiful", "Happiness", "Run"], 2, "Happiness is a noun."],
    ["Choose the correct spelling:", ["Neccessary", "Necessary", "Necesary", "Necessery"], 1, "Correct: necessary."],
    ["Opposite of ancient?", ["Old", "Historic", "Modern", "Past"], 2, "Modern is opposite of ancient."],
    ["Correct article: ___ apple.", ["A", "An", "Thee", "None"], 1, "Use 'an' before vowel sound."],
    ["Past tense of go?", ["Goed", "Gone", "Went", "Going"], 2, "Past tense is went."],
    ["Synonym of happy?", ["Angry", "Joyful", "Tired", "Afraid"], 1, "Joyful means happy."],
    ["Adjective in: 'The blue sky is clear.'", ["The", "Sky", "Blue", "Is"], 2, "Blue describes sky."],
    ["Choose the correct sentence:", ["She go to school.", "She goes to school.", "She going school.", "She gone school."], 1, "Use 'goes' with she."],
    ["Opposite of expand?", ["Increase", "Stretch", "Contract", "Grow"], 2, "Contract means shrink."],
  ],
  Computer: [
    ["Main processing unit of a PC?", ["RAM", "CPU", "Mouse", "Monitor"], 1, "CPU = Central Processing Unit."],
    ["Device used to type text?", ["Monitor", "Keyboard", "Speaker", "Printer"], 1, "Keyboard is an input device."],
    ["Which memory is volatile?", ["ROM", "Hard disk", "RAM", "DVD"], 2, "RAM loses data on power off."],
    ["Which one is an OS?", ["Windows", "Google", "HTML", "USB"], 0, "Windows is an operating system."],
    ["What does a URL identify?", ["Web address", "Key", "File size", "CPU"], 0, "Uniform Resource Locator."],
    ["Device displaying visual output?", ["Monitor", "Scanner", "Mic", "Mouse"], 0, "Monitor shows visual output."],
    ["Which one is a web browser?", ["Excel", "Chrome", "Linux", "Python"], 1, "Chrome is a browser."],
    ["HTTP stands for HyperText Transfer ___:", ["Program", "Protocol", "Package", "Process"], 1, "HyperText Transfer Protocol."],
    ["Which is an input device?", ["Printer", "Speaker", "Mouse", "Projector"], 2, "Mouse sends input."],
    ["React is a library for:", ["Databases", "UI interfaces", "Networking", "OS kernels"], 1, "React builds user interfaces."],
  ],
  "General Knowledge": [
    ["Capital of India?", ["Mumbai", "New Delhi", "Kolkata", "Jaipur"], 1, "New Delhi is India's capital."],
    ["Largest ocean on Earth?", ["Atlantic", "Indian", "Arctic", "Pacific"], 3, "Pacific Ocean is the largest."],
    ["Days in a leap year?", ["365", "366", "364", "360"], 1, "Leap year has 366 days."],
    ["National animal of India?", ["Lion", "Elephant", "Bengal tiger", "Peacock"], 2, "Bengal tiger."],
    ["Sahara Desert is in:", ["Asia", "Africa", "Europe", "Australia"], 1, "Northern Africa."],
    ["Colours in a rainbow?", ["5", "6", "7", "8"], 2, "Seven colours (VIBGYOR)."],
    ["Largest planet in solar system?", ["Earth", "Saturn", "Jupiter", "Neptune"], 2, "Jupiter."],
    ["Currency of Japan?", ["Yuan", "Won", "Yen", "Rupee"], 2, "Japanese Yen."],
    ["Author of Jana Gana Mana?", ["Rabindranath Tagore", "Bankim Chandra", "Sarojini Naidu", "Premchand"], 0, "Rabindranath Tagore."],
    ["Instrument measuring temperature?", ["Barometer", "Thermometer", "Compass", "Speedometer"], 1, "Thermometer."],
  ],
};

const QUIZ_TIMERS = [30, 26, 22, 18, 15, 12, 10, 8];
const QUIZ_TARGETS = [5, 5, 6, 6, 7, 7, 8, 9];
const shuffleItems = (items) => [...items].sort(() => Math.random() - 0.5);

function QuizBattle({ onResult }) {
  // Steps: 1 = Subject, 2 = Level 1-8, 3 = Playing
  const [step, setStep] = useState(1);
  const [category, setCategory] = useState("Mixed");
  const [level, setLevel] = useState(1);
  const [questions, setQuestions] = useState(() =>
    shuffleItems(Object.values(QUESTION_BANK).flat()).slice(0, 10)
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [finished, setFinished] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);

  const timePerQuestion = QUIZ_TIMERS[level - 1];
  const targetToWin = QUIZ_TARGETS[level - 1];
  const score = answers.filter((a, i) => a === questions[i][2]).length;
  const question = questions[index];

  useEffect(() => {
    if (step !== 3 || finished || selected !== null) return;
    if (timeLeft <= 0) {
      setSelected(-1);
      setAnswers((old) => [...old, -1]);
      playLose();
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => window.clearTimeout(id);
  }, [step, timeLeft, finished, selected]);

  function startQuiz(cat = category, nextLvl = level) {
    setCategory(cat);
    setLevel(nextLvl);
    setQuestions(
      shuffleItems(cat === "Mixed" ? Object.values(QUESTION_BANK).flat() : QUESTION_BANK[cat]).slice(0, 10)
    );
    setIndex(0);
    setAnswers([]);
    setSelected(null);
    setFinished(false);
    setModalOpen(false);
    setTimeLeft(QUIZ_TIMERS[nextLvl - 1]);
    setStep(3);
  }

  function answer(i) {
    if (selected !== null) return;
    setSelected(i);
    setAnswers((old) => [...old, i]);
    if (i === question[2]) playMove();
    else playLose();
  }

  function next() {
    playClick();
    if (index === 9) {
      setFinished(true);
      setModalOpen(true);
      const out = score >= targetToWin ? "won" : score >= targetToWin - 2 ? "draw" : "lost";
      if (out === "won") playWin();
      onResult?.(out);
    } else {
      setIndex((i) => i + 1);
      setSelected(null);
      setTimeLeft(timePerQuestion);
    }
  }

  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={2}
        heading="Choose Quiz Subject"
        subtitle="Ek subject select karo ya Mixed challenge khelo."
        options={[
          { value: "Mixed", icon: "🎲", label: "Mixed", desc: "All 5 subjects" },
          { value: "Maths", icon: "➕", label: "Maths", desc: "Numbers & logic" },
          { value: "Science", icon: "🔬", label: "Science", desc: "Physics & biology" },
          { value: "Computer", icon: "💻", label: "Computer", desc: "Tech & CS" },
          { value: "English", icon: "📚", label: "English", desc: "Grammar & vocab" },
          { value: "General Knowledge", icon: "🌍", label: "GK", desc: "India & world" },
        ]}
        onPick={(val) => {
          setCategory(val);
          setStep(2);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <GameSetupWizard
        step={2}
        totalSteps={2}
        heading="Select Speed Level"
        subtitle="Higher level = kam timer aur zyada target score."
        onBackStep={() => setStep(1)}
        isLevelStep
        levelMeta={(lvl) => `${QUIZ_TIMERS[lvl - 1]}s · Target ${QUIZ_TARGETS[lvl - 1]}/10`}
        onPick={(lvl) => startQuiz(category, lvl)}
      />
    );
  }

  const quizOutcome = score >= targetToWin ? "won" : score >= targetToWin - 2 ? "draw" : "lost";

  return (
    <div className="fullview-stage">
      <div className="fullview-hud">
        <div className="hud-pill">{category} · Lvl {level}</div>
        <div className="hud-status">Q {index + 1}/10 · Score {score} (Target {targetToWin})</div>
        <span className={`timer-pill ${timeLeft <= 5 ? "danger" : ""}`}>⏱ {timeLeft}s</span>
      </div>

      <div className="fullview-panel">
        {!finished ? (
          <>
            <div className="progress-track" style={{ marginBottom: "18px" }}>
              <div style={{ width: `${(index + 1) * 10}%` }} />
            </div>

            <h3 className="quiz-question full-quiz-q">{question[0]}</h3>

            <div className="answer-grid two-col">
              {question[1].map((a, i) => (
                <button
                  key={i}
                  disabled={selected !== null}
                  onClick={() => answer(i)}
                  className={`answer-option ${
                    selected !== null && i === question[2]
                      ? "correct"
                      : selected === i
                      ? "wrong"
                      : ""
                  }`}
                >
                  {String.fromCharCode(65 + i)}. {a}
                </button>
              ))}
            </div>

            {selected !== null && (
              <>
                <div className="explanation">
                  {selected === -1 ? "⏰ Time's up! " : ""}
                  {question[3]}
                </div>
                <button className="btn primary full" onClick={next}>
                  {index === 9 ? "See Results" : "Next Question →"}
                </button>
              </>
            )}
          </>
        ) : (
          <div className="result-screen">
            <div className="result-icon">{score >= targetToWin ? "🏆" : "🧠"}</div>
            <h3>{score >= targetToWin ? "Level Cleared! (+50 XP)" : "Good Effort! (+10 XP)"}</h3>
            <p>{category} · Score: <strong>{score}/10</strong> (Target {targetToWin})</p>
            <button className="btn primary" onClick={() => startQuiz(category, level)}>
              ↻ Play Again
            </button>
          </div>
        )}
      </div>

      <div className="fullview-actions">
        <button className="btn ghost" onClick={() => { playClick(); setStep(1); }}>
          ⚙ Change Subject / Level
        </button>
      </div>

      {modalOpen && (
        <WinCelebration
          outcome={quizOutcome}
          title={quizOutcome === "won" ? `LEVEL ${level} CLEARED!` : "KEEP PRACTISING!"}
          subtitle={`${category} · Scored ${score}/10 (Target ${targetToWin})`}
          primaryLabel={quizOutcome === "won" && level < 8 ? `Next: Level ${level + 1} →` : "↻ Play Again"}
          onPrimary={() => startQuiz(category, quizOutcome === "won" && level < 8 ? level + 1 : level)}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 3. ROCK PAPER SCISSORS (STEP-BY-STEP + FULL VIEW) =================

const HANDS = [
  { name: "Rock", icon: "✊" },
  { name: "Paper", icon: "✋" },
  { name: "Scissors", icon: "✌️" },
];

function rpsOutcome(a, b) {
  if (a === b) return "draw";
  return (a - b + 3) % 3 === 1 ? "p1" : "p2";
}

function chooseRpsAiMove(level, playerHistory) {
  if (level === 1 || playerHistory.length === 0) return Math.floor(Math.random() * 3);
  const predictRate = [0.0, 0.18, 0.32, 0.45, 0.58, 0.7, 0.82, 0.92][level - 1];
  if (Math.random() > predictRate) return Math.floor(Math.random() * 3);
  const counts = [0, 0, 0];
  for (const h of playerHistory) counts[h] += 1;
  const mostFrequent = counts.indexOf(Math.max(...counts));
  const len = playerHistory.length;
  if (level >= 5 && len >= 2 && playerHistory[len - 1] === playerHistory[len - 2]) {
    return (playerHistory[len - 1] + 1) % 3;
  }
  return (mostFrequent + 1) % 3;
}

function RockPaperScissors({ onResult }) {
  // Steps: 1 = Mode, 2 = Level (AI only), 3 = Playing
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState("computer");
  const [level, setLevel] = useState(3);
  const [round, setRound] = useState(1);
  const [scores, setScores] = useState([0, 0]);
  const [draws, setDraws] = useState(0);
  const [stage, setStage] = useState(1);
  const [first, setFirst] = useState(null);
  const [last, setLast] = useState(null);
  const [history, setHistory] = useState([]);
  const [finished, setFinished] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  function startMatch(m = mode, nextLvl = level) {
    setMode(m);
    setLevel(nextLvl);
    setRound(1);
    setScores([0, 0]);
    setDraws(0);
    setStage(1);
    setFirst(null);
    setLast(null);
    setHistory([]);
    setFinished(false);
    setModalOpen(false);
    setStep(3);
  }

  function choose(choice) {
    if (finished) return;
    playMove();
    if (mode === "computer") {
      const cpu = chooseRpsAiMove(level, history);
      setHistory((prev) => [...prev, choice]);
      const out = rpsOutcome(choice, cpu);
      const s = [scores[0] + (out === "p1" ? 1 : 0), scores[1] + (out === "p2" ? 1 : 0)];
      setScores(s);
      setDraws((d) => d + (out === "draw" ? 1 : 0));
      setLast({ a: choice, b: cpu, out });
      if (round >= 5 || s[0] === 3 || s[1] === 3) {
        setFinished(true);
        setModalOpen(true);
        const res = s[0] === s[1] ? "draw" : s[0] > s[1] ? "won" : "lost";
        if (res === "won") playWin();
        else if (res === "lost") playLose();
        onResult?.(res);
      } else setRound((r) => r + 1);
    } else if (stage === 1) {
      setFirst(choice);
      setStage(2);
    } else {
      const out = rpsOutcome(first, choice);
      const s = [scores[0] + (out === "p1" ? 1 : 0), scores[1] + (out === "p2" ? 1 : 0)];
      setScores(s);
      setDraws((d) => d + (out === "draw" ? 1 : 0));
      setLast({ a: first, b: choice, out });
      setFirst(null);
      setStage(1);
      if (round >= 5 || s[0] === 3 || s[1] === 3) {
        setFinished(true);
        setModalOpen(true);
        const res = s[0] === s[1] ? "draw" : s[0] > s[1] ? "won" : "lost";
        if (res === "won") playWin();
        onResult?.(res);
      } else setRound((r) => r + 1);
    }
  }

  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={2}
        heading="Choose Game Mode"
        subtitle="Best of 5 — AI se compete karo ya friend ke saath khelo."
        options={[
          { value: "computer", icon: "🤖", label: "Play vs AI", desc: "8 adaptive AI levels" },
          { value: "local", icon: "👥", label: "2 Players", desc: "Local pass-and-play duel" },
        ]}
        onPick={(val) => {
          setMode(val);
          if (val === "computer") setStep(2);
          else startMatch("local", level);
        }}
      />
    );
  }

  if (step === 2) {
    return (
      <GameSetupWizard
        step={2}
        totalSteps={2}
        heading="Select AI Level"
        subtitle="Higher level AI tumhare moves ka pattern predict karta hai."
        onBackStep={() => setStep(1)}
        isLevelStep
        onPick={(lvl) => startMatch("computer", lvl)}
      />
    );
  }

  const rpsResult = scores[0] === scores[1] ? "draw" : scores[0] > scores[1] ? "won" : "lost";

  return (
    <div className="fullview-stage">
      <div className="fullview-hud">
        <div className="hud-pill">{mode === "local" ? "P1" : "YOU"}: <b>{scores[0]}</b></div>
        <div className="hud-status">
          {finished
            ? rpsResult === "won" ? "🎉 Victory! (+50 XP)" : rpsResult === "draw" ? "Tied (+10 XP)" : "Defeat (+10 XP)"
            : `Round ${round}/5 · ${mode === "local" ? (stage === 2 ? "Player 2 pick" : "Player 1 pick") : `AI Level ${level}`}`}
        </div>
        <div className="hud-pill">{mode === "local" ? "P2" : "AI"}: <b>{scores[1]}</b> · Draw: <b>{draws}</b></div>
      </div>

      <div className="fullview-panel">
        <div className="rps-options">
          {HANDS.map((h, i) => (
            <button key={h.name} className="rps-choice large-rps" disabled={finished} onClick={() => choose(i)}>
              <span>{h.icon}</span>
              {h.name}
            </button>
          ))}
        </div>

        {mode === "local" && stage === 2 && !finished && (
          <div className="pass-device">🔒 Player 1 locked in! Pass device to Player 2.</div>
        )}

        {last && (
          <div className="rps-duel">
            <div>
              <span>{mode === "local" ? "PLAYER 1" : "YOU"}</span>
              <strong>{HANDS[last.a].icon}</strong>
              <b>{HANDS[last.a].name}</b>
            </div>
            <em>VS</em>
            <div>
              <span>{mode === "local" ? "PLAYER 2" : "🤖 AI"}</span>
              <strong>{HANDS[last.b].icon}</strong>
              <b>{HANDS[last.b].name}</b>
            </div>
            <p>
              {last.out === "draw"
                ? "Round drawn!"
                : last.out === "p1"
                ? (mode === "local" ? "Player 1" : "You") + " won this round!"
                : (mode === "local" ? "Player 2" : "AI") + " won this round!"}
            </p>
          </div>
        )}
      </div>

      <div className="fullview-actions">
        <button className="btn primary" onClick={() => { playClick(); startMatch(mode, level); }}>
          ↻ Restart
        </button>
        <button className="btn ghost" onClick={() => { playClick(); setStep(1); }}>
          ⚙ Change Mode / Level
        </button>
      </div>

      {modalOpen && (
        <WinCelebration
          outcome={rpsResult}
          title={rpsResult === "won" ? `LEVEL ${level} CLEARED!` : rpsResult === "draw" ? "MATCH TIED" : "AI WINS!"}
          subtitle={`Final score ${scores[0]} – ${scores[1]}`}
          primaryLabel={rpsResult === "won" && mode === "computer" && level < 8 ? `Next: Level ${level + 1} →` : "↻ Play Again"}
          onPrimary={() => startMatch(mode, rpsResult === "won" && mode === "computer" && level < 8 ? level + 1 : level)}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 4. WORD BATTLE (STEP-BY-STEP + FULL VIEW) =================

const WORD_LEVEL_BANKS = [
  ["CODE", "GAME", "PLAY", "STAR", "HERO", "FIRE"],
  ["ORBIT", "ROBOT", "PIXEL", "BRAIN", "LASER", "CHESS"],
  ["PLANET", "PYTHON", "GALAXY", "PUZZLE", "CODING", "MATRIX"],
  ["BROWSER", "NETWORK", "QUANTUM", "DIGITAL", "VICTORY", "CAPTAIN"],
  ["KEYBOARD", "DATABASE", "COMPILER", "FUNCTION", "SECURITY", "STRATEGY"],
  ["ALGORITHM", "DEVELOPER", "FRAMEWORK", "INTERFACE", "MULTIPLAY", "JAVASCRIPT"],
  ["ENCRYPTION", "DEPLOYMENT", "TYPESCRIPT", "CONTROLLER", "TOURNAMENT", "KUBERNETES"],
  ["ARCHITECTURE", "SYNCHRONIZED", "OPTIMIZATION", "CRYPTOGRAPHY", "MICROSERVICE", "INTELLIGENCE"],
];

function shuffleWord(word) {
  let s = word;
  for (let tries = 0; tries < 10 && s === word; tries++) {
    s = word.split("").sort(() => Math.random() - 0.5).join("");
  }
  return s === word ? word.slice(1) + word[0] : s;
}

function WordBattle({ onResult }) {
  // Steps: 1 = Mode, 2 = Word Level 1-8, 3 = Playing
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState("solo");
  const [level, setLevel] = useState(1);
  const [round, setRound] = useState(0);
  const [player, setPlayer] = useState(1);
  const [scores, setScores] = useState([0, 0]);
  const [guess, setGuess] = useState("");
  const [message, setMessage] = useState("Unscramble the word!");
  const [done, setDone] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const bank = WORD_LEVEL_BANKS[level - 1];
  const word = bank[round % bank.length];
  const scrambled = useMemo(() => shuffleWord(word), [level, round, word]);

  function startMatch(nextMode = mode, nextLvl = level) {
    setMode(nextMode);
    setLevel(nextLvl);
    setRound(0);
    setPlayer(1);
    setScores([0, 0]);
    setGuess("");
    setDone(false);
    setModalOpen(false);
    setMessage(nextMode === "solo" ? "Solve 4+ out of 6 words to win!" : "Player 1 starts!");
    setStep(3);
  }

  function submit(e) {
    e.preventDefault();
    if (done || !guess.trim()) return;
    const isCorrect = guess.trim().toUpperCase() === word;
    if (isCorrect) playMove();
    else playLose();

    const nextScores = isCorrect
      ? scores.map((v, i) => (i === (mode === "solo" ? 0 : player - 1) ? v + 1 : v))
      : scores;
    setScores(nextScores);
    setMessage(
      isCorrect
        ? `✅ Correct! ${mode === "solo" ? "+1 point" : `Player ${player} gets a point!`}`
        : `❌ Answer was ${word}.`
    );
    setDone(true);

    if (round === 5) {
      setModalOpen(true);
      const out =
        mode === "solo"
          ? nextScores[0] >= 4 ? "won" : nextScores[0] >= 3 ? "draw" : "lost"
          : nextScores[0] === nextScores[1] ? "draw" : "won";
      if (out === "won") playWin();
      onResult?.(out);
    }
  }

  function next() {
    playClick();
    setRound((r) => r + 1);
    if (mode === "2p") setPlayer((p) => (p === 1 ? 2 : 1));
    setGuess("");
    setDone(false);
    setMessage(mode === "solo" ? "Unscramble the next word!" : `Player ${player === 1 ? 2 : 1}'s turn!`);
  }

  if (step === 1) {
    return (
      <GameSetupWizard
        step={1}
        totalSteps={2}
        heading="Choose Word Mode"
        subtitle="Solo target clear karo ya 2-Player battle khelo."
        options={[
          { value: "solo", icon: "🎯", label: "Solo Challenge", desc: "Solve 4/6 words to clear level" },
          { value: "2p", icon: "👥", label: "2 Players", desc: "Alternate turns, 6 rounds" },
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
        totalSteps={2}
        heading="Select Word Level"
        subtitle="Level 1 (4 letters) se Level 8 (12 letters) tak."
        onBackStep={() => setStep(1)}
        isLevelStep
        levelMeta={(lvl) => `${WORD_LEVEL_BANKS[lvl - 1][0].length} letters`}
        onPick={(lvl) => startMatch(mode, lvl)}
      />
    );
  }

  const wordOutcome =
    mode === "solo"
      ? scores[0] >= 4 ? "won" : scores[0] >= 3 ? "draw" : "lost"
      : scores[0] === scores[1] ? "draw" : "won";

  return (
    <div className="fullview-stage">
      <div className="fullview-hud">
        <div className="hud-pill">{mode === "solo" ? "SCORE" : "P1"}: <b>{scores[0]}</b></div>
        <div className="hud-status">
          Level {level} · Word {round + 1}/6 {mode === "2p" ? `· Player ${player}` : ""}
        </div>
        <div className="hud-pill">{mode === "solo" ? "TARGET: 4/6" : <>P2: <b>{scores[1]}</b></>}</div>
      </div>

      <div className="fullview-panel">
        <div className="scrambled-word large-word">
          {scrambled.split("").map((ch, i) => (
            <span key={`${level}-${round}-${i}`}>{ch}</span>
          ))}
        </div>

        <form className="word-form" onSubmit={submit}>
          <input
            value={guess}
            onChange={(e) => setGuess(e.target.value)}
            placeholder="Type the unscrambled word..."
            disabled={done}
            autoComplete="off"
          />
          <button className="btn primary" disabled={done}>Submit</button>
        </form>

        <p className="game-status">{message}</p>

        {done && round < 5 && (
          <button className="btn primary full" onClick={next}>Next Word →</button>
        )}
      </div>

      <div className="fullview-actions">
        <button className="btn primary" onClick={() => { playClick(); startMatch(mode, level); }}>
          ↻ Restart
        </button>
        <button className="btn ghost" onClick={() => { playClick(); setStep(1); }}>
          ⚙ Change Mode / Level
        </button>
      </div>

      {modalOpen && (
        <WinCelebration
          outcome={wordOutcome}
          title={
            mode === "solo"
              ? wordOutcome === "won" ? `LEVEL ${level} CLEARED!` : "TRY AGAIN!"
              : scores[0] === scores[1] ? "TIED!" : scores[0] > scores[1] ? "PLAYER 1 WINS!" : "PLAYER 2 WINS!"
          }
          subtitle={mode === "solo" ? `Solved ${scores[0]}/6 words` : `Score ${scores[0]} – ${scores[1]}`}
          primaryLabel={wordOutcome === "won" && level < 8 ? `Next: Level ${level + 1} →` : "↻ Play Again"}
          onPrimary={() => startMatch(mode, wordOutcome === "won" && level < 8 ? level + 1 : level)}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= SLIM FULLSCREEN GAME SHELL =================

function GameShell({ title, onBack, player, muted, onToggleMute, children }) {
  function toggleBrowserFullscreen() {
    playClick();
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  return (
    <div className="fullscreen-arena">
      <header className="arena-topbar slim-topbar">
        <div className="arena-topbar-left">
          <button
            className="btn ghost arena-back-btn"
            onClick={() => {
              playClick();
              if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
              onBack();
            }}
          >
            ← Lobby
          </button>
          <h2 className="slim-title">{title}</h2>
        </div>

        <div className="arena-topbar-right">
          {player && (
            <span className="nav-player-xp">
              ⭐ {player.xp || 0} XP · Lvl {player.level || 1}
            </span>
          )}
          <button className="icon-btn" onClick={onToggleMute} title={muted ? "Unmute" : "Mute"}>
            {muted ? "🔇" : "🔊"}
          </button>
          <button className="icon-btn" onClick={toggleBrowserFullscreen} title="Browser Fullscreen">
            ⛶
          </button>
        </div>
      </header>

      <div className="arena-body fullview-body">{children}</div>
    </div>
  );
}

// ================= MAIN APP =================

export default function App() {
  const [category, setCategory] = useState("All");
  const [activeGame, setActiveGame] = useState(null);
  const [showAccount, setShowAccount] = useState(false);
  const [player, setPlayer] = useState(getSavedUser);
  const [authReady, setAuthReady] = useState(false);
  const [slowAuth, setSlowAuth] = useState(false);
  const [muted, setMuted] = useState(isSoundMuted);

  // Leaderboard state
  const [lbGame, setLbGame] = useState("All");
  const [leaderboard, setLeaderboard] = useState([]);
  const [lbLoading, setLbLoading] = useState(false);

  // Multiplayer room state
  const [onlineGame, setOnlineGame] = useState(null);
  const [onlineSocket, setOnlineSocket] = useState(null);
  const [roomInfo, setRoomInfo] = useState(null);
  const [roomCodeInput, setRoomCodeInput] = useState("");
  const [roomMessage, setRoomMessage] = useState("");
  const [socketReady, setSocketReady] = useState(false);

  const categories = ["All", "Strategy", "Quiz", "Casual", "Puzzle"];
  const filtered = category === "All" ? GAME_LIST : GAME_LIST.filter((g) => g.category === category);

  function handleToggleMute() {
    setMuted(toggleSoundMute());
  }

  useEffect(() => {
    if (authReady) return;
    const timer = window.setTimeout(() => setSlowAuth(true), 3000);
    return () => window.clearTimeout(timer);
  }, [authReady]);

  useEffect(() => {
    let active = true;
    async function checkLogin() {
      if (!getToken()) {
        if (active) {
          setPlayer(null);
          setAuthReady(true);
        }
        return;
      }
      try {
        const data = await api("/api/auth/me");
        if (active) {
          setPlayer(data.user);
          localStorage.setItem("gv_user", JSON.stringify(data.user));
        }
      } catch {
        clearSession();
        if (active) setPlayer(null);
      } finally {
        if (active) setAuthReady(true);
      }
    }
    checkLogin();
    return () => { active = false; };
  }, []);

  async function loadLeaderboard(gameName = lbGame) {
    if (!getToken()) return;
    setLbLoading(true);
    try {
      const data = await api(`/api/player/leaderboard?gameName=${encodeURIComponent(gameName)}`);
      setLeaderboard(data.leaderboard || []);
    } catch (err) {
      console.warn("Could not load leaderboard:", err.message);
    } finally {
      setLbLoading(false);
    }
  }

  useEffect(() => {
    if (player) loadLeaderboard(lbGame);
  }, [player?.id, player?.xp, lbGame]);

  useEffect(() => {
    document.body.style.overflow = activeGame || onlineGame ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [activeGame, onlineGame]);

  useEffect(() => {
    if (!onlineGame || !getToken()) return;
    const socket = io(API_BASE, {
      auth: { token: getToken() },
      transports: ["websocket", "polling"],
    });
    setOnlineSocket(socket);
    setSocketReady(false);
    setRoomMessage("Connecting to GameVerse multiplayer...");

    socket.on("connect", () => {
      setSocketReady(true);
      setRoomMessage("Connected. Create a room or enter a room code.");
    });
    socket.on("connect_error", (error) => {
      setSocketReady(false);
      setRoomMessage(error.message || "Could not connect to multiplayer server.");
    });
    socket.on("room:updated", (room) => {
      setRoomInfo(room);
      setRoomMessage(
        (room.players?.length || 0) < 2
          ? "Waiting for another player to join..."
          : "Both players joined! Host can start the match."
      );
    });
    socket.on("game:started", (data) => {
      setRoomInfo((old) =>
        old ? { ...old, status: "playing", players: data.players || old.players, gameState: data.gameState } : old
      );
      setRoomMessage("Live match started!");
    });
    socket.on("game:action", (event) => {
      setRoomInfo((old) => (old ? { ...old, gameState: event.state } : old));
    });

    return () => {
      socket.disconnect();
      setOnlineSocket(null);
      setSocketReady(false);
    };
  }, [onlineGame]);

  function createOnlineRoom() {
    if (!onlineSocket || !socketReady) return;
    playClick();
    setRoomMessage("Creating room...");
    onlineSocket.emit("room:create", { gameName: onlineGame }, (response) => {
      if (response?.success) {
        setRoomInfo({ ...response.room, hostId: player.id });
        setRoomMessage("Room created! Share the code with another player.");
      } else setRoomMessage(response?.message || "Could not create room.");
    });
  }

  function joinOnlineRoom() {
    if (!onlineSocket || !socketReady) return;
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) return setRoomMessage("Enter a room code first.");
    playClick();
    setRoomMessage("Joining room...");
    onlineSocket.emit("room:join", { roomCode: code, gameName: onlineGame }, (response) => {
      if (response?.success) {
        setRoomInfo(response.room);
        setRoomMessage("Joined! Waiting for host to start.");
      } else setRoomMessage(response?.message || "Could not join room.");
    });
  }

  function leaveOnlineRoom() {
    onlineSocket?.emit("room:leave");
    setRoomInfo(null);
    setRoomCodeInput("");
    setRoomMessage("You left the room.");
  }

  function startOnlineRoomGame() {
    if (!onlineSocket || !roomInfo) return;
    playClick();
    onlineSocket.emit("game:start", (response) => {
      setRoomMessage(response?.message || (response?.success ? "Live match started!" : "Could not start game."));
      if (response?.success) setRoomInfo((old) => (old ? { ...old, status: "playing" } : old));
    });
  }

  function sendOnlineAction(nextState) {
    if (!onlineSocket || !roomInfo) return;
    setRoomInfo((old) => (old ? { ...old, gameState: nextState } : old));
    onlineSocket.emit("game:action", { state: nextState }, (res) => {
      if (!res?.success) setRoomMessage(res?.message || "Move could not be synced.");
    });
  }

  async function startGame(gameName) {
    playClick();
    setActiveGame(gameName);
    if (getToken()) {
      try {
        const data = await api("/api/player/game", {
          method: "POST",
          body: JSON.stringify({ gameName }),
        });
        setPlayer(data.user);
        localStorage.setItem("gv_user", JSON.stringify(data.user));
      } catch (error) {
        console.warn("Could not save game activity:", error.message);
      }
    }
  }

  async function recordGameResult(gameName, result) {
    if (!getToken()) return;
    try {
      const data = await api("/api/player/result", {
        method: "POST",
        body: JSON.stringify({ gameName, result }),
      });
      setPlayer(data.user);
      localStorage.setItem("gv_user", JSON.stringify(data.user));
    } catch (error) {
      console.warn("Could not save game result:", error.message);
    }
  }

  function renderGame() {
    if (!activeGame) return null;
    const onResult = (outcome) => recordGameResult(activeGame, outcome);

    let content = null;
    switch (activeGame) {
      case "Tic Tac Toe": content = <TicTacToe onResult={onResult} />; break;
      case "Chess Battle": content = <ChessGame onResult={onResult} />; break;
      case "Brain Battle": content = <QuizBattle onResult={onResult} />; break;
      case "Rock Paper Scissors": content = <RockPaperScissors onResult={onResult} />; break;
      case "Word Battle": content = <WordBattle onResult={onResult} />; break;
      case "Ludo": content = <LudoGame onResult={onResult} />; break;
      default: return null;
    }

    return (
      <GameShell
        title={activeGame}
        onBack={() => setActiveGame(null)}
        player={player}
        muted={muted}
        onToggleMute={handleToggleMute}
      >
        {content}
      </GameShell>
    );
  }

  if (!authReady) {
    return (
      <div className="account-backdrop">
        <section className="account-modal account-loading">
          <div className="account-brand">GAME<span>VERSE</span><i /></div>
          <h2 className="account-heading">
            {slowAuth ? "Waking up game server..." : "Checking your account..."}
          </h2>
          <p className="account-subtitle">
            {slowAuth
              ? "Free server is starting up — first load can take 30–40 seconds. Hang tight!"
              : "Please wait while we securely verify your login."}
          </p>
        </section>
      </div>
    );
  }

  if (!player) {
    return (
      <>
        <ServerWakeBanner />
        <AccountPanel
          onClose={() => {}}
          onUserChange={(user) => {
            setPlayer(user);
            if (user) setShowAccount(false);
          }}
        />
      </>
    );
  }

  const topThree = leaderboard.slice(0, 3);
  const restBoard = leaderboard.slice(3);

  return (
    <div className="app">
      <ServerWakeBanner />

      <nav className="navbar">
        <a className="logo" href="#home">GAME<span>VERSE</span><i /></a>
        <div className="nav-links">
          <a href="#home">Home</a>
          <a href="#games">Games</a>
          <a href="#leaderboard">Leaderboard</a>
          <a href="#features">Features</a>
        </div>
        <div className="nav-account-actions">
          <button className="icon-btn" onClick={handleToggleMute} title={muted ? "Unmute" : "Mute"}>
            {muted ? "🔇" : "🔊"}
          </button>
          <span className="nav-player-xp">⭐ {player.xp || 0} XP · Lvl {player.level || 1}</span>
          <button className="nav-cta nav-avatar-btn" onClick={() => setShowAccount(true)}>
            <PlayerAvatar avatarUrl={player.avatarUrl} username={player.username} size={24} />
            <span>{player.username}</span>
          </button>
        </div>
      </nav>

      <main>
        <section className="hero pro-hero" id="home">
          <div className="hero-grid-bg" />
          <div className="hero-copy">
            <span className="badge"><i /> LIVE ARENA · PLAY NOW</span>
            <h1>PLAY SMART.<br /><span>CLIMB THE RANKS.</span></h1>
            <p>
              Six classic games rebuilt for competitive play. Pick your colour, choose your level,
              and jump straight into full-screen action or private online rooms.
            </p>
            <div className="hero-actions">
              <a className="btn primary" href="#games">Launch Arcade →</a>
              <a className="btn ghost" href="#leaderboard">🏆 Live Rankings</a>
            </div>
            <div className="hero-stats">
              <div><b>06</b><span>Full-Screen Games</span></div>
              <div><b>08</b><span>Levels Each</span></div>
              <div><b>LIVE</b><span>Online Rooms</span></div>
            </div>
          </div>

          <HomeProfileCard
            player={player}
            onOpenProfile={() => setShowAccount(true)}
            onQuickLaunch={startGame}
          />
        </section>

        <section className="games-section section" id="games">
          <div className="section-title">
            <span className="eyebrow">FULL-SCREEN ARCADE</span>
            <h2>CHOOSE YOUR <em>ARENA</em></h2>
            <p>Select a game, pick your colour & level step-by-step, and play in full view.</p>
          </div>

          <div className="category-tabs">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => { playClick(); setCategory(c); }}
                className={category === c ? "active" : ""}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="game-grid">
            {filtered.map((g) => (
              <article className={`game-card pro-game-card ${g.color}`} key={g.name}>
                <div className="game-card-top">
                  <span className="game-icon">{g.icon}</span>
                  <div className="card-badges">
                    <span className="game-category">{g.category}</span>
                    <span className="level-chip">8 LVLS</span>
                  </div>
                </div>
                <h3>{g.name}</h3>
                <p>{g.mode}</p>
                <div className="card-actions-row">
                  <button className="btn primary card-play-btn" onClick={() => startGame(g.name)}>
                    Play Fullscreen →
                  </button>
                  <button
                    type="button"
                    className="btn ghost card-online-btn"
                    onClick={() => {
                      playClick();
                      setOnlineGame(g.name);
                      setRoomInfo(null);
                      setRoomCodeInput("");
                      setRoomMessage("Connecting to GameVerse multiplayer...");
                    }}
                  >
                    🌐 Online
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="leaderboard section" id="leaderboard">
          <div style={{ width: "100%" }}>
            <div className="section-title" style={{ textAlign: "left", margin: "0 0 24px" }}>
              <span className="eyebrow">HALL OF FAME</span>
              <h2>LIVE <em>LEADERBOARD</em></h2>
              <p style={{ margin: 0 }}>Real-time Global XP aur har game ke top champions.</p>
            </div>

            <div className="category-tabs" style={{ justifyContent: "flex-start", marginBottom: "24px" }}>
              {["All", ...GAME_LIST.map((g) => g.name)].map((tab) => (
                <button
                  key={tab}
                  className={lbGame === tab ? "active" : ""}
                  onClick={() => { playClick(); setLbGame(tab); }}
                >
                  {tab === "All" ? "🌍 Global XP" : tab}
                </button>
              ))}
            </div>

            {lbLoading ? (
              <LeaderboardSkeleton />
            ) : leaderboard.length === 0 ? (
              <LeaderboardEmptyState
                gameName={lbGame}
                onPlay={() => {
                  if (lbGame === "All") {
                    document.getElementById("games")?.scrollIntoView({ behavior: "smooth" });
                  } else {
                    startGame(lbGame);
                  }
                }}
              />
            ) : (
              <>
                <div className="podium-grid">
                  {topThree.map((row) => (
                    <div
                      key={`${row.rank}-${row.username}`}
                      className={`podium-card rank-${row.rank} ${row.username === player?.username ? "lb-me" : ""}`}
                    >
                      <span className="podium-medal">
                        {row.rank === 1 ? "🥇" : row.rank === 2 ? "🥈" : "🥉"}
                      </span>
                      <strong>{row.username}</strong>
                      <small>Level {row.level} · {row.wins} Wins</small>
                      <b>⭐ {row.xp} XP</b>
                    </div>
                  ))}
                </div>
                {restBoard.length > 0 && (
                  <div className="lb-table">
                    {restBoard.map((row) => (
                      <div
                        key={`${row.rank}-${row.username}`}
                        className={`lb-row ${row.username === player?.username ? "lb-me" : ""}`}
                      >
                        <span className="lb-rank">#{row.rank}</span>
                        <strong className="lb-user">{row.username}</strong>
                        <span>Lvl {row.level}</span>
                        <span>🏆 {row.wins} wins</span>
                        <b>⭐ {row.xp} XP</b>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        <section className="features section" id="features">
          <div className="section-title">
            <span className="eyebrow">ENGINEERED FOR PLAY</span>
            <h2>BUILT LIKE A PRO <em>PLATFORM</em></h2>
            <p>Full-stack MERN architecture with Socket.IO sync and cloud persistence.</p>
          </div>
          <div className="feature-grid">
            <article className="feature-card">
              <span>⚡</span>
              <h3>8-Tier AI Engine</h3>
              <p>Minimax Tic Tac Toe, Alpha-Beta Chess, smart Ludo bots, and adaptive RPS AI.</p>
            </article>
            <article className="feature-card">
              <span>🌐</span>
              <h3>Private Multiplayer</h3>
              <p>Create 6-digit rooms and play all 6 games live with friends over WebSockets.</p>
            </article>
            <article className="feature-card">
              <span>🏆</span>
              <h3>Cloud XP & Ranks</h3>
              <p>Earn XP on every match, claim daily rewards, and climb global rankings.</p>
            </article>
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="logo" href="#home">GAME<span>VERSE</span></a>
        <p>© 2026 GameVerse · Full-Stack Multiplayer Gaming Platform.</p>
        <span>PLAY SMART. HAVE FUN.</span>
      </footer>

      {renderGame()}

      {onlineGame && (
        <div className="fullscreen-arena" style={{ zIndex: 1200 }}>
          <header className="arena-topbar slim-topbar">
            <div className="arena-topbar-left">
              <button
                className="btn ghost arena-back-btn"
                onClick={() => { leaveOnlineRoom(); setOnlineGame(null); }}
              >
                ← Exit Online
              </button>
              <h2 className="slim-title">{onlineGame} · Online</h2>
            </div>
            <div className="arena-topbar-right">
              {roomInfo?.code && <span className="nav-player-xp">ROOM: {roomInfo.code}</span>}
              <button className="icon-btn" onClick={handleToggleMute}>{muted ? "🔇" : "🔊"}</button>
            </div>
          </header>

          <div className="arena-body fullview-body">
            <div className="arena-centered">
              <div className="panel-card">
                {!roomInfo ? (
                  <>
                    <h3 style={{ marginTop: 0, fontFamily: "Orbitron, sans-serif" }}>Private Match Room</h3>
                    <p className="account-subtitle">
                      Create a room and share the 6-character code, or join a friend's room.
                    </p>
                    <button className="btn primary full" disabled={!socketReady} onClick={createOnlineRoom}>
                      {socketReady ? "＋ Create Room" : "Connecting..."}
                    </button>
                    <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                      <input
                        value={roomCodeInput}
                        onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase().slice(0, 6))}
                        placeholder="ENTER ROOM CODE"
                        maxLength={6}
                        autoComplete="off"
                        style={{
                          minWidth: 0, flex: 1, textTransform: "uppercase", padding: "12px",
                          borderRadius: "10px", border: "1px solid #ffffff20", background: "#080812", color: "white",
                        }}
                      />
                      <button className="btn ghost" disabled={!socketReady} onClick={joinOnlineRoom}>Join</button>
                    </div>
                  </>
                ) : roomInfo.status === "playing" && roomInfo.players?.length >= 2 ? (
                  <OnlineArena
                    room={roomInfo}
                    player={player}
                    onAction={sendOnlineAction}
                    onResult={(outcome) => recordGameResult(roomInfo.gameName, outcome)}
                    onLeave={() => { leaveOnlineRoom(); setOnlineGame(null); }}
                  />
                ) : (
                  <div style={{ textAlign: "left" }}>
                    <p className="eyebrow">YOUR ROOM CODE</p>
                    <div className="room-code-banner">{roomInfo.code}</div>
                    <p className="eyebrow">PLAYERS ({roomInfo.players?.length || 0}/2)</p>
                    {(roomInfo.players || []).map((p) => (
                      <div key={p.id} className="room-player-row">
                        👤 {p.username} {String(p.id) === String(roomInfo.hostId) ? "· HOST" : ""}
                      </div>
                    ))}
                    <p className="account-subtitle" style={{ marginTop: "12px" }}>
                      {roomInfo.players?.length >= 2
                        ? "Both players ready! Host can start the match."
                        : "Share this code and wait for your opponent to join."}
                    </p>
                    {String(roomInfo.hostId) === String(player.id) && roomInfo.players?.length >= 2 && (
                      <button className="btn primary full" onClick={startOnlineRoomGame}>
                        Start Live Match →
                      </button>
                    )}
                    <button className="btn ghost full" style={{ marginTop: "10px" }} onClick={leaveOnlineRoom}>
                      Leave Room
                    </button>
                  </div>
                )}
                <p className="account-subtitle" role="status" style={{ margin: "14px 0 0" }}>{roomMessage}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {showAccount && <AccountPanel onClose={() => setShowAccount(false)} onUserChange={setPlayer} />}
    </div>
  );
}