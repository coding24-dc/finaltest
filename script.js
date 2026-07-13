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

let animationId;
let frames = 0;
let score = 0;
let gameStatus = 'start'; // 'start', 'playing', 'gameover'
let startTime = 0;
let elapsedTime = 0;

// 화면 크기에 맞게 캔버스 크기 조정
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const bird = {
    x: Math.min(window.innerWidth * 0.2, 100),
    y: 150,
    width: 34,
    height: 24,
    velocity: 0,
    gravity: 0.25,
    jump: -6,
    draw() {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        
        // 회전 효과 (속도에 따라)
        let rotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 4, (this.velocity * 0.1)));
        ctx.rotate(rotation);
        
        // 새의 몸통
        ctx.fillStyle = '#f2d03b'; 
        ctx.beginPath();
        ctx.ellipse(0, 0, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#000';
        ctx.stroke();
        
        // 눈
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.arc(8, -4, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = 'black';
        ctx.beginPath();
        ctx.arc(10, -4, 2, 0, Math.PI * 2);
        ctx.fill();
        
        // 부리
        ctx.fillStyle = '#e86101';
        ctx.beginPath();
        ctx.moveTo(12, 2);
        ctx.lineTo(22, 6);
        ctx.lineTo(12, 10);
        ctx.fill();
        ctx.stroke();
        
        // 날개 (플랩 애니메이션)
        let wingY = frames % 10 < 5 ? 2 : -2;
        ctx.fillStyle = 'white';
        ctx.beginPath();
        ctx.ellipse(-4, wingY, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        
        ctx.restore();
    },
    update() {
        this.velocity += this.gravity;
        this.y += this.velocity;
        
        // 바닥 충돌
        if (this.y + this.height / 2 >= canvas.height) {
            this.y = canvas.height - this.height / 2;
            gameOver();
        }
        
        // 천장 충돌 방지
        if (this.y - this.height / 2 < 0) {
            this.y = this.height / 2;
            this.velocity = 0;
        }
    },
    flap() {
        this.velocity = this.jump;
    },
    reset() {
        this.y = canvas.height / 2;
        this.velocity = 0;
    }
};

const pipes = {
    items: [],
    width: 70,
    baseGap: 200, // 기본 파이프 간격
    baseDx: 3, // 기본 이동 속도
    gap: 200,
    dx: 3,
    
    draw() {
        for (let i = 0; i < this.items.length; i++) {
            let p = this.items[i];
            
            // 파이프 색상
            ctx.fillStyle = '#73bf2e';
            ctx.strokeStyle = '#558c22';
            ctx.lineWidth = 2;
            
            // 위쪽 파이프
            ctx.fillRect(p.x, 0, this.width, p.top);
            ctx.strokeRect(p.x, 0, this.width, p.top);
            // 위쪽 파이프 캡
            ctx.fillRect(p.x - 4, p.top - 24, this.width + 8, 24);
            ctx.strokeRect(p.x - 4, p.top - 24, this.width + 8, 24);
            
            // 아래쪽 파이프
            ctx.fillRect(p.x, p.top + p.gap, this.width, canvas.height - (p.top + p.gap));
            ctx.strokeRect(p.x, p.top + p.gap, this.width, canvas.height - (p.top + p.gap));
            // 아래쪽 파이프 캡
            ctx.fillRect(p.x - 4, p.top + p.gap, this.width + 8, 24);
            ctx.strokeRect(p.x - 4, p.top + p.gap, this.width + 8, 24);
        }
    },
    update() {
        // 점수에 따라 난이도 증가 (속도 증가, 간격 감소)
        this.dx = this.baseDx + (score * 0.15); 
        this.gap = Math.max(120, this.baseGap - (score * 3));
        
        // 파이프 생성
        // 속도가 빨라지면 생성 주기도 짧아져야 함
        let spawnFrames = Math.max(60, Math.floor(120 / (this.dx / 3)));
        
        if (frames % spawnFrames === 0) {
            // 위쪽 파이프의 최대/최소 높이 설정
            let minTop = 50;
            let maxTop = canvas.height - this.gap - 50;
            let topPosition = Math.random() * (maxTop - minTop) + minTop;
            
            this.items.push({
                x: canvas.width,
                top: topPosition,
                gap: this.gap,
                passed: false
            });
        }
        
        for (let i = 0; i < this.items.length; i++) {
            let p = this.items[i];
            
            p.x -= this.dx;
            
            // 충돌 감지 (새의 중심점과 반지름을 고려한 간단한 박스 충돌)
            let birdLeft = bird.x - bird.width/2 + 4;
            let birdRight = bird.x + bird.width/2 - 4;
            let birdTop = bird.y - bird.height/2 + 4;
            let birdBottom = bird.y + bird.height/2 - 4;
            
            if (birdRight > p.x && birdLeft < p.x + this.width) {
                if (birdTop < p.top || birdBottom > p.top + p.gap) {
                    gameOver();
                }
            }
            
            // 점수 업데이트
            if (p.x + this.width < birdLeft && !p.passed) {
                score++;
                scoreDisplay.innerText = score;
                p.passed = true;
                
                // 10점마다 약간의 애니메이션 효과 (스케일)
                scoreDisplay.style.transform = 'translateX(-50%) scale(1.5)';
                setTimeout(() => {
                    scoreDisplay.style.transform = 'translateX(-50%) scale(1)';
                }, 150);
            }
            
            // 화면 밖으로 나간 파이프 제거
            if (p.x + this.width < 0) {
                this.items.shift();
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

function draw() {
    // 배경 그리기 (하늘)
    ctx.fillStyle = '#70c5ce';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // 바닥/건물 실루엣 같은 배경 요소 추가 가능
    
    pipes.draw();
    bird.draw();
}

function updateTimer() {
    elapsedTime = (Date.now() - startTime) / 1000;
    timeDisplay.innerText = elapsedTime.toFixed(2) + '초';
}

function update() {
    bird.update();
    pipes.update();
}

function loop() {
    if (gameStatus === 'playing') {
        updateTimer(); // update보다 먼저 실행해야 gameOver 시 정확한 시간 반영
        update();
        draw();
        frames++;
        animationId = requestAnimationFrame(loop);
    }
}

function startGame() {
    gameStatus = 'playing';
    bird.reset();
    pipes.reset();
    score = 0;
    frames = 0;
    startTime = Date.now();
    elapsedTime = 0;
    
    scoreDisplay.innerText = score;
    scoreDisplay.style.display = 'block';
    timeDisplay.style.display = 'block';
    timeDisplay.innerText = '0.00초';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    
    bird.flap();
    loop();
}

function gameOver() {
    gameStatus = 'gameover';
    cancelAnimationFrame(animationId);
    finalScoreDisplay.innerText = score;
    finalTimeDisplay.innerText = elapsedTime.toFixed(2) + '초';
    gameOverScreen.classList.remove('hidden');
    scoreDisplay.style.display = 'none';
    timeDisplay.style.display = 'none';
    
    // 플래시 효과
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// 사용자 입력 처리
function inputHandler(e) {
    if (gameStatus === 'playing') {
        // 스페이스바가 눌렸거나 마우스/터치 이벤트인 경우
        if (e.type === 'mousedown' || e.type === 'touchstart' || (e.type === 'keydown' && e.code === 'Space')) {
            bird.flap();
        }
    }
    
    // 스페이스바로 인한 스크롤 방지
    if (e.type === 'keydown' && e.code === 'Space') {
        e.preventDefault();
    }
}

// 이벤트 리스너 등록
window.addEventListener('keydown', inputHandler);
// 모바일 터치 이벤트 최적화
window.addEventListener('touchstart', inputHandler, { passive: false });
window.addEventListener('mousedown', inputHandler);

// 버튼 클릭 시 이벤트 버블링 방지 (캔버스 클릭으로 인식되지 않게)
startBtn.addEventListener('mousedown', (e) => e.stopPropagation());
startBtn.addEventListener('touchstart', (e) => e.stopPropagation());
restartBtn.addEventListener('mousedown', (e) => e.stopPropagation());
restartBtn.addEventListener('touchstart', (e) => e.stopPropagation());

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

// 초기 화면 그리기
draw();
scoreDisplay.style.display = 'none';
timeDisplay.style.display = 'none';
