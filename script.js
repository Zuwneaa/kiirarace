const canvas = document.getElementById('gameCanvas'), ctx = canvas.getContext('2d'), W = canvas.width = 800, H = canvas.height = 600;
let audioCtx = null, isMusicOn = true, bgGainNode = null, goText = "MULAI!";

// MUAT GAMBAR MOBIL (Pastikan file car.png ada di folder yang sama)
const carImage = new Image();
carImage.src = 'car.png';

function initAudio(){ if(!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)(); if(audioCtx.state==='suspended') audioCtx.resume(); }
function playTone(f,d=0.15,t='sine',v=0.3){ try{initAudio(); const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.type=t; o.frequency.value=f; g.gain.setValueAtTime(v,audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+d); o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime+d);}catch(e){} }
function soundPlay(){playTone(600,0.1,'sine',0.4);} function soundSettings(){playTone(400,0.1,'triangle',0.3);}
function soundMusic(){playTone(900,0.15,'square',0.2);} function soundBack(){playTone(300,0.1,'sawtooth',0.2);}
function soundRetry(){playTone(700,0.1,'sine',0.4);} function soundNext(){playTone(1000,0.15,'sine',0.5);}
function soundStar(){playTone(1200,0.1,'square',0.3);} function soundCrash(){playTone(200,0.4,'sawtooth',0.5);}
function soundMenu(){playTone(500,0.15,'triangle',0.4);}
function startMusic(){ if(!isMusicOn) return; try{ initAudio(); if(bgGainNode) return; bgGainNode=audioCtx.createGain(); bgGainNode.gain.value=0.15; bgGainNode.connect(audioCtx.destination); function scheduleBeat(t){ const f=[200,250,300,250]; for(let i=0;i<4;i++){ const o=audioCtx.createOscillator(); o.type='sawtooth'; o.frequency.value=f[i]; const g=audioCtx.createGain(); g.gain.setValueAtTime(0.1,t+i*0.25); g.gain.exponentialRampToValueAtTime(0.001,t+i*0.25+0.2); o.connect(g); g.connect(bgGainNode); o.start(t+i*0.25); o.stop(t+i*0.25+0.2); if(i%2===0){ const o2=audioCtx.createOscillator(); o2.type='square'; o2.frequency.value=f[i]*2.5; const g2=audioCtx.createGain(); g2.gain.setValueAtTime(0.05,t+i*0.25); g2.gain.exponentialRampToValueAtTime(0.001,t+i*0.25+0.15); o2.connect(g2); g2.connect(bgGainNode); o2.start(t+i*0.25); o2.stop(t+i*0.25+0.15); } } setTimeout(()=>{ if(isMusicOn) scheduleBeat(audioCtx.currentTime);},1000);} scheduleBeat(audioCtx.currentTime);}catch(e){} }
function stopMusic(){ if(bgGainNode){ bgGainNode.disconnect(); bgGainNode=null; } }

let gameState='MENU', starsCollected=0, timeLeft=180, levelIndex=0, countdownValue=3;
let car={x:100,y:0,w:80,h:40,speed:0,maxSpeed:300,acceleration:150,brakeForce:250,friction:0.98,angle:0,angularVel:0};
let terrainPoints=[], stars=[], isBoosting=false, isGas=false, isBrake=false, cameraX=0, gameTimer=0, totalDistance=0;
let challengeStars=[0,0,0,0,0];

function generateLevel(idx){ 
    levelIndex=idx; terrainPoints=[]; stars=[]; totalDistance=8000+(idx*2000); 
    let y_base=H-150, step=10;
    
    // Buat medan jalan 100% mulus dan landai (naik turun ringan)
    for(let x=0; x<=totalDistance; x+=step){ 
        let y = y_base;
        let freq=0.0035-(idx*0.0003), amp=25+(idx*5), phase=idx*100*x/100; 
        y += Math.sin(x*freq+phase)*amp; 
        y += Math.sin(x*freq*1.5+phase)*10; 
        y += Math.cos(x*freq*0.3)*5; 
        if(x<300||x>totalDistance-300) y = y_base; 
        terrainPoints.push({x, y}); 
    } 

    // Tempatkan 50 Bintang (Bintang ke-50 di dekat garis finish)
    for(let i=0;i<50;i++){ 
        let randX;
        if(i === 49) {
            // Bintang terakhir di dekat garis finish (100px sebelum finish)
            randX = totalDistance - 120 - Math.random() * 50;
        } else {
            randX = 300 + Math.random() * (totalDistance - 600); 
        }
        let foundY=getTerrainY(randX); 
        let yPos = foundY - 10; // Bintang sangat dekat dengan tanah
        stars.push({x:randX,y:yPos,w:15,h:15,collected:false}); 
    }
}

function getTerrainY(x){ 
    for(let i=0;i<terrainPoints.length-1;i++){ 
        if(x>=terrainPoints[i].x&&x<=terrainPoints[i+1].x){ 
            let t=(x-terrainPoints[i].x)/(terrainPoints[i+1].x-terrainPoints[i].x); 
            return terrainPoints[i].y+(terrainPoints[i+1].y-terrainPoints[i].y)*t;
        } 
    } 
    return H; 
}

function updateGame(dt){ 
    if(gameState!=='PLAYING') return; 
    timeLeft-=dt; 
    if(timeLeft<=0){ timeLeft=0; endGame(false,"WAKTU HABIS!"); return;} 
    if(isGas&&!isBrake) car.speed+=car.acceleration*dt; 
    else if(isBrake&&!isGas) car.speed-=car.brakeForce*dt; 
    else car.speed*=car.friction; 
    if(isBoosting&&car.speed>0){ car.speed+=car.acceleration*1.5*dt; if(car.speed>car.maxSpeed*1.4) car.speed=car.maxSpeed*1.4;} 
    if(car.speed>car.maxSpeed) car.speed=car.maxSpeed; 
    if(car.speed<-100) car.speed=-100; 
    car.x+=car.speed*dt; 
    let yFront=getTerrainY(car.x+20), yBack=getTerrainY(car.x-20); 
    let targetAngle=Math.atan2(yBack-yFront,40); 
    car.angle+=(targetAngle-car.angle)*0.1; 

    if(Math.abs(car.angle)>1.3){ soundCrash(); endGame(false,"MOBIL TERGULING!"); return;} 
    
    car.y = getTerrainY(car.x) - 20; // Ban mobil tepat di atas tanah
    let targetCam=car.x-W*0.3; cameraX+=(targetCam-cameraX)*0.1; 

    // ========================================================
    // 👇 BAGIAN PENGAMBILAN BINTANG (Diperbesar radiusnya)
    // ========================================================
    for(let i=0;i<stars.length;i++){ 
        let s = stars[i]; 
        if(!s.collected){ 
            let sx = s.x - cameraX; 
            let sy = s.y; 
            let cx = car.x - cameraX; 
            let cy = car.y - 20; 
            let dx2 = cx - sx; 
            let dy2 = cy - sy; 
            
            // Sebelumnya 900 (radius 30px). Sekarang diganti 1600 (radius 40px)
            // Ukuran mobil 80x40, radius 40px pas menyentuh ujung depan/belakang mobil.
            if(dx2*dx2 + dy2*dy2 < 1600){ 
                s.collected = true; 
                starsCollected++; 
                soundStar(); 
                document.getElementById('starCount').innerText = starsCollected; 
            }
        }
    } 
    // ========================================================

    // Garis finish
    if(car.x>totalDistance-50){ endGame(true,"SELESAI!"); return;} 
    let min=Math.floor(timeLeft/60), sec=Math.floor(timeLeft%60); 
    document.getElementById('timerDisplay').innerText=`${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`; 
    gameTimer+=dt; 

    let rpmPercent = Math.min(Math.abs(car.speed) / car.maxSpeed, 1);
    let rpmDeg = (rpmPercent * 180) - 90;
    document.getElementById('rpm-needle').style.transform = `translateX(-50%) rotate(${rpmDeg}deg)`;
    let boostDeg = (isBoosting ? 180 : 0) - 90;
    document.getElementById('boost-needle').style.transform = `translateX(-50%) rotate(${boostDeg}deg)`;
}

function drawGame(){ 
    ctx.clearRect(0,0,W,H); 
    let grad=ctx.createLinearGradient(0,0,0,H); grad.addColorStop(0,'#4facfe'); grad.addColorStop(1,'#00f2fe'); 
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H); 

    // Gambar Daratan Hijau
    ctx.beginPath(); 
    for(let i=0;i<terrainPoints.length;i++){ 
        let px=terrainPoints[i].x-cameraX, py=terrainPoints[i].y; 
        if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
    } 
    ctx.lineTo(W,H); ctx.lineTo(0,H); ctx.closePath(); 
    ctx.fillStyle='#4CAF50'; 
    ctx.fill(); 
    ctx.strokeStyle='#388E3C'; ctx.lineWidth=2; ctx.stroke(); 

    // Gambar Bintang
    for(let i=0;i<stars.length;i++){ let s=stars[i]; if(!s.collected){ let sx=s.x-cameraX, sy=s.y; ctx.font="25px Arial"; ctx.fillStyle="#f1c40f"; ctx.textAlign="center"; ctx.fillText("⭐",sx,sy);} } 

    // ===== GAMBAR GARIS FINISH =====
    let finishX = totalDistance - 40 - cameraX;
    if (finishX > -50 && finishX < W + 50) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(finishX, car.y - 180, 10, 180);
        for(let i=0; i<9; i++){
            ctx.fillStyle = (i % 2 === 0) ? '#222' : '#fff';
            ctx.fillRect(finishX, car.y - 180 + (i*20), 10, 20);
        }
        ctx.font = "30px Arial";
        ctx.fillStyle = "#fff";
        ctx.textAlign = "center";
        ctx.shadowColor = "black";
        ctx.shadowBlur = 8;
        ctx.fillText("🏁 FINISH", finishX + 40, car.y - 80);
        ctx.shadowBlur = 0;
    }

    // ===== GAMBAR MOBIL DENGAN FOTO =====
    let cx=car.x-cameraX, cy=car.y-10; 
    ctx.save(); 
    ctx.translate(cx, cy); 
    ctx.rotate(car.angle); 
    
    if(carImage.complete && carImage.naturalWidth > 0) {
        ctx.drawImage(carImage, -40, -20, 80, 40); 
    } else {
        // Fallback jika gambar tidak ditemukan
        ctx.fillStyle='#f1c40f'; 
        ctx.fillRect(-40,-20,80,40); 
        ctx.fillStyle='#e74c3c'; 
        ctx.fillRect(-45,-12,10,24); ctx.fillRect(35,-12,10,24); 
        ctx.fillRect(-30,-10,60,8); 
        ctx.fillStyle='#2c3e50'; 
        ctx.fillRect(-20,-18,15,15); ctx.fillRect(5,-18,20,15); 
    }
    if(isGas&&car.speed>50){ 
        ctx.shadowColor='orange'; ctx.shadowBlur=20; 
        ctx.fillStyle='#e67e22'; 
        ctx.beginPath(); ctx.moveTo(-65,0); ctx.lineTo(-80,-5); ctx.lineTo(-80,5); ctx.closePath(); 
        ctx.fill(); ctx.shadowBlur=0;
    } 
    ctx.fillStyle='#2c3e50'; ctx.beginPath(); ctx.arc(-20,20,15,0,2*Math.PI); ctx.fill(); 
    ctx.fillStyle='#e74c3c'; ctx.beginPath(); ctx.arc(-20,20,8,0,2*Math.PI); ctx.fill(); 
    ctx.fillStyle='#2c3e50'; ctx.beginPath(); ctx.arc(20,20,15,0,2*Math.PI); ctx.fill(); 
    ctx.fillStyle='#e74c3c'; ctx.beginPath(); ctx.arc(20,20,8,0,2*Math.PI); ctx.fill(); 
    ctx.restore(); 

    if(gameState==='COUNTDOWN'){ ctx.fillStyle="rgba(0,0,0,0.6)"; ctx.fillRect(0,0,W,H); let secs=Math.ceil(countdownValue); let text=secs>0?secs.toString():goText; ctx.font="120px Arial"; ctx.fillStyle="#fff"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.shadowColor="black"; ctx.shadowBlur=10; ctx.fillText(text,W/2,H/2); ctx.shadowBlur=0;} 
}

function startGame(levelIdx){ initAudio(); stopMusic(); gameState='COUNTDOWN'; countdownValue=3; starsCollected=0; timeLeft=180; car.x=100; car.speed=0; car.angle=0; isGas=false; isBrake=false; isBoosting=false; gameTimer=0; 
    document.getElementById('main-menu').classList.remove('active'); document.getElementById('settings-menu').classList.remove('active'); document.getElementById('game-overlay').classList.remove('active'); 
    document.getElementById('pause-overlay').classList.remove('active');
    document.getElementById('hud').classList.add('active'); document.getElementById('controls').style.display = 'flex'; 
    generateLevel(levelIdx); 
    document.getElementById('starCount').innerText='0'; document.getElementById('timerDisplay').innerText='03:00'; 
}

function endGame(won, msg){ if(gameState==='GAMEOVER'||gameState==='COMPLETE') return; gameState=won?'COMPLETE':'GAMEOVER'; document.getElementById('hud').classList.remove('active'); document.getElementById('controls').style.display = 'none'; stopMusic(); 
    let totalStars=starsCollected, starRating=0; if(totalStars>=50) starRating=3; else if(totalStars>=30) starRating=2; else if(totalStars>=10) starRating=1; 
    if(starRating>challengeStars[levelIndex]) challengeStars[levelIndex]=starRating; updateMenuStars(); 
    document.getElementById('game-overlay').classList.add('active'); document.getElementById('final-star-count').innerText=totalStars; 
    let min=Math.floor(gameTimer/60), sec=Math.floor(gameTimer%60); document.getElementById('final-time').innerText=`${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`; 
    if(won){ 
        document.getElementById('result-title').innerText="🏆 SELESAI!"; 
        document.getElementById('result-status').innerText=`Berhasil mengumpulkan ${totalStars} bintang!`; 
        document.getElementById('result-status').style.color='#2ecc71'; 
        document.getElementById('retry-btn').style.display = 'none';
        document.getElementById('next-btn').style.display = 'block';
        document.getElementById('menu-btn').style.display = 'block';
        soundNext();
    } else { 
        document.getElementById('result-title').innerText="💥 GAGAL!"; 
        document.getElementById('result-status').innerText=msg; 
        document.getElementById('result-status').style.color='#e74c3c'; 
        document.getElementById('retry-btn').style.display = 'block';
        document.getElementById('next-btn').style.display = 'none';
        document.getElementById('menu-btn').style.display = 'block';
        soundCrash();
    } 
    let starHTML=''; for(let i=0;i<3;i++){ if(i<starRating) starHTML+='⭐'; else starHTML+='☆';} document.getElementById('result-stars-display').innerHTML=starHTML; 
}

function updateMenuStars(){ let btns=document.querySelectorAll('.challenge-btn'); btns.forEach((btn,idx)=>{ let stars=challengeStars[idx]||0, html=''; for(let i=0;i<3;i++){ if(i<stars) html+='⭐'; else html+='<span class="empty">☆</span>';} btn.querySelector('.stars').innerHTML=html;}); }

const brakeBtn = document.getElementById('btn-brake');
const gasBtn = document.getElementById('btn-gas');
const boostBtn = document.getElementById('btn-boost');

function addPedalListeners(el, onStart, onEnd){ 
    el.addEventListener('mousedown', (e)=>{ e.preventDefault(); el.classList.add('active'); onStart(); });
    el.addEventListener('mouseup', (e)=>{ e.preventDefault(); el.classList.remove('active'); onEnd(); });
    el.addEventListener('mouseleave', (e)=>{ el.classList.remove('active'); onEnd(); });
    el.addEventListener('touchstart', (e)=>{ e.preventDefault(); el.classList.add('active'); onStart(); }, {passive:false});
    el.addEventListener('touchend', (e)=>{ e.preventDefault(); el.classList.remove('active'); onEnd(); }, {passive:false});
    el.addEventListener('touchcancel', (e)=>{ e.preventDefault(); el.classList.remove('active'); onEnd(); }, {passive:false});
}
addPedalListeners(gasBtn, () => { if(gameState==='PLAYING') isGas = true; }, () => isGas = false);
addPedalListeners(brakeBtn, () => { if(gameState==='PLAYING') isBrake = true; }, () => isBrake = false);
addPedalListeners(boostBtn, () => { if(gameState==='PLAYING') isBoosting = true; }, () => isBoosting = false);

document.getElementById('pause-btn').addEventListener('click', () => {
    if(gameState === 'PLAYING'){
        gameState = 'PAUSED';
        document.getElementById('pause-overlay').classList.add('active');
        stopMusic();
    }
});
document.getElementById('resume-btn').addEventListener('click', () => {
    if(gameState === 'PAUSED'){
        gameState = 'PLAYING';
        document.getElementById('pause-overlay').classList.remove('active');
        if(isMusicOn) startMusic();
    }
});

document.getElementById('play-btn').addEventListener('click',()=>{ soundPlay(); startGame(0); });
document.getElementById('settings-btn').addEventListener('click',()=>{ soundSettings(); document.getElementById('main-menu').classList.remove('active'); document.getElementById('settings-menu').classList.add('active'); });
document.getElementById('back-btn').addEventListener('click',()=>{ soundBack(); document.getElementById('settings-menu').classList.remove('active'); document.getElementById('main-menu').classList.add('active'); });
document.getElementById('music-btn').addEventListener('click',()=>{ soundMusic(); isMusicOn=!isMusicOn; document.getElementById('music-btn').innerText=isMusicOn?'🎵 MUSIK: ON':'🎵 MUSIK: OFF'; if(!isMusicOn) stopMusic(); else if(gameState==='MENU') startMusic();});
document.querySelectorAll('.challenge-btn').forEach(btn=>{ btn.addEventListener('click',()=>{ soundPlay(); startGame(parseInt(btn.dataset.level)); });});
document.getElementById('retry-btn').addEventListener('click',()=>{ soundRetry(); startGame(levelIndex); });
document.getElementById('next-btn').addEventListener('click',()=>{ soundNext(); document.getElementById('game-overlay').classList.remove('active'); document.getElementById('main-menu').classList.add('active'); });
document.getElementById('menu-btn').addEventListener('click',()=>{ soundMenu(); document.getElementById('game-overlay').classList.remove('active'); document.getElementById('main-menu').classList.add('active'); });

updateMenuStars(); startMusic();
let lastTime=0; 
function gameLoop(t){ 
    let dt=(t-lastTime)/1000; if(dt>0.05) dt=0.05; lastTime=t; 
    if(gameState==='COUNTDOWN'){ countdownValue-=dt; if(countdownValue<=0){ gameState='PLAYING'; if(isMusicOn) startMusic();}} 
    if(gameState==='PLAYING') updateGame(dt); 
    drawGame(); 
    requestAnimationFrame(gameLoop);
} 
requestAnimationFrame(gameLoop);