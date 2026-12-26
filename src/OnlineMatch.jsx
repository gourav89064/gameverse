import { useEffect, useMemo, useRef, useState } from "react";
import { Chess } from "chess.js";
import { api } from "./account.js";

const QUIZ = [
  ["What is 9 × 8?", ["64", "72", "81", "98"], 1],
  ["Which planet is known as the Red Planet?", ["Venus", "Mars", "Jupiter", "Mercury"], 1],
  ["What does CPU stand for?", ["Central Processing Unit", "Computer Power Unit", "Core Program Utility", "Central Print Unit"], 0],
  ["What is the capital of India?", ["Mumbai", "New Delhi", "Chennai", "Jaipur"], 1],
  ["How many sides does a hexagon have?", ["5", "6", "7", "8"], 1],
  ["Which language runs in a web browser?", ["Java", "C", "JavaScript", "SQL"], 2],
  ["What is H₂O?", ["Oxygen", "Hydrogen", "Salt", "Water"], 3],
  ["Which is the largest ocean?", ["Atlantic", "Indian", "Pacific", "Arctic"], 2],
  ["What is 25% of 80?", ["10", "15", "20", "25"], 2],
  ["Which device is an input device?", ["Monitor", "Printer", "Mouse", "Speaker"], 2],
];
const WORDS = ["PLANET", "PYTHON", "GALAXY", "PUZZLE", "CODING", "ROBOT", "NEURAL", "MATRIX", "ORBIT", "BROWSER"];
const GLYPHS = { wk:"♔", wq:"♕", wr:"♖", wb:"♗", wn:"♘", wp:"♙", bk:"♚", bq:"♛", br:"♜", bb:"♝", bn:"♞", bp:"♟" };

function initialState(gameName) {
  if (gameName === "Tic Tac Toe") return { board: Array(9).fill(null), turn: 0, winner: null };
  if (gameName === "Chess Battle") return { fen: new Chess().fen(), turn: 0, winner: null };
  if (gameName === "Rock Paper Scissors") return { round: 1, scores: [0, 0], choices: {}, lastChoices: {}, result: null, winner: null };
  if (gameName === "Brain Battle") return { index: 0, answers: {}, scores: [0, 0], winner: null };
  if (gameName === "Word Battle") return { index: 0, scores: [0, 0], answer: "", winner: null, turn: 0 };
  return { positions: [0, 0], turn: 0, die: null, winner: null };
}
function winnerOf(board) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const line of lines) if (board[line[0]] && board[line[0]] === board[line[1]] && board[line[1]] === board[line[2]]) return board[line[0]];
  return board.every(Boolean) ? "draw" : null;
}

export default function OnlineMatch({ gameName, room, socket, player, onExit }) {
  const [state, setState] = useState(() => room?.gameState || initialState(gameName));
  const [colors, setColors] = useState(room?.chessColors || {});
  const [colorMessage, setColorMessage] = useState("Choose White or Black. Each colour can be taken once.");
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState("Game started. Have fun!");
  const [wordGuess, setWordGuess] = useState("");
  const reportedRef = useRef(null);
  const players = room?.players || [];
  const myIndex = Math.max(0, players.findIndex(p => p.id === player?.id));
  const myColor = colors[player?.id];
  const chess = useMemo(() => { try { return new Chess(state.fen); } catch { return new Chess(); } }, [state.fen]);

  useEffect(() => {
    if (!socket) return;
    const onAction = event => { if (event?.roomCode === room?.code && event?.state) setState(event.state); };
    const onColors = value => setColors(value || {});
    const onStarted = data => { if (data?.gameState) setState(data.gameState); };
    socket.on("game:action", onAction);
    socket.on("chess:colors", onColors);
    socket.on("game:started", onStarted);
    return () => { socket.off("game:action", onAction); socket.off("chess:colors", onColors); socket.off("game:started", onStarted); };
  }, [socket, room?.code]);

  function publish(next) {
    setState(next);
    socket.emit("game:action", { state: next }, response => {
      if (!response?.success) setNotice(response?.message || "Could not sync this move.");
    });
  }
  useEffect(() => {
    const winnerIndex = state.winner;
    if (winnerIndex === null || reportedRef.current === winnerIndex) return;
    reportedRef.current = winnerIndex;
    const result = winnerIndex === "draw" ? "draw" : winnerIndex === myIndex ? "won" : "lost";
    api("/api/player/result", { method: "POST", body: JSON.stringify({ gameName, result }) })
      .then(() => window.dispatchEvent(new Event("gv:leaderboard-update"))).catch(() => {});
  }, [state.winner, gameName, myIndex]);
  function chooseChessColor(color) {
    socket.emit("chess:choose-color", color, response => {
      setColorMessage(response?.success ? `You selected ${color}. Waiting for your opponent.` : response?.message || "Could not select colour.");
      if (response?.colors) setColors(response.colors);
    });
  }
  function playTtt(index) {
    if (state.winner !== null || state.turn !== myIndex || state.board[index]) return;
    const board = [...state.board]; board[index] = myIndex === 0 ? "X" : "O";
    const lineWinner = winnerOf(board);
    const winner = lineWinner === "draw" ? "draw" : lineWinner === "X" ? 0 : lineWinner === "O" ? 1 : null;
    const next = { ...state, board, turn: 1 - myIndex, winner };
    publish(next);
    if (winner !== null) setNotice(winner === "draw" ? "The match is a draw." : `${players[winner]?.username} wins!`);
  }
  function playChess(square) {
    if (!myColor || state.winner !== null || chess.turn() !== myColor[0]) return;
    const piece = chess.get(square);
    if (selected) {
      try {
        const move = chess.move({ from: selected, to: square, promotion: "q" });
        if (move) {
          setSelected(null);
          const over = chess.isGameOver();
          const winner = over ? (chess.isDraw() ? "draw" : myIndex) : null;
          const next = { ...state, fen: chess.fen(), turn: 1 - myIndex, winner };
          publish(next);
          if (over) setNotice(chess.isDraw() ? "Chess drawn." : "Checkmate — you won!");
          return;
        }
      } catch {}
    }
    if (piece?.color === myColor[0]) setSelected(square); else setSelected(null);
  }
  function rpsPick(choice) {
    if (state.winner !== null || state.choices[player.id] !== undefined) return;
    const choices = { ...state.choices, [player.id]: choice };
    if (Object.keys(choices).length < 2) {
      publish({ ...state, choices }); setNotice("Choice locked. Waiting for the other player..."); return;
    }
    const values = players.map(p => choices[p.id]);
    const outcome = values[0] === values[1] ? "draw" : ((values[0] - values[1] + 3) % 3 === 1 ? 0 : 1);
    const scores = [...state.scores]; if (outcome !== "draw") scores[outcome]++;
    const matchWinner = scores[0] >= 3 ? 0 : scores[1] >= 3 ? 1 : state.round >= 5 ? (scores[0] === scores[1] ? "draw" : scores[0] > scores[1] ? 0 : 1) : null;
    const next = { ...state, choices: {}, lastChoices: choices, scores, result: outcome, winner: matchWinner, round: state.round + 1 };
    publish(next); setNotice(outcome === "draw" ? "Round tied!" : `${players[outcome]?.username} wins this round.`);
  }
  function answerQuiz(choice) {
    if (state.winner !== null || state.answers[player.id] !== undefined) return;
    const answers = { ...state.answers, [player.id]: choice };
    if (Object.keys(answers).length < 2) { publish({ ...state, answers }); setNotice("Answer submitted. Waiting for opponent..."); return; }
    const scores = [...state.scores]; players.forEach((p, i) => { if (answers[p.id] === QUIZ[state.index][2]) scores[i]++; });
    const nextIndex = state.index + 1; const winner = nextIndex >= QUIZ.length ? (scores[0] === scores[1] ? "draw" : scores[0] > scores[1] ? 0 : 1) : null;
    publish({ ...state, answers: {}, lastAnswers: answers, scores, index: nextIndex, winner });
    setNotice(`Correct answer: ${QUIZ[state.index][1][QUIZ[state.index][2]]}`);
  }
  function submitWord(e) {
    e.preventDefault(); if (state.winner !== null || state.turn !== myIndex || !wordGuess.trim()) return;
    const correct = wordGuess.trim().toUpperCase() === WORDS[state.index % WORDS.length];
    const scores = [...state.scores]; if (correct) scores[myIndex]++;
    const nextIndex = state.index + 1; const winner = nextIndex >= 5 ? (scores[0] === scores[1] ? "draw" : scores[0] > scores[1] ? 0 : 1) : null;
    publish({ ...state, scores, index: nextIndex, turn: 1 - myIndex, winner });
    setWordGuess(""); setNotice(correct ? "Correct!" : `Answer: ${WORDS[state.index % WORDS.length]}`);
  }
  function rollLudo() {
    if (state.winner !== null || state.turn !== myIndex || state.die !== null) return;
    const die = Math.floor(Math.random() * 6) + 1;
    publish({ ...state, die });
  }
  function moveLudo() {
    if (state.die === null || state.turn !== myIndex || state.winner !== null) return;
    const positions = [...state.positions]; positions[myIndex] = Math.min(20, positions[myIndex] + state.die);
    const winner = positions[myIndex] >= 20 ? myIndex : null;
    publish({ ...state, positions, die: null, turn: 1 - myIndex, winner });
  }

  const finished = state.winner !== null;
  return <div className="online-match-wrap">
    <div className="online-match-head"><div><span className="eyebrow">LIVE MULTIPLAYER · ROOM {room?.code}</span><h2>{gameName}</h2></div><button className="close-btn" onClick={onExit}>✕</button></div>
    <div className="online-player-strip"><div className={state.turn === 0 ? "active" : ""}>👤 {players[0]?.username || "Player 1"}<small>{state.scores?.[0] ?? ""}</small></div><b>VS</b><div className={state.turn === 1 ? "active" : ""}>👤 {players[1]?.username || "Player 2"}<small>{state.scores?.[1] ?? ""}</small></div></div>
    <p className="game-status">{finished ? (state.winner === "draw" ? "Match drawn!" : `${players[state.winner]?.username || "Player"} wins!`) : notice}</p>
    {gameName === "Tic Tac Toe" && <><p className="small-help">{state.turn === myIndex ? "Your turn" : "Opponent's turn"} · You are {myIndex === 0 ? "X" : "O"}</p><div className="ttt-board online-ttt">{state.board.map((cell, i) => <button key={i} className={`ttt-cell ${cell === "X" ? "x" : "o"}`} disabled={!!cell || finished || state.turn !== myIndex} onClick={() => playTtt(i)}>{cell}</button>)}</div></>}
    {gameName === "Chess Battle" && <>
      <p className="small-help">{myColor ? `Your side: ${myColor}. ${chess.turn() === myColor[0] ? "Your move." : "Opponent's move."}` : colorMessage}</p>
      {!myColor && <div className="online-color-picker">{["white", "black"].map(c => <button className="btn ghost" key={c} disabled={Object.values(colors).includes(c)} onClick={() => chooseChessColor(c)}>{c === "white" ? "♔ White" : "♚ Black"}</button>)}</div>}
      {myColor && <div className="chess-board online-chess">{chess.board().map((row, r) => row.map((piece, c) => { const square = `${"abcdefgh"[c]}${8-r}`; return <button key={square} onClick={() => playChess(square)} className={`chess-square ${(r+c)%2 ? "dark" : "light"} ${selected === square ? "selected" : ""}`}>{piece ? GLYPHS[`${piece.color}${piece.type}`] : ""}</button>; }))}</div>}
    </>}
    {gameName === "Rock Paper Scissors" && <><p className="small-help">Round {Math.min(state.round, 5)}/5 · Your choice stays hidden until both players choose.</p><div className="rps-options">{["✊ Rock", "✋ Paper", "✌️ Scissors"].map((v, i) => <button key={v} className="rps-choice" disabled={finished || state.choices[player.id] !== undefined} onClick={() => rpsPick(i)}><span>{v.split(" ")[0]}</span>{v.split(" ")[1]}</button>)}</div><p className="small-help">{Object.hasOwn(state.choices, player.id) ? "Your choice is locked." : "Choose your hand."}</p></>}
    {gameName === "Brain Battle" && !finished && <><p className="small-help">Question {state.index + 1}/{QUIZ.length} · Both players answer each question.</p><h3 className="quiz-question">{QUIZ[state.index][0]}</h3><div className="answer-grid">{QUIZ[state.index][1].map((v, i) => <button className="answer-option" key={v} disabled={state.answers[player.id] !== undefined} onClick={() => answerQuiz(i)}>{String.fromCharCode(65+i)}. {v}</button>)}</div><p className="small-help">{state.answers[player.id] !== undefined ? "Answer locked; waiting for opponent." : "Select your answer."}</p></>}
    {gameName === "Word Battle" && !finished && <><p className="small-help">Round {state.index + 1}/5 · {state.turn === myIndex ? "Your turn" : "Opponent's turn"}</p><div className="scrambled-word">{WORDS[state.index % WORDS.length].split("").reverse().map((c, i) => <span key={i}>{c}</span>)}</div><form className="word-form" onSubmit={submitWord}><input value={wordGuess} onChange={e => setWordGuess(e.target.value)} placeholder="Unscramble the word" disabled={state.turn !== myIndex}/><button className="btn primary" disabled={state.turn !== myIndex}>Submit</button></form></>}
    {gameName === "Ludo" && <><p className="small-help">Race to 20 spaces. Roll the die, then move your token.</p><div className="online-ludo-track"><div><b>{players[0]?.username}</b><span style={{ left: `${state.positions[0] / 20 * 85}%` }}>🔴</span></div><div><b>{players[1]?.username}</b><span style={{ left: `${state.positions[1] / 20 * 85}%` }}>🔵</span></div></div><div className="ludo-controls"><div className="dice-face">{state.die ?? "🎲"}</div><button className="btn primary" onClick={rollLudo} disabled={finished || state.turn !== myIndex || state.die !== null}>Roll dice</button><button className="btn ghost" onClick={moveLudo} disabled={finished || state.turn !== myIndex || state.die === null}>Move token</button></div></>}
    {finished && <button className="btn primary full" onClick={onExit}>Back to GameVerse</button>}
    <p className="small-help">Connected players: {players.map(p => p.username).join(" · ")}. Your progress and match result are saved to your account when supported by the server.</p>
  </div>;
}
