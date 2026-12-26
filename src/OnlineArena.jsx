import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import WinCelebration from "./WinCelebration.jsx";

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const CHESS_GLYPHS = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const HANDS = [
  { name: "Rock", icon: "✊" },
  { name: "Paper", icon: "✋" },
  { name: "Scissors", icon: "✌️" },
];

const ONLINE_QUESTIONS = [
  ["What is 12 × 8?", ["86", "96", "108", "88"], 1, "12 × 8 = 96."],
  ["Which planet is called the Red Planet?", ["Venus", "Mars", "Jupiter", "Mercury"], 1, "Mars is the Red Planet."],
  ["Main processing unit of a computer?", ["RAM", "CPU", "Mouse", "Monitor"], 1, "CPU = Central Processing Unit."],
  ["What is 25% of 200?", ["25", "40", "50", "75"], 2, "25% of 200 is 50."],
  ["Chemical formula of water?", ["CO₂", "H₂O", "O₂", "NaCl"], 1, "Water is H₂O."],
  ["Largest ocean on Earth?", ["Atlantic", "Indian", "Arctic", "Pacific"], 3, "Pacific Ocean is the largest."],
  ["Which memory is volatile?", ["ROM", "Hard disk", "RAM", "DVD"], 2, "RAM loses data when power is off."],
  ["How many sides does a hexagon have?", ["5", "6", "7", "8"], 1, "A hexagon has 6 sides."],
  ["National animal of India?", ["Lion", "Elephant", "Bengal tiger", "Peacock"], 2, "Bengal tiger is India's national animal."],
  ["What is 3² + 4²?", ["12", "25", "49", "7"], 1, "9 + 16 = 25."],
  ["Which gas do plants absorb for photosynthesis?", ["Oxygen", "Nitrogen", "Carbon dioxide", "Hydrogen"], 2, "Plants absorb carbon dioxide."],
  ["Currency of Japan?", ["Yuan", "Won", "Yen", "Rupee"], 2, "Japan uses the Yen."],
  ["What does a URL identify?", ["Web address", "Keyboard key", "File size", "Processor"], 0, "URL = Uniform Resource Locator."],
  ["Next prime number after 7?", ["8", "9", "10", "11"], 3, "11 is the next prime number."],
  ["How many chambers in a human heart?", ["2", "3", "4", "5"], 2, "The human heart has 4 chambers."],
  ["Synonym of happy?", ["Angry", "Joyful", "Tired", "Afraid"], 1, "Joyful means happy."],
  ["Water boils at sea level at:", ["50°C", "75°C", "100°C", "150°C"], 2, "Water boils at 100°C."],
  ["Opposite of expand?", ["Increase", "Stretch", "Contract", "Grow"], 2, "Contract is the opposite of expand."],
];

const ONLINE_WORDS = [
  "PLANET", "PYTHON", "GALAXY", "PUZZLE", "CODING",
  "BROWSER", "ROBOT", "NEURAL", "MATRIX", "ORBIT",
  "SOCKET", "SERVER", "GAMING", "ROCKET", "SCRIPT", "ARCADE",
];

const ONLINE_LUDO_PLAYERS = [
  { name: "Red", color: "red", start: 0 },
  { name: "Green", color: "green", start: 26 },
];
const SAFE_CELLS = [0, 8, 13, 21, 26, 34, 39, 47];

// Deterministic shuffle so both players always see the exact same order
function seededShuffle(items, seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = (h >>> 0) || 123456789;
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    const j = (h >>> 0) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function deterministicScramble(word, seedStr) {
  const mixed = seededShuffle(word.split(""), seedStr).join("");
  return mixed === word ? word.slice(1) + word[0] : mixed;
}

function checkTttWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return board.every(Boolean) ? { winner: "draw", line: null } : null;
}

function rpsOutcome(a, b) {
  if (a === b) return "draw";
  return (a - b + 3) % 3 === 1 ? "p1" : "p2";
}

// ================= 1. ONLINE TIC TAC TOE =================

function OnlineTicTacToe({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const board = Array.isArray(state.board) ? state.board : Array(9).fill(null);
  const turn = state.turn ?? 0;
  const winner = state.winner ?? null;
  const winLine = state.line || null;

  const mySymbol = myIndex === 0 ? "X" : "O";
  const isMyTurn = winner === null && turn === myIndex;
  const reportedRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);

  const myOutcome =
    winner === null ? null : winner === "draw" ? "draw" : winner === mySymbol ? "won" : "lost";

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function handleMove(index) {
    if (!isMyTurn || board[index]) return;
    const nextBoard = [...board];
    nextBoard[index] = mySymbol;
    const outcome = checkTttWinner(nextBoard);

    onAction({
      board: nextBoard,
      turn: myIndex === 0 ? 1 : 0,
      winner: outcome ? outcome.winner : null,
      line: outcome ? outcome.line : null,
    });
  }

  function handleRematch() {
    onAction({ board: Array(9).fill(null), turn: 0, winner: null, line: null });
  }

  const winLineIdx = winLine
    ? WIN_LINES.findIndex(
        (l) => l[0] === winLine[0] && l[1] === winLine[1] && l[2] === winLine[2]
      )
    : -1;

  return (
    <div>
      <div className="chess-info">
        <span>YOU · {mySymbol}</span>
        <span>VS · {opponent?.username || "Opponent"} ({myIndex === 0 ? "O" : "X"})</span>
      </div>

      <p className="game-status">
        {winner
          ? winner === "draw"
            ? "Match draw! (+10 XP)"
            : winner === mySymbol
            ? "🎉 You won the match! (+50 XP)"
            : `${opponent?.username || "Opponent"} won! (+10 XP)`
          : isMyTurn
          ? `Your turn — place ${mySymbol}`
          : `Waiting for ${opponent?.username || "opponent"}'s move...`}
      </p>

      <div className="ttt-board">
        {board.map((cell, i) => (
          <button
            key={i}
            className={`ttt-cell ${cell === "X" ? "x" : cell === "O" ? "o" : ""} ${
              winLine?.includes(i) ? "winner-cell" : ""
            }`}
            disabled={!isMyTurn || !!cell}
            onClick={() => handleMove(i)}
          >
            {cell}
          </button>
        ))}
        {winLineIdx >= 0 && <div className={`win-line line-${winLineIdx}`} />}
      </div>

      {winner && (
        <div className="button-row">
          <button className="btn primary" onClick={handleRematch}>
            ↻ Play Rematch
          </button>
        </div>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={
            myOutcome === "won"
              ? "YOU WON!"
              : myOutcome === "draw"
              ? "MATCH DRAW"
              : `${opponent?.username || "OPPONENT"} WON`
          }
          subtitle="Online Tic Tac Toe match finished."
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 2. ONLINE CHESS BATTLE =================

function OnlineChessBattle({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const fen = state.fen || START_FEN;
  const winner = state.winner ?? null;

  const myColor = myIndex === 0 ? "w" : "b";
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const [selected, setSelected] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const isMyTurn = winner === null && chess.turn() === myColor;
  const board = chess.board();
  const legalTargets =
    selected && isMyTurn
      ? chess.moves({ square: selected, verbose: true }).map((m) => m.to)
      : [];

  const reportedRef = useRef(false);
  const myOutcome =
    winner === null ? null : winner === "draw" ? "draw" : winner === myColor ? "won" : "lost";

  useEffect(() => {
    setSelected(null);
  }, [fen]);

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function clickSquare(square) {
    if (!isMyTurn) return;
    const piece = chess.get(square);

    if (selected && legalTargets.includes(square)) {
      try {
        const nextChess = new Chess(fen);
        nextChess.move({ from: selected, to: square, promotion: "q" });
        setSelected(null);

        let nextWinner = null;
        if (nextChess.isCheckmate()) nextWinner = myColor;
        else if (nextChess.isDraw() || nextChess.isGameOver()) nextWinner = "draw";

        onAction({
          fen: nextChess.fen(),
          turn: nextChess.turn() === "w" ? 0 : 1,
          winner: nextWinner,
        });
      } catch {
        setSelected(null);
      }
    } else if (piece?.color === myColor) {
      setSelected(square);
    } else {
      setSelected(null);
    }
  }

  function handleRematch() {
    onAction({ fen: START_FEN, turn: 0, winner: null });
  }

  return (
    <div>
      <div className="chess-info">
        <span>{myColor === "w" ? "♔ YOU · BLUE (WHITE)" : "♚ YOU · RED (BLACK)"}</span>
        <span>VS · {opponent?.username || "Opponent"}</span>
      </div>

      <p className="game-status">
        {winner
          ? winner === "draw"
            ? "Game drawn! (+10 XP)"
            : winner === myColor
            ? "🏆 Checkmate — You win! (+50 XP)"
            : `Checkmate — ${opponent?.username || "Opponent"} wins! (+10 XP)`
          : isMyTurn
          ? chess.isCheck()
            ? "Check! Your move."
            : "Your move!"
          : `Waiting for ${opponent?.username || "opponent"}'s move...`}
      </p>

      <div className="chess-board">
        {Array.from({ length: 8 }, (_, r) =>
          Array.from({ length: 8 }, (_, c) => {
            const actualR = myColor === "b" ? 7 - r : r;
            const actualC = myColor === "b" ? 7 - c : c;
            const piece = board[actualR][actualC];
            const square = `${"abcdefgh"[actualC]}${8 - actualR}`;

            return (
              <button
                key={square}
                onClick={() => clickSquare(square)}
                className={`chess-square ${(actualR + actualC) % 2 ? "dark" : "light"} ${
                  piece ? `piece-${piece.color}` : ""
                } ${selected === square ? "selected" : ""} ${
                  legalTargets.includes(square) ? "legal" : ""
                }`}
              >
                {piece ? CHESS_GLYPHS[`${piece.color}${piece.type}`] : ""}
              </button>
            );
          })
        )}
      </div>

      {winner && (
        <div className="button-row">
          <button className="btn primary" onClick={handleRematch}>
            ↻ Play Rematch
          </button>
        </div>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={
            myOutcome === "won"
              ? "CHECKMATE! YOU WIN"
              : myOutcome === "draw"
              ? "GAME DRAWN"
              : "CHECKMATE — DEFEAT"
          }
          subtitle={`Online Chess vs ${opponent?.username || "Opponent"}`}
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 3. ONLINE ROCK PAPER SCISSORS =================

function OnlineRPS({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const round = state.round ?? 1;
  const scores = Array.isArray(state.scores) ? state.scores : [0, 0];
  const draws = state.draws ?? 0;
  const turn = state.turn ?? 0;
  const p1Pick = state.p1Pick ?? null;
  const last = state.last || null;
  const winner = state.winner ?? null;

  const isMyTurn = winner === null && turn === myIndex;
  const reportedRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);

  const myOutcome =
    winner === null ? null : winner === "draw" ? "draw" : winner === myIndex ? "won" : "lost";

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function choose(choice) {
    if (!isMyTurn) return;

    if (myIndex === 0) {
      onAction({ round, scores, draws, p1Pick: choice, turn: 1, last, winner: null });
    } else {
      const out = rpsOutcome(p1Pick, choice);
      const nextScores = [
        scores[0] + (out === "p1" ? 1 : 0),
        scores[1] + (out === "p2" ? 1 : 0),
      ];
      const nextDraws = draws + (out === "draw" ? 1 : 0);
      const finished = round >= 5 || nextScores[0] === 3 || nextScores[1] === 3;
      const nextWinner = finished
        ? nextScores[0] === nextScores[1]
          ? "draw"
          : nextScores[0] > nextScores[1]
          ? 0
          : 1
        : null;

      onAction({
        round: finished ? round : round + 1,
        scores: nextScores,
        draws: nextDraws,
        p1Pick: null,
        turn: 0,
        last: { a: p1Pick, b: choice, out },
        winner: nextWinner,
      });
    }
  }

  function handleRematch() {
    onAction({
      round: 1, scores: [0, 0], draws: 0, p1Pick: null, turn: 0, last: null, winner: null,
    });
  }

  const p1Name = room.players[0]?.username || "Host";
  const p2Name = room.players[1]?.username || "Guest";

  return (
    <div>
      <div className="score-strip">
        <span>{p1Name}<b>{scores[0]}</b></span>
        <span>DRAW<b>{draws}</b></span>
        <span>{p2Name}<b>{scores[1]}</b></span>
      </div>

      <p className="game-status">
        {winner !== null
          ? winner === "draw"
            ? "Match tied! (+10 XP)"
            : winner === myIndex
            ? "🎉 You won the match! (+50 XP)"
            : `${opponent?.username || "Opponent"} won the match! (+10 XP)`
          : isMyTurn
          ? `Round ${round}/5 · Your turn — pick your hand!`
          : `Round ${round}/5 · Waiting for ${opponent?.username || "opponent"} to pick...`}
      </p>

      {myIndex === 1 && turn === 1 && winner === null && (
        <div className="pass-device">
          🔒 {p1Name} has locked their choice! Pick yours to reveal the round.
        </div>
      )}

      <div className="rps-options">
        {HANDS.map((h, i) => (
          <button
            key={h.name}
            className="rps-choice"
            disabled={!isMyTurn}
            onClick={() => choose(i)}
          >
            <span>{h.icon}</span>
            {h.name}
          </button>
        ))}
      </div>

      {last && (
        <div className="rps-duel">
          <div>
            <span>{p1Name}</span>
            <strong>{HANDS[last.a].icon}</strong>
            <b>{HANDS[last.a].name}</b>
          </div>
          <em>VS</em>
          <div>
            <span>{p2Name}</span>
            <strong>{HANDS[last.b].icon}</strong>
            <b>{HANDS[last.b].name}</b>
          </div>
          <p>
            {last.out === "draw"
              ? "Round drawn!"
              : last.out === "p1"
              ? `${p1Name} wins this round!`
              : `${p2Name} wins this round!`}
          </p>
        </div>
      )}

      {winner !== null && (
        <button className="btn primary full" onClick={handleRematch}>
          ↻ Play Rematch
        </button>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={myOutcome === "won" ? "YOU WIN!" : myOutcome === "draw" ? "MATCH TIED!" : "DEFEAT!"}
          subtitle={`Final score: ${scores[0]} – ${scores[1]}`}
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 4. ONLINE BRAIN BATTLE =================

const QUIZ_TOTAL = 6;

function OnlineBrainBattle({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const matchSeed = state.matchSeed ?? 0;
  const index = state.index ?? 0;
  const turn = state.turn ?? 0;
  const p1Pick = state.p1Pick ?? null;
  const scores = Array.isArray(state.scores) ? state.scores : [0, 0];
  const lastReveal = state.lastReveal || null;
  const winner = state.winner ?? null;

  const questions = useMemo(
    () => seededShuffle(ONLINE_QUESTIONS, `${room.code}-quiz-${matchSeed}`).slice(0, QUIZ_TOTAL),
    [room.code, matchSeed]
  );

  const isMyTurn = winner === null && turn === myIndex;
  const question = questions[Math.min(index, QUIZ_TOTAL - 1)];
  const reportedRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);

  const myOutcome =
    winner === null ? null : winner === "draw" ? "draw" : winner === myIndex ? "won" : "lost";

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function pickOption(optIdx) {
    if (!isMyTurn) return;

    if (myIndex === 0) {
      onAction({
        matchSeed,
        index,
        turn: 1,
        p1Pick: optIdx,
        scores,
        lastReveal,
        winner: null,
      });
    } else {
      const correctIdx = question[2];
      const nextScores = [
        scores[0] + (p1Pick === correctIdx ? 1 : 0),
        scores[1] + (optIdx === correctIdx ? 1 : 0),
      ];
      const finished = index >= QUIZ_TOTAL - 1;
      const nextWinner = finished
        ? nextScores[0] === nextScores[1]
          ? "draw"
          : nextScores[0] > nextScores[1]
          ? 0
          : 1
        : null;

      onAction({
        matchSeed,
        index: finished ? index : index + 1,
        turn: 0,
        p1Pick: null,
        scores: nextScores,
        lastReveal: {
          qNum: index + 1,
          correctAnswer: question[1][correctIdx],
          p1Correct: p1Pick === correctIdx,
          p2Correct: optIdx === correctIdx,
          explanation: question[3],
        },
        winner: nextWinner,
      });
    }
  }

  function handleRematch() {
    onAction({
      matchSeed: matchSeed + 1,
      index: 0,
      turn: 0,
      p1Pick: null,
      scores: [0, 0],
      lastReveal: null,
      winner: null,
    });
  }

  const p1Name = room.players[0]?.username || "Host";
  const p2Name = room.players[1]?.username || "Guest";

  return (
    <div>
      <div className="score-strip">
        <span>{p1Name}<b>{scores[0]}</b></span>
        <span>QUESTION<b>{Math.min(index + 1, QUIZ_TOTAL)}/{QUIZ_TOTAL}</b></span>
        <span>{p2Name}<b>{scores[1]}</b></span>
      </div>

      <div className="progress-track">
        <div style={{ width: `${((winner !== null ? QUIZ_TOTAL : index + 1) / QUIZ_TOTAL) * 100}%` }} />
      </div>

      <p className="game-status">
        {winner !== null
          ? winner === "draw"
            ? "Quiz tied! (+10 XP)"
            : winner === myIndex
            ? "🏆 You won Brain Battle! (+50 XP)"
            : `${opponent?.username || "Opponent"} won! (+10 XP)`
          : isMyTurn
          ? myIndex === 1
            ? `${p1Name} locked in! Pick your answer:`
            : "Your turn — lock in your answer!"
          : `Waiting for ${opponent?.username || "opponent"} to answer...`}
      </p>

      {winner === null && (
        <>
          <h3 className="quiz-question">{question[0]}</h3>
          <div className="answer-grid">
            {question[1].map((ans, i) => (
              <button
                key={i}
                className="answer-option"
                disabled={!isMyTurn}
                onClick={() => pickOption(i)}
              >
                {String.fromCharCode(65 + i)}. {ans}
              </button>
            ))}
          </div>
        </>
      )}

      {lastReveal && (
        <div className="explanation" style={{ marginTop: "14px" }}>
          <strong>Q{lastReveal.qNum} Answer:</strong> {lastReveal.correctAnswer} — {lastReveal.explanation}
          <div style={{ marginTop: "4px", fontSize: "10px", opacity: 0.9 }}>
            {p1Name}: {lastReveal.p1Correct ? "✅ +1" : "❌ 0"} · {p2Name}:{" "}
            {lastReveal.p2Correct ? "✅ +1" : "❌ 0"}
          </div>
        </div>
      )}

      {winner !== null && (
        <button className="btn primary full" onClick={handleRematch}>
          ↻ Play Rematch
        </button>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={myOutcome === "won" ? "QUIZ CHAMPION!" : myOutcome === "draw" ? "QUIZ TIED!" : "GOOD EFFORT!"}
          subtitle={`Final score: ${p1Name} ${scores[0]} – ${scores[1]} ${p2Name}`}
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 5. ONLINE WORD BATTLE =================

const WORD_ROUNDS = 6;

function OnlineWordBattle({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const matchSeed = state.matchSeed ?? 0;
  const round = state.round ?? 0;
  const turn = state.turn ?? 0;
  const scores = Array.isArray(state.scores) ? state.scores : [0, 0];
  const lastResult = state.lastResult || null;
  const winner = state.winner ?? null;

  const [guess, setGuess] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const reportedRef = useRef(false);

  const wordList = useMemo(
    () => seededShuffle(ONLINE_WORDS, `${room.code}-word-${matchSeed}`).slice(0, WORD_ROUNDS),
    [room.code, matchSeed]
  );

  const currentWord = wordList[Math.min(round, WORD_ROUNDS - 1)];
  const scrambled = useMemo(
    () => deterministicScramble(currentWord, `${room.code}-${matchSeed}-${round}`),
    [currentWord, room.code, matchSeed, round]
  );

  const isMyTurn = winner === null && turn === myIndex;
  const myOutcome =
    winner === null ? null : winner === "draw" ? "draw" : winner === myIndex ? "won" : "lost";

  useEffect(() => {
    setGuess("");
  }, [round, matchSeed]);

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function finishTurn(submittedGuess) {
    if (!isMyTurn) return;
    const cleaned = submittedGuess.trim().toUpperCase();
    const isCorrect = cleaned === currentWord;
    const nextScores = [
      scores[0] + (myIndex === 0 && isCorrect ? 1 : 0),
      scores[1] + (myIndex === 1 && isCorrect ? 1 : 0),
    ];

    const finished = round >= WORD_ROUNDS - 1;
    const nextWinner = finished
      ? nextScores[0] === nextScores[1]
        ? "draw"
        : nextScores[0] > nextScores[1]
        ? 0
        : 1
      : null;

    setGuess("");
    onAction({
      matchSeed,
      round: finished ? round : round + 1,
      turn: myIndex === 0 ? 1 : 0,
      scores: nextScores,
      lastResult: {
        playerName: room.players[myIndex]?.username || "Player",
        word: currentWord,
        correct: isCorrect,
        skipped: !cleaned,
      },
      winner: nextWinner,
    });
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!guess.trim()) return;
    finishTurn(guess);
  }

  function handleRematch() {
    onAction({
      matchSeed: matchSeed + 1,
      round: 0,
      turn: 0,
      scores: [0, 0],
      lastResult: null,
      winner: null,
    });
  }

  const p1Name = room.players[0]?.username || "Host";
  const p2Name = room.players[1]?.username || "Guest";

  return (
    <div>
      <div className="score-strip">
        <span>{p1Name}<b>{scores[0]}</b></span>
        <span>ROUND<b>{Math.min(round + 1, WORD_ROUNDS)}/{WORD_ROUNDS}</b></span>
        <span>{p2Name}<b>{scores[1]}</b></span>
      </div>

      <p className="game-status">
        {winner !== null
          ? winner === "draw"
            ? "Word Battle tied! (+10 XP)"
            : winner === myIndex
            ? "🏆 You won Word Battle! (+50 XP)"
            : `${opponent?.username || "Opponent"} won! (+10 XP)`
          : isMyTurn
          ? "Your turn! Unscramble the word:"
          : `Waiting for ${opponent?.username || "opponent"} to solve...`}
      </p>

      {winner === null && (
        <>
          <div className="scrambled-word">
            {scrambled.split("").map((ch, i) => (
              <span key={`${round}-${i}`}>{ch}</span>
            ))}
          </div>

          <form className="word-form" onSubmit={handleSubmit}>
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder={isMyTurn ? "Type the unscrambled word" : "Opponent's turn..."}
              disabled={!isMyTurn}
              autoComplete="off"
            />
            <button className="btn primary" disabled={!isMyTurn || !guess.trim()}>
              Submit
            </button>
          </form>

          {isMyTurn && (
            <div className="button-row" style={{ marginTop: "10px" }}>
              <button type="button" className="btn ghost" onClick={() => finishTurn("")}>
                Skip Word →
              </button>
            </div>
          )}
        </>
      )}

      {lastResult && (
        <div className="explanation" style={{ marginTop: "14px" }}>
          {lastResult.correct
            ? `✅ ${lastResult.playerName} solved "${lastResult.word}" (+1 point)`
            : lastResult.skipped
            ? `⏭️ ${lastResult.playerName} skipped — word was "${lastResult.word}"`
            : `❌ ${lastResult.playerName} missed — word was "${lastResult.word}"`}
        </div>
      )}

      {winner !== null && (
        <button className="btn primary full" onClick={handleRematch}>
          ↻ Play Rematch
        </button>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={myOutcome === "won" ? "WORD MASTER!" : myOutcome === "draw" ? "TIE GAME!" : "NICE TRY!"}
          subtitle={`Final score: ${p1Name} ${scores[0]} – ${scores[1]} ${p2Name}`}
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= 6. ONLINE LUDO (2 PLAYERS: RED VS GREEN) =================

function OnlineLudo({ room, myIndex, opponent, onAction, onResult }) {
  const state = room.gameState || {};
  const tokens = Array.isArray(state.tokens)
    ? state.tokens
    : [[-1, -1, -1, -1], [-1, -1, -1, -1]];
  const turn = state.turn ?? 0;
  const dice = state.dice ?? null;
  const lastRoll = state.lastRoll ?? null;
  const message = state.message || "Red starts — roll the dice!";
  const winner = state.winner ?? null;

  const isMyTurn = winner === null && turn === myIndex;
  const reportedRef = useRef(false);
  const [modalOpen, setModalOpen] = useState(false);

  const p1Name = room.players[0]?.username || "Red";
  const p2Name = room.players[1]?.username || "Green";
  const names = [p1Name, p2Name];

  const myOutcome =
    winner === null ? null : winner === myIndex ? "won" : "lost";

  useEffect(() => {
    if (winner === null) {
      reportedRef.current = false;
      setModalOpen(false);
      return;
    }
    setModalOpen(true);
    if (reportedRef.current) return;
    reportedRef.current = true;
    onResult?.(myOutcome);
  }, [winner, myOutcome]);

  function rollDice() {
    if (!isMyTurn || dice !== null) return;
    const value = Math.floor(Math.random() * 6) + 1;
    const hasLegal = tokens[myIndex].some((pos) =>
      pos === -1 ? value === 6 : pos + value <= 57
    );

    if (!hasLegal) {
      const nextTurn = 1 - myIndex;
      onAction({
        tokens,
        turn: nextTurn,
        dice: null,
        lastRoll: value,
        message: `${names[myIndex]} rolled ${value} (no move). ${names[nextTurn]}'s turn.`,
        winner: null,
      });
    } else {
      onAction({
        tokens,
        turn: myIndex,
        dice: value,
        lastRoll: value,
        message: `${names[myIndex]} rolled ${value}! Choose a token to move.`,
        winner: null,
      });
    }
  }

  function moveToken(tokenIdx) {
    if (!isMyTurn || dice === null) return;
    const oldPos = tokens[myIndex][tokenIdx];
    if (oldPos === -1 && dice !== 6) return;
    if (oldPos >= 0 && oldPos + dice > 57) return;

    const next = tokens.map((row) => [...row]);
    const progress = oldPos === -1 ? 0 : oldPos + dice;
    next[myIndex][tokenIdx] = progress;

    let captured = false;
    const oppIdx = 1 - myIndex;
    if (progress < 52) {
      const cell = (ONLINE_LUDO_PLAYERS[myIndex].start + progress) % 52;
      if (!SAFE_CELLS.includes(cell)) {
        for (let t = 0; t < 4; t++) {
          const oppPos = next[oppIdx][t];
          if (
            oppPos >= 0 &&
            oppPos < 52 &&
            (ONLINE_LUDO_PLAYERS[oppIdx].start + oppPos) % 52 === cell
          ) {
            next[oppIdx][t] = -1;
            captured = true;
          }
        }
      }
    }

    if (next[myIndex].every((p) => p === 57)) {
      onAction({
        tokens: next,
        turn: myIndex,
        dice: null,
        lastRoll: dice,
        message: `🏆 ${names[myIndex]} wins! All 4 tokens reached home!`,
        winner: myIndex,
      });
      return;
    }

    const extraTurn = dice === 6 || captured;
    const nextTurn = extraTurn ? myIndex : oppIdx;

    onAction({
      tokens: next,
      turn: nextTurn,
      dice: null,
      lastRoll: dice,
      message: extraTurn
        ? `${names[myIndex]} gets an extra turn!${captured ? " Opponent captured!" : ""}`
        : `${names[nextTurn]}'s turn.`,
      winner: null,
    });
  }

  function handleRematch() {
    onAction({
      tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1]],
      turn: 0,
      dice: null,
      lastRoll: null,
      message: `${p1Name} (Red) starts — roll the dice!`,
      winner: null,
    });
  }

  function occupants(cell) {
    const found = [];
    for (let p = 0; p < 2; p++) {
      for (let t = 0; t < 4; t++) {
        const pos = tokens[p][t];
        if (pos >= 0 && pos < 52 && (ONLINE_LUDO_PLAYERS[p].start + pos) % 52 === cell) {
          found.push({ p, t });
        }
      }
    }
    return found;
  }

  return (
    <div>
      <div className="ludo-player-row">
        {ONLINE_LUDO_PLAYERS.map((p, i) => (
          <div
            key={p.name}
            className={`ludo-player ${i === turn && winner === null ? "active" : ""}`}
          >
            <i className={`token-dot ${p.color}`} />
            <b>
              {names[i]} ({p.name}){i === myIndex ? " · YOU" : ""}
            </b>
            <span>{tokens[i].filter((x) => x === 57).length}/4 home</span>
          </div>
        ))}
      </div>

      <p className="game-status">{message}</p>

      <div className="ludo-board">
        <div className="ludo-track">
          {Array.from({ length: 52 }, (_, cell) => {
            const occ = occupants(cell);
            return (
              <div
                key={cell}
                className={`ludo-cell ${SAFE_CELLS.includes(cell) ? "safe" : ""}`}
              >
                {occ.length ? (
                  occ.map((o) => (
                    <span
                      key={`${o.p}-${o.t}`}
                      className={`mini-token ${ONLINE_LUDO_PLAYERS[o.p].color}`}
                    >
                      {o.t + 1}
                    </span>
                  ))
                ) : (
                  <small>{cell + 1}</small>
                )}
              </div>
            );
          })}
        </div>

        <div className="ludo-homes">
          {ONLINE_LUDO_PLAYERS.map((p, i) => (
            <div key={p.name} className={`ludo-home ${p.color}`}>
              <b>
                {names[i]} ({p.name})
              </b>

              <div>
                {tokens[i].map((pos, t) => (
                  <button
                    key={t}
                    className={`home-token ${pos === -1 ? "waiting" : ""} ${
                      pos === 57 ? "finished" : ""
                    }`}
                    disabled={
                      winner !== null ||
                      !isMyTurn ||
                      i !== myIndex ||
                      dice === null ||
                      !(pos === -1 ? dice === 6 : pos + dice <= 57)
                    }
                    onClick={() => moveToken(t)}
                  >
                    {pos === -1 ? "●" : pos === 57 ? "✓" : pos >= 52 ? `H${pos - 51}` : t + 1}
                  </button>
                ))}
              </div>

              <div className="home-lane">
                {tokens[i].map((pos, t) => (
                  <span key={t} className={pos >= 52 && pos < 57 ? "lane-filled" : ""}>
                    {pos >= 52 && pos < 57 ? pos - 51 : "·"}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="ludo-controls">
        <div className="dice-face">{dice ?? lastRoll ?? "🎲"}</div>
        <button
          className="btn primary"
          onClick={rollDice}
          disabled={!isMyTurn || dice !== null}
        >
          {isMyTurn
            ? dice !== null
              ? "Pick a token"
              : "🎲 Roll Dice"
            : `Waiting for ${opponent?.username || "opponent"}...`}
        </button>
      </div>

      {winner !== null && (
        <button className="btn primary full" onClick={handleRematch}>
          ↻ Play Rematch
        </button>
      )}

      {modalOpen && myOutcome && (
        <WinCelebration
          outcome={myOutcome}
          title={myOutcome === "won" ? "LUDO CHAMPION!" : `${opponent?.username || "OPPONENT"} WINS!`}
          subtitle="Online 2-Player Ludo match complete."
          primaryLabel="↻ Play Rematch"
          onPrimary={handleRematch}
          onDismiss={() => setModalOpen(false)}
        />
      )}
    </div>
  );
}

// ================= MAIN ARENA WRAPPER =================

export default function OnlineArena({ room, player, onAction, onResult, onLeave }) {
  const players = room.players || [];
  const myIndex = players.findIndex((p) => String(p.id) === String(player?.id));
  const opponent = players[myIndex === 0 ? 1 : 0];

  if (myIndex === -1 || players.length < 2) {
    return (
      <div style={{ marginTop: "14px" }}>
        <p className="game-status">Opponent disconnected. Waiting to reconnect...</p>
        <button className="btn ghost full" onClick={onLeave}>
          Leave Room
        </button>
      </div>
    );
  }

  const commonProps = { room, myIndex, opponent, onAction, onResult };

  return (
    <div style={{ marginTop: "14px" }}>
      {room.gameName === "Tic Tac Toe" && <OnlineTicTacToe {...commonProps} />}
      {room.gameName === "Chess Battle" && <OnlineChessBattle {...commonProps} />}
      {room.gameName === "Rock Paper Scissors" && <OnlineRPS {...commonProps} />}
      {room.gameName === "Brain Battle" && <OnlineBrainBattle {...commonProps} />}
      {room.gameName === "Word Battle" && <OnlineWordBattle {...commonProps} />}
      {room.gameName === "Ludo" && <OnlineLudo {...commonProps} />}

      <button className="btn ghost full" style={{ marginTop: "14px" }} onClick={onLeave}>
        Leave Online Match
      </button>
    </div>
  );
}