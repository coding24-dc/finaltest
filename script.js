const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const scoreDisplay = document.getElementById('score-display');
const finalScoreDisplay = document.getElementById('final-score');
const timeDisplay = document.getElementById('time-display');
const finalTimeDisplay = document.getElementById('final-time');
const itemPopup = document.getElementById('item-popup');
const comboDisplay = document.getElementById('combo-display');
const itemSummary = document.getElementById('item-summary');

let animationId;
let frames = 0;
let score = 0;
let gameStatus = 'start';
let startTime = 0;
let elapsedTime = 0;
let screenShake = 0;
let bgParticles = [];
let activeItems = {};
let itemTimers = {};
let totalItemsCollected = 0;
let comboCount = 0;
let lastScoreTime = 0;

// ─── Neon Color Palette ───
const NEON = {
    cyan: '#00f0ff',
    magenta: '#ff00ff',
    pink: '#ff0055',
    yellow: '#ffe600',
    green: '#39ff14',
    orange: '#ff6600',
    purple: '#b026ff',
    white: '#ffffff',
};

// ─── Background Particles (ambient floating dots) ───
function initBgParticles() {
    bgParticles = [];
    const count = Math.floor((canvas.width * canvas.height) / 8000);
    for (let i = 0; i < count; i++) {
        bgParticles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            r: Math.random() * 1.5 + 0.5,
            dx: (Math.random() - 0.5) * 0.3,
            dy: (Math.random() - 0.5) * 0.3,
            color: [NEON.cyan, NEON.magenta, NEON.pink, NEON.green, NEON.purple][Math.floor(Math.random() * 5)],
            alpha: Math.random() * 0.5 + 0.2,
            pulse: Math.random() * Math.PI * 2,
        });
    }
}

// ─── Canvas ───
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    initBgParticles();
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function drawBgParticles() {
    for (const p of bgParticles) {
        p.x += p.dx;
        p.y += p.dy;
        p.pulse += 0.03;
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;
        if (p.y < 0) p.y = canvas.height;
        if (p.y > canvas.height) p.y = 0;
        const a = p.alpha * (0.6 + 0.4 * Math.sin(p.pulse));
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ─── Neon Grid Background ───
let gridOffset = 0;
function drawGrid() {
    gridOffset = (gridOffset + 0.5) % 40;
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let x = -40 + gridOffset; x < canvas.width + 40; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

// ─── Particle System ───
let particles = [];

function spawnParticle(x, y, color, count, opts = {}) {
    for (let i = 0; i < count; i++) {
        const angle = opts.angle != null ? opts.angle + (Math.random() - 0.5) * (opts.spread || 0.5) : Math.random() * Math.PI * 2;
        const speed = opts.speed || (Math.random() * 3 + 1);
        particles.push({
            x,
            y,
            dx: Math.cos(angle) * speed,
            dy: Math.sin(angle) * speed,
            r: opts.r || (Math.random() * 3 + 1),
            color,
            life: 1,
            decay: opts.decay || (Math.random() * 0.02 + 0.015),
            gravity: opts.gravity || 0,
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.dx;
        p.y += p.dy;
        p.dy += p.gravity;
        p.dx *= 0.99;
        p.life -= p.decay;
        if (p.life <= 0) particles.splice(i, 1);
    }
}

function drawParticles() {
    for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * p.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

// ─── Bird ───
const bird = {
    x: Math.min(window.innerWidth * 0.2, 100),
    y: 150,
    width: 34,
    height: 24,
    velocity: 0,
    gravity: 0.25,
    jump: -6,
    trailTimer: 0,

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);

        let rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, this.velocity * 0.1));
        ctx.rotate(rotation);

        // Bird glow
        ctx.shadowColor = activeItems.shield ? NEON.green : NEON.cyan;
        ctx.shadowBlur = activeItems.shield ? 30 : 18;

        // Body
        ctx.fillStyle = activeItems.shield ? NEON.green : NEON.cyan;
        ctx.beginPath();
        ctx.ellipse(0, 0, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body outline
        ctx.strokeStyle = activeItems.shield ? NEON.green : NEON.white;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Eye
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(8, -4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(10, -4, 2, 5, Math.PI * 2);
        ctx.fill();

        // Beak
        ctx.fillStyle = NEON.orange;
        ctx.shadowColor = NEON.orange;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(12, 2);
        ctx.lineTo(22, 6);
        ctx.lineTo(12, 10);
        ctx.fill();
        ctx.stroke();

        // Wing
        let wingY = frames % 10 < 5 ? 2 : -2;
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.shadowBlur = 0;
        ctx.beginPath();
        ctx.ellipse(-4, wingY, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // Trail particles
        this.trailTimer++;
        if (this.trailTimer % 2 === 0) {
            const color = activeItems.shield ? NEON.green : (activeItems.magnet ? NEON.magenta : NEON.cyan);
            spawnParticle(
                this.x,
                this.y + this.height / 2,
                color,
                1,
                { speed: 0.5, r: 2, decay: 0.03, gravity: 0.02 }
            );
        }

        // Shield visual
        if (activeItems.shield) {
            ctx.save();
            ctx.strokeStyle = NEON.green;
            ctx.shadowColor = NEON.green;
            ctx.shadowBlur = 20;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 0.4 + 0.2 * Math.sin(frames * 0.1);
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 24, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        // Magnet visual
        if (activeItems.magnet) {
            ctx.save();
            ctx.strokeStyle = NEON.magenta;
            ctx.shadowColor = NEON.magenta;
            ctx.shadowBlur = 15;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.3 + 0.2 * Math.sin(frames * 0.15);
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 35, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    },

    update() {
        const grav = activeItems.slowmo ? this.gravity * 0.5 : this.gravity;
        const jmp = activeItems.slowmo ? this.jump * 0.8 : this.jump;
        this._effectiveJump = jmp;
        this.velocity += grav;
        this.y += this.velocity;

        if (this.y + this.height / 2 >= canvas.height) {
            this.y = canvas.height - this.height / 2;
            gameOver();
        }
        if (this.y - this.height / 2 < 0) {
            this.y = this.height / 2;
            this.velocity = 0;
        }
    },

    flap() {
        const jmp = activeItems.slowmo ? this.jump * 0.8 : this.jump;
        this.velocity = jmp;
        spawnParticle(this.x + this.width / 2, this.y + this.height, NEON.white, 6, { speed: 2, r: 1.5, decay: 0.04 });
    },

    reset() {
        this.y = canvas.height / 2;
        this.velocity = 0;
        this.trailTimer = 0;
    }
};

// ─── Pipes ───
const pipes = {
    items: [],
    width: 70,
    baseGap: 200,
    baseDx: 3,
    gap: 200,
    dx: 3,

    draw() {
        for (const p of this.items) {
            const glowColor = p.color || NEON.green;

            ctx.save();
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 15;

            // Pipe body
            ctx.fillStyle = glowColor + '33';
            ctx.strokeStyle = glowColor;
            ctx.lineWidth = 2;

            // Top pipe
            ctx.fillRect(p.x, 0, this.width, p.top);
            ctx.strokeRect(p.x, 0, this.width, p.top);
            // Top cap
            ctx.fillRect(p.x - 4, p.top - 24, this.width + 8, 24);
            ctx.strokeRect(p.x - 4, p.top - 24, this.width + 8, 24);

            // Bottom pipe
            ctx.fillRect(p.x, p.top + p.gap, this.width, canvas.height - (p.top + p.gap));
            ctx.strokeRect(p.x, p.top + p.gap, this.width, canvas.height - (p.top + p.gap));
            // Bottom cap
            ctx.fillRect(p.x - 4, p.top + p.gap, this.width + 8, 24);
            ctx.strokeRect(p.x - 4, p.top + p.gap, this.width + 8, 24);

            // Neon line accents
            ctx.strokeStyle = glowColor;
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.moveTo(p.x + this.width / 2, 0);
            ctx.lineTo(p.x + this.width / 2, p.top - 24);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p.x + this.width / 2, p.top + p.gap + 24);
            ctx.lineTo(p.x + this.width / 2, canvas.height);
            ctx.stroke();

            ctx.restore();
        }
    },

    update() {
        const speedMult = activeItems.slowmo ? 0.5 : 1;
        this.dx = (this.baseDx + score * 0.15) * speedMult;
        this.gap = Math.max(120, this.baseGap - score * 3);

        let spawnFrames = Math.max(60, Math.floor(120 / (this.dx / 3)));

        if (frames % spawnFrames === 0) {
            let minTop = 50;
            let maxTop = canvas.height - this.gap - 50;
            let topPosition = Math.random() * (maxTop - minTop) + minTop;
            const colors = [NEON.green, NEON.cyan, NEON.magenta, NEON.purple, NEON.yellow];
            this.items.push({
                x: canvas.width,
                top: topPosition,
                gap: this.gap,
                passed: false,
                color: colors[Math.floor(Math.random() * colors.length)],
            });
        }

        const shrink = activeItems.shrink ? 0.6 : 1;

        for (let i = 0; i < this.items.length; i++) {
            let p = this.items[i];
            p.x -= this.dx;

            // Collision
            let birdLeft = bird.x - bird.width / 2 + 4;
            let birdRight = bird.x + bird.width / 2 - 4;
            let birdTop = bird.y - bird.height / 2 + 4;
            let birdBottom = bird.y + bird.height / 2 - 4;

            if (birdRight > p.x && birdLeft < p.x + this.width) {
                if (birdTop < p.top || birdBottom > p.top + p.gap) {
                    if (!activeItems.shield) {
                        gameOver();
                        return;
                    }
                }
            }

            // Score
            if (p.x + this.width < birdLeft && !p.passed) {
                score++;
                scoreDisplay.innerText = score;
                p.passed = true;
                comboCount++;
                lastScoreTime = Date.now();

                // Score pop
                scoreDisplay.style.transform = 'translateX(-50%) scale(1.5)';
                setTimeout(() => { scoreDisplay.style.transform = 'translateX(-50%) scale(1)'; }, 150);

                // Score particles
                spawnParticle(bird.x + bird.width / 2, bird.y, NEON.yellow, 10, { speed: 3, r: 2, decay: 0.025 });

                // Combo
                if (comboCount >= 3) {
                    showCombo(comboCount);
                }

                // Extra points from magnet
                if (activeItems.magnet) {
                    score += 2;
                    scoreDisplay.innerText = score;
                    spawnParticle(bird.x, bird.y - 20, NEON.magenta, 5, { speed: 2, r: 2, decay: 0.03 });
                }
            }

            if (p.x + this.width < 0) {
                this.items.splice(i, 1);
                i--;
            }
        }
    },

    reset() {
        this.items = [];
        this.gap = this.baseGap;
        this.dx = this.baseDx;
    }
};

// ─── Item System ───
const ITEM_TYPES = [
    { id: 'shield', name: 'SHIELD', icon: '🛡', color: NEON.green, desc: '무적 (5초)', duration: 300 },
    { id: 'slowmo', name: 'SLOW MO', icon: '⏳', color: NEON.purple, desc: '슬로우 (5초)', duration: 300 },
    { id: 'shrink', name: 'MINI', icon: '🔬', color: NEON.yellow, desc: '작아짐 (5초)', duration: 300 },
    { id: 'magnet', name: 'MAGNET', icon: '🧲', color: NEON.magenta, desc: '보너스점수 (5초)', duration: 300 },
    { id: 'double', name: 'DOUBLE', icon: '✨', color: NEON.cyan, desc: 'x2 점수 (5초)', duration: 300 },
    { id: 'points', name: '+5 PTS', icon: '💰', color: NEON.orange, desc: '5점 즉시획득', duration: 0 },
    { id: 'heal', name: 'FLAP!', icon: '🚀', color: NEON.white, desc: '즉시 점프!', duration: 0 },
];

let floatingItems = [];
let lastItemSpawn = 0;

function spawnItem() {
    const type = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
    floatingItems.push({
        ...type,
        x: canvas.width + 40,
        y: Math.random() * (canvas.height * 0.6) + canvas.height * 0.15,
        r: 22,
        bobPhase: Math.random() * Math.PI * 2,
        collected: false,
        glow: 0,
    });
}

function updateItems() {
    // Spawn every 3 seconds (180 frames at 60fps)
    if (gameStatus === 'playing' && frames - lastItemSpawn >= 180) {
        spawnItem();
        lastItemSpawn = frames;
    }

    const speedMult = activeItems.slowmo ? 0.5 : 1;

    for (let i = floatingItems.length - 1; i >= 0; i--) {
        const item = floatingItems[i];
        item.x -= pipes.dx * speedMult;
        item.bobPhase += 0.06;
        item.glow = 0.5 + 0.5 * Math.sin(item.bobPhase * 2);

        // Magnet: attract items
        if (activeItems.magnet) {
            const dx = bird.x + bird.width / 2 - item.x;
            const dy = bird.y + bird.height / 2 - item.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 150) {
                item.x += dx * 0.08;
                item.y += dy * 0.08;
            }
        }

        // Collection
        const bx = bird.x + bird.width / 2;
        const by = bird.y + bird.height / 2;
        const dx = bx - item.x;
        const dy = by - item.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < item.r + 18 && !item.collected) {
            item.collected = true;
            collectItem(item);
            floatingItems.splice(i, 1);
            continue;
        }

        // Off screen
        if (item.x < -50) {
            floatingItems.splice(i, 1);
        }
    }
}

function collectItem(item) {
    totalItemsCollected++;

    // Burst particles
    spawnParticle(item.x, item.y, item.color, 20, { speed: 4, r: 3, decay: 0.02 });
    spawnParticle(item.x, item.y, NEON.white, 8, { speed: 2, r: 1.5, decay: 0.03 });

    // Show popup
    showItemPopup(item);

    // Instant effects
    if (item.id === 'points') {
        score += 5;
        scoreDisplay.innerText = score;
        spawnParticle(bird.x, bird.y - 20, NEON.orange, 12, { speed: 3, r: 2.5, decay: 0.02 });
    } else if (item.id === 'heal') {
        bird.flap();
        spawnParticle(bird.x + bird.width / 2, bird.y + bird.height, NEON.white, 10, { speed: 3, r: 2, decay: 0.025 });
    } else if (item.duration > 0) {
        activateItem(item);
    }

    screenShake = 5;
}

function activateItem(item) {
    // Clear existing timer for same item
    if (itemTimers[item.id]) {
        clearTimeout(itemTimers[item.id]);
    }
    activeItems[item.id] = true;
    itemTimers[item.id] = setTimeout(() => {
        delete activeItems[item.id];
        delete itemTimers[item.id];
    }, item.duration * (1000 / 60));
}

function showItemPopup(item) {
    itemPopup.innerHTML = `<span style="color:${item.color}">${item.icon} ${item.name}</span> — ${item.desc}`;
    itemPopup.style.borderColor = item.color;
    itemPopup.style.color = item.color;
    itemPopup.style.textShadow = `0 0 10px ${item.color}`;
    itemPopup.classList.remove('hidden');
    // Reset animation
    itemPopup.style.animation = 'none';
    itemPopup.offsetHeight;
    itemPopup.style.animation = '';
    clearTimeout(itemPopup._hideTimer);
    itemPopup._hideTimer = setTimeout(() => itemPopup.classList.add('hidden'), 2200);
}

function showCombo(count) {
    const colors = [NEON.yellow, NEON.orange, NEON.pink, NEON.magenta];
    const color = colors[Math.min(count - 3, colors.length - 1)];
    comboDisplay.innerHTML = `<span style="color:${color};text-shadow:0 0 20px ${color}">x${count} COMBO!</span>`;
    comboDisplay.classList.remove('hidden');
    comboDisplay.style.animation = 'none';
    comboDisplay.offsetHeight;
    comboDisplay.style.animation = '';
    clearTimeout(comboDisplay._hideTimer);
    comboDisplay._hideTimer = setTimeout(() => comboDisplay.classList.add('hidden'), 800);
}

function drawItems() {
    for (const item of floatingItems) {
        const bobY = Math.sin(item.bobPhase) * 6;

        ctx.save();
        ctx.translate(item.x, item.y + bobY);

        // Glow ring
        ctx.globalAlpha = 0.15 + item.glow * 0.15;
        ctx.fillStyle = item.color;
        ctx.shadowColor = item.color;
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(0, 0, item.r + 8, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = 'rgba(10,10,26,0.8)';
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 2.5;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(0, 0, item.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Icon
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.icon, 0, 0);

        ctx.restore();
    }
}

// ─── Floor ───
let floorOffset = 0;
function drawFloor() {
    floorOffset = (floorOffset + pipes.dx) % 30;
    const y = canvas.height - 3;

    ctx.save();
    ctx.strokeStyle = NEON.cyan;
    ctx.shadowColor = NEON.cyan;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.4;
    ctx.setLineDash([15, 15]);
    ctx.lineDashOffset = -floorOffset;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
    ctx.restore();
}

// ─── Draw ───
function draw() {
    // Clear
    ctx.fillStyle = '#0a0a1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Screen shake
    ctx.save();
    if (screenShake > 0) {
        const sx = (Math.random() - 0.5) * screenShake * 2;
        const sy = (Math.random() - 0.5) * screenShake * 2;
        ctx.translate(sx, sy);
        screenShake *= 0.85;
        if (screenShake < 0.5) screenShake = 0;
    }

    drawGrid();
    drawBgParticles();
    pipes.draw();
    drawItems();
    bird.draw();
    drawFloor();
    drawParticles();

    ctx.restore();
}

// ─── Timer ───
function updateTimer() {
    elapsedTime = (Date.now() - startTime) / 1000;
    timeDisplay.innerText = elapsedTime.toFixed(2) + '초';
}

// ─── Update ───
function update() {
    bird.update();
    pipes.update();
    updateItems();
    updateParticles();

    // Combo decay
    if (Date.now() - lastScoreTime > 2000) {
        comboCount = 0;
    }
}

// ─── Loop ───
function loop() {
    if (gameStatus === 'playing') {
        updateTimer();
        update();
        draw();
        frames++;
        animationId = requestAnimationFrame(loop);
    }
}

// ─── Game Over ───
function gameOver() {
    gameStatus = 'gameover';
    cancelAnimationFrame(animationId);

    // Explosion particles
    spawnParticle(bird.x + bird.width / 2, bird.y + bird.height / 2, NEON.pink, 40, { speed: 5, r: 3, decay: 0.015 });
    spawnParticle(bird.x + bird.width / 2, bird.y + bird.height / 2, NEON.cyan, 25, { speed: 4, r: 2, decay: 0.02 });
    spawnParticle(bird.x + bird.width / 2, bird.y + bird.height / 2, NEON.white, 15, { speed: 3, r: 2, decay: 0.025 });
    screenShake = 12;

    // Animate remaining particles
    let deathFrames = 0;
    function deathAnim() {
        draw();
        updateParticles();
        deathFrames++;
        if (deathFrames < 60) requestAnimationFrame(deathAnim);
        else showGameOverScreen();
    }
    deathAnim();
}

function showGameOverScreen() {
    finalScoreDisplay.innerText = score;
    finalTimeDisplay.innerText = elapsedTime.toFixed(2) + '초';
    itemSummary.textContent = totalItemsCollected > 0 ? `아이템 ${totalItemsCollected}개 수집!` : '';
    gameOverScreen.classList.remove('hidden');
    scoreDisplay.style.display = 'none';
    timeDisplay.style.display = 'none';
}

// ─── Start Game ───
function startGame() {
    gameStatus = 'playing';
    bird.reset();
    pipes.reset();
    score = 0;
    frames = 0;
    startTime = Date.now();
    elapsedTime = 0;
    particles = [];
    floatingItems = [];
    activeItems = {};
    itemTimers = {};
    totalItemsCollected = 0;
    comboCount = 0;
    lastScoreTime = 0;
    lastItemSpawn = 0;

    scoreDisplay.innerText = score;
    scoreDisplay.style.display = 'block';
    timeDisplay.style.display = 'block';
    timeDisplay.innerText = '0.00초';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');

    bird.flap();
    loop();
}

// ─── Input ───
function inputHandler(e) {
    if (gameStatus === 'playing') {
        if (e.type === 'mousedown' || e.type === 'touchstart' || (e.type === 'keydown' && e.code === 'Space')) {
            bird.flap();
        }
    }
    if (e.type === 'keydown' && e.code === 'Space') {
        e.preventDefault();
    }
}

window.addEventListener('keydown', inputHandler);
window.addEventListener('touchstart', inputHandler, { passive: false });
window.addEventListener('mousedown', inputHandler);

startBtn.addEventListener('mousedown', (e) => e.stopPropagation());
startBtn.addEventListener('touchstart', (e) => e.stopPropagation());
restartBtn.addEventListener('mousedown', (e) => e.stopPropagation());
restartBtn.addEventListener('touchstart', (e) => e.stopPropagation());

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// ─── Init ───
initBgParticles();
draw();
scoreDisplay.style.display = 'none';
timeDisplay.style.display = 'none';
