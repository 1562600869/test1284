(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const stepsEl = document.getElementById('steps');
  const bestEl = document.getElementById('best');
  const restartBtn = document.getElementById('restart');
  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlayMessage = document.getElementById('overlay-message');
  const playAgainBtn = document.getElementById('play-again');

  const COLS = 4;
  const ROWS = 4;
  const TOTAL = COLS * ROWS;
  const GAP = 12;
  const PADDING = 20;
  const FLIP_DELAY = 800;
  const STORAGE_KEY = 'memory_flip_best_steps';

  const NUMBER_COLORS = [
    '#e74c3c',
    '#e67e22',
    '#f1c40f',
    '#27ae60',
    '#1abc9c',
    '#3498db',
    '#9b59b6',
    '#e91e63'
  ];

  let cards = [];
  let flipped = [];
  let matchedCount = 0;
  let steps = 0;
  let bestSteps = null;
  let isLocked = false;
  let cardSize = 0;

  function init() {
    loadBestSteps();
    setupBoard();
    bindEvents();
    render();
  }

  function loadBestSteps() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved !== null) {
        bestSteps = parseInt(saved, 10);
        if (isNaN(bestSteps)) bestSteps = null;
      }
    } catch (e) {
      bestSteps = null;
    }
    bestEl.textContent = bestSteps === null ? '--' : bestSteps;
  }

  function saveBestSteps(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch (e) {}
  }

  function setupBoard() {
    cardSize = (canvas.width - PADDING * 2 - GAP * (COLS - 1)) / COLS;
    const values = [];
    for (let i = 1; i <= TOTAL / 2; i++) {
      values.push(i, i);
    }
    shuffle(values);

    cards = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const idx = r * COLS + c;
        cards.push({
          row: r,
          col: c,
          value: values[idx],
          state: 'back',
          flipProgress: 0
        });
      }
    }

    flipped = [];
    matchedCount = 0;
    steps = 0;
    isLocked = false;
    stepsEl.textContent = '0';
    overlay.classList.add('hidden');
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }

  function getCardPos(card) {
    const x = PADDING + card.col * (cardSize + GAP);
    const y = PADDING + card.row * (cardSize + GAP);
    return { x, y };
  }

  function drawRoundRect(x, y, w, h, r, fill, stroke) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawCardBack(x, y) {
    const grad = ctx.createLinearGradient(x, y, x + cardSize, y + cardSize);
    grad.addColorStop(0, '#667eea');
    grad.addColorStop(1, '#764ba2');
    drawRoundRect(x, y, cardSize, cardSize, 10, grad, '#4a3fbf');

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    const cx = x + cardSize / 2;
    const cy = y + cardSize / 2;
    const r = cardSize * 0.28;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = (Math.PI / 2) * i + Math.PI / 4;
      const px = cx + Math.cos(angle) * r;
      const py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.font = `bold ${cardSize * 0.25}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, cy);
    ctx.restore();
  }

  function drawCardFront(card, x, y) {
    const isMatched = card.state === 'matched';
    const bgFill = isMatched ? '#a8e6a3' : '#ffffff';
    const borderColor = isMatched ? '#2ecc71' : '#d0d5e0';
    drawRoundRect(x, y, cardSize, cardSize, 10, bgFill, borderColor);

    if (isMatched) {
      ctx.save();
      ctx.fillStyle = 'rgba(46, 204, 113, 0.12)';
      drawRoundRect(x + 4, y + 4, cardSize - 8, cardSize - 8, 8, ctx.fillStyle, null);
      ctx.restore();
    }

    const color = NUMBER_COLORS[(card.value - 1) % NUMBER_COLORS.length];
    const cx = x + cardSize / 2;
    const cy = y + cardSize / 2;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = color;
    ctx.font = `bold ${cardSize * 0.48}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(card.value), cx, cy + 2);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const { x, y } = getCardPos(card);
      if (card.state === 'back') {
        drawCardBack(x, y);
      } else {
        drawCardFront(card, x, y);
      }
    }
  }

  function handleClick(e) {
    if (isLocked) return;

    var clientX, clientY;
    if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else if (e.clientX !== undefined) {
      clientX = e.clientX;
      clientY = e.clientY;
    } else {
      return;
    }

    var rect = canvas.getBoundingClientRect();
    var scaleX = canvas.width / rect.width;
    var scaleY = canvas.height / rect.height;
    var canvasX = (clientX - rect.left) * scaleX;
    var canvasY = (clientY - rect.top) * scaleY;

    var hitCard = null;
    var hitIndex = -1;
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var pos = getCardPos(card);
      if (
        canvasX >= pos.x &&
        canvasX <= pos.x + cardSize &&
        canvasY >= pos.y &&
        canvasY <= pos.y + cardSize
      ) {
        hitCard = card;
        hitIndex = i;
        break;
      }
    }

    if (hitCard === null) return;

    if (hitCard.state !== 'back') return;
    if (flipped.indexOf(hitIndex) !== -1) return;

    hitCard.state = 'flipped';
    flipped.push(hitIndex);
    render();

    if (flipped.length === 2) {
      steps++;
      stepsEl.textContent = String(steps);
      isLocked = true;
      var a = flipped[0];
      var b = flipped[1];
      if (cards[a].value === cards[b].value) {
        setTimeout(function () {
          cards[a].state = 'matched';
          cards[b].state = 'matched';
          matchedCount += 2;
          flipped = [];
          isLocked = false;
          render();
          if (matchedCount === TOTAL) {
            handleGameComplete();
          }
        }, 350);
      } else {
        setTimeout(function () {
          cards[a].state = 'back';
          cards[b].state = 'back';
          flipped = [];
          isLocked = false;
          render();
        }, FLIP_DELAY);
      }
    }
  }

  function handleGameComplete() {
    var isNewRecord = false;
    if (bestSteps === null) {
      bestSteps = steps;
      saveBestSteps(bestSteps);
      bestEl.textContent = String(bestSteps);
      isNewRecord = true;
    } else if (steps < bestSteps) {
      bestSteps = steps;
      saveBestSteps(bestSteps);
      bestEl.textContent = String(bestSteps);
      isNewRecord = true;
    }

    overlayTitle.textContent = '恭喜完成！';
    if (isNewRecord) {
      overlayMessage.innerHTML =
        '本次步数：<strong>' + steps + '</strong> 步<br>' +
        '<span style="color: #e67e22; font-weight: 600;">🎉 新纪录！刷新了历史最少步数</span>';
    } else {
      overlayMessage.innerHTML =
        '本次步数：<strong>' + steps + '</strong> 步<br>' +
        '历史最少：<strong>' + bestSteps + '</strong> 步';
    }
    overlay.classList.remove('hidden');
  }

  function bindEvents() {
    canvas.addEventListener('click', handleClick);
    canvas.addEventListener('touchend', function (e) {
      e.preventDefault();
      handleClick(e);
    });

    restartBtn.addEventListener('click', function () {
      setupBoard();
      render();
    });

    playAgainBtn.addEventListener('click', function () {
      setupBoard();
      render();
    });
  }

  init();
})();
