const cells = Array.from(document.querySelectorAll(".cell"));
const statusLine = document.querySelector(".status-line");
const statusText = document.querySelector("#game-status");
const modeButtons = [document.querySelector("#friends-mode"), document.querySelector("#cpu-mode")];
const soundToggle = document.querySelector("#sound-toggle");
const audioContextSupported = "AudioContext" in window || "webkitAudioContext" in window;

const winningLines = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];
const tips = [
  "Own the center. Own the game.",
  "Two in a row? Block it!",
  "Corners are closer than they look.",
  "Think ahead. Make them react.",
  "The best move is the unexpected one."
];

let board = Array(9).fill("");
let currentPlayer = "X";
let gameOver = false;
let vsComputer = false;
let soundEnabled = false;
let round = 0;
let scores = { X: 0, O: 0, draw: 0 };
let audioContext;

function updateStatus(message, result = false) {
  statusText.textContent = message;
  statusLine.classList.toggle("turn-o", !result && currentPlayer === "O");
  statusLine.classList.toggle("is-result", result);
  document.querySelector("#player-x").classList.toggle("is-turn", !result && currentPlayer === "X");
  document.querySelector("#player-o").classList.toggle("is-turn", !result && currentPlayer === "O");
}

function renderCell(index) {
  const cell = cells[index];
  const mark = board[index];
  cell.textContent = mark === "X" ? "×" : mark === "O" ? "○" : "";
  cell.classList.toggle("mark-x", mark === "X");
  cell.classList.toggle("mark-o", mark === "O");
  cell.setAttribute("aria-label", `${["Top left", "Top middle", "Top right", "Middle left", "Center", "Middle right", "Bottom left", "Bottom middle", "Bottom right"][index]}, ${mark || "empty"}`);
  cell.disabled = gameOver || mark !== "" || (vsComputer && currentPlayer === "O");
}

function setAllCellsDisabled(disabled) {
  cells.forEach((cell, index) => {
    cell.disabled = disabled || board[index] !== "" || (vsComputer && currentPlayer === "O");
  });
}

function findWinner(position) {
  return winningLines.find(line => line.every(index => position[index] && position[index] === position[line[0]]));
}

function finishRound(line) {
  gameOver = true;
  setAllCellsDisabled(true);

  if (line) {
    const winner = board[line[0]];
    scores[winner]++;
    document.querySelector(`#${winner === "X" ? "x" : "o"}-score`).textContent = scores[winner];
    line.forEach(index => cells[index].classList.add("is-winner"));
    const winnerName = winner === "X" ? document.querySelector("#x-name").textContent : document.querySelector("#o-name").textContent;
    updateStatus(`${winnerName} WINS THE ROUND!`, true);
    playTone(680, .12);
    window.setTimeout(() => playTone(900, .2), 110);
    celebrate();
  } else {
    scores.draw++;
    document.querySelector("#draw-score").textContent = scores.draw;
    updateStatus("IT'S A DRAW. WELL PLAYED!", true);
    playTone(360, .16);
  }
}

function takeTurn(index, computerMove = false) {
  if (gameOver || board[index] || (vsComputer && currentPlayer === "O" && !computerMove)) return;
  board[index] = currentPlayer;
  renderCell(index);
  playTone(currentPlayer === "X" ? 510 : 440, .09);

  const winningLine = findWinner(board);
  if (winningLine) {
    finishRound(winningLine);
    return;
  }
  if (board.every(Boolean)) {
    finishRound(null);
    return;
  }

  currentPlayer = currentPlayer === "X" ? "O" : "X";
  updateStatus(vsComputer && currentPlayer === "O" ? "COMPUTER IS THINKING..." : `${currentPlayer === "X" ? document.querySelector("#x-name").textContent : document.querySelector("#o-name").textContent}’S TURN`);
  setAllCellsDisabled(false);

  if (vsComputer && currentPlayer === "O") {
    window.setTimeout(computerTurn, 420);
  }
}

function computerTurn() {
  if (!vsComputer || gameOver || currentPlayer !== "O") return;
  const move = chooseComputerMove();
  if (move !== -1) takeTurn(move, true);
}

function chooseComputerMove() {
  const available = board.map((mark, index) => mark ? -1 : index).filter(index => index !== -1);
  if (Math.random() < .38) return available[Math.floor(Math.random() * available.length)];

  let bestScore = -Infinity;
  let bestMove = available[0];
  for (const index of available) {
    board[index] = "O";
    const score = minimax(board, false, 0);
    board[index] = "";
    if (score > bestScore) {
      bestScore = score;
      bestMove = index;
    }
  }
  return bestMove;
}

function minimax(position, maximizing, depth) {
  const line = findWinner(position);
  if (line) return position[line[0]] === "O" ? 10 - depth : depth - 10;
  if (position.every(Boolean)) return 0;

  let bestScore = maximizing ? -Infinity : Infinity;
  for (let index = 0; index < position.length; index++) {
    if (position[index]) continue;
    position[index] = maximizing ? "O" : "X";
    const score = minimax(position, !maximizing, depth + 1);
    position[index] = "";
    bestScore = maximizing ? Math.max(bestScore, score) : Math.min(bestScore, score);
  }
  return bestScore;
}

function startNewRound() {
  board = Array(9).fill("");
  gameOver = false;
  currentPlayer = "X";
  round++;
  document.querySelector("#round-number").textContent = String(round).padStart(2, "0");
  cells.forEach((cell, index) => {
    cell.classList.remove("is-winner");
    renderCell(index);
  });
  document.querySelector("#game-tip").textContent = tips[Math.floor(Math.random() * tips.length)];
  updateStatus(`${document.querySelector("#x-name").textContent}’S TURN`);
}

function setMode(computer) {
  vsComputer = computer;
  modeButtons[0].classList.toggle("active", !computer);
  modeButtons[1].classList.toggle("active", computer);
  modeButtons[0].setAttribute("aria-pressed", String(!computer));
  modeButtons[1].setAttribute("aria-pressed", String(computer));
  document.querySelector("#o-name").textContent = computer ? "COMPUTER" : "PLAYER O";
  scores = { X: 0, O: 0, draw: 0 };
  document.querySelector("#x-score").textContent = "0";
  document.querySelector("#o-score").textContent = "0";
  document.querySelector("#draw-score").textContent = "0";
  round = 0;
  startNewRound();
}

function celebrate() {
  const layer = document.querySelector("#confetti-layer");
  const colors = ["#ff5ec4", "#62ddff", "#b77bff", "#a7ff83", "#ffd166"];
  for (let i = 0; i < 38; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.backgroundColor = colors[i % colors.length];
    piece.style.setProperty("--drift", `${Math.random() * 150 - 75}px`);
    piece.style.animationDelay = `${Math.random() * .45}s`;
    layer.appendChild(piece);
    window.setTimeout(() => piece.remove(), 2400);
  }
}

function playTone(frequency, duration) {
  if (!soundEnabled || !audioContextSupported) return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioContext = audioContext || new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    gain.gain.setValueAtTime(.055, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.error("Could not play the game sound.", error);
    soundEnabled = false;
    soundToggle.setAttribute("aria-pressed", "false");
    document.querySelector("#sound-label").textContent = "SOUND OFF";
  }
}

cells.forEach((cell, index) => cell.addEventListener("click", () => takeTurn(index)));
document.querySelector("#reset-round").addEventListener("click", startNewRound);
modeButtons[0].addEventListener("click", () => setMode(false));
modeButtons[1].addEventListener("click", () => setMode(true));
soundToggle.addEventListener("click", () => {
  soundEnabled = !soundEnabled && audioContextSupported;
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.setAttribute("aria-label", soundEnabled ? "Turn sound off" : "Turn sound on");
  document.querySelector("#sound-label").textContent = soundEnabled ? "SOUND ON" : "SOUND OFF";
  if (!audioContextSupported) soundToggle.setAttribute("aria-label", "Sound is not supported in this browser");
  if (soundEnabled) playTone(510, .09);
});

startNewRound();
