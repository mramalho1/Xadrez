const socket = io();

// Elementos da Tela de Escolha
const lobbyScreen = document.getElementById('lobby-screen');
const gameScreen = document.getElementById('game-screen');
const btnChooseW = document.getElementById('btn-choose-w');
const btnChooseB = document.getElementById('btn-choose-b');
const btnChooseSpec = document.getElementById('btn-choose-spec');
const statusW = document.getElementById('status-w');
const statusB = document.getElementById('status-b');
const leaveBtn = document.getElementById('leave-btn');

// Elementos do Jogo
const chessboard = document.getElementById('chessboard');
const turnIndicator = document.getElementById('turn-indicator');
const roleIndicator = document.getElementById('role-indicator');
const connectionStatus = document.getElementById('connection-status');
const whitePawnCountEl = document.getElementById('white-pawn-count');
const blackPawnCountEl = document.getElementById('black-pawn-count');
const resetBtn = document.getElementById('reset-btn');

const PIECES = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

let board = [];
let currentTurn = 'w';
let myRole = 'spectator';
let selectedSquare = null;
let validMoves = [];

// --- LÓGICA DE ESCOLHA DE LADO ---
socket.on('roomAvailability', ({ wTaken, bTaken }) => {
    btnChooseW.disabled = wTaken;
    statusW.textContent = wTaken ? 'Ocupado' : 'Disponível';

    btnChooseB.disabled = bTaken;
    statusB.textContent = bTaken ? 'Ocupado' : 'Disponível';
});

btnChooseW.addEventListener('click', () => socket.emit('joinGame', 'w'));
btnChooseB.addEventListener('click', () => socket.emit('joinGame', 'b'));
btnChooseSpec.addEventListener('click', () => socket.emit('joinGame', 'spectator'));

leaveBtn.addEventListener('click', () => {
    window.location.reload();
});

// --- EVENTOS DO JOGO ONLINE ---
socket.on('joinedSuccess', (role) => {
    myRole = role;

    lobbyScreen.classList.add('hidden');
    gameScreen.classList.remove('hidden');

    if (role === 'w') {
        roleIndicator.textContent = 'Você: Brancas';
        chessboard.classList.remove('flipped');
    } else if (role === 'b') {
        roleIndicator.textContent = 'Você: Pretas';
        chessboard.classList.add('flipped');
    } else {
        roleIndicator.textContent = 'Você: Espectador';
        chessboard.classList.remove('flipped');
    }

    initBoard();
});

socket.on('playersStatus', (status) => {
    if (status.w && status.b) {
        connectionStatus.textContent = '🟢 2/2 Jogadores';
    } else {
        connectionStatus.textContent = '🟡 Aguardando oponente...';
    }
});

socket.on('move', ({ fromR, fromC, toR, toC }) => {
    executeMove(fromR, fromC, toR, toC, false);
});

socket.on('resetGame', () => {
    initBoard();
});

// --- CONTADOR DE PEÕES ---
function updatePawnCounter() {
    let whitePawns = 0;
    let blackPawns = 0;

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] === 'wp') whitePawns++;
            if (board[r][c] === 'bp') blackPawns++;
        }
    }

    whitePawnCountEl.textContent = whitePawns;
    blackPawnCountEl.textContent = blackPawns;
}

// --- TABULEIRO E MOVIMENTOS ---
function initBoard() {
    board = [
        ['br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br'],
        ['bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp'],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['', '', '', '', '', '', '', ''],
        ['wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp'],
        ['wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr']
    ];
    currentTurn = 'w';
    selectedSquare = null;
    validMoves = [];
    updateTurnUI();
    updatePawnCounter();
    renderBoard();
}

function renderBoard() {
    chessboard.innerHTML = '';

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const square = document.createElement('div');
            square.classList.add('square');
            square.classList.add((r + c) % 2 === 0 ? 'light' : 'dark');

            if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
                square.classList.add('selected');
            }

            const move = validMoves.find(m => m.r === r && m.c === c);
            if (move) {
                square.classList.add(board[r][c] ? 'valid-capture' : 'valid-move');
            }

            const pieceCode = board[r][c];
            if (pieceCode) {
                const color = pieceCode[0];
                const type = pieceCode[1];
                const pieceEl = document.createElement('span');
                pieceEl.classList.add('piece', color === 'w' ? 'white' : 'black');
                pieceEl.textContent = PIECES[color][type];
                square.appendChild(pieceEl);
            }

            square.addEventListener('click', () => handleSquareClick(r, c));
            chessboard.appendChild(square);
        }
    }
}

function handleSquareClick(r, c) {
    if (myRole !== currentTurn) return;

    const clickedPiece = board[r][c];
    const move = validMoves.find(m => m.r === r && m.c === c);

    if (move && selectedSquare) {
        executeMove(selectedSquare.r, selectedSquare.c, r, c, true);
        return;
    }

    if (clickedPiece && clickedPiece[0] === currentTurn) {
        selectedSquare = { r, c };
        validMoves = getValidMoves(r, c, clickedPiece);
        renderBoard();
    } else {
        selectedSquare = null;
        validMoves = [];
        renderBoard();
    }
}

function executeMove(fromR, fromC, toR, toC, emitToServer) {
    const piece = board[fromR][fromC];
    const target = board[toR][toC];

    if (piece === 'wp' && toR === 0) {
        board[toR][toC] = 'wq';
    } else if (piece === 'bp' && toR === 7) {
        board[toR][toC] = 'bq';
    } else {
        board[toR][toC] = piece;
    }

    board[fromR][fromC] = '';
    selectedSquare = null;
    validMoves = [];

    updatePawnCounter();

    if (emitToServer) {
        socket.emit('move', { fromR, fromC, toR, toC });
    }

    if (target && target[1] === 'k') {
        renderBoard();
        setTimeout(() => {
            alert(`Fim de jogo! As ${currentTurn === 'w' ? 'Brancas' : 'Pretas'} venceram!`);
            if (emitToServer) socket.emit('resetGame');
        }, 100);
        return;
    }

    currentTurn = currentTurn === 'w' ? 'b' : 'w';
    updateTurnUI();
    renderBoard();
}

function updateTurnUI() {
    if (currentTurn === 'w') {
        turnIndicator.textContent = 'Brancas';
        turnIndicator.className = 'white-turn';
    } else {
        turnIndicator.textContent = 'Pretas';
        turnIndicator.className = 'black-turn';
    }
}

function getValidMoves(r, c, piece) {
    const color = piece[0];
    const type = piece[1];
    const moves = [];

    const isInside = (row, col) => row >= 0 && row < 8 && col >= 0 && col < 8;
    const isEnemy = (row, col) => board[row][col] !== '' && board[row][col][0] !== color;
    const isEmpty = (row, col) => board[row][col] === '';

    const addSlidingMoves = (directions) => {
        for (const [dr, dc] of directions) {
            let nr = r + dr, nc = c + dc;
            while (isInside(nr, nc)) {
                if (isEmpty(nr, nc)) {
                    moves.push({ r: nr, c: nc });
                } else {
                    if (isEnemy(nr, nc)) moves.push({ r: nr, c: nc });
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }
    };

    if (type === 'p') {
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;
        if (isInside(r + dir, c) && isEmpty(r + dir, c)) {
            moves.push({ r: r + dir, c });
            if (r === startRow && isEmpty(r + dir * 2, c)) moves.push({ r: r + dir * 2, c });
        }
        for (const dc of [-1, 1]) {
            if (isInside(r + dir, c + dc) && isEnemy(r + dir, c + dc)) moves.push({ r: r + dir, c: c + dc });
        }
    } else if (type === 'r') {
        addSlidingMoves([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    } else if (type === 'b') {
        addSlidingMoves([[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    } else if (type === 'q') {
        addSlidingMoves([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    } else if (type === 'n') {
        const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of jumps) {
            const nr = r + dr, nc = c + dc;
            if (isInside(nr, nc) && (isEmpty(nr, nc) || isEnemy(nr, nc))) moves.push({ r: nr, c: nc });
        }
    } else if (type === 'k') {
        const steps = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        for (const [dr, dc] of steps) {
            const nr = r + dr, nc = c + dc;
            if (isInside(nr, nc) && (isEmpty(nr, nc) || isEnemy(nr, nc))) moves.push({ r: nr, c: nc });
        }
    }
    return moves;
}

resetBtn.addEventListener('click', () => {
    socket.emit('resetGame');
});