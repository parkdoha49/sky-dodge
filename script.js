(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const ARENA = { x: 250, y: 125, w: 400, h: 330 };
  const AR = ARENA.x + ARENA.w;
  const AB = ARENA.y + ARENA.h;
  const ACX = ARENA.x + ARENA.w / 2;
  const ACY = ARENA.y + ARENA.h / 2;
  const STORAGE_KEY = "skyDodgeNeonBest";
  const MAX_SPECIAL = 100;
  const SPECIAL_REGEN_PER_SECOND = 10;
  const PLAYER_ATTACKS = {
    normal: { cost: 2.5, damage: 2.4, cooldown: .24 },
    special: { cost: 18, damage: 7.5, cooldown: .48 },
    charge: { cost: 38, chargeTime: 1.25, damage: 18, cooldown: .85 }
  };

  const BOSSES = [
    { name: "NOVA BURST", maxHp: 110, defense: .08, color: "#66eaff", accent: "#ff72cf", pattern: "nova", reward: 2500 },
    { name: "ORBITAL STORM", maxHp: 150, defense: .12, color: "#9c82ff", accent: "#69dfff", pattern: "orbital", reward: 3500 },
    { name: "VOID REAPER", maxHp: 190, defense: .15, color: "#d95cff", accent: "#ff6f91", pattern: "void", reward: 4500 },
    { name: "SOLAR PHANTOM", maxHp: 230, defense: .18, color: "#ffb45f", accent: "#fff59b", pattern: "solar", reward: 5500 },
    { name: "ABYSS OVERLORD", maxHp: 300, defense: .22, color: "#ff5ca8", accent: "#61e8ff", pattern: "abyss", reward: 10000 }
  ];
  const BOSS_ATTACKS = {
    nova: [
      { name: "nova_rush", phase: 1 }, { name: "nova_scatter", phase: 1 },
      { name: "nova_focus", phase: 1 }, { name: "nova_crossline", phase: 2 },
      { name: "nova_overdrive", phase: 4 }
    ],
    orbital: [
      { name: "orbital_satellites", phase: 1 }, { name: "orbital_ring", phase: 1 },
      { name: "orbital_reversal", phase: 1 }, { name: "orbital_cage", phase: 2 },
      { name: "orbital_mirror", phase: 4 }
    ],
    void: [
      { name: "void_hunt", phase: 1 }, { name: "void_prediction", phase: 1 },
      { name: "void_pathlock", phase: 1 }, { name: "void_fakeout", phase: 2 },
      { name: "void_clones", phase: 4 }
    ],
    solar: [
      { name: "solar_sweep", phase: 1 }, { name: "solar_zones", phase: 1 },
      { name: "solar_grid", phase: 2 }, { name: "solar_residue", phase: 2 },
      { name: "solar_flare", phase: 4 }
    ],
    abyss: [
      { name: "abyss_blackhole", phase: 1 }, { name: "abyss_timefracture", phase: 1 },
      { name: "abyss_walls", phase: 2 }, { name: "abyss_mirror", phase: 2 },
      { name: "abyss_dimension", phase: 3 }, { name: "abyss_finalstorm", phase: 4 }
    ]
  };

  const ui = {
    frame: document.getElementById("game-frame"),
    hud: document.getElementById("hud"), time: document.getElementById("time-value"),
    score: document.getElementById("score-value"), stage: document.getElementById("stage-value"),
    mute: document.getElementById("mute-button"), start: document.getElementById("start-screen"),
    pause: document.getElementById("pause-screen"), over: document.getElementById("gameover-screen"),
    startBest: document.getElementById("start-best"), startTime: document.getElementById("start-time"),
    finalTime: document.getElementById("final-time"), finalScore: document.getElementById("final-score"),
    caption: document.getElementById("gameover-caption"), newRecord: document.getElementById("new-record"),
    battleHud: document.getElementById("battle-hud"), hpFill: document.getElementById("hp-fill"),
    hpValue: document.getElementById("hp-value"), shieldFill: document.getElementById("shield-fill"),
    shieldValue: document.getElementById("shield-value"), specialFill: document.getElementById("special-fill"),
    specialLabel: document.getElementById("special-label"),
    bossHud: document.getElementById("boss-hud"), bossName: document.getElementById("boss-name"),
    bossPhase: document.getElementById("boss-phase"), bossFill: document.getElementById("boss-fill"),
    bossWarning: document.getElementById("boss-warning"), bossWarningName: document.getElementById("boss-warning-name"),
    endEyebrow: document.getElementById("end-eyebrow"), endTitle: document.getElementById("end-title")
  };

  let state = "title";
  let lastTime = 0;
  let elapsed = 0;
  let score = 0;
  let bonusScore = 0;
  let stage = 1;
  let best = loadBest();
  let previousRecord = best.score;
  let keys = new Set();
  let attackKeys = new Set();
  let pendingAttackKeys = new Set();
  let player = {};
  let bullets = [];
  let particles = [];
  let stars = [];
  let nebula = [];
  let boss = null;
  let nextBoss = 0;
  let bossWarningTimer = 0;
  let victoryTimer = 0;
  let currentPattern = null;
  let patternCooldown = 2.2;
  let patternCursor = 0;
  let deathTimer = 0;
  let screenFlash = 0;
  let shake = 0;
  let toast = null;
  let muted = false;
  let audioContext = null;

  function loadBest() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return { score: Number(saved.score) || 0, time: Number(saved.time) || 0 };
    } catch (_) {
      return { score: 0, time: 0 };
    }
  }

  function saveBest() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(best)); } catch (_) {}
  }

  function formatTime(seconds) {
    return `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
  }

  function updateBestDisplay() {
    ui.startBest.textContent = best.score.toString().padStart(5, "0");
    ui.startTime.textContent = formatTime(best.time);
  }

  function initStars() {
    stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() < .8 ? 1 : 2,
      a: .2 + Math.random() * .7,
      speed: 3 + Math.random() * 12,
      phase: Math.random() * Math.PI * 2
    }));
    nebula = Array.from({ length: 5 }, (_, i) => ({
      x: (i * 215 + Math.random() * 130) % W,
      y: 80 + Math.random() * 430,
      r: 150 + Math.random() * 180,
      hue: i % 2 ? 195 : 268
    }));
  }

  function resetGame() {
    keys.clear();
    attackKeys.clear();
    pendingAttackKeys.clear();
    elapsed = 0; score = 0; bonusScore = 0; stage = 1;
    bullets = []; particles = []; currentPattern = null;
    patternCooldown = 2.2; patternCursor = 0;
    nextBoss = 0; boss = null; bossWarningTimer = 0; victoryTimer = 0;
    deathTimer = 0; screenFlash = 0; shake = 0; toast = null;
    player = {
      x: ACX - 11, y: ACY - 11, w: 22, h: 22,
      hp: 5, maxHp: 5, shield: 3, maxShield: 3,
      invulnerability: 0, hitFlash: 0, dashCooldown: 0, dashTimer: 0,
      special: MAX_SPECIAL, maxSpecial: MAX_SPECIAL, specialReady: true,
      attacking: false, attackType: null, attackHitCooldown: 0,
      attackEffectTimer: 0, charging: false, chargeTime: 0, chargeLocked: false, vx: 0, vy: 0
    };
    initStars();
    ui.time.textContent = "00:00";
    ui.score.textContent = "00000";
    ui.stage.textContent = "01";
    ui.bossHud.hidden = true;
    ui.bossWarning.hidden = true;
    updateHealthDisplay();
    updateSpecialDisplay();
  }

  function startGame() {
    resetGame();
    state = "running";
    ui.start.hidden = true;
    ui.pause.hidden = true;
    ui.over.hidden = true;
    ui.hud.hidden = false;
    ui.battleHud.hidden = false;
    lastTime = performance.now();
    ensureAudio();
  }

  function pauseGame() {
    if (state !== "running") return;
    state = "paused";
    keys.clear();
    attackKeys.clear();
    pendingAttackKeys.clear();
    ui.pause.hidden = false;
  }

  function resumeGame() {
    if (state !== "paused") return;
    state = "running";
    keys.clear();
    attackKeys.clear();
    ui.pause.hidden = true;
    lastTime = performance.now();
    pendingAttackKeys.clear();
  }

  function endGame(clear = false) {
    if (state !== "running" && state !== "dying") return;
    if (!clear) {
      state = "dying";
      deathTimer = .55;
      burst(player.x + player.w / 2, player.y + player.h / 2, "#ff82b6", 32);
      shake = 14;
      keys.clear();
      attackKeys.clear();
      pendingAttackKeys.clear();
      return;
    }
    finishGame(true);
  }

  function finishGame(clear) {
    state = "gameover";
    ui.hud.hidden = true;
    ui.battleHud.hidden = true;
    ui.bossHud.hidden = true;
    ui.over.hidden = false;
    ui.finalTime.textContent = formatTime(elapsed);
    ui.finalScore.textContent = score.toString().padStart(5, "0");
    ui.endEyebrow.textContent = clear ? "MISSION COMPLETE" : "BATTLE ENDED";
    ui.endTitle.innerHTML = clear ? "네온 <b>선언 완료</b>" : "다시 <b>도전할 시간</b>";
    ui.caption.textContent = clear ? "모든 보스 네트워크를 격파했습니다." : "탄막의 흐름을 읽고 다시 도전해 보세요.";
    const isRecord = score > previousRecord;
    if (isRecord) {
      best = { score, time: elapsed };
      previousRecord = score;
      saveBest();
      updateBestDisplay();
    }
    ui.newRecord.hidden = !isRecord;
  }

  function updateHealthDisplay() {
    ui.hpFill.style.width = `${player.hp / player.maxHp * 100}%`;
    ui.hpValue.textContent = `${player.hp} / ${player.maxHp}`;
    ui.shieldFill.style.width = `${player.shield / player.maxShield * 100}%`;
    ui.shieldValue.textContent = `${player.shield} / ${player.maxShield}`;
  }

  function updateSpecialDisplay() {
    const ratio = Math.max(0, Math.min(100, player.special));
    ui.specialFill.style.width = `${ratio}%`;
    const special = ui.specialFill.parentElement.parentElement;
    special.classList.toggle("is-low", ratio > 0 && ratio <= 20);
    special.classList.toggle("is-empty", ratio <= 0);
    ui.specialLabel.textContent = player.charging ? "CHARGING" : ratio <= 0 ? "EMPTY" : ratio <= 20 ? "LOW" : "SPECIAL";
    special.classList.toggle("is-charging", player.charging);
  }

  function bossPhaseForRatio(ratio) {
    return ratio > .75 ? 1 : ratio > .5 ? 2 : ratio > .25 ? 3 : 4;
  }

  function updateBossDisplay() {
    if (!boss) return;
    ui.bossFill.style.width = `${Math.max(0, boss.hp / boss.maxHp) * 100}%`;
    ui.bossPhase.textContent = `PHASE ${bossPhaseForRatio(boss.hp / boss.maxHp)}`;
  }

  function damagePlayer(amount = 1) {
    if (state !== "running" || player.invulnerability > 0) return false;
    if (player.shield > 0) {
      player.shield = Math.max(0, player.shield - amount);
    } else {
      player.hp = Math.max(0, player.hp - amount);
    }
    player.invulnerability = 1.05;
    player.hitFlash = .32;
    screenFlash = .28;
    shake = 8;
    ui.frame.classList.remove("hit");
    void ui.frame.offsetWidth;
    ui.frame.classList.add("hit");
    burst(player.x + player.w / 2, player.y + player.h / 2, "#ff547b", 12);
    beep(110, .08, "sawtooth", .025);
    updateHealthDisplay();
    if (player.hp === 0 && player.shield === 0) endGame(false);
    return true;
  }

  function burst(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 180;
      particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: .4 + Math.random() * .55, maxLife: .95, r: 2 + Math.random() * 4, color
      });
    }
  }

  function createBullet(x, y, angle, speed, color = "#ff72cf", size = 5, homing = false) {
    const level = difficultyLevel();
    speed *= 1 + level * .025;
    const bullet = { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, speed, color, r: size, homing, homingTime: homing ? 1.65 : 0, mirror: false, bounces: 0, orbit: null, trail: [] };
    bullets.push(bullet);
    return bullet;
  }

  function difficultyLevel() {
    if (elapsed < 20) return 0;
    if (elapsed < 45) return 1;
    if (elapsed < 75) return 2;
    if (elapsed < 105) return 3;
    if (elapsed < 135) return 4;
    return 5;
  }

  function playerHitCircle(b) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    return Math.hypot(b.x - px, b.y - py) < b.r + 8;
  }

  function damageBossFromPlayerAttack(type) {
    if (!boss || boss.hp <= 0) return false;
    const attack = PLAYER_ATTACKS[type];
    if (!attack) return false;
    const phaseMultiplier = boss.phase === 1 ? .9 : boss.phase === 2 ? 1 : 1.1;
    const counterMultiplier = boss.vulnerableTimer > 0 ? 1.2 : 1;
    const damage = attack.damage * (1 - boss.defense) * phaseMultiplier * counterMultiplier;
    boss.hp = Math.max(0, boss.hp - damage);
    boss.hitTimer = .2;
    updateBossDisplay();
    burst(boss.x + (Math.random() - .5) * 32, boss.y + (Math.random() - .5) * 32, boss.color, type === "charge" ? 14 : 7);
    screenFlash = Math.max(screenFlash, type === "charge" ? .16 : .08);
    shake = Math.max(shake, type === "charge" ? 5 : 2);
    beep(type === "charge" ? 520 : type === "special" ? 680 : 820, .07, "triangle", .025);
    return true;
  }

  function warnPattern(lines) {
    return { timer: 1.1, entries: lines };
  }

  function beginPattern(name) {
    currentPattern = { name, timer: 0, angle: Math.random() * Math.PI * 2, volley: 0, duration: boss ? 7.5 : 5.5, activeTime: 0, warning: null, waves: [] };
  }

  function beginBossPattern(name) {
    beginPattern(name);
    currentPattern.duration = 5.1;
    currentPattern.timer = .35;
    currentPattern.isBossPattern = true;
    boss.lastAttack = name;
    const cues = {
      nova: { frequency: 210, type: "sawtooth", second: 1.5 },
      orbital: { frequency: 330, type: "sine", second: .72 },
      void: { frequency: 145, type: "triangle", second: .55 },
      solar: { frequency: 410, type: "square", second: 1.25 },
      abyss: { frequency: 92, type: "sawtooth", second: .48 }
    };
    const cue = cues[boss.pattern];
    beep(cue.frequency, .12, cue.type, .018);
    beep(cue.frequency * cue.second, .08, cue.type, .012);
  }

  function chooseBossAttack() {
    const options = BOSS_ATTACKS[boss.pattern].filter(attack =>
      attack.phase <= boss.phase && attack.name !== boss.lastAttack
    );
    if (!options.length) return BOSS_ATTACKS[boss.pattern].find(attack => attack.phase <= boss.phase).name;

    const playerNearBoss = Math.hypot(
      player.x + player.w / 2 - boss.x,
      player.y + player.h / 2 - boss.y
    ) < 135;
    const playerMovingFast = Math.hypot(player.vx, player.vy) > 90;
    const playerNearEdge = player.x < ARENA.x + 82 || player.x + player.w > AR - 82 ||
      player.y < ARENA.y + 72 || player.y + player.h > AB - 72;
    let preferred = null;
    if (boss.phase === 4) {
      preferred = {
        nova: "nova_overdrive",
        orbital: "orbital_mirror",
        void: "void_clones",
        solar: "solar_flare",
        abyss: "abyss_finalstorm"
      }[boss.pattern];
    } else if (boss.pattern === "void" && playerMovingFast) {
      preferred = "void_prediction";
    } else if (boss.pattern === "orbital" && playerNearBoss) {
      preferred = "orbital_cage";
    } else if (boss.pattern === "orbital" && playerNearEdge) {
      preferred = "orbital_reversal";
    } else if (boss.pattern === "solar" && player.y > ACY && boss.phase >= 2) {
      preferred = "solar_grid";
    } else if (boss.pattern === "abyss" && boss.phase >= 2 && playerNearEdge) {
      preferred = "abyss_walls";
    } else if (boss.pattern === "nova" && playerMovingFast && boss.phase >= 2) {
      preferred = "nova_crossline";
    }
    const selected = options.find(attack => attack.name === preferred);
    if (selected) {
      boss.attackCount++;
      return selected.name;
    }

    const index = boss.attackCursor % options.length;
    boss.attackCursor++;
    boss.attackCount++;
    return options[index].name;
  }

  function emitWarning(pattern, dt) {
    if (!pattern.warning) return false;
    pattern.warning.timer -= dt;
    if (pattern.warning.timer > 0) return true;
    for (const line of pattern.warning.entries) {
      const bullet = createBullet(line.x, line.y, line.angle, line.speed, line.color, line.r, line.homing);
      if (bullet && line.mirror) bullet.mirror = true;
    }
    if (typeof pattern.warning.onFire === "function") pattern.warning.onFire();
    pattern.warning = null;
    return false;
  }

  function updateNormalPattern(pattern, dt) {
    pattern.timer -= dt;
    if (pattern.warning) {
      emitWarning(pattern, dt);
      return;
    }
    if (pattern.timer > 0) return;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const level = difficultyLevel();

    if (pattern.name === "circular") {
      const count = 10 + level * 2;
      for (let i = 0; i < count; i++) createBullet(ACX, ACY - 130, pattern.angle + i * Math.PI * 2 / count, 105 + level * 8, "#9d8cff", 4);
      pattern.angle += .28;
      pattern.timer = 1.35;
    } else if (pattern.name === "spiral") {
      for (let i = 0; i < 2; i++) createBullet(ACX, ACY - 100, pattern.angle + i * Math.PI, 125 + level * 6, i ? "#73ddff" : "#ff75ce", 4);
      pattern.angle += .55;
      pattern.timer = .24;
    } else if (pattern.name === "homing") {
      const angle = Math.atan2(py - (ARENA.y + 55), px - ACX);
      pattern.warning = warnPattern([{ x: ACX, y: ARENA.y + 55, angle, speed: 118, color: "#ffc16b", r: 7, homing: true }]);
      pattern.timer = 1.5;
    } else if (pattern.name === "meteor") {
      const entries = [];
      for (let i = 0; i < 7; i++) {
        if (i === pattern.volley % 5) continue;
        entries.push({ x: ARENA.x + 35 + i * 55, y: ARENA.y - 12, angle: Math.PI / 2, speed: 150 + level * 10, color: "#ff9f68", r: 6 });
      }
      pattern.warning = warnPattern(entries);
      pattern.volley++;
      pattern.timer = 1.3;
    } else if (pattern.name === "doubleCross") {
      const entries = [];
      for (let i = 0; i < 2; i++) {
        const y = i ? ARENA.y + 220 : ARENA.y + 100;
        entries.push({ x: i ? AR + 8 : ARENA.x - 8, y, angle: i ? Math.PI : 0, speed: 145 + level * 8, color: i ? "#77defa" : "#ff77ca", r: 5 });
      }
      pattern.warning = warnPattern(entries);
      pattern.timer = 1.7;
    } else if (pattern.name === "laserSweep") {
      const y = ARENA.y + 55 + (pattern.volley % 4) * 70;
      pattern.warning = { timer: 1.25, entries: [], laser: { y, active: .65 } };
      pattern.waves.push({ y, life: 1.25, active: false });
      pattern.volley++;
      pattern.timer = 2.3;
    }
  }

  function bossAimAngle(x = boss.x, y = boss.y, lead = .25) {
    const tx = player.x + player.w / 2 + player.vx * lead;
    const ty = player.y + player.h / 2 + player.vy * lead;
    return Math.atan2(ty - y, tx - x);
  }

  function warnBossLines(pattern, entries, delay = .62, rings = []) {
    pattern.warning = { timer: delay, entries, rings };
  }

  function bossBullet(angle, speed, color = boss.color, size = 5, homing = false, mirror = false) {
    const bullet = createBullet(boss.x, boss.y, angle, speed, color, size, homing);
    bullet.mirror = mirror;
    return bullet;
  }

  function fireBossRing(count, speed, offset = 0, color = boss.color, size = 4) {
    for (let i = 0; i < count; i++) bossBullet(offset + i * Math.PI * 2 / count, speed, i % 2 ? boss.accent : color, size);
  }

  function addOrbitingBullets(cx, cy, count, radius, angularSpeed, life, launch = "tangent") {
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const bullet = createBullet(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, angle, 0, i % 2 ? boss.accent : boss.color, 5);
      bullet.orbit = { cx, cy, radius, angle, angularSpeed: i % 2 ? -angularSpeed : angularSpeed, life, launch };
    }
  }

  function addDelayedExplosion(x, y, delay, radius, color = boss.accent, radialCount = 0) {
    boss.delayed.push({ x, y, timer: delay, radius, color, radialCount, life: 0, fired: false });
  }

  function updateNovaAttack(pattern) {
    const angle = bossAimAngle();
    const speed = 190 + boss.phase * 15;
    switch (pattern.name) {
      case "nova_rush":
        warnBossLines(pattern, [{ x: boss.x, y: boss.y, angle, speed, r: 5 }], .35);
        pattern.timer = .48;
        break;
      case "nova_scatter": {
        const spread = .66;
        const entries = [];
        for (let i = 0; i < 7; i++) entries.push({
          x: boss.x, y: boss.y, angle: angle + (i / 6 - .5) * spread,
          speed: 152 + boss.phase * 8, color: i % 2 ? boss.accent : boss.color, r: 4.5
        });
        warnBossLines(pattern, entries, .72);
        pattern.timer = 1.05;
        break;
      }
      case "nova_focus": {
        const entries = [-.07, 0, .07].map(offset => ({
          x: boss.x, y: boss.y, angle: angle + offset, speed: 220 + boss.phase * 10,
          color: boss.accent, r: 5
        }));
        warnBossLines(pattern, entries, .48);
        pattern.timer = 1.12;
        break;
      }
      case "nova_crossline": {
        const y1 = ARENA.y + 72 + (pattern.volley % 2) * 150;
        const y2 = ARENA.y + 222 - (pattern.volley % 2) * 150;
        const entries = [
          { x: ARENA.x - 8, y: y1, angle: 0, speed: speed + 15, color: boss.color, r: 5 },
          { x: AR + 8, y: y2, angle: Math.PI, speed: speed + 15, color: boss.accent, r: 5 }
        ];
        warnBossLines(pattern, entries, .58);
        pattern.volley++;
        pattern.timer = .86;
        break;
      }
      case "nova_overdrive": {
        if (pattern.volley % 4 === 3) {
          fireBossRing(12, 118, pattern.angle, boss.accent, 4);
          pattern.angle += .21;
        } else {
          warnBossLines(pattern, [{
            x: boss.x, y: boss.y, angle: angle + (pattern.volley % 2 ? .11 : -.11),
            speed: 235, color: pattern.volley % 2 ? boss.color : boss.accent, r: 5
          }], .28);
        }
        pattern.volley++;
        pattern.timer = .38;
        break;
      }
    }
  }

  function updateOrbitalAttack(pattern) {
    const angle = bossAimAngle();
    switch (pattern.name) {
      case "orbital_satellites":
        warnBossLines(pattern, [], .5, [{ x: boss.x, y: boss.y, r: 66 }]);
        pattern.warning.onFire = () => addOrbitingBullets(boss.x, boss.y, 8, 66, 2.3, 1.45);
        pattern.timer = 1.65;
        break;
      case "orbital_ring":
        warnBossLines(pattern, Array.from({ length: 8 }, (_, i) => ({
          x: boss.x, y: boss.y, angle: pattern.angle + i * Math.PI / 4,
          speed: 135, color: boss.accent, r: 4
        })), .55);
        pattern.warning.onFire = () => fireBossRing(20, 104, pattern.angle, boss.color, 4);
        pattern.angle += .19;
        pattern.timer = 1.2;
        break;
      case "orbital_reversal": {
        const direction = pattern.volley % 8 < 4 ? 1 : -1;
        const entryAngle = pattern.angle;
        warnBossLines(pattern, [{ x: boss.x, y: boss.y, angle: entryAngle, speed: 168, color: boss.accent, r: 5 }], .32);
        pattern.angle += direction * .32;
        pattern.volley++;
        pattern.timer = .42;
        break;
      }
      case "orbital_cage": {
        const cx = player.x + player.w / 2;
        const cy = player.y + player.h / 2;
        warnBossLines(pattern, [], .68, [{ x: cx, y: cy, r: 52 }]);
        pattern.warning.onFire = () => addOrbitingBullets(cx, cy, 6, 52, 2.7, 1.2, "radial");
        pattern.timer = 1.55;
        break;
      }
      case "orbital_mirror": {
        const entries = [-.42, -.21, 0, .21, .42].map(offset => ({
          x: boss.x, y: boss.y, angle: angle + offset, speed: 165, color: boss.accent, r: 5, mirror: true
        }));
        warnBossLines(pattern, entries, .7);
        pattern.timer = 1.4;
        break;
      }
    }
  }

  function updateVoidAttack(pattern) {
    const angle = bossAimAngle();
    switch (pattern.name) {
      case "void_hunt": {
        const entries = [-.16, 0, .16].map(offset => ({
          x: boss.x, y: boss.y, angle: angle + offset, speed: 138 + boss.phase * 10,
          color: boss.accent, r: 6, homing: true
        }));
        warnBossLines(pattern, entries, .68);
        pattern.timer = 1.25;
        break;
      }
      case "void_prediction": {
        const predicted = bossAimAngle(boss.x, boss.y, .58);
        const entries = [-.09, 0, .09].map(offset => ({
          x: boss.x, y: boss.y, angle: predicted + offset, speed: 230, color: boss.color, r: 5
        }));
        warnBossLines(pattern, entries, .46);
        pattern.timer = 1.15;
        break;
      }
      case "void_pathlock": {
        const px = player.x + player.w / 2;
        const py = player.y + player.h / 2;
        addDelayedExplosion(px + player.vx * .45, py + player.vy * .45, .92, 39, boss.accent, 6);
        addDelayedExplosion(px - player.vy * .28, py + player.vx * .28, 1.35, 32, boss.color, 4);
        pattern.timer = 1.7;
        break;
      }
      case "void_fakeout": {
        const oldX = boss.x;
        const oldY = boss.y;
        warnBossLines(pattern, [], .72, [
          { x: oldX, y: oldY, r: 36 },
          { x: oldX < ACX ? AR - 64 : ARENA.x + 64, y: oldY, r: 36 }
        ]);
        pattern.warning.onFire = () => {
          const targetX = oldX < ACX ? AR - 64 : ARENA.x + 64;
          boss.clones.push({ x: oldX, y: oldY, life: 1.35, shootTimer: .35, volley: 0, style: "hunter" });
          boss.x = targetX;
          boss.y = ARENA.y + 72 + Math.random() * 165;
          boss.teleportTimer = 1.15;
          const shotAngle = bossAimAngle(oldX, oldY, .3);
          const bullet = createBullet(oldX, oldY, shotAngle, 175, boss.accent, 7, true);
          bullet.homing = true;
          burst(oldX, oldY, boss.color, 14);
        };
        pattern.timer = 1.75;
        break;
      }
      case "void_clones":
        warnBossLines(pattern, [], .75, [
          { x: boss.x - 92, y: boss.y + 24, r: 28 },
          { x: boss.x + 92, y: boss.y + 24, r: 28 }
        ]);
        pattern.warning.onFire = () => {
          boss.clones.push(
            { x: boss.x - 92, y: boss.y + 24, life: 3.2, shootTimer: .35, volley: 0, style: "fan" },
            { x: boss.x + 92, y: boss.y + 24, life: 3.2, shootTimer: .8, volley: 1, style: "ring" }
          );
        };
        pattern.timer = 2.7;
        break;
    }
  }

  function updateSolarAttack(pattern) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    switch (pattern.name) {
      case "solar_sweep": {
        const startY = py < ACY ? ARENA.y + 18 : AB - 18;
        const safePoints = [ARENA.x + 100, ACX, AR - 100];
        const gapX = safePoints[pattern.volley % safePoints.length];
        boss.lasers.push({
          axis: "h",
          position: startY,
          direction: py < ACY ? 1 : -1,
          speed: 150,
          warning: 1.35,
          active: 2.1,
          color: boss.color,
          residue: true,
          kind: "solar_sweep",
          residueLife: 1.05,
          residueWidth: 6,
          gapX,
          gapWidth: 96
        });
        pattern.volley++;
        pattern.timer = 1.35;
        break;
      }
      case "solar_zones":
        addDelayedExplosion(px + player.vx * .35, py + player.vy * .35, .9, 43, boss.accent, 8);
        addDelayedExplosion(px < ACX ? AR - 55 : ARENA.x + 55, py, 1.55, 37, boss.color, 6);
        pattern.timer = 2;
        break;
      case "solar_grid": {
        const safeColumn = Math.max(0, Math.min(3, Math.floor((px - ARENA.x) / (ARENA.w / 4))));
        const safeRow = Math.max(0, Math.min(3, Math.floor((py - ARENA.y) / (ARENA.h / 4))));
        boss.grids.push({
          xs: [ARENA.x + 80, ARENA.x + 160, ARENA.x + 240, ARENA.x + 320],
          ys: [ARENA.y + 66, ARENA.y + 132, ARENA.y + 198, ARENA.y + 264],
          safeX: safeColumn, safeY: safeRow, warning: 1.05, active: .82
        });
        pattern.timer = 1.7;
        break;
      }
      case "solar_residue": {
        const position = pattern.volley % 2 ? ARENA.y + 230 : ARENA.y + 90;
        boss.lasers.push({ axis: "h", position, direction: pattern.volley % 2 ? -1 : 1, speed: 145, warning: .72, active: 1.15, color: boss.accent, residue: true });
        pattern.volley++;
        pattern.timer = 1.25;
        break;
      }
      case "solar_flare": {
        const safeAngle = bossAimAngle() + Math.PI;
        const entries = [-.18, .18].map(offset => ({
          x: boss.x, y: boss.y, angle: safeAngle + offset, speed: 100, color: boss.accent, r: 5
        }));
        warnBossLines(pattern, entries, .8);
        pattern.warning.onFire = () => {
          const count = 24;
          const gap = .29;
          for (let i = 0; i < count; i++) {
            const shotAngle = pattern.angle + i * Math.PI * 2 / count;
            const delta = Math.atan2(Math.sin(shotAngle - safeAngle), Math.cos(shotAngle - safeAngle));
            if (Math.abs(delta) > gap) bossBullet(shotAngle, 122, i % 2 ? boss.color : boss.accent, 4.5);
          }
          pattern.angle += .13;
        };
        pattern.timer = 1.45;
        break;
      }
    }
  }

  function updateAbyssAttack(pattern) {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    switch (pattern.name) {
      case "abyss_blackhole": {
        const x = px < ACX ? AR - 86 : ARENA.x + 86;
        const y = py < ACY ? AB - 78 : ARENA.y + 78;
        boss.fields.push({ x, y, radius: 92, strength: 118, warning: .85, life: 2.8 });
        warnBossLines(pattern, [], .45, [{ x, y, r: 92 }]);
        pattern.warning.onFire = () => fireBossRing(8, 108, pattern.angle, boss.accent, 4);
        pattern.angle += .17;
        pattern.timer = 2.2;
        break;
      }
      case "abyss_timefracture": {
        const x = px < ACX ? ARENA.x + 115 : AR - 115;
        const y = py < ACY ? ARENA.y + 100 : AB - 100;
        boss.timeZones.push({ x, y, radius: 78, scale: .38, warning: .7, life: 2.7 });
        const entries = [-.12, 0, .12].map(offset => ({
          x: boss.x, y: boss.y, angle: bossAimAngle() + offset, speed: 192, color: boss.accent, r: 5
        }));
        warnBossLines(pattern, entries, .58, [{ x, y, r: 78 }]);
        pattern.timer = 2.05;
        break;
      }
      case "abyss_walls": {
        const firstGap = py < ACY ? AB - 65 : ARENA.y + 65;
        boss.walls.push(
          { axis: "v", position: ACX - 56, gap: firstGap, gapSize: 88, warning: .75, life: 2.1 },
          { axis: "v", position: ACX + 56, gap: firstGap < ACY ? AB - 65 : ARENA.y + 65, gapSize: 88, warning: 1.15, life: 2.1 }
        );
        pattern.timer = 2.3;
        break;
      }
      case "abyss_mirror": {
        const entries = [-.52, -.26, 0, .26, .52].map(offset => ({
          x: boss.x, y: boss.y, angle: bossAimAngle() + offset,
          speed: 155, color: boss.accent, r: 5, mirror: true
        }));
        warnBossLines(pattern, entries, .72);
        pattern.timer = 1.35;
        break;
      }
      case "abyss_dimension":
        boss.dimensionShift = { warning: .82, active: 2.35 };
        warnBossLines(pattern, [], .72, [{ x: ACX, y: ACY, r: 138 }]);
        pattern.warning.onFire = () => fireBossRing(12, 132, pattern.angle, boss.color, 4.5);
        pattern.angle += .23;
        pattern.timer = 2.8;
        break;
      case "abyss_finalstorm": {
        const safeColumn = pattern.volley % 2 ? 0 : 3;
        const safeRow = pattern.volley % 2 ? 3 : 0;
        boss.fields.push({ x: pattern.volley % 2 ? AR - 80 : ARENA.x + 80, y: ACY, radius: 74, strength: 85, warning: .8, life: 2.6 });
        boss.grids.push({
          xs: [ARENA.x + 80, ARENA.x + 160, ARENA.x + 240, ARENA.x + 320],
          ys: [ARENA.y + 66, ARENA.y + 132, ARENA.y + 198, ARENA.y + 264],
          safeX: safeColumn, safeY: safeRow, warning: 1, active: 2.4,
          rotating: true, cycleTimer: 1.2, cycleInterval: 1.2, transition: 0,
          previewTimer: .28, nextSafeX: (safeColumn + 1) % 4, nextSafeY: (safeRow + 3) % 4
        });
        const entries = [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map(a => ({
          x: a === 0 ? ARENA.x - 8 : a === Math.PI ? AR + 8 : ACX,
          y: a === Math.PI / 2 ? ARENA.y - 8 : a === Math.PI * 1.5 ? AB + 8 : boss.y,
          angle: a, speed: 180, color: boss.accent, r: 6
        }));
        warnBossLines(pattern, entries, .7);
        pattern.volley++;
        pattern.timer = 1.55;
        break;
      }
    }
  }

  function updateBossPattern(pattern, dt) {
    pattern.timer -= dt;
    if (pattern.warning) {
      emitWarning(pattern, dt);
      return;
    }
    if (pattern.timer > 0) return;
    if (pattern.name.startsWith("nova_")) updateNovaAttack(pattern);
    else if (pattern.name.startsWith("orbital_")) updateOrbitalAttack(pattern);
    else if (pattern.name.startsWith("void_")) updateVoidAttack(pattern);
    else if (pattern.name.startsWith("solar_")) updateSolarAttack(pattern);
    else if (pattern.name.startsWith("abyss_")) updateAbyssAttack(pattern);
  }

  function updatePattern(dt) {
    if (!currentPattern) return;
    currentPattern.activeTime += dt;
    if (boss) updateBossPattern(currentPattern, dt);
    else updateNormalPattern(currentPattern, dt);
    if (currentPattern.activeTime > currentPattern.duration) {
      const completed = currentPattern;
      currentPattern = null;
      if (boss && completed.isBossPattern) {
        boss.vulnerableTimer = 1.35;
        patternCooldown = boss.phase === 3 ? 1.05 : 1.45;
        toast = { text: "COUNTER WINDOW", timer: 1.2 };
      } else {
        patternCooldown = 2.2;
      }
    }
  }

  function updateAttackSystem(dt) {
    if (!boss && nextBoss >= BOSSES.length) return;
    if (boss) {
      if (currentPattern) return;
      patternCooldown -= dt;
      if (patternCooldown <= 0) beginBossPattern(chooseBossAttack());
      return;
    }
    patternCooldown -= dt;
    if (patternCooldown <= 0 && !currentPattern) {
      const normal = ["circular", "spiral", "homing", "meteor", "doubleCross", "laserSweep"];
      const name = normal[patternCursor % normal.length];
      patternCursor++;
      beginPattern(name);
      patternCooldown = 3.5 - Math.min(.8, difficultyLevel() * .12);
    }
  }

  function updateBosses(dt) {
    if (bossWarningTimer > 0) {
      bossWarningTimer -= dt;
      if (bossWarningTimer <= 0) {
        ui.bossWarning.hidden = true;
        const data = BOSSES[nextBoss];
        boss = {
          ...data, x: ACX, y: ARENA.y + 85, hp: data.maxHp, phase: 1,
          hitTimer: 0, spawnTimer: .45, attackCount: 0, attackCursor: 0, lastAttack: null,
          fields: [], timeZones: [], walls: [], delayed: [], grids: [], lasers: [],
          residues: [], clones: [], dimensionShift: null, vulnerableTimer: 0, teleportTimer: 0
        };
        ui.bossName.textContent = data.name;
        ui.bossHud.hidden = false;
        ui.stage.textContent = (nextBoss + 1).toString().padStart(2, "0");
        updateBossDisplay();
        burst(boss.x, boss.y, data.color, 34);
        currentPattern = null;
        patternCooldown = 1.1;
        ui.frame.classList.remove("boss-enter");
        void ui.frame.offsetWidth;
        ui.frame.classList.add("boss-enter");
        shake = 16;
        beep(55, .45, "sawtooth", .04);
      }
      return;
    }

    if (!boss && nextBoss < BOSSES.length && elapsed >= 18 + nextBoss * 24) {
      bossWarningTimer = 1.15;
      ui.bossWarningName.textContent = BOSSES[nextBoss].name;
      ui.bossWarning.hidden = false;
      keys.clear();
      attackKeys.clear();
      pendingAttackKeys.clear();
      return;
    }

    if (!boss) return;
    const ratio = boss.hp / boss.maxHp;
    const phase = bossPhaseForRatio(ratio);
    if (phase !== boss.phase) {
      boss.phase = phase;
      patternCursor = 0;
      currentPattern = null;
      patternCooldown = 1.15;
      bonusScore += 500;
      toast = { text: phase === 4 ? "FINAL PHASE / LIMIT BREAK" : `PHASE ${phase}`, timer: 1.5 };
      burst(boss.x, boss.y, boss.accent, 30);
      shake = 10;
    }
    boss.hitTimer = Math.max(0, boss.hitTimer - dt);
    boss.spawnTimer = Math.max(0, boss.spawnTimer - dt);
    boss.vulnerableTimer = Math.max(0, boss.vulnerableTimer - dt);
    boss.teleportTimer = Math.max(0, boss.teleportTimer - dt);
    if (boss.teleportTimer <= 0) {
      boss.y = ARENA.y + 85 + Math.sin(elapsed * 1.2) * 16;
      boss.x = ACX + Math.sin(elapsed * .75 + nextBoss) * 95;
    }

    if (boss.hp <= 0) defeatBoss();
  }

  function defeatBoss() {
    if (!boss) return;
    const defeated = boss;
    bonusScore += defeated.reward;
    player.special = Math.min(100, player.special + 45);
    player.shield = Math.min(player.maxShield, player.shield + 1);
    updateSpecialDisplay();
    updateHealthDisplay();
    burst(defeated.x, defeated.y, defeated.accent, 70);
    toast = { text: `${defeated.name}  /  +${defeated.reward}`, timer: 2 };
    shake = 18;
    boss = null;
    currentPattern = null;
    ui.bossHud.hidden = true;
    nextBoss++;
    patternCooldown = 2.4;
    if (nextBoss >= BOSSES.length) {
      victoryTimer = 1.1;
    }
  }

  function stopPlayerAttack() {
    player.attacking = false;
    player.attackType = null;
    player.attackEffectTimer = 0;
  }

  function firePlayerAttack(type) {
    if (state !== "running") {
      stopPlayerAttack();
      return false;
    }

    const config = PLAYER_ATTACKS[type];
    if (!config || player.attackHitCooldown > 0 || player.special < config.cost) return false;

    player.special -= config.cost;
    player.attackHitCooldown = config.cooldown;
    player.attackType = type;
    player.attackEffectTimer = type === "charge" ? .42 : type === "special" ? .3 : .2;
    player.attacking = true;
    damageBossFromPlayerAttack(type);
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    burst(px + 12, py - 4, type === "charge" ? "#b9a8ff" : type === "special" ? "#82efff" : "#b9a8ff", type === "charge" ? 9 : 4);
    beep(type === "charge" ? 240 : type === "special" ? 360 : 460, .08, type === "charge" ? "triangle" : "square", .02);
    updateSpecialDisplay();
    return true;
  }

  function fireChargedAttack() {
    const fired = firePlayerAttack("charge");
    player.chargeLocked = true;
    player.charging = false;
    player.chargeTime = 0;
    return fired;
  }

  function updatePlayer(dt) {
    let hx = 0, hy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) hx--;
    if (keys.has("ArrowRight") || keys.has("KeyD")) hx++;
    if (keys.has("ArrowUp") || keys.has("KeyW")) hy--;
    if (keys.has("ArrowDown") || keys.has("KeyS")) hy++;
    if (boss && boss.dimensionShift && boss.dimensionShift.active > 0) {
      hx *= -1;
      hy *= -1;
    }
    const length = Math.hypot(hx, hy) || 1;
    const dash = keys.has("ShiftLeft") || keys.has("ShiftRight") || player.dashTimer > 0;
    if (dash && player.dashCooldown <= 0 && (hx || hy) && player.dashTimer <= 0) {
      player.dashTimer = .16;
      player.dashCooldown = 1.25;
      player.invulnerability = Math.max(player.invulnerability, .22);
      burst(player.x + player.w / 2, player.y + player.h / 2, "#69dfff", 8);
    }
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    const speed = player.dashTimer > 0 ? 520 : 260;
    const oldX = player.x;
    const oldY = player.y;
    player.vx = hx / length * speed;
    player.vy = hy / length * speed;
    player.x += hx / length * speed * dt;
    player.y += hy / length * speed * dt;
    player.x = Math.max(ARENA.x + 7, Math.min(AR - player.w - 7, player.x));
    player.y = Math.max(ARENA.y + 7, Math.min(AB - player.h - 7, player.y));
    applyEnergyWallCollision(oldX, oldY);
    player.invulnerability = Math.max(0, player.invulnerability - dt);
    player.hitFlash = Math.max(0, player.hitFlash - dt);
    player.attackHitCooldown = Math.max(0, player.attackHitCooldown - dt);
    player.attackEffectTimer = Math.max(0, player.attackEffectTimer - dt);

    const specialPressed = pendingAttackKeys.has("Space") || pendingAttackKeys.has("KeyX");
    const normalPressed = pendingAttackKeys.has("KeyC");
    const chargePressed = pendingAttackKeys.has("KeyV");
    pendingAttackKeys.clear();
    const chargeHeld = attackKeys.has("KeyV");
    let fired = false;

    if (chargeHeld && !player.chargeLocked) {
      if (player.charging || chargePressed) {
        if (!player.charging && player.special >= PLAYER_ATTACKS.charge.cost && player.attackHitCooldown <= 0) {
          player.charging = true;
        }
      }
      if (player.charging) {
        player.charging = true;
        player.attacking = true;
        player.attackType = "charge";
        player.chargeTime = Math.min(PLAYER_ATTACKS.charge.chargeTime, player.chargeTime + dt);
        if (player.chargeTime >= PLAYER_ATTACKS.charge.chargeTime) fired = fireChargedAttack();
      }
    } else if (specialPressed || normalPressed) {
      player.charging = false;
      player.chargeTime = 0;
      fired = firePlayerAttack(specialPressed ? "special" : "normal");
    }

    if (!chargeHeld) {
      player.charging = false;
      player.chargeTime = 0;
      player.chargeLocked = false;
    }
    if (!player.charging && player.attackEffectTimer <= 0) {
      player.attacking = false;
      player.attackType = null;
    }
    if (!player.charging && !fired) {
      player.special = Math.min(player.maxSpecial, player.special + SPECIAL_REGEN_PER_SECOND * dt);
    }
    updateSpecialDisplay();
  }

  function updateBullets(dt) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      let bulletDt = dt;
      if (boss) {
        for (const zone of boss.timeZones) {
          if (zone.warning <= 0 && zone.life > 0 && Math.hypot(b.x - zone.x, b.y - zone.y) < zone.radius) {
            bulletDt *= zone.scale;
          }
        }
      }
      if (b.orbit) {
        const orbit = b.orbit;
        orbit.life -= bulletDt;
        orbit.angle += orbit.angularSpeed * bulletDt;
        b.x = orbit.cx + Math.cos(orbit.angle) * orbit.radius;
        b.y = orbit.cy + Math.sin(orbit.angle) * orbit.radius;
        if (orbit.life <= 0) {
          const launchAngle = orbit.launch === "radial" ? orbit.angle : orbit.angle + Math.sign(orbit.angularSpeed || 1) * Math.PI / 2;
          b.orbit = null;
          b.speed = 155;
          b.vx = Math.cos(launchAngle) * b.speed;
          b.vy = Math.sin(launchAngle) * b.speed;
        }
      }
      if (b.homing && b.homingTime > 0) {
        b.homingTime = Math.max(0, b.homingTime - bulletDt);
        const dx = player.x + player.w / 2 - b.x;
        const dy = player.y + player.h / 2 - b.y;
        const target = Math.atan2(dy, dx);
        const current = Math.atan2(b.vy, b.vx);
        const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current));
        const angle = current + Math.max(-.75 * bulletDt, Math.min(.75 * bulletDt, delta));
        b.vx = Math.cos(angle) * b.speed;
        b.vy = Math.sin(angle) * b.speed;
      } else b.homing = false;
      b.trail.unshift({ x: b.x, y: b.y });
      if (b.trail.length > 5) b.trail.pop();
      if (!b.orbit) {
        b.x += b.vx * bulletDt;
        b.y += b.vy * bulletDt;
      }
      if (b.mirror) {
        const edge = 8;
        if (b.x < ARENA.x + edge || b.x > AR - edge) {
          b.vx *= -1;
          b.x = Math.max(ARENA.x + edge, Math.min(AR - edge, b.x));
          b.bounces++;
        }
        if (b.y < ARENA.y + edge || b.y > AB - edge) {
          b.vy *= -1;
          b.y = Math.max(ARENA.y + edge, Math.min(AB - edge, b.y));
          b.bounces++;
        }
        if (b.bounces >= 3) b.mirror = false;
      }
      if (playerHitCircle(b)) {
        bullets.splice(i, 1);
        damagePlayer();
        if (state !== "running") return;
      } else if (!b.mirror && !b.orbit && (b.x < ARENA.x - 80 || b.x > AR + 80 || b.y < ARENA.y - 80 || b.y > AB + 80)) {
        bullets.splice(i, 1);
      }
    }
  }

  function applyEnergyWallCollision(oldX, oldY) {
    if (!boss) return;
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    for (const wall of boss.walls) {
      if (wall.warning > 0 || wall.life <= 0) continue;
      if (wall.axis === "v" && Math.abs(cx - wall.position) < player.w / 2 + 5 && Math.abs(cy - wall.gap) > wall.gapSize / 2) {
        player.x = oldX;
      } else if (wall.axis === "h" && Math.abs(cy - wall.position) < player.h / 2 + 5 && Math.abs(cx - wall.gap) > wall.gapSize / 2) {
        player.y = oldY;
      }
    }
  }

  function updateBossMechanics(dt) {
    if (!boss) return;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;

    for (let i = boss.fields.length - 1; i >= 0; i--) {
      const field = boss.fields[i];
      if (field.warning > 0) {
        field.warning = Math.max(0, field.warning - dt);
        continue;
      }
      field.life -= dt;
      const dx = field.x - px;
      const dy = field.y - py;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < field.radius) {
        const pull = field.strength * (1 - distance / field.radius) * dt;
        player.x += dx / distance * pull;
        player.y += dy / distance * pull;
        player.x = Math.max(ARENA.x + 7, Math.min(AR - player.w - 7, player.x));
        player.y = Math.max(ARENA.y + 7, Math.min(AB - player.h - 7, player.y));
        if (distance < field.radius * .16) damagePlayer();
      }
      for (const bullet of bullets) {
        const bx = field.x - bullet.x;
        const by = field.y - bullet.y;
        const bd = Math.hypot(bx, by) || 1;
        if (bd < field.radius * 1.35) {
          const force = field.strength * .72 * (1 - bd / (field.radius * 1.35)) * dt;
          bullet.vx += bx / bd * force;
          bullet.vy += by / bd * force;
          const speed = Math.hypot(bullet.vx, bullet.vy);
          const cap = bullet.speed + 55;
          if (speed > cap) {
            bullet.vx *= cap / speed;
            bullet.vy *= cap / speed;
          }
        }
      }
      if (field.life <= 0) boss.fields.splice(i, 1);
    }

    for (let i = boss.timeZones.length - 1; i >= 0; i--) {
      const zone = boss.timeZones[i];
      zone.warning = Math.max(0, zone.warning - dt);
      if (zone.warning <= 0) zone.life -= dt;
      if (zone.life <= 0) boss.timeZones.splice(i, 1);
    }

    for (let i = boss.walls.length - 1; i >= 0; i--) {
      const wall = boss.walls[i];
      wall.warning = Math.max(0, wall.warning - dt);
      if (wall.warning <= 0) wall.life -= dt;
      if (wall.life <= 0) boss.walls.splice(i, 1);
    }

    for (let i = boss.delayed.length - 1; i >= 0; i--) {
      const blast = boss.delayed[i];
      if (!blast.fired) {
        blast.timer -= dt;
        if (blast.timer <= 0) {
          blast.fired = true;
          blast.life = .42;
          burst(blast.x, blast.y, blast.color, 22);
          if (blast.radialCount) fireBossRing(blast.radialCount, 128, Math.random() * Math.PI * 2, blast.color, 4);
          if (Math.hypot(px - blast.x, py - blast.y) < blast.radius) damagePlayer();
        }
      } else {
        blast.life -= dt;
        if (blast.life <= 0) boss.delayed.splice(i, 1);
      }
    }

    for (let i = boss.grids.length - 1; i >= 0; i--) {
      const grid = boss.grids[i];
      if (grid.warning > 0) grid.warning = Math.max(0, grid.warning - dt);
      else {
        grid.active -= dt;
        if (grid.rotating) {
          grid.cycleTimer -= dt;
          if (grid.cycleTimer <= grid.previewTimer && !grid.preview) {
            grid.nextSafeX = (grid.safeX + 1) % 4;
            grid.nextSafeY = (grid.safeY + 3) % 4;
            grid.preview = true;
          }
          if (grid.cycleTimer <= 0) {
            grid.safeX = grid.nextSafeX;
            grid.safeY = grid.nextSafeY;
            grid.cycleTimer = grid.cycleInterval;
            grid.transition = .28;
            grid.preview = false;
          }
          if (grid.transition > 0) {
            grid.transition = Math.max(0, grid.transition - dt);
            continue;
          }
        }
        const safeX = ARENA.x + 40 + grid.safeX * 80;
        const safeY = ARENA.y + 33 + grid.safeY * 66;
        const inSafeCell = Math.abs(px - safeX) < 30 && Math.abs(py - safeY) < 24;
        const hitsX = grid.xs.some((x, index) => index !== grid.safeX && Math.abs(px - x) < player.w / 2 + 7);
        const hitsY = grid.ys.some((y, index) => index !== grid.safeY && Math.abs(py - y) < player.h / 2 + 7);
        if (!inSafeCell && (hitsX || hitsY)) damagePlayer();
        if (grid.active <= 0) boss.grids.splice(i, 1);
      }
    }

    for (let i = boss.lasers.length - 1; i >= 0; i--) {
      const laser = boss.lasers[i];
      if (laser.warning > 0) laser.warning = Math.max(0, laser.warning - dt);
      else {
        const previousPosition = laser.position;
        laser.position += laser.direction * laser.speed * dt;
        laser.active -= dt;
        let intersects;
        if (laser.kind === "solar_sweep") {
          const sweptTop = Math.max(ARENA.y, Math.min(previousPosition, laser.position) - 13);
          const sweptBottom = Math.min(AB, Math.max(previousPosition, laser.position) + 13);
          const playerInGap = Math.abs(player.x + player.w / 2 - laser.gapX) < laser.gapWidth / 2;
          intersects = laser.axis === "h"
            ? !playerInGap && player.y + player.h > sweptTop && player.y < sweptBottom
            : !playerInGap && player.x + player.w > sweptTop && player.x < sweptBottom;
        } else {
          intersects = laser.axis === "h"
            ? player.y + player.h > laser.position - 13 && player.y < laser.position + 13
            : player.x + player.w > laser.position - 13 && player.x < laser.position + 13;
        }
        if (intersects) damagePlayer();
        const leftArena = laser.kind === "solar_sweep" &&
          (laser.position < ARENA.y - 14 || laser.position > AB + 14);
        if (laser.active <= 0 || leftArena) {
          if (laser.residue) {
            boss.residues.push({
              axis: laser.axis,
              position: Math.max(ARENA.y + 14, Math.min(AB - 14, laser.position)),
              life: laser.residueLife || 2.2,
              width: laser.residueWidth || 8,
              color: boss.accent,
              gapX: laser.gapX,
              gapWidth: laser.gapWidth,
              kind: laser.kind
            });
          }
          boss.lasers.splice(i, 1);
        }
      }
    }

    for (let i = boss.residues.length - 1; i >= 0; i--) {
      const residue = boss.residues[i];
      residue.life -= dt;
      const residueWidth = residue.width || 8;
      const playerInGap = residue.kind === "solar_sweep"
        ? Math.abs(player.x + player.w / 2 - residue.gapX) < residue.gapWidth / 2
        : false;
      const intersects = !playerInGap && (residue.axis === "h"
        ? player.y + player.h > residue.position - residueWidth && player.y < residue.position + residueWidth
        : player.x + player.w > residue.position - residueWidth && player.x < residue.position + residueWidth);
      if (intersects) damagePlayer();
      if (residue.life <= 0) boss.residues.splice(i, 1);
    }

    for (let i = boss.clones.length - 1; i >= 0; i--) {
      const clone = boss.clones[i];
      clone.life -= dt;
      clone.shootTimer -= dt;
      if (clone.shootTimer <= 0) {
        const angle = bossAimAngle(clone.x, clone.y, .35) + (clone.volley % 2 ? .18 : -.18);
        if (clone.style === "hunter") {
          createBullet(clone.x, clone.y, angle, 172, boss.accent, 6, true);
        } else if (clone.style === "ring") {
          for (let shot = 0; shot < 5; shot++) {
            createBullet(clone.x, clone.y, shot * Math.PI * 2 / 5 + clone.volley * .18, 132, boss.color, 4);
          }
        } else {
          for (let shot = -1; shot <= 1; shot++) {
            createBullet(clone.x, clone.y, angle + shot * .22, 155 + boss.phase * 8, boss.accent, 4.5);
          }
        }
        clone.volley++;
        clone.shootTimer = boss.phase === 4 ? .9 : 1.15;
      }
      if (clone.life <= 0) boss.clones.splice(i, 1);
    }

    if (boss.dimensionShift) {
      if (boss.dimensionShift.warning > 0) {
        boss.dimensionShift.warning -= dt;
        if (boss.dimensionShift.warning <= 0) {
          boss.dimensionShift.active = 2.35;
          toast = { text: "DIMENSION SHIFT · CONTROLS REVERSED", timer: 1.5 };
          screenFlash = .18;
        }
      } else if (boss.dimensionShift.active > 0) {
        boss.dimensionShift.active = Math.max(0, boss.dimensionShift.active - dt);
      } else {
        boss.dimensionShift = null;
      }
    }
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(.08, dt);
      p.vy *= Math.pow(.08, dt);
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function updateLasers(dt) {
    if (!currentPattern) return;
    for (let i = currentPattern.waves.length - 1; i >= 0; i--) {
      const wave = currentPattern.waves[i];
      wave.life -= dt;
      if (wave.life <= 1.3 - 1.1) wave.active = true;
      if (wave.active && player.y + player.h > wave.y - 12 && player.y < wave.y + 12) damagePlayer();
      if (wave.life <= 0) currentPattern.waves.splice(i, 1);
    }
  }

  function update(dt) {
    updateParticles(dt);
    screenFlash = Math.max(0, screenFlash - dt);
    shake = Math.max(0, shake - dt * 24);
    if (toast) {
      toast.timer -= dt;
      if (toast.timer <= 0) toast = null;
    }
    if (state === "dying") {
      deathTimer -= dt;
      if (deathTimer <= 0) finishGame(false);
      return;
    }
    if (state !== "running") return;

    elapsed += dt;
    score = Math.floor(elapsed * 10) + bonusScore;
    updatePlayer(dt);
    if (state !== "running") return;
    updateBosses(dt);
    updateAttackSystem(dt);
    updatePattern(dt);
    updateLasers(dt);
    updateBossMechanics(dt);
    updateBullets(dt);
    if (victoryTimer > 0) {
      victoryTimer = Math.max(0, victoryTimer - dt);
      if (victoryTimer === 0) {
        finishGame(true);
        return;
      }
    }
    ui.time.textContent = formatTime(elapsed);
    ui.score.textContent = score.toString().padStart(5, "0");
    stage = boss ? nextBoss + 1 : Math.min(5, nextBoss + 1);
    ui.stage.textContent = stage.toString().padStart(2, "0");
  }

  function drawBackground(time) {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#081022");
    gradient.addColorStop(.55, "#0b1024");
    gradient.addColorStop(1, "#08091a");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    for (const n of nebula) {
      const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      g.addColorStop(0, `hsla(${n.hue}, 85%, 58%, .07)`);
      g.addColorStop(1, `hsla(${n.hue}, 85%, 58%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(n.x - n.r, n.y - n.r, n.r * 2, n.r * 2);
    }
    for (const s of stars) {
      s.y += s.speed * .016;
      if (s.y > H) s.y = 0;
      const alpha = s.a * (.65 + Math.sin(time * .0015 + s.phase) * .35);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.r > 1 ? "#d4d8ff" : "#86b8da";
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = "rgba(93, 143, 219, .05)";
    for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 24; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();

    ctx.save();
    ctx.shadowColor = "rgba(64, 210, 255, .55)";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "rgba(103, 229, 255, .86)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 12) : ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlayer(time) {
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (player.invulnerability > 0 && Math.floor(time / 60) % 2 === 0) ctx.globalAlpha = .42;
    ctx.shadowColor = "#56e9ff";
    ctx.shadowBlur = 20;
    const flame = 7 + Math.sin(time * .03) * 3;
    ctx.fillStyle = "#56e9ff";
    ctx.beginPath(); ctx.moveTo(-3, 9); ctx.lineTo(0, 9 + flame); ctx.lineTo(3, 9); ctx.fill();
    ctx.fillStyle = player.hitFlash > 0 ? "#fff" : "#257db5";
    ctx.beginPath();
    ctx.moveTo(0, -12); ctx.lineTo(5, -4); ctx.lineTo(12, 1); ctx.lineTo(8, 7);
    ctx.lineTo(3, 4); ctx.lineTo(3, 10); ctx.lineTo(-3, 10); ctx.lineTo(-3, 4);
    ctx.lineTo(-8, 7); ctx.lineTo(-12, 1); ctx.lineTo(-5, -4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = player.hitFlash > 0 ? "#fff" : "#b9f5ff";
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(4, 7); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill();
    ctx.restore();

    if (player.attacking) {
      const targetX = boss ? boss.x : AR;
      const targetY = boss ? boss.y : cy;
      const effectDuration = player.attackType === "charge" ? .42 : player.attackType === "special" ? .3 : .2;
      const effectProgress = Math.max(0, player.attackEffectTimer / effectDuration);
      if (player.attackType === "charge") {
        ctx.save();
        ctx.globalAlpha = player.charging ? .75 : effectProgress;
        ctx.strokeStyle = "#d5b9ff";
        ctx.shadowColor = "#8b78ff";
        ctx.shadowBlur = 20;
        ctx.lineWidth = player.charging ? 2 : 3;
        ctx.beginPath();
        ctx.arc(cx, cy, player.charging ? 17 + Math.sin(time * .02) * 2 : 18 + (1 - effectProgress) * 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (player.attackType === "special") {
        ctx.save();
        ctx.globalAlpha = effectProgress;
        ctx.strokeStyle = "#82efff";
        ctx.shadowColor = "#66eaff";
        ctx.shadowBlur = 24;
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.moveTo(cx + 10, cy); ctx.lineTo(targetX, targetY); ctx.stroke();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(cx + 10, cy); ctx.lineTo(targetX, targetY); ctx.stroke();
        ctx.beginPath(); ctx.arc(targetX, targetY, 8 + (1 - effectProgress) * 22, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalAlpha = effectProgress;
        ctx.strokeStyle = "#91efff";
        ctx.shadowColor = "#66eaff";
        ctx.shadowBlur = 14;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx + 10, cy); ctx.lineTo(boss ? boss.x : AR, boss ? boss.y : cy); ctx.stroke();
        ctx.fillStyle = "#d7fbff";
        ctx.beginPath(); ctx.arc(cx + 12, cy, 4 * effectProgress, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawBoss(time) {
    if (!boss) return;
    ctx.save();
    ctx.translate(boss.x, boss.y);
    const entrance = boss.spawnTimer > 0 ? 1 - boss.spawnTimer / .45 : 1;
    const preparing = Boolean(currentPattern && currentPattern.warning);
    ctx.globalAlpha = entrance;
    const pulse = preparing ? 1 + Math.sin(time * .025) * .08 : 1;
    ctx.scale((.68 + entrance * .32) * pulse, (.68 + entrance * .32) / pulse);
    const rotationSpeed = { nova: .0012, orbital: .00035, void: -.00085, solar: .00065, abyss: -.0005 }[boss.pattern];
    ctx.rotate(time * rotationSpeed);
    ctx.shadowColor = boss.color;
    ctx.shadowBlur = 32;
    ctx.strokeStyle = boss.color;
    ctx.fillStyle = boss.hitTimer > 0 ? "#ffffff" : `${boss.color}55`;
    ctx.lineWidth = 3;
    if (boss.pattern === "orbital") {
      ctx.globalAlpha *= .7;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, 53, 26, time * .001, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, 53, 26, -time * .0013, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 3; i++) {
        const angle = time * .002 * (i % 2 ? -1 : 1) + i * Math.PI * 2 / 3;
        ctx.beginPath(); ctx.arc(Math.cos(angle) * 54, Math.sin(angle) * 28, 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = entrance;
    } else if (boss.pattern === "void") {
      ctx.beginPath(); ctx.moveTo(-44, -14); ctx.lineTo(-64, 18); ctx.lineTo(-34, 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, -14); ctx.lineTo(64, 18); ctx.lineTo(34, 8); ctx.stroke();
    } else if (boss.pattern === "solar") {
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 36, Math.sin(angle) * 36);
        ctx.lineTo(Math.cos(angle) * (preparing ? 65 : 52), Math.sin(angle) * (preparing ? 65 : 52));
        ctx.stroke();
      }
    } else if (boss.pattern === "abyss") {
      ctx.beginPath(); ctx.arc(0, 0, 54 + Math.sin(time * .004) * 4, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const angle = i * Math.PI / 2 + time * .0005;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * 34, Math.sin(angle) * 34);
        ctx.lineTo(Math.cos(angle) * 57, Math.sin(angle) * 57);
        ctx.stroke();
      }
    } else {
      ctx.beginPath(); ctx.moveTo(-36, -22); ctx.lineTo(-59, -35); ctx.lineTo(-42, -4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, -22); ctx.lineTo(59, -35); ctx.lineTo(42, -4); ctx.stroke();
    }
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI * 2 / 12;
      const r = i % 2 ? 26 : 42;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-time * .001);
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fillStyle = "#090d22"; ctx.fill();
    ctx.strokeStyle = boss.accent; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = boss.accent;
    ctx.globalAlpha = preparing ? .9 : .55;
    ctx.beginPath(); ctx.arc(0, 0, preparing ? 7 : 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawBossMechanics() {
    if (!boss) return;
    ctx.save();

    if (currentPattern && currentPattern.warning) {
      const warning = currentPattern.warning;
      ctx.setLineDash([9, 7]);
      ctx.lineWidth = 2;
      ctx.globalAlpha = warning.timer < .25 ? .82 : .48;
      for (const entry of warning.entries) {
        if (typeof entry.angle !== "number") continue;
        ctx.strokeStyle = entry.color || boss.color;
        ctx.beginPath();
        ctx.moveTo(entry.x, entry.y);
        ctx.lineTo(entry.x + Math.cos(entry.angle) * 520, entry.y + Math.sin(entry.angle) * 520);
        ctx.stroke();
      }
      for (const ring of warning.rings) {
        ctx.strokeStyle = boss.accent;
        ctx.beginPath(); ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2); ctx.stroke();
      }
    }

    for (const field of boss.fields) {
      ctx.globalAlpha = field.warning > 0 ? .42 : .2;
      ctx.fillStyle = boss.accent;
      ctx.beginPath(); ctx.arc(field.x, field.y, field.radius, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .8;
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = boss.accent;
      ctx.beginPath(); ctx.arc(field.x, field.y, field.radius, 0, Math.PI * 2); ctx.stroke();
    }
    for (const zone of boss.timeZones) {
      ctx.globalAlpha = zone.warning > 0 ? .35 : .18;
      ctx.fillStyle = "#bc7aff";
      ctx.beginPath(); ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .85;
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = "#dfbdff";
      ctx.beginPath(); ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2); ctx.stroke();
    }
    for (const wall of boss.walls) {
      ctx.globalAlpha = wall.warning > 0 ? .45 : .78;
      ctx.setLineDash(wall.warning > 0 ? [8, 7] : []);
      ctx.strokeStyle = boss.accent;
      ctx.lineWidth = 7;
      ctx.beginPath();
      if (wall.axis === "v") {
        ctx.moveTo(wall.position, ARENA.y); ctx.lineTo(wall.position, wall.gap - wall.gapSize / 2);
        ctx.moveTo(wall.position, wall.gap + wall.gapSize / 2); ctx.lineTo(wall.position, AB);
      } else {
        ctx.moveTo(ARENA.x, wall.position); ctx.lineTo(wall.gap - wall.gapSize / 2, wall.position);
        ctx.moveTo(wall.gap + wall.gapSize / 2, wall.position); ctx.lineTo(AR, wall.position);
      }
      ctx.stroke();
    }
    for (const blast of boss.delayed) {
      const radius = blast.fired ? blast.radius * (1 - blast.life / .42) : blast.radius;
      ctx.globalAlpha = blast.fired ? .28 : .48;
      ctx.fillStyle = blast.color;
      ctx.beginPath(); ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = .9;
      ctx.setLineDash(blast.fired ? [] : [7, 5]);
      ctx.strokeStyle = blast.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2); ctx.stroke();
    }
    for (const grid of boss.grids) {
      ctx.globalAlpha = grid.warning > 0 ? .34 : .52;
      ctx.fillStyle = "#ff4f80";
      ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
      ctx.globalAlpha = .9;
      ctx.fillStyle = "#5affd1";
      ctx.fillRect(ARENA.x + grid.safeX * 80, ARENA.y + grid.safeY * 66, 80, 66);
      if (grid.preview && grid.nextSafeX != null && grid.nextSafeY != null) {
        ctx.save();
        ctx.globalAlpha = .95;
        ctx.fillStyle = "rgba(90, 255, 209, .18)";
        ctx.fillRect(ARENA.x + grid.nextSafeX * 80, ARENA.y + grid.nextSafeY * 66, 80, 66);
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = "#ffe09a";
        ctx.lineWidth = 3;
        ctx.strokeRect(ARENA.x + grid.nextSafeX * 80 + 3, ARENA.y + grid.nextSafeY * 66 + 3, 74, 60);
        ctx.restore();
      }
      ctx.setLineDash(grid.warning > 0 || grid.transition > 0 ? [7, 5] : []);
      ctx.strokeStyle = "#ffe09a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const x of grid.xs) { ctx.moveTo(x, ARENA.y); ctx.lineTo(x, AB); }
      for (const y of grid.ys) { ctx.moveTo(ARENA.x, y); ctx.lineTo(AR, y); }
      ctx.stroke();
    }
    for (const laser of boss.lasers) {
      ctx.globalAlpha = laser.warning > 0 ? .3 : .5;
      ctx.fillStyle = laser.color;
      if (laser.axis === "h") {
        if (laser.kind === "solar_sweep") {
          const gapLeft = Math.max(ARENA.x, laser.gapX - laser.gapWidth / 2);
          const gapRight = Math.min(AR, laser.gapX + laser.gapWidth / 2);
          ctx.fillRect(ARENA.x, laser.position - 14, gapLeft - ARENA.x, 28);
          ctx.fillRect(gapRight, laser.position - 14, AR - gapRight, 28);
        } else {
          ctx.fillRect(ARENA.x, laser.position - 14, ARENA.w, 28);
        }
      } else ctx.fillRect(laser.position - 14, ARENA.y, 28, ARENA.h);
      ctx.globalAlpha = .9;
      ctx.setLineDash(laser.warning > 0 ? [10, 7] : []);
      ctx.strokeStyle = laser.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (laser.axis === "h") {
        if (laser.kind === "solar_sweep") {
          const gapLeft = Math.max(ARENA.x, laser.gapX - laser.gapWidth / 2);
          const gapRight = Math.min(AR, laser.gapX + laser.gapWidth / 2);
          ctx.moveTo(ARENA.x, laser.position); ctx.lineTo(gapLeft, laser.position);
          ctx.moveTo(gapRight, laser.position); ctx.lineTo(AR, laser.position);
        } else {
          ctx.moveTo(ARENA.x, laser.position); ctx.lineTo(AR, laser.position);
        }
      }
      else { ctx.moveTo(laser.position, ARENA.y); ctx.lineTo(laser.position, AB); }
      ctx.stroke();
    }
    for (const residue of boss.residues) {
      ctx.globalAlpha = .52;
      ctx.strokeStyle = residue.color;
      ctx.lineWidth = residue.width ? residue.width * 1.5 : 9;
      ctx.beginPath();
      if (residue.axis === "h") {
        if (residue.kind === "solar_sweep") {
          const gapLeft = Math.max(ARENA.x, residue.gapX - residue.gapWidth / 2);
          const gapRight = Math.min(AR, residue.gapX + residue.gapWidth / 2);
          ctx.moveTo(ARENA.x, residue.position); ctx.lineTo(gapLeft, residue.position);
          ctx.moveTo(gapRight, residue.position); ctx.lineTo(AR, residue.position);
        } else {
          ctx.moveTo(ARENA.x, residue.position); ctx.lineTo(AR, residue.position);
        }
      }
      else { ctx.moveTo(residue.position, ARENA.y); ctx.lineTo(residue.position, AB); }
      ctx.stroke();
    }
    for (const clone of boss.clones) {
      ctx.globalAlpha = .48;
      ctx.fillStyle = boss.accent;
      ctx.strokeStyle = boss.color;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(clone.x, clone.y, 25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(clone.x, clone.y, 12, 0, Math.PI * 2); ctx.stroke();
    }
    if (boss.dimensionShift) {
      ctx.globalAlpha = .65;
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = boss.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(ARENA.x + 5, ARENA.y + 5, ARENA.w - 10, ARENA.h - 10);
    }
    ctx.restore();
  }

  function drawLaserEffects() {
    if (!currentPattern) return;
    ctx.save();
    if (currentPattern.warning && currentPattern.warning.laser) {
      const y = currentPattern.warning.laser.y;
      ctx.setLineDash([10, 8]);
      ctx.strokeStyle = "#ff718f";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(ARENA.x, y); ctx.lineTo(AR, y); ctx.stroke();
    }
    for (const wave of currentPattern.waves) {
      ctx.setLineDash(wave.active ? [] : [10, 8]);
      ctx.fillStyle = wave.active ? "rgba(255, 61, 104, .38)" : "rgba(255, 61, 104, .12)";
      ctx.fillRect(ARENA.x, wave.y - 12, ARENA.w, 24);
      ctx.strokeStyle = wave.active ? "#ff9bac" : "#ff5c7c";
      ctx.beginPath(); ctx.moveTo(ARENA.x, wave.y); ctx.lineTo(AR, wave.y); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBullets() {
    for (const b of bullets) {
      ctx.save();
      ctx.globalAlpha = .55;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.r * .7;
      ctx.beginPath();
      b.trail.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function draw(time) {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    drawBackground(time);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 12) : ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    ctx.clip();
    drawLaserEffects();
    drawBossMechanics();
    drawBullets();
    drawBoss(time);
    drawParticles();
    if (state !== "title") drawPlayer(time);
    ctx.restore();
    ctx.restore();

    if (screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 76, 118, ${screenFlash * .8})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (toast) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, toast.timer * 2);
      ctx.fillStyle = "#ffe09a";
      ctx.shadowColor = "#ffb562";
      ctx.shadowBlur = 16;
      ctx.font = "600 16px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(toast.text, ACX, ARENA.y - 12);
      ctx.restore();
    }
  }

  function ensureAudio() {
    if (!audioContext) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio) audioContext = new Audio();
    }
    if (audioContext?.state === "suspended") audioContext.resume();
  }

  function beep(frequency, duration, type = "square", volume = .02) {
    if (muted) return;
    ensureAudio();
    if (!audioContext) return;
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start();
    osc.stop(audioContext.currentTime + duration);
  }

  function frame(now) {
    const dt = Math.min(.033, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    draw(now);
    requestAnimationFrame(frame);
  }

  document.getElementById("start-button").addEventListener("click", startGame);
  document.getElementById("retry-button").addEventListener("click", startGame);
  document.getElementById("pause-restart-button").addEventListener("click", startGame);
  document.getElementById("resume-button").addEventListener("click", resumeGame);
  document.getElementById("pause-button").addEventListener("click", pauseGame);
  document.getElementById("mute-button").addEventListener("click", () => {
    muted = !muted;
    ui.mute.textContent = muted ? "×" : "♪";
  });
  document.getElementById("home-button").addEventListener("click", () => {
    state = "title";
    ui.over.hidden = true;
    ui.hud.hidden = true;
    ui.battleHud.hidden = true;
    ui.bossHud.hidden = true;
    ui.start.hidden = false;
    keys.clear();
    attackKeys.clear();
    pendingAttackKeys.clear();
    resetGame();
  });

  window.addEventListener("keydown", event => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "Enter"].includes(event.code)) event.preventDefault();
    if (event.repeat && ["KeyR", "Escape", "KeyP", "Enter"].includes(event.code)) return;
    if (event.repeat && ["KeyC", "KeyV", "KeyX", "Space"].includes(event.code)) return;
    if (state === "running" && ["KeyC", "KeyV", "KeyX", "Space"].includes(event.code) && !event.repeat && !attackKeys.has(event.code)) {
      attackKeys.add(event.code);
      pendingAttackKeys.add(event.code);
    }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight"].includes(event.code)) {
      if (state === "running") keys.add(event.code);
    }
    if (event.code === "Enter") {
      if (state === "title") startGame();
      else if (state === "paused") resumeGame();
      else if (state === "gameover") startGame();
    }
    if (event.code === "KeyR" && state !== "running") startGame();
    if (event.code === "Escape" || event.code === "KeyP") {
      if (state === "running") pauseGame();
      else if (state === "paused") resumeGame();
    }
  });
  window.addEventListener("keyup", event => {
    keys.delete(event.code);
    attackKeys.delete(event.code);
  });
  window.addEventListener("blur", () => {
    keys.clear();
    attackKeys.clear();
    pendingAttackKeys.clear();
    if (state === "running") pauseGame();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "running") pauseGame();
  });

  previousRecord = best.score;
  updateBestDisplay();
  resetGame();
  ui.hud.hidden = true;
  requestAnimationFrame(frame);
})();
