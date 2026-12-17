/* XO Neon — rules + AI (plain script, no modules) */
window.XO = window.XO || {};

(function (XO) {
  'use strict';

  var LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6]             // diagonals
  ];

  function emptyCells(board) {
    var out = [];
    for (var i = 0; i < 9; i++) if (!board[i]) out.push(i);
    return out;
  }

  function checkWinner(board) {
    for (var i = 0; i < LINES.length; i++) {
      var a = LINES[i][0], b = LINES[i][1], c = LINES[i][2];
      var v = board[a];
      if ((v === 'X' || v === 'O') && v === board[b] && v === board[c]) {
        return { winner: v, line: [a, b, c], draw: false };
      }
    }
    return { winner: null, line: null, draw: emptyCells(board).length === 0 };
  }

  function other(sym) { return sym === 'X' ? 'O' : 'X'; }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function copyBoard(board) {
    var b = new Array(9);
    for (var i = 0; i < 9; i++) b[i] = board[i] === 'X' || board[i] === 'O' ? board[i] : null;
    return b;
  }

  // Find a cell that completes a line for `sym` (or -1).
  function findWinningMove(board, sym) {
    var cells = emptyCells(board);
    for (var i = 0; i < cells.length; i++) {
      board[cells[i]] = sym;
      var w = checkWinner(board).winner;
      board[cells[i]] = null;
      if (w === sym) return cells[i];
    }
    return -1;
  }

  // Minimax with alpha-beta; scores from AI's perspective, depth-aware.
  function minimax(board, toMove, ai, depth, alpha, beta) {
    var res = checkWinner(board);
    if (res.winner === ai) return 10 - depth;
    if (res.winner) return depth - 10;
    if (res.draw) return 0;

    var cells = emptyCells(board);
    var maximizing = toMove === ai;
    var best = maximizing ? -Infinity : Infinity;
    for (var i = 0; i < cells.length; i++) {
      board[cells[i]] = toMove;
      var s = minimax(board, other(toMove), ai, depth + 1, alpha, beta);
      board[cells[i]] = null;
      if (maximizing) {
        if (s > best) best = s;
        if (best > alpha) alpha = best;
      } else {
        if (s < best) best = s;
        if (best < beta) beta = best;
      }
      if (beta <= alpha) break;
    }
    return best;
  }

  function hardMove(board, ai) {
    var cells = emptyCells(board);
    var bestScore = -Infinity, bestMoves = [];
    for (var i = 0; i < cells.length; i++) {
      board[cells[i]] = ai;
      // Full window at root so every move's score is exact (needed for fair tie-break).
      var s = minimax(board, other(ai), ai, 1, -Infinity, Infinity);
      board[cells[i]] = null;
      if (s > bestScore) { bestScore = s; bestMoves = [cells[i]]; }
      else if (s === bestScore) bestMoves.push(cells[i]);
    }
    return pick(bestMoves);
  }

  function easyMove(board, ai) {
    var cells = emptyCells(board);
    if (Math.random() < 0.7) return pick(cells);
    var m = findWinningMove(board, ai);
    if (m < 0) m = findWinningMove(board, other(ai));
    return m >= 0 ? m : pick(cells);
  }

  function mediumMove(board, ai) {
    var m = findWinningMove(board, ai);
    if (m >= 0) return m;
    m = findWinningMove(board, other(ai));
    if (m >= 0) return m;
    return Math.random() < 0.5 ? hardMove(board, ai) : pick(emptyCells(board));
  }

  function getMove(board, aiSymbol, difficulty) {
    var b = copyBoard(board || []);
    var cells = emptyCells(b);
    if (!cells.length || checkWinner(b).winner) return -1;
    if (cells.length === 1) return cells[0];
    var ai = aiSymbol === 'O' ? 'O' : 'X';
    if (difficulty === 'hard') return hardMove(b, ai);
    if (difficulty === 'medium') return mediumMove(b, ai);
    return easyMove(b, ai);
  }

  XO.rules = { LINES: LINES, checkWinner: checkWinner, emptyCells: emptyCells };
  XO.ai = { getMove: getMove };
})(window.XO);
