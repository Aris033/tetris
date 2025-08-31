(() => {
  // ====== Config ======
  const COLS = 10, ROWS = 20, CELL = 30; // canvas is 300x600
  const COLORS = {
    I: '#00f0f0', O: '#f0f000', T: '#a000f0', S: '#00f000', Z: '#f00000', J: '#0000f0', L: '#f0a000',
    G: '#394358' // ghost
  };

  // ====== DOM ======
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const nextCanvas = document.getElementById('next');
  const nctx = nextCanvas.getContext('2d');
  const holdCanvas = document.getElementById('hold');
  const hctx = holdCanvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const linesEl = document.getElementById('lines');
  const levelEl = document.getElementById('level');
  const hiEl = document.getElementById('highScore');
  const startPauseBtn = document.getElementById('startPauseBtn');
  const resetBtn = document.getElementById('resetBtn');
  const speedSelect = document.getElementById('speedSelect');
  const vibrationToggle = document.getElementById('vibrationToggle');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlayTitle');

  // ====== State ======
  let board, bag, curr, pos, rot, next, hold, holdUsed, score, lines, level;
  let dropInterval = 1000, lastTime = 0, acc = 0, playing = false, softDropping = false;
  let highScore = Number(localStorage.getItem('tetrisHighScore') || 0);
  hiEl.textContent = highScore;

  // Tetromino shapes (rotation index 0). We'll rotate them programmatically.
  const SHAPES = {
    I: [[0,1],[1,1],[2,1],[3,1]],
    O: [[1,0],[2,0],[1,1],[2,1]],
    T: [[1,0],[0,1],[1,1],[2,1]],
    S: [[1,1],[2,1],[0,2],[1,2]],
    Z: [[0,1],[1,1],[1,2],[2,2]],
    J: [[0,0],[0,1],[1,1],[2,1]],
    L: [[2,0],[0,1],[1,1],[2,1]]
  };
  const TYPES = Object.keys(SHAPES);

  // ====== Helpers ======
  function newBoard() {
    return Array.from({length: ROWS}, () => Array(COLS).fill(''));
  }

  function clone(o){ return JSON.parse(JSON.stringify(o)); }

  function bagGenerator() {
    const b = [...TYPES];
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  }

  function getDropIntervalForLevel(lv) {
    // basic curve: faster with level
    const base = 1000 * Number(speedSelect.value);
    return Math.max(80, base * Math.pow(0.85, lv - 1));
  }

  function spawnPiece(type) {
    curr = type;
    pos = {x: 3, y: 0};
    rot = 0;
    holdUsed = false;
    if (!valid(pos, rot)) {
      gameOver();
    }
  }

  function rotatePoint([x,y]) { return [y, -x]; } // 90° CW

  function shapeAt(type, r) {
    let pts = SHAPES[type].map(([x,y]) => [x-1.5, y-1]); // center roughly
    for (let i=0;i<r;i++) pts = pts.map(rotatePoint);
    // shift back
    let minX = Math.min(...pts.map(p=>p[0]));
    let minY = Math.min(...pts.map(p=>p[1]));
    pts = pts.map(([x,y]) => [Math.round(x - minX), Math.round(y - minY)]);
    return pts;
  }

  function forEachCell(type, r, p, fn) {
    const pts = shapeAt(type, r);
    for (const [x,y] of pts) fn(p.x + x, p.y + y);
  }

  function valid(p, r) {
    let ok = true;
    forEachCell(curr, r, p, (x,y) => {
      if (x < 0 || x >= COLS || y < 0 || y >= ROWS || (y>=0 && board[y][x])) ok = false;
    });
    return ok;
  }

  // Simple wall kicks
  function tryRotate(dir) {
    const newRot = (rot + (dir>0?1:3)) % 4;
    const kicks = [{x:0,y:0},{x:1,y:0},{x:-1,y:0},{x:2,y:0},{x:-2,y:0},{x:0,y:-1}];
    for (const k of kicks) {
      const np = {x: pos.x + k.x, y: pos.y + k.y};
      if (valid(np, newRot)) { rot = newRot; pos = np; return true; }
    }
    return false;
  }

  function hardDrop() {
    let dy = 0;
    while (valid({x: pos.x, y: pos.y + 1}, rot)) {
      pos.y++; dy++;
    }
    lockPiece();
    addScore(2 * dy); // bonus por caída dura
  }

  function softDropToggle(on) {
    softDropping = on;
  }

  function holdPiece() {
    if (holdUsed) return;
    if (!hold) { hold = curr; spawnNext(); }
    else { const tmp = hold; hold = curr; spawnPiece(tmp); }
    holdUsed = true;
    drawHold();
  }

  function spawnNext() {
    if (bag.length === 0) bag = bagGenerator();
    const t = next ?? bag.shift();
    next = bag.shift();
    spawnPiece(t);
    drawNext();
  }

  function lockPiece() {
    forEachCell(curr, rot, pos, (x,y) => {
      if (y>=0) board[y][x] = curr;
    });
    if (vibrationToggle.checked && 'vibrate' in navigator) navigator.vibrate(20);
    clearLines();
    spawnNext();
  }

  function lineFull(row) { return row.every(c => c); }

  function clearLines() {
    let cleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (lineFull(board[y])) {
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(''));
        cleared++;
        y++;
      }
    }
    if (cleared) {
      lines += cleared;
      const scores = {1:100,2:300,3:500,4:800};
      addScore((scores[cleared] || 0) * level);
      level = 1 + Math.floor(lines / 10);
      dropInterval = getDropIntervalForLevel(level);
      updateHUD();
    }
  }

  function addScore(n) { score += n; updateHUD(); }

  function updateHUD() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
  }

  // ====== Drawing ======
  function clearCanvas(c, context) {
    context.clearRect(0, 0, c.width, c.height);
  }

  function drawCell(x,y,color, context=ctx, size=CELL) {
    context.fillStyle = color;
    context.fillRect(x*size+1,y*size+1,size-2,size-2);
  }

  function drawBoard() {
    clearCanvas(canvas, ctx);
    // fixed blocks
    for (let y=0;y<ROWS;y++) {
      for (let x=0;x<COLS;x++) {
        const t = board[y][x];
        if (t) drawCell(x,y,COLORS[t]);
      }
    }
    // ghost
    let gy = pos.y;
    while (valid({x:pos.x,y:gy+1}, rot)) gy++;
    forEachCell(curr, rot, {x:pos.x,y:gy}, (x,y) => drawCell(x,y,COLORS.G));

    // current piece
    forEachCell(curr, rot, pos, (x,y) => drawCell(x,y,COLORS[curr]));
  }

  function drawNext() {
    clearCanvas(nextCanvas, nctx);
    if (!next) return;
    const size = 24;
    const offset = {x: 1, y: 1};
    const pts = shapeAt(next, 0);
    for (const [x,y] of pts) {
      nctx.fillStyle = COLORS[next];
      nctx.fillRect((x+offset.x)*size+1,(y+offset.y)*size+1,size-2,size-2);
    }
  }

  function drawHold() {
    clearCanvas(holdCanvas, hctx);
    if (!hold) return;
    const size = 24;
    const offset = {x: 1, y: 1};
    const pts = shapeAt(hold, 0);
    for (const [x,y] of pts) {
      hctx.fillStyle = COLORS[hold];
      hctx.fillRect((x+offset.x)*size+1,(y+offset.y)*size+1,size-2,size-2);
    }
  }

  // ====== Game Loop ======
  function loop(ts) {
    if (!playing) return;
    if (!lastTime) lastTime = ts;
    const dt = ts - lastTime; lastTime = ts;
    acc += dt;
    const fall = softDropping ? dropInterval/15 : dropInterval;
    if (acc >= fall) {
      acc = 0;
      if (valid({x: pos.x, y: pos.y + 1}, rot)) pos.y++;
      else lockPiece();
    }
    drawBoard();
    requestAnimationFrame(loop);
  }

  // ====== Input ======
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    // Evitar scroll/scrollo de la página para flechas y espacio
    if (['arrowleft','arrowright','arrowdown','arrowup',' '].includes(k)) e.preventDefault();

    if (!playing && (k === ' ' || k === 'enter')) { startPause(); return; }
    if (k === 'p') { startPause(); return; }
    if (k === 'r') { resetGame(); return; }
    if (!playing) return;

    if (k === 'arrowleft') tryMove(-1);
    else if (k === 'arrowright') tryMove(1);
    else if (k === 'arrowdown') softDropping = true;
    else if (k === 'x' || k === 'arrowup') tryRotate(+1);
    else if (k === 'z') tryRotate(-1);
    else if (k === ' ') hardDrop();
    else if (k === 'c') holdPiece();
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    // También prevenir comportamiento por defecto al soltar
    if (['arrowleft','arrowright','arrowdown','arrowup',' '].includes(k)) e.preventDefault();
    if (k === 'arrowdown') softDropToggle(false);
  });

  function tryMove(dx) {
    const np = {x: pos.x + dx, y: pos.y};
    if (valid(np, rot)) pos = np;
  }

  // Touch buttons
  document.querySelectorAll('.t-btn').forEach(b => {
    b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'left') tryMove(-1);
      if (act === 'right') tryMove(1);
      if (act === 'down') softDropping = true, setTimeout(()=>softDropping=false,150);
      if (act === 'rotL') tryRotate(-1);
      if (act === 'rotR') tryRotate(+1);
      if (act === 'drop') hardDrop();
      if (act === 'hold') holdPiece();
      if (act === 'pause') startPause();
    });
  });

  // ====== Lifecycle ======
  function startPause() {
    if (!playing) {
      playing = true;
      startPauseBtn.textContent = '⏸️ Pausa';
      overlay.classList.add('hidden');
      requestAnimationFrame(loop);
    } else {
      playing = false;
      startPauseBtn.textContent = '▶️ Reanudar';
      overlay.classList.remove('hidden');
      overlayTitle.textContent = 'Pausado';
    }
  }

  function resetGame() {
    const wasPlaying = playing;
    playing = false;
    startPauseBtn.textContent = '▶️ Empezar';
    init();
    if (wasPlaying) {
      overlay.classList.remove('hidden');
      overlayTitle.textContent = 'Reiniciado';
    }
  }

  function gameOver() {
    playing = false;
    startPauseBtn.textContent = '▶️ Empezar';
    if (score > highScore) {
      highScore = score;
      localStorage.setItem('tetrisHighScore', String(highScore));
      hiEl.textContent = highScore;
    }
    overlay.classList.remove('hidden');
    overlayTitle.textContent = `Game Over — ${score} pts`;
  }

  startPauseBtn.addEventListener('click', startPause);
  resetBtn.addEventListener('click', resetGame);
  speedSelect.addEventListener('change', () => {
    // recalculamos caída base
    dropInterval = getDropIntervalForLevel(level);
  });

  // ====== Init ======
  function init() {
    board = newBoard();
    bag = bagGenerator();
    next = bag.shift();
    hold = null; holdUsed = false;
    score = 0; lines = 0; level = 1;
    dropInterval = getDropIntervalForLevel(level);
    updateHUD();
    drawNext(); drawHold();
    spawnNext();
    drawBoard();
  }

  init();
})();