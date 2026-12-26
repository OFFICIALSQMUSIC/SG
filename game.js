/**
 * SQMUSIC | Games — LUMEN SWARM
 * Expanded with joystick, keyboard, settings, shop, wardrobe, pause, manual fire + ult
 */
(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  let W = 480, H = 820, dpr = Math.min(devicePixelRatio || 1, 2);

  // ========== SAVE DATA ==========
  const SAVE_KEY = "sqmusic_lumen_v2";
  function loadSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; }
  }
  function saveData(data) {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  }
  let save = Object.assign({
    coins: 0, bestTime: 0, bestKills: 0,
    unlockedSkins: ["default"], currentSkin: "default",
    settings: { controls: "auto", manualShoot: false, sound: true, shake: true }
  }, loadSave());

  // ========== SKINS ==========
  const SKINS = {
    default: { name: "Lumen", color: "#00f5d4", price: 0 },
    crimson: { name: "Crimson", color: "#f72585", price: 150 },
    gold: { name: "Solar", color: "#ffd166", price: 300 },
    violet: { name: "Void", color: "#b5179e", price: 250 },
    ice: { name: "Frost", color: "#90e0ef", price: 200 },
    lime: { name: "Toxic", color: "#80ed99", price: 180 },
    white: { name: "Pure", color: "#ffffff", price: 400 },
  };

  // ========== STATE ==========
  const state = {
    mode: "menu", time: 0, kills: 0, xp: 0, xpToLevel: 35, level: 1,
    combo: 1, comboTimer: 0, maxCombo: 1, shake: 0, runCoins: 0, ult: 0
  };

  const player = {
    x: W/2, y: H/2, r: 15, hp: 100, maxHp: 100, speed: 3.35, angle: 0, invuln: 0,
    weapons: [], passives: { damage:1, attackSpeed:1, area:1, projectileSpeed:1, magnet:1, armor:0, regen:0 }
  };

  // ========== WEAPONS ==========
  const WEAPONS = {
    pulse:   { name:"Pulse Orb", cd:0.5, dmg:11, count:1, speed:6.5, life:1.5, color:"#00f5d4" },
    nova:    { name:"Nova Shell", cd:0.75, dmg:16, count:1, speed:5, life:1.2, color:"#00bbf9", aoe:60 },
    arc:     { name:"Arc Lightning", cd:1.0, dmg:20, range:170, color:"#ffd166" },
    blade:   { name:"Orbit Blades", cd:0.05, dmg:7, count:2, radius:50, color:"#f72585" },
    barrage: { name:"Photon Barrage", cd:0.85, dmg:8, count:5, speed:9, life:0.85, color:"#b5179e", spread:0.42 },
    beam:    { name:"Lumen Beam", cd:0.08, dmg:4, color:"#4cc9f0", pierce:true },
    mine:    { name:"Void Mines", cd:1.6, dmg:35, life:6, color:"#f72585", aoe:70 },
    drone:   { name:"Echo Drone", cd:0.9, dmg:10, speed:6, life:1.3, color:"#90e0ef" },
  };

  const UPGRADES = [
    { id:"pulse", type:"weapon", name:"Pulse Orb", desc:"Homing energy orbs" },
    { id:"nova", type:"weapon", name:"Nova Shell", desc:"Exploding shells" },
    { id:"arc", type:"weapon", name:"Arc Lightning", desc:"Chain lightning" },
    { id:"blade", type:"weapon", name:"Orbit Blades", desc:"Spinning blades" },
    { id:"barrage", type:"weapon", name:"Photon Barrage", desc:"Cone multi-shot" },
    { id:"beam", type:"weapon", name:"Lumen Beam", desc:"Piercing laser" },
    { id:"mine", type:"weapon", name:"Void Mines", desc:"Proximity mines" },
    { id:"drone", type:"weapon", name:"Echo Drone", desc:"Attacking drone" },
    { id:"wlevel", type:"wlevel", name:"Weapon Boost", desc:"Level up a random weapon" },
    { id:"damage", type:"passive", name:"Overcharge", desc:"+20% damage" },
    { id:"attackSpeed", type:"passive", name:"Rapid Core", desc:"+18% attack speed" },
    { id:"area", type:"passive", name:"Expansion", desc:"+22% area" },
    { id:"projectileSpeed", type:"passive", name:"Acceleration", desc:"+25% proj. speed" },
    { id:"magnet", type:"passive", name:"Gravity Well", desc:"+35% magnet range" },
    { id:"maxHp", type:"passive", name:"Reinforced", desc:"+30 max HP" },
    { id:"armor", type:"passive", name:"Hard Light", desc:"+1 armor" },
    { id:"regen", type:"passive", name:"Nanorepair", desc:"+0.4 HP/sec" },
    { id:"speed", type:"passive", name:"Thrusters", desc:"+12% move speed" },
    { id:"heal", type:"instant", name:"Repair", desc:"Restore 45 HP" },
    { id:"bomb", type:"instant", name:"Purge Pulse", desc:"Damage all enemies" },
  ];

  let enemies=[], projectiles=[], xpGems=[], particles=[], floatingTexts=[];
  let orbitBlades=[], mines=[], drones=[], pickups=[], boss=null;

  // ========== INPUT ==========
  const mouse = { x: W/2, y: H/2 };
  const keys = {};
  const joy = { active:false, dx:0, dy:0, startX:0, startY:0, id:null };
  let shootHeld = false, ultPressed = false;

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: ((cx-rect.left)/rect.width)*W, y: ((cy-rect.top)/rect.height)*H };
  }

  // Mouse
  canvas.addEventListener("mousemove", e => { const p=getPos(e); mouse.x=p.x; mouse.y=p.y; });
  // Keyboard
  window.addEventListener("keydown", e => {
    keys[e.code] = true;
    if (e.code === "Escape" && state.mode === "playing") pauseGame();
    if (e.code === "Escape" && state.mode === "paused") resumeGame();
    if ((e.code === "Space" || e.code === "KeyJ") && save.settings.manualShoot) shootHeld = true;
    if (e.code === "KeyK" && save.settings.manualShoot) ultPressed = true;
  });
  window.addEventListener("keyup", e => {
    keys[e.code] = false;
    if (e.code === "Space" || e.code === "KeyJ") shootHeld = false;
  });

  // Joystick
  const joyZone = document.getElementById("joystick-zone");
  const joyBase = document.getElementById("joystick-base");
  const joyKnob = document.getElementById("joystick-knob");

  function joyStart(e) {
    if (save.settings.controls !== "joystick") return;
    e.preventDefault();
    const t = e.touches ? e.touches[0] : e;
    joy.active = true; joy.id = e.touches ? t.identifier : "mouse";
    const rect = joyBase.getBoundingClientRect();
    joy.startX = rect.left + rect.width/2;
    joy.startY = rect.top + rect.height/2;
    joyMove(e);
  }
  function joyMove(e) {
    if (!joy.active) return;
    e.preventDefault();
    let t = e;
    if (e.touches) {
      t = [...e.touches].find(x => x.identifier === joy.id) || e.touches[0];
    }
    const dx = t.clientX - joy.startX;
    const dy = t.clientY - joy.startY;
    const max = 40;
    const len = Math.hypot(dx, dy) || 1;
    const cl = Math.min(len, max);
    joy.dx = (dx / len) * (cl / max);
    joy.dy = (dy / len) * (cl / max);
    joyKnob.style.transform = `translate(${(dx/len)*cl}px, ${(dy/len)*cl}px)`;
  }
  function joyEnd(e) {
    joy.active = false; joy.dx = 0; joy.dy = 0;
    joyKnob.style.transform = "translate(0,0)";
  }
  joyZone.addEventListener("touchstart", joyStart, {passive:false});
  joyZone.addEventListener("touchmove", joyMove, {passive:false});
  joyZone.addEventListener("touchend", joyEnd);
  joyZone.addEventListener("mousedown", joyStart);
  window.addEventListener("mousemove", e => { if (joy.active && joy.id==="mouse") joyMove(e); });
  window.addEventListener("mouseup", () => { if (joy.id==="mouse") joyEnd(); });

  // Action buttons
  document.getElementById("btn-shoot").addEventListener("touchstart", e => { e.preventDefault(); shootHeld=true; }, {passive:false});
  document.getElementById("btn-shoot").addEventListener("touchend", () => shootHeld=false);
  document.getElementById("btn-shoot").addEventListener("mousedown", () => shootHeld=true);
  document.getElementById("btn-shoot").addEventListener("mouseup", () => shootHeld=false);
  document.getElementById("btn-ult").addEventListener("click", () => { ultPressed = true; });

  // ========== AUDIO ==========
  let actx = null;
  function ensureAudio() {
    if (!actx) actx = new (window.AudioContext||window.webkitAudioContext)();
    if (actx.state === "suspended") actx.resume();
  }
  function tone(freq, dur, type="sine", vol=0.06, slide=0) {
    if (!save.settings.sound) return;
    try {
      ensureAudio();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, actx.currentTime);
      if (slide) o.frequency.linearRampToValueAtTime(freq+slide, actx.currentTime+dur);
      g.gain.setValueAtTime(vol, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime+dur);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime+dur);
    } catch{}
  }

  // ========== UTILS ==========
  const rand=(a,b)=>a+Math.random()*(b-a);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const ang=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function formatTime(t){ const m=Math.floor(t/60),s=Math.floor(t%60); return m+":"+(s<10?"0":"")+s; }
  function spawnParticles(x,y,color,count=8,speed=3.5){
    for(let i=0;i<count;i++){ const a=Math.random()*Math.PI*2,s=speed*rand(0.3,1.1);
      particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(0.3,0.85),max:0.85,r:rand(1.5,4),color,drag:0.92}); }
  }
  function floatText(x,y,text,color="#fff",size=14){ floatingTexts.push({x,y,text,color,life:1,vy:-1.4,size}); }

  // ========== UI HELPERS ==========
  function show(id){ document.getElementById(id).classList.remove("hidden"); }
  function hide(id){ document.getElementById(id).classList.add("hidden"); }
  function hideAllScreens(){ ["menu","settings","wardrobe","shop","levelup","pause","gameover"].forEach(hide); }

  function applyControlVisibility() {
    const c = save.settings.controls;
    if (c === "joystick" && state.mode === "playing") show("joystick-zone"); else hide("joystick-zone");
    if (save.settings.manualShoot && state.mode === "playing") show("action-buttons"); else hide("action-buttons");
  }

  // ========== SETTINGS ==========
  function openSettings() {
    hideAllScreens(); show("settings");
    document.getElementById("set-controls").value = save.settings.controls;
    document.getElementById("set-manual-shoot").checked = save.settings.manualShoot;
    document.getElementById("set-sound").checked = save.settings.sound;
    document.getElementById("set-shake").checked = save.settings.shake;
  }
  function closeSettings() {
    save.settings.controls = document.getElementById("set-controls").value;
    save.settings.manualShoot = document.getElementById("set-manual-shoot").checked;
    save.settings.sound = document.getElementById("set-sound").checked;
    save.settings.shake = document.getElementById("set-shake").checked;
    saveData(save);
    applyControlVisibility();
    if (state.mode === "paused") { hide("settings"); show("pause"); }
    else { hide("settings"); show("menu"); }
  }

  // ========== WARDROBE ==========
  function openWardrobe() {
    hideAllScreens(); show("wardrobe");
    const grid = document.getElementById("skin-grid");
    grid.innerHTML = "";
    for (const [id, s] of Object.entries(SKINS)) {
      const unlocked = save.unlockedSkins.includes(id);
      const card = document.createElement("div");
      card.className = "skin-card" + (save.currentSkin === id ? " active" : "");
      card.innerHTML = `<div class="preview" style="background:${s.color}"></div>
        <div class="name">${s.name}</div>
        ${unlocked ? "" : `<div class="locked">◆ ${s.price}</div>`}`;
      card.onclick = () => {
        if (!unlocked) return;
        save.currentSkin = id; saveData(save); openWardrobe();
      };
      grid.appendChild(card);
    }
  }

  // ========== SHOP ==========
  function openShop() {
    hideAllScreens(); show("shop");
    document.getElementById("shop-coins").textContent = save.coins;
    const list = document.getElementById("shop-list");
    list.innerHTML = "";
    for (const [id, s] of Object.entries(SKINS)) {
      if (save.unlockedSkins.includes(id) || s.price === 0) continue;
      const card = document.createElement("div");
      card.className = "shop-card";
      card.innerHTML = `<div class="preview" style="width:36px;height:36px;border-radius:50%;background:${s.color};margin:0 auto 6px"></div>
        <div class="name">${s.name}</div><div class="price">◆ ${s.price}</div>`;
      card.onclick = () => {
        if (save.coins >= s.price) {
          save.coins -= s.price;
          save.unlockedSkins.push(id);
          saveData(save);
          tone(700, 0.1, "sine", 0.1);
          openShop();
          updateMenuCoins();
        } else {
          floatText(W/2, H/2, "Not enough ◆", "#f72585");
        }
      };
      list.appendChild(card);
    }
    if (list.children.length === 0) {
      list.innerHTML = `<p style="opacity:0.5;grid-column:1/-1">All skins unlocked</p>`;
    }
  }

  function updateMenuCoins() {
    document.getElementById("menu-coins").textContent = save.coins;
    document.getElementById("coins").textContent = save.coins;
  }

  // ========== GAME FLOW ==========
  function startGame() {
    ensureAudio();
    state.mode = "playing";
    state.time=0; state.kills=0; state.xp=0; state.xpToLevel=35; state.level=1;
    state.combo=1; state.comboTimer=0; state.maxCombo=1; state.shake=0; state.runCoins=0; state.ult=0;
    Object.assign(player, {
      x:W/2, y:H/2, hp:100, maxHp:100, invuln:0, speed:3.35, angle:0,
      passives:{damage:1,attackSpeed:1,area:1,projectileSpeed:1,magnet:1,armor:0,regen:0},
      weapons:[{id:"pulse",cd:0,level:1}]
    });
    enemies=[]; projectiles=[]; xpGems=[]; particles=[]; floatingTexts=[];
    orbitBlades=[]; mines=[]; drones=[]; pickups=[]; boss=null;
    hideAllScreens(); hide("menu"); show("hud");
    applyControlVisibility();
    updateHUD();
  }

  function pauseGame() {
    if (state.mode !== "playing") return;
    state.mode = "paused";
    hide("joystick-zone"); hide("action-buttons");
    show("pause");
  }
  function resumeGame() {
    state.mode = "playing";
    hide("pause"); hide("settings");
    applyControlVisibility();
  }
  function quitToMenu() {
    state.mode = "menu";
    hideAllScreens(); hide("hud"); hide("joystick-zone"); hide("action-buttons");
    show("menu");
    updateMenuCoins();
  }

  function gameOver() {
    state.mode = "gameover";
    state.shake = 14;
    const earned = Math.floor(state.kills * 0.8 + state.time * 0.5 + state.level * 5);
    state.runCoins = earned;
    save.coins += earned;
    if (state.time > save.bestTime) save.bestTime = state.time;
    if (state.kills > save.bestKills) save.bestKills = state.kills;
    saveData(save);
    document.getElementById("go-time").textContent = formatTime(state.time);
    document.getElementById("go-kills").textContent = state.kills;
    document.getElementById("go-lvl").textContent = state.level;
    document.getElementById("go-coins").textContent = earned;
    document.getElementById("best-time").textContent = formatTime(save.bestTime);
    document.getElementById("best-kills").textContent = save.bestKills;
    hide("hud"); hide("joystick-zone"); hide("action-buttons");
    show("gameover");
    tone(80, 0.4, "sawtooth", 0.1, -40);
    updateMenuCoins();
  }

  function updateHUD() {
    document.getElementById("lvl").textContent = state.level;
    document.getElementById("time").textContent = formatTime(state.time);
    document.getElementById("kills").textContent = state.kills;
    document.getElementById("xp-bar").style.width = (state.xp/state.xpToLevel*100)+"%";
    document.getElementById("hp-bar").style.width = (player.hp/player.maxHp*100)+"%";
    document.getElementById("hp-text").textContent = Math.ceil(player.hp)+"/"+player.maxHp;
    document.getElementById("ult-bar").style.width = (state.ult/100*100)+"%";
    document.getElementById("coins").textContent = save.coins;
    const cd = document.getElementById("combo-display");
    if (state.combo > 1) { cd.classList.remove("hidden"); document.getElementById("combo").textContent = state.combo; }
    else cd.classList.add("hidden");
    if (boss && boss.hp > 0) {
      document.getElementById("boss-bar-wrap").classList.remove("hidden");
      document.getElementById("boss-bar").style.width = (boss.hp/boss.maxHp*100)+"%";
      document.getElementById("boss-name").textContent = boss.name || "ELITE";
    } else document.getElementById("boss-bar-wrap").classList.add("hidden");
  }

  function levelUp() {
    state.mode = "levelup";
    state.level++; state.xp = 0;
    state.xpToLevel = Math.floor(35 + state.level * 26);
    const owned = player.weapons.map(w => w.id);
    const choices = [];
    const pool = [...UPGRADES].sort(() => Math.random()-0.5);
    for (const u of pool) {
      if (choices.length >= 3) break;
      if (u.type === "weapon" && (owned.includes(u.id) || owned.length >= 6)) continue;
      choices.push(u);
    }
    while (choices.length < 3) choices.push(UPGRADES.filter(u=>u.type==="passive"||u.type==="instant")[Math.floor(Math.random()*8)]);
    const box = document.getElementById("upgrade-choices");
    box.innerHTML = "";
    choices.forEach(u => {
      const c = document.createElement("div");
      c.className = "upgrade-card";
      c.innerHTML = `<div class="name">${u.name}</div><div class="desc">${u.desc}</div>`;
      c.onclick = () => applyUpgrade(u);
      box.appendChild(c);
    });
    hide("joystick-zone"); hide("action-buttons");
    show("levelup");
    tone(620,0.08,"sine",0.09); tone(820,0.12,"sine",0.07);
  }

  function applyUpgrade(u) {
    if (u.type === "weapon") {
      player.weapons.push({ id:u.id, cd:0, level:1 });
      if (u.id === "blade") for (let i=0;i<2;i++) orbitBlades.push({angle:(Math.PI*2/2)*i, r:50});
      if (u.id === "drone") drones.push({angle:0, r:70, cd:0});
    } else if (u.type === "wlevel") {
      const w = player.weapons[Math.floor(Math.random()*player.weapons.length)];
      if (w) { w.level = Math.min(w.level+1, 5); if (w.id==="blade") orbitBlades.push({angle:Math.random()*6.28,r:50}); }
    } else if (u.type === "passive") {
      if (u.id==="damage") player.passives.damage*=1.2;
      if (u.id==="attackSpeed") player.passives.attackSpeed*=1.18;
      if (u.id==="area") player.passives.area*=1.22;
      if (u.id==="projectileSpeed") player.passives.projectileSpeed*=1.25;
      if (u.id==="magnet") player.passives.magnet*=1.35;
      if (u.id==="maxHp") { player.maxHp+=30; player.hp=Math.min(player.hp+30,player.maxHp); }
      if (u.id==="armor") player.passives.armor+=1;
      if (u.id==="regen") player.passives.regen+=0.4;
      if (u.id==="speed") player.speed*=1.12;
    } else if (u.type === "instant") {
      if (u.id==="heal") player.hp=Math.min(player.hp+45,player.maxHp);
      if (u.id==="bomb") {
        enemies.forEach(e=>{e.hp-=40*player.passives.damage;e.hitFlash=0.2;});
        if (boss) boss.hp-=60*player.passives.damage;
        spawnParticles(player.x,player.y,"#00f5d4",28,7); state.shake=10;
      }
    }
    hide("levelup"); state.mode="playing"; applyControlVisibility(); updateHUD();
  }

  // Buttons
  document.getElementById("btn-start").onclick = startGame;
  document.getElementById("btn-again").onclick = startGame;
  document.getElementById("btn-menu").onclick = quitToMenu;
  document.getElementById("btn-settings").onclick = openSettings;
  document.getElementById("btn-settings-back").onclick = closeSettings;
  document.getElementById("btn-pause-settings").onclick = openSettings;
  document.getElementById("btn-wardrobe").onclick = openWardrobe;
  document.getElementById("btn-wardrobe-back").onclick = () => { hide("wardrobe"); show("menu"); };
  document.getElementById("btn-shop").onclick = openShop;
  document.getElementById("btn-shop-back").onclick = () => { hide("shop"); show("menu"); };
  document.getElementById("btn-pause").onclick = pauseGame;
  document.getElementById("btn-resume").onclick = resumeGame;
  document.getElementById("btn-quit").onclick = quitToMenu;

  // ========== SPAWN ==========
  let spawnTimer=0, bossTimer=45;
  function spawnEnemy() {
    const side=Math.floor(Math.random()*4);
    let x,y;
    if(side===0){x=rand(-30,W+30);y=-40;} else if(side===1){x=W+40;y=rand(-30,H+30);}
    else if(side===2){x=rand(-30,W+30);y=H+40;} else {x=-40;y=rand(-30,H+30);}
    const t=state.time;
    let type="basic",hp=18+t*1.5,speed=1.05+Math.min(t*0.013,1.6),r=11,color="#f72585",score=1,xp=3;
    const roll=Math.random();
    if(t>25&&roll<0.18){type="fast";hp*=0.55;speed*=1.85;r=8;color="#ff6b6b";score=2;xp=4;}
    else if(t>50&&roll<0.28){type="tank";hp*=3.2;speed*=0.5;r=18;color="#7209b7";score=4;xp=8;}
    else if(t>80&&roll<0.36){type="spitter";hp*=1.4;speed*=0.75;r=13;color="#4cc9f0";score=3;xp=6;}
    else if(t>110&&roll<0.42){type="splitter";hp*=1.8;speed*=0.9;r=14;color="#f72585";score=3;xp=7;}
    enemies.push({x,y,r,hp,maxHp:hp,speed,type,color,score,xp,hitFlash:0,shootCd:rand(1.5,3)});
  }
  function spawnBoss() {
    const names=["VOID HERALD","NEON COLOSSUS","ECHO TYRANT","PRISM WARDEN"];
    boss={x:W/2,y:-80,r:32,hp:380+state.time*7,maxHp:380+state.time*7,speed:0.65,color:"#ffd166",
      name:names[Math.floor(Math.random()*names.length)],hitFlash:0,phase:0,shootCd:0};
    state.shake=8; floatText(W/2,H/2-40,"⚠ ELITE INCOMING","#ffd166",18); tone(150,0.3,"sawtooth",0.1); updateHUD();
  }

  // ========== COMBAT ==========
  function findNearest(maxD) {
    let best=null,bestD=maxD;
    for(const e of enemies){const d=dist(player,e);if(d<bestD){bestD=d;best=e;}}
    if(boss&&boss.hp>0){const d=dist(player,boss);if(d<bestD)best=boss;}
    return best;
  }
  function damageEntity(e,amt){ e.hp-=amt; e.hitFlash=0.12; if(e===boss) updateHUD(); }

  function fireWeapons(dt) {
    const autoFire = !save.settings.manualShoot || shootHeld;
    for (const w of player.weapons) {
      const def = WEAPONS[w.id]; if(!def) continue;
      w.cd -= dt * player.passives.attackSpeed;
      if (w.cd > 0) continue;
      if (!autoFire && w.id !== "blade") continue; // blades always spin
      w.cd = def.cd * (1 - (w.level-1)*0.05);
      const dmgMul = player.passives.damage * (1+(w.level-1)*0.14);
      const nearest = findNearest(230*player.passives.area);

      if (["pulse","nova","barrage","drone"].includes(w.id)) {
        const count = (def.count||1) + Math.floor((w.level-1)/2);
        const baseA = nearest ? ang(player,nearest) : player.angle;
        for (let i=0;i<count;i++) {
          let a=baseA;
          if(def.spread) a+=(i-(count-1)/2)*def.spread;
          else if(count>1) a+=(i-(count-1)/2)*0.22;
          projectiles.push({
            x:player.x,y:player.y,
            vx:Math.cos(a)*def.speed*player.passives.projectileSpeed,
            vy:Math.sin(a)*def.speed*player.passives.projectileSpeed,
            r:5, damage:def.dmg*dmgMul, life:def.life, color:def.color, type:w.id,
            aoe:def.aoe?def.aoe*player.passives.area:0
          });
        }
        tone(500+rand(0,80),0.03,"square",0.03);
      }
      if (w.id==="arc") {
        const targets=[...enemies,...(boss&&boss.hp>0?[boss]:[])]
          .filter(e=>dist(player,e)<(def.range||160)*player.passives.area)
          .sort((a,b)=>dist(player,a)-dist(player,b)).slice(0,2+w.level);
        for(const t of targets){
          damageEntity(t,def.dmg*dmgMul);
          projectiles.push({x:player.x,y:player.y,tx:t.x,ty:t.y,life:0.15,color:def.color,type:"lightning",r:0,damage:0});
        }
        if(targets.length) tone(780,0.05,"sawtooth",0.04);
      }
      if (w.id==="beam" && nearest) {
        const a=ang(player,nearest);
        projectiles.push({x:player.x,y:player.y,vx:Math.cos(a)*22,vy:Math.sin(a)*22,r:4,damage:def.dmg*dmgMul,life:0.12,color:def.color,type:"beam",pierce:true});
      }
      if (w.id==="mine") {
        mines.push({x:player.x+rand(-15,15),y:player.y+rand(-15,15),r:10,damage:def.dmg*dmgMul,life:def.life,aoe:def.aoe*player.passives.area,armed:0.35,color:def.color});
      }
    }
    // Blades
    if (player.weapons.some(w=>w.id==="blade")) {
      const bw=player.weapons.find(w=>w.id==="blade");
      const cnt=2+Math.floor((bw.level-1));
      while(orbitBlades.length<cnt) orbitBlades.push({angle:Math.random()*6.28,r:50});
      for(const b of orbitBlades){
        b.angle+=0.1*player.passives.attackSpeed;
        b.r=48*player.passives.area+bw.level*3;
        const bx=player.x+Math.cos(b.angle)*b.r, by=player.y+Math.sin(b.angle)*b.r;
        for(const e of enemies) if(dist({x:bx,y:by},e)<12+e.r) damageEntity(e,6*player.passives.damage*(1+bw.level*0.1));
        if(boss&&boss.hp>0&&dist({x:bx,y:by},boss)<14+boss.r) damageEntity(boss,6*player.passives.damage*(1+bw.level*0.1));
      }
    }
    // Drones
    for(const d of drones){
      d.angle+=0.04; d.cd-=dt;
      if(d.cd<=0){ d.cd=0.7/player.passives.attackSpeed;
        const n=findNearest(200);
        if(n){ const a=ang({x:player.x+Math.cos(d.angle)*d.r,y:player.y+Math.sin(d.angle)*d.r},n);
          projectiles.push({x:player.x+Math.cos(d.angle)*d.r,y:player.y+Math.sin(d.angle)*d.r,vx:Math.cos(a)*7,vy:Math.sin(a)*7,r:4,damage:9*player.passives.damage,life:1.1,color:"#90e0ef",type:"drone"});
        }
      }
    }

    // Ultimate
    if (ultPressed && state.ult >= 100) {
      state.ult = 0; ultPressed = false;
      for (const e of enemies) { e.hp -= 80 * player.passives.damage; e.hitFlash = 0.25; }
      if (boss) boss.hp -= 120 * player.passives.damage;
      spawnParticles(player.x, player.y, "#ffd166", 40, 9);
      state.shake = 14;
      floatText(player.x, player.y - 40, "ULTIMATE", "#ffd166", 18);
      tone(200, 0.25, "sawtooth", 0.12);
      updateHUD();
    }
    ultPressed = false;
  }

  function killEnemy(e, idx) {
    state.kills += e.score||1;
    state.combo = Math.min(state.combo+1, 30);
    state.comboTimer = 2.2;
    if (state.combo > state.maxCombo) state.maxCombo = state.combo;
    state.ult = Math.min(100, state.ult + 3 + (e.score||1));
    xpGems.push({x:e.x,y:e.y,r:5,value:(e.xp||3)*(1+Math.floor(state.combo/5)*0.12),life:14,magnet:false});
    if (Math.random()<0.07) pickups.push({x:e.x,y:e.y,r:9,type:["heal","magnet","bomb"][Math.floor(Math.random()*3)],life:10});
    if (e.type==="splitter" && e.r>8) {
      for(let k=0;k<2;k++) enemies.push({x:e.x+rand(-12,12),y:e.y+rand(-12,12),r:e.r*0.55,hp:e.maxHp*0.35,maxHp:e.maxHp*0.35,speed:e.speed*1.25,type:"basic",color:e.color,score:1,xp:2,hitFlash:0,shootCd:99});
    }
    spawnParticles(e.x,e.y,e.color,9,4); floatText(e.x,e.y-8,"+"+(e.score||1),e.color);
    enemies.splice(idx,1); tone(280+rand(0,160),0.04,"triangle",0.035); updateHUD();
  }

  // ========== UPDATE ==========
  function update(dt) {
    if (state.mode !== "playing") return;
    state.time += dt;
    if (save.settings.shake) state.shake *= 0.88; else state.shake = 0;

    if (state.combo > 1) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = Math.max(1, state.combo-1); state.comboTimer=0.55; updateHUD(); }
    }
    if (player.passives.regen>0 && player.hp<player.maxHp) player.hp=Math.min(player.maxHp, player.hp+player.passives.regen*dt);
    if (player.invuln>0) player.invuln-=dt;

    // Movement
    let mx=0, my=0;
    const mode = save.settings.controls;
    if (mode === "keyboard") {
      if (keys["KeyW"]||keys["ArrowUp"]) my-=1;
      if (keys["KeyS"]||keys["ArrowDown"]) my+=1;
      if (keys["KeyA"]||keys["ArrowLeft"]) mx-=1;
      if (keys["KeyD"]||keys["ArrowRight"]) mx+=1;
      const len=Math.hypot(mx,my)||1;
      player.x += (mx/len)*player.speed;
      player.y += (my/len)*player.speed;
      if (mx||my) player.angle = Math.atan2(my,mx);
    } else if (mode === "joystick") {
      player.x += joy.dx * player.speed;
      player.y += joy.dy * player.speed;
      if (joy.dx||joy.dy) player.angle = Math.atan2(joy.dy, joy.dx);
    } else {
      // auto follow mouse/touch
      const dx=mouse.x-player.x, dy=mouse.y-player.y, d=Math.hypot(dx,dy);
      if (d>10) { player.x+=(dx/d)*player.speed; player.y+=(dy/d)*player.speed; player.angle=Math.atan2(dy,dx); }
    }
    player.x=clamp(player.x,18,W-18); player.y=clamp(player.y,18,H-18);

    // Spawn
    spawnTimer-=dt;
    const rate=Math.max(0.12, 0.88-state.time*0.007);
    if(spawnTimer<=0){ for(let i=0;i<1+Math.floor(state.time/35);i++) spawnEnemy(); spawnTimer=rate; }
    bossTimer-=dt;
    if(bossTimer<=0 && (!boss||boss.hp<=0)){ spawnBoss(); bossTimer=48+Math.random()*22; }

    fireWeapons(dt);

    // Projectiles
    for(let i=projectiles.length-1;i>=0;i--){
      const p=projectiles[i]; p.life-=dt;
      if(p.type==="lightning"){ if(p.life<=0) projectiles.splice(i,1); continue; }
      p.x+=p.vx; p.y+=p.vy;
      if(p.life<=0||p.x<-50||p.x>W+50||p.y<-50||p.y>H+50){ projectiles.splice(i,1); continue; }
      if(p.enemy){
        if(dist(p,player)<p.r+player.r && player.invuln<=0){
          player.hp-=Math.max(1,p.damage-player.passives.armor); player.invuln=0.5; state.shake=5;
          projectiles.splice(i,1);
          if(player.hp<=0){player.hp=0;gameOver();return;} updateHUD();
        }
        continue;
      }
      let hit=false;
      for(let j=enemies.length-1;j>=0;j--){
        const e=enemies[j];
        if(dist(p,e)<p.r+e.r){
          damageEntity(e,p.damage); spawnParticles(p.x,p.y,p.color,4,2.5);
          if(p.aoe) for(const e2 of enemies) if(e2!==e&&dist(p,e2)<p.aoe) damageEntity(e2,p.damage*0.55);
          if(!p.pierce){projectiles.splice(i,1);hit=true;break;}
        }
      }
      if(hit) continue;
      if(boss&&boss.hp>0&&dist(p,boss)<p.r+boss.r){ damageEntity(boss,p.damage); if(!p.pierce) projectiles.splice(i,1); }
    }

    // Mines
    for(let i=mines.length-1;i>=0;i--){
      const m=mines[i]; m.life-=dt; m.armed-=dt;
      if(m.life<=0){mines.splice(i,1);continue;}
      if(m.armed>0) continue;
      let trig=enemies.some(e=>dist(m,e)<m.aoe*0.55) || (boss&&boss.hp>0&&dist(m,boss)<m.aoe*0.55);
      if(trig){
        enemies.forEach(e=>{if(dist(m,e)<m.aoe) damageEntity(e,m.damage);});
        if(boss&&boss.hp>0&&dist(m,boss)<m.aoe) damageEntity(boss,m.damage);
        spawnParticles(m.x,m.y,m.color,18,6); state.shake=6; tone(180,0.12,"sawtooth",0.07); mines.splice(i,1);
      }
    }

    // Enemies
    for(let i=enemies.length-1;i>=0;i--){
      const e=enemies[i]; if(e.hitFlash>0) e.hitFlash-=dt;
      const a=ang(e,player); e.x+=Math.cos(a)*e.speed; e.y+=Math.sin(a)*e.speed;
      if(e.type==="spitter"){ e.shootCd-=dt;
        if(e.shootCd<=0&&dist(e,player)<280){ e.shootCd=2.2; const sa=ang(e,player);
          projectiles.push({x:e.x,y:e.y,vx:Math.cos(sa)*4.2,vy:Math.sin(sa)*4.2,r:6,damage:11,life:2.4,color:"#4cc9f0",type:"enemyShot",enemy:true});
        }
      }
      if(dist(e,player)<e.r+player.r && player.invuln<=0){
        let dmg=e.type==="tank"?14:e.type==="fast"?8:10;
        dmg=Math.max(1,dmg-player.passives.armor);
        player.hp-=dmg; player.invuln=0.6; state.shake=7;
        spawnParticles(player.x,player.y,"#f72585",7,3); tone(110,0.08,"sawtooth",0.06);
        if(player.hp<=0){player.hp=0;gameOver();return;} updateHUD();
      }
      if(e.hp<=0) killEnemy(e,i);
    }

    // Boss
    if(boss&&boss.hp>0){
      boss.phase+=dt; if(boss.hitFlash>0) boss.hitFlash-=dt;
      const a=ang(boss,player); boss.x+=Math.cos(a)*boss.speed; boss.y+=Math.sin(a)*boss.speed;
      boss.shootCd-=dt;
      if(boss.shootCd<=0){ boss.shootCd=1.35;
        for(let k=0;k<8;k++){ const sa=(Math.PI*2/8)*k+boss.phase;
          projectiles.push({x:boss.x,y:boss.y,vx:Math.cos(sa)*3,vy:Math.sin(sa)*3,r:7,damage:14,life:3,color:"#ffd166",type:"enemyShot",enemy:true});
        }
      }
      if(dist(boss,player)<boss.r+player.r && player.invuln<=0){
        player.hp-=Math.max(1,15-player.passives.armor); player.invuln=0.75; state.shake=9;
        if(player.hp<=0){player.hp=0;gameOver();return;} updateHUD();
      }
      if(boss.hp<=0){
        state.kills+=25; state.ult=Math.min(100,state.ult+25);
        for(let k=0;k<5;k++) xpGems.push({x:boss.x+rand(-25,25),y:boss.y+rand(-25,25),r:8,value:14,life:16,magnet:false});
        spawnParticles(boss.x,boss.y,"#ffd166",35,8); floatText(boss.x,boss.y,"ELITE DOWN","#ffd166",18);
        state.shake=12; boss=null; tone(300,0.2,"square",0.09); updateHUD();
      }
    }

    // XP
    const magR=48*player.passives.magnet;
    for(let i=xpGems.length-1;i>=0;i--){
      const g=xpGems[i]; g.life-=dt; const dd=dist(g,player);
      if(dd<magR) g.magnet=true;
      if(g.magnet){const a=ang(g,player); g.x+=Math.cos(a)*8; g.y+=Math.sin(a)*8;}
      if(dd<player.r+9){ state.xp+=g.value; xpGems.splice(i,1); tone(860,0.03,"sine",0.03);
        if(state.xp>=state.xpToLevel) levelUp(); updateHUD(); continue; }
      if(g.life<=0) xpGems.splice(i,1);
    }

    // Pickups
    for(let i=pickups.length-1;i>=0;i--){
      const p=pickups[i]; p.life-=dt;
      if(dist(p,player)<player.r+p.r+3){
        if(p.type==="heal"){player.hp=Math.min(player.maxHp,player.hp+28); floatText(player.x,player.y-25,"+HP","#4ade80");}
        else if(p.type==="magnet"){xpGems.forEach(g=>g.magnet=true); floatText(player.x,player.y-25,"MAGNET","#00f5d4");}
        else if(p.type==="bomb"){enemies.forEach(e=>{e.hp-=50;e.hitFlash=0.2;}); if(boss)boss.hp-=70; spawnParticles(player.x,player.y,"#f72585",22,6); state.shake=8; floatText(player.x,player.y-25,"PURGE","#f72585");}
        pickups.splice(i,1); updateHUD(); continue;
      }
      if(p.life<=0) pickups.splice(i,1);
    }

    for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx;p.y+=p.vy;p.vx*=p.drag;p.vy*=p.drag;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
    for(let i=floatingTexts.length-1;i>=0;i--){floatingTexts[i].y+=floatingTexts[i].vy;floatingTexts[i].life-=dt;if(floatingTexts[i].life<=0)floatingTexts.splice(i,1);}
  }

  // ========== RENDER ==========
  function draw() {
    ctx.save();
    if(state.shake>0.3) ctx.translate((Math.random()-0.5)*state.shake,(Math.random()-0.5)*state.shake);

    const bg=ctx.createRadialGradient(W/2,H/2,0,W/2,H/2,H*0.85);
    bg.addColorStop(0,"#0a1525"); bg.addColorStop(1,"#02040a");
    ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);

    ctx.fillStyle="rgba(140,210,255,0.2)";
    for(let i=0;i<65;i++){ const sx=(i*71+state.time*3)%W, sy=(i*97+30)%H; ctx.fillRect(sx,sy,i%5===0?2:1,i%5===0?2:1); }

    for(const g of xpGems){ ctx.beginPath();ctx.arc(g.x,g.y,g.r+4,0,Math.PI*2);ctx.fillStyle="rgba(0,245,212,0.15)";ctx.fill();
      ctx.beginPath();ctx.arc(g.x,g.y,g.r,0,Math.PI*2);ctx.fillStyle="#00f5d4";ctx.fill(); }
    for(const p of pickups){ const cols={heal:"#4ade80",magnet:"#00f5d4",bomb:"#f72585"};
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=cols[p.type]||"#fff";ctx.fill(); }
    for(const m of mines){ ctx.beginPath();ctx.arc(m.x,m.y,m.r,0,Math.PI*2);ctx.fillStyle=m.armed>0?"#555":m.color;ctx.fill(); }

    for(const p of projectiles){
      if(p.type==="lightning"){ ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.tx,p.ty);ctx.strokeStyle=p.color;ctx.lineWidth=2.5;ctx.globalAlpha=Math.max(0,p.life*6);ctx.stroke();ctx.globalAlpha=1;continue; }
      ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=p.color;ctx.fill();
    }
    for(const b of orbitBlades){ const bx=player.x+Math.cos(b.angle)*b.r,by=player.y+Math.sin(b.angle)*b.r;
      ctx.beginPath();ctx.arc(bx,by,7,0,Math.PI*2);ctx.fillStyle="#f72585";ctx.fill(); }
    for(const d of drones){ const dx=player.x+Math.cos(d.angle)*d.r,dy=player.y+Math.sin(d.angle)*d.r;
      ctx.beginPath();ctx.arc(dx,dy,8,0,Math.PI*2);ctx.fillStyle="#90e0ef";ctx.fill(); }

    for(const e of enemies){
      ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,Math.PI*2);ctx.fillStyle=e.hitFlash>0?"#fff":e.color;ctx.fill();
    }
    if(boss&&boss.hp>0){
      ctx.beginPath();ctx.arc(boss.x,boss.y,boss.r+10,0,Math.PI*2);ctx.fillStyle="rgba(255,209,102,0.12)";ctx.fill();
      ctx.beginPath();ctx.arc(boss.x,boss.y,boss.r,0,Math.PI*2);ctx.fillStyle=boss.hitFlash>0?"#fff":boss.color;ctx.fill();
    }

    // Player with skin
    const inv=player.invuln>0&&Math.floor(player.invuln*12)%2===0;
    if(!inv){
      const col = SKINS[save.currentSkin]?.color || "#00f5d4";
      ctx.beginPath();ctx.arc(player.x,player.y,player.r+10,0,Math.PI*2);ctx.fillStyle=col+"22";ctx.fill();
      ctx.beginPath();ctx.arc(player.x,player.y,player.r,0,Math.PI*2);ctx.fillStyle=col;ctx.fill();
      ctx.beginPath();ctx.arc(player.x+Math.cos(player.angle)*4,player.y+Math.sin(player.angle)*4,4.5,0,Math.PI*2);ctx.fillStyle="#fff";ctx.fill();
    }

    for(const p of particles){ ctx.globalAlpha=p.life/p.max; ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fillStyle=p.color;ctx.fill(); }
    ctx.globalAlpha=1;
    ctx.textAlign="center";
    for(const t of floatingTexts){ ctx.globalAlpha=Math.max(0,t.life); ctx.font=`bold ${t.size||14}px Orbitron,sans-serif`; ctx.fillStyle=t.color; ctx.fillText(t.text,t.x,t.y); }
    ctx.globalAlpha=1; ctx.textAlign="left";
    ctx.restore();
  }

  // ========== LOOP ==========
  function resize(){
    const maxW=Math.min(window.innerWidth,520), maxH=window.innerHeight, aspect=W/H;
    let cw=maxW, ch=maxW/aspect; if(ch>maxH){ch=maxH;cw=maxH*aspect;}
    canvas.style.width=cw+"px"; canvas.style.height=ch+"px";
    canvas.width=W*dpr; canvas.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  window.addEventListener("resize", resize); resize();

  let last=performance.now();
  function loop(now){
    const dt=Math.min((now-last)/1000,0.05); last=now;
    update(dt); draw();
    requestAnimationFrame(loop);
  }

  // Init UI
  document.getElementById("best-time").textContent = formatTime(save.bestTime);
  document.getElementById("best-kills").textContent = save.bestKills;
  updateMenuCoins();
  document.title = "SQMUSIC | Games";
  requestAnimationFrame(loop);
})();
