let lastHitStopT = 0;
let _nextEnemyId = 1;
const _combatGridBuf = [];

function resetCombatGlobals() {
  lastHitStopT = 0;
  _nextEnemyId = 1;
  try { runDamageBySource = {}; } catch (_) {}
  try { runEssencesGained = 0; } catch (_) {}
}

function pushCallout(x, y, text, life = 1.4, color = '#ffd23f', size = 12) {
  texts.push({ x, y, txt: text, life, maxLife: life, color, size, isCallout: true });
}

function pushDamageNumber(e, dmg, crit, color) {
  if (typeof GFX_SETTINGS !== 'undefined') {
    if (GFX_SETTINGS.dmgNumbers === 'off') return;
    if (GFX_SETTINGS.dmgNumbers === 'crit' && !crit) return;
  }
  const now = typeof time !== 'undefined' ? time : performance.now() / 1000;
  const resolvedColor = crit ? '#ffd23f' : (color || '#ffffff');
  const resolvedSize = crit ? 16 : 11;
  const pop = e && e._dmgPop;
  if (pop && pop.entry && pop.entry.life > 0 && now - pop.t >= 0 && now - pop.t <= 0.15 && texts.indexOf(pop.entry) !== -1) {
    pop.sum += dmg;
    pop.crit = pop.crit || !!crit;
    pop.t = now;
    pop.entry.txt = '' + pop.sum + (pop.crit ? '!' : '');
    pop.entry.life = 0.75;
    pop.entry.maxLife = 0.75;
    pop.entry.x = e.x + rand(-6, 6);
    pop.entry.y = e.y - e.r * 2.2 - 10;
    if (pop.crit) {
      pop.entry.color = '#ffd23f';
      pop.entry.size = 16;
    }
    return;
  }
  const entry = {
    x: e.x + rand(-10, 10),
    y: e.y - e.r * 2.2 - 10,
    txt: '' + dmg + (crit ? '!' : ''),
    life: 0.75,
    maxLife: 0.75,
    color: resolvedColor,
    size: resolvedSize,
    _dmgAgg: true,
  };
  texts.push(entry);
  if (e) e._dmgPop = { t: now, sum: dmg, crit: !!crit, entry };
}

function spawnPos(minD, maxD, r) {
  const z = (cam && cam.zoom) || 1;
  const adjMin = minD / Math.min(1, z);
  const adjMax = maxD / Math.min(1, z);
  for (let i = 0; i < 40; i++) {
    const a = rand(0, Math.PI * 2), d = rand(adjMin, adjMax);
    const x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d;
    if (x < 70 || y < 110 || x > WORLD.w - 70 || y > WORLD.h - 50) continue;
    if (!blocked(x, y, r)) return { x, y };
  }
  return { x: clamp(player.x + rand(-500, 500), 80, WORLD.w - 80), y: clamp(player.y + rand(-400, 400), 120, WORLD.h - 60) };
}

function spawnEnemy(kind, at, opts = {}) {
  let type = kind, scaleMul = 1, hpMul = 1, extra = {};
  if (kind === 'small_worm') type = 'worm';
  if (kind === 'bigslime') { type = 'slime'; scaleMul = 1.7; hpMul = 3.5; extra.big = true; }
  if (kind === 'minislime') { type = 'slime'; scaleMul = 0.7; hpMul = 0.36; extra.mini = true; }
  const d = MON[type] || MON.slime;
  const eliteChance = waveEvent === 'golden' ? 0.28 : waveEvent === 'bloodmoon' ? 0.18 : Math.min(0.22, 0.05 + Math.max(0, wave - 4) * 0.01);
  const elite = Boolean(opts.forceElite || (!opts.noElite && !isBossType(type) && type !== 'goblin' && (wave >= 4 || waveEvent === 'golden' || waveEvent === 'bloodmoon') && Math.random() < eliteChance));
  const ELITE_TRAITS = [
    { id: 'vampiric', label: 'Vampírico', col: '#ff4268' },
    { id: 'teleporter', label: 'Dimensional', col: '#c844ff' },
    { id: 'armored', label: 'Encouraçado', col: '#9aa0a8' },
    { id: 'volatile', label: 'Volátil', col: '#ff7a29' },
    { id: 'frost', label: 'Glacial', col: '#62f6ff' },
  ];
  const eliteTrait = elite ? pick(ELITE_TRAITS) : null;
  if (elite) {
    scaleMul *= 1.32;
    hpMul *= (eliteTrait.id === 'armored' ? 3.8 : 2.9);
  }
  if (opts.bounty) { scaleMul *= 1.65; hpMul *= 6.5; extra.bounty = true; extra.bountyT = 22; }
  if (waveEvent === 'mega_horde' && !isBossType(type)) { hpMul *= 0.72; }
  const pos = at || (type === 'flower' ? spawnPos(260, 480, 40) : spawnPos(Math.max(W, H) * 0.55, Math.max(W, H) * 0.7, 30));

  // Escalonamento suave por onda e dificuldade (sem punir atributos do jogador)
  const diff = DIFFICULTY_MODES[difficultyIdx] || DIFFICULTY_MODES[0];
  const hpScale = (1.05 + Math.max(0, wave - 1) * 0.32 + Math.pow(Math.max(0, wave - 2), 1.52) * 0.15) * diff.hpMul;
  const hp = Math.max(2, Math.round(d.hp * hpMul * (isBossType(type) ? diff.hpMul : hpScale)));
  const spdScale = Math.min(1.65, (1.05 + Math.min(wave, 24) * 0.022) * diff.spdMul * (extra.mini ? 1.25 : 1) * (waveEvent === 'swarm' ? 1.15 : 1) * (waveEvent === 'bloodmoon' ? 1.18 : 1) * (waveEvent === 'mega_horde' ? 1.20 : 1) * (1 + 0.08 * ((typeof stats !== 'undefined' && stats && stats.curse) || 0)));
  const scaledDmg = d.dmg + (wave >= 5 ? 1 : 0) + (wave >= 10 && (elite || isBossType(type)) ? 1 : 0) + (wave >= 16 ? 1 : 0) + (waveEvent === 'bloodmoon' ? 1 : 0);

  const e = {
    id: _nextEnemyId++,
    type, x: pos.x, y: pos.y, vx: 0, vy: 0, kx: 0, ky: 0, hp, maxHp: hp,
    r: d.r * scaleMul, scale: d.scale * scaleMul, speed: d.speed * spdScale,
    dmg: scaledDmg, xp: Math.ceil(d.xp * (elite ? 2.4 : 1) * (waveEvent === 'swarm' ? 1.25 : 1) * (waveEvent === 'bloodmoon' ? 1.8 : 1) * (waveEvent === 'mega_horde' ? 2.2 : 1)),
    score: Math.round(d.score * hpMul * (waveEvent === 'bloodmoon' ? 1.5 : 1)),
    t: rand(0, 10), row: 2, hurt: 0, spawn: opts.instant ? 0 : 0.7, act: rand(1.1, 2.6), mode: 'move', slow: 0, freezeT: 0,
    poisonT: 0, poisonDmg: 0, poisonTick: 0, shieldOn: false,
    elite, eliteTrait, fireHit: 0, ...extra,
  };
  if (type === 'goblin') {
    e.escapeT = 16;
    e.coinT = 0.6;
  }
  if (isBossType(type)) {
    if (!opts.secondaryBoss) bossCount++;
    const bossWaveScale = 1.2 + Math.max(0, wave - 5) * 0.22 + Math.pow(Math.max(0, bossCount - 1), 1.25) * 0.35;
    e.hp = e.maxHp = Math.round((d.hp + Math.max(0, bossCount - 1) * 140) * bossWaveScale * diff.hpMul * (opts.secondaryBoss ? 0.72 : 1));
    e.phase = 'chase'; e.pt = 2.4; e.cycle = 0; e.spawn = 1.2;
    if (type === 'aether_slider') { e.phase = 'hover'; e.pt = 1.1; SFX.bossAwake(); }
    if (!boss || boss.dead || boss.hp <= 0 || (!opts.secondaryBoss && e.hp > boss.hp)) {
      boss = e;
    }
  }
  enemies.push(e);
  return e;
}

// =====================================================================
//  COMBO FEVER & SINERGIAS ÉPICAS (Loop de Dopamina Roguelite)
// =====================================================================
const FEVER_TIERS = [
  { min: 0,   tier: 0, label: '',            col: '#f7d67e', atkBonus: 0.00, critBonus: 0.00, spdBonus: 0.00, magBonus: 0 },
  { min: 10,  tier: 1, label: 'AQUECIDO',    col: '#ffb347', atkBonus: 0.10, critBonus: 0.05, spdBonus: 0.05, magBonus: 30 },
  { min: 25,  tier: 2, label: 'IMPARÁVEL',   col: '#ff6b4a', atkBonus: 0.20, critBonus: 0.10, spdBonus: 0.10, magBonus: 70 },
  { min: 50,  tier: 3, label: 'FEBRE ARENA!',col: '#ffd23f', atkBonus: 0.30, critBonus: 0.18, spdBonus: 0.16, magBonus: 140 },
  { min: 100, tier: 4, label: 'MODO DEUS!',  col: '#62f6ff', atkBonus: 0.45, critBonus: 0.25, spdBonus: 0.22, magBonus: 240 },
];

function getFeverBonus(p) {
  const c = p ? (p.combo || 0) : 0;
  for (let i = FEVER_TIERS.length - 1; i >= 0; i--) {
    if (c >= FEVER_TIERS[i].min) return FEVER_TIERS[i];
  }
  return FEVER_TIERS[0];
}

const SYNERGIES = [
  { id: 'solar_storm',     name: 'TEMPESTADE SOLAR',     col: '#ffb830', icon: 'S_Fire02',   parts: ['fire', 'bolt'],     req: () => stats.fire >= 3 && stats.bolt >= 3,     desc: 'Bolas de Fogo disparam Raios em Cadeia!' },
  { id: 'cosmic_zero',     name: 'ZERO CÓSMICO',         col: '#62f6ff', icon: 'S_Ice01',    parts: ['ice', 'wave'],      req: () => stats.ice >= 3 && stats.wave >= 3,      desc: 'Ondas Cósmicas estilhaçam inimigos congelados!' },
  { id: 'blood_vortex',    name: 'VÓRTICE SANGUINÁRIO',  col: '#c844ff', icon: 'S_Magic04',  parts: ['vortex', 'venom'],  req: () => stats.vortex >= 2 && stats.venom >= 2,  desc: 'Vórtices explodem em Novas Tóxicas!' },
  { id: 'infinity_blades', name: 'LÂMINAS DO INFINITO',  col: '#ff52d9', icon: 'S_Axe03',    parts: ['phantom', 'axe'],   req: () => stats.phantom >= 3 && stats.axe >= 3,   desc: 'Machados invocam Adagas Fantasmas no retorno!' },
  { id: 'gravity_crush',   name: 'COLAPSO GRAVITACIONAL',col: '#ffd23f', icon: 'S_Earth01',  parts: ['earth', 'critNova'],req: () => stats.earth >= 3 && stats.critNova >= 2,desc: 'Tremores puxam a horda e detonam Críticos!' },
  { id: 'thermal_shock',   name: 'CHOQUE TÉRMICO',       col: '#c844ff', icon: 'S_Fire02',   parts: ['fire', 'ice'],      req: () => stats.fire >= 5 && stats.ice >= 4,      desc: 'Bolas de Fogo causam dano bônus e desaceleram inimigos!' },
  { id: 'thunder_freeze',  name: 'RAIO GLACIAL',         col: '#7ef4ff', icon: 'S_Light02',  parts: ['bolt', 'infTime'],  req: () => stats.bolt >= 5 && stats.infTime >= 1,  desc: 'Raios em Cadeia congelam inimigos atingidos!' },
  { id: 'runic_storm',     name: 'Tempestade Rúnica',    col: '#ff9e44', icon: 'I_Bouncer',  parts: ['bouncer', 'cross_blades'], req: () => (stats.bouncer || 0) >= 1 && (stats.cross_blades || 0) >= 1, desc: 'Lâminas Cardeais ricocheteiam 1x nas bordas e Runas soltam estilhaços ao quicar!' },
];

function getSynergyHint(upgradeId) {
  if (!upgradeId || !stats) return null;
  for (const syn of SYNERGIES) {
    if (!syn.parts || !syn.parts.includes(upgradeId)) continue;
    const unlocked = (player && player.synergies && player.synergies.has(syn.id)) || syn.req();
    if (unlocked) continue;
    const partnerId = syn.parts.find(id => id !== upgradeId);
    const owned = ((typeof ups !== 'undefined' && ups && ups[partnerId]) || 0) >= 1 || ((stats[partnerId] || 0) >= 1);
    if (owned) {
      const partnerU = typeof UPGRADES !== 'undefined' ? UPGRADES.find(u => u.id === partnerId) : null;
      return { name: syn.name, partnerName: partnerU ? partnerU.name : partnerId, col: syn.col };
    }
  }
  return null;
}

function checkSynergies() {
  if (!player) return;
  if (!player.synergies) player.synergies = new Set();
  for (const syn of SYNERGIES) {
    if (!player.synergies.has(syn.id) && syn.req()) {
      player.synergies.add(syn.id);
      if (SFX.synergy) SFX.synergy(); else SFX.shrine();
      if (typeof GPU_FX !== 'undefined') {
        GPU_FX.shockwave(player.x, player.y - 30, 380, 0.055, 0.55);
        GPU_FX.zoomPunch(0.06);
        GPU_FX.chroma(0.014);
        GPU_FX.flash(1, 0.9, 0.5, 0.22);
      }
      fxRings.push({ kind: 'nova', x: player.x, y: player.y - 24, r: 20, maxR: 220, life: 0.45, max: 0.45, col: syn.col });
      burst(player.x, player.y - 30, syn.col, 32, 320, 'spark');
      banner = { txt: '⚡ SINERGIA DESPERTA!', sub: syn.name + ' — ' + syn.desc, life: 3.0, max: 3.0, small: false };
    }
  }
}

function charThemeHex() {
  if (!player) return '#ffe042';
  const wt = player.char.weaponType;
  if (wt === 'void_blade') return '#4fe3ff';
  if (wt === 'saber') return '#ffe08a';
  if (wt === 'orange') return '#ff8a14';
  if (wt === 'star') return '#ffe042';
  return (typeof SABER_COLORS !== 'undefined' && SABER_COLORS[saberColorIndex]) ? SABER_COLORS[saberColorIndex].hex : '#ffe042';
}

function damageEnemy(e, dmg, fromX, fromY, power = 380, opts = {}) {
  if (e.dead || e.spawn > 0 || e.invul || e.burrowed) return false;
  if ((e.type === 'ghost' || e.type === 'necro_boss') && e.faded) return false;
  dmg = Math.max(1, Math.round(dmg));
  let crit = false;
  const pref = (player && player.prefix) || null;
  const feverCrit = player ? getFeverBonus(player).critBonus : 0;
  const charCrit = (player && player.char && player.char.id === 'nyx') ? 0.08 : 0;
  const noirCrit = (player && player.inNoirLight) ? 0.12 : 0;
  const critChance = stats.crit + charCrit + noirCrit + (pref ? pref.critAdd : 0) + feverCrit;
  if (!opts.noCrit && Math.random() < critChance) {
    dmg *= 2; crit = true;
    burst(e.x, e.y - e.r, '#ffe042', 12, 260, 'spark');
    if (!opts.silent && SFX.critHit) SFX.critHit();
  }
  if (pref && pref.dmgMul && !opts.noCrit) { dmg = Math.max(1, Math.round(dmg * pref.dmgMul)); }
  if (pref && pref.kbMul && power) { power *= pref.kbMul; }
  if (pref && pref.id === 'mythical' && player && !player.ult && player.ultMeter < 100) { player.ultMeter = Math.min(100, player.ultMeter + 0.6 * (stats.furyMul || 1)); }
  if (stats.infPower) dmg = Math.ceil(dmg * (1 + 0.25 * stats.infPower));
  if (stats.bloodOrb && player && player.hp <= stats.maxHp * 0.5) dmg = Math.ceil(dmg * (1 + 0.20 * stats.bloodOrb));
  if (e.type === 'twilight_lich' && (e.lichShields || 0) > 0) {
    dmg = Math.max(1, Math.ceil(dmg * 0.35));
    if (!opts.isPoison) {
      e.lichShieldDmg = (e.lichShieldDmg || 0) + dmg;
      if (e.lichShieldDmg >= Math.max(12, Math.round(e.maxHp * 0.08))) {
        e.lichShields--; e.lichShieldDmg = 0;
        SFX.shieldBreak();
        if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(e.x, e.y - 30, 180, 0.035, 0.32);
        fxRings.push({ kind: 'nova', x: e.x, y: e.y - 30, r: 16, maxR: 110, life: 0.3, max: 0.3, col: '#ffe042' });
        pushCallout(e.x, e.y - 80, 'ESCUDO DO LICH QUEBRADO!', 1.1, '#ffe042', 11);
      }
    }
  }
  if (e.eliteTrait && e.eliteTrait.id === 'armored') {
    dmg = Math.max(1, Math.ceil(dmg * 0.75));
  }
  if (e.shieldOn && !opts.ignoreShield) {
    dmg = Math.max(1, Math.ceil(dmg * 0.4));
    power *= 0.25;
  }
  if (isBossType(e.type)) {
    const maxHit = Math.max(12, Math.ceil(e.maxHp * 0.07));
    if (dmg > maxHit) dmg = maxHit + Math.ceil((dmg - maxHit) * 0.2);
  }
  dmg = Math.max(1, Math.round(dmg));
  totalDamageDealt += dmg;
  const src = opts.source || 'attack';
  if (typeof runDamageBySource === 'object' && runDamageBySource !== null) {
    runDamageBySource[src] = (runDamageBySource[src] || 0) + dmg;
  }
  if (isBossType(e.type) && !opts.isPoison && !opts.isNova && player && player.combo > 0) {
    player.comboT = Math.max(player.comboT, 1.8);
  }
  e.hp -= dmg;
  if (isBossType(e.type) && !e.enragedTriggered && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
    e.enragedTriggered = true;
    SFX.bossAwake();
    shake = Math.max(shake, 8);
    if (typeof addTrauma === 'function') addTrauma(0.55);
    if (typeof GPU_FX !== 'undefined') {
      GPU_FX.shockwave(e.x, e.y - 20, 400, 0.055, 0.55);
      GPU_FX.chroma(0.014);
      GPU_FX.zoomPunch(0.055);
    }
    fxRings.push({ kind: 'nova', x: e.x, y: e.y - 20, r: 20, maxR: 220, life: 0.45, max: 0.45, col: '#ff3040' });
    pushCallout(e.x, e.y - 95, '🔥 CHEFE ENFURECIDO!', 1.8, '#ff385c', 15);
  }
  e.hurt = 0.18;
  if (stats.venom > 0 && !opts.isPoison) {
    e.poisonT = 3.2 + stats.venom * 0.5;
    e.poisonDmg = Math.max(e.poisonDmg || 0, stats.venom + Math.floor(stats.dmg * 0.35));
  }
  if (fromX !== undefined) {
    const a = Math.atan2(e.y - fromY, e.x - fromX);
    const res = isBossType(e.type) ? 0.015 : e.type === 'golem' || e.type === 'bigworm' || e.type === 'flower' ? 0.18 : e.big ? 0.4 : 1;
    e.kx += Math.cos(a) * power * res; e.ky += Math.sin(a) * power * res;
  }
  burst(e.x, e.y - e.r, '#ffffff', 4, 180, 'spark');
  burst(e.x, e.y - e.r, opts.color || charThemeHex(), 5, 210, 'spark');
  pushDamageNumber(e, dmg, crit, opts.isPoison ? '#7dff7a' : '#ffffff');
  if (crit && (stats.critNova > 0 || dmg >= 8) && !opts.isNova && typeof GPU_FX !== 'undefined') {
    GPU_FX.shockwave(e.x, e.y - 16, 140, 0.022, 0.25);
    GPU_FX.chroma(0.004);
    GPU_FX.zoomPunch(0.018);
  }
  if (crit && stats.infPower && !opts.isNova) {
    const infR = 95;
    fxRings.push({ kind: 'nova', x: e.x, y: e.y - 16, r: 10, maxR: infR, life: 0.25, max: 0.25, col: '#c844ff' });
    const infDmg = Math.max(1, Math.round(dmg * 0.35));
    const infCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(e.x, e.y, infR + 48, _combatGridBuf).slice() : enemies;
    for (let i = 0; i < infCand.length; i++) {
      const o = infCand[i];
      if (o && !o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < infR + o.r) {
        damageEnemy(o, infDmg, e.x, e.y, 180, { color: '#c844ff', noFreeze: true, silent: true, noCrit: true, isNova: true, source: 'infPower' });
      }
    }
  }
  if (crit && stats.critNova > 0 && !opts.isNova) {
    const nr = 75 + stats.critNova * 20;
    fxRings.push({ kind: 'nova', x: e.x, y: e.y - e.r * 0.5, r: 10, maxR: nr, life: 0.25, max: 0.25, col: '#d26bff' });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_b', e.x, e.y - e.r * 0.5, { size: Math.max(96, nr * 1.15) });
    const mul = [0, 0.25, 0.45, 0.65][Math.min(3, stats.critNova)];
    const ndmg = Math.max(1, Math.round(dmg * mul));
    const cand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(e.x, e.y, nr + 48, _combatGridBuf).slice() : enemies;
    for (let i = 0; i < cand.length; i++) {
      const o = cand[i];
      if (o && !o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < nr + o.r) {
        damageEnemy(o, ndmg, e.x, e.y, 200, { color: '#d26bff', noFreeze: true, silent: true, noCrit: true, isNova: true, source: 'critNova' });
      }
    }
  }
  if (stats.ricochet > 0 && !opts.isRicochet && !opts.isPoison && !opts.isNova && Math.random() < stats.ricochet * 0.24) {
    let ricTarget = null, rDist = 240;
    const ricCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(e.x, e.y, rDist + 48, _combatGridBuf) : enemies;
    for (let i = 0; i < ricCand.length; i++) {
      const o = ricCand[i];
      if (!o || o === e || o.dead || o.spawn > 0 || ((o.type === 'ghost' || o.type === 'necro_boss') && o.faded)) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (d < rDist) { rDist = d; ricTarget = o; }
    }
    if (ricTarget) {
      bolts.push({ pts: [e.x, e.y - e.r, ricTarget.x, ricTarget.y - ricTarget.r], life: 0.18 });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('lightning', ricTarget.x, ricTarget.y - ricTarget.r * 0.6, { size: 74 });
      damageEnemy(ricTarget, Math.max(1, Math.round(dmg * 0.65)), e.x, e.y, 140, { color: '#5be8ff', noFreeze: true, silent: true, isRicochet: true, source: 'ricochet' });
    }
  }
  if (opts.source === 'nyx_blade' && !e.dead && e.hp > 0) {
    e.voidMarks = (e.voidMarks || 0) + 1;
    if (e.voidMarks >= 3) {
      e.voidMarks = 0;
      burst(e.x, e.y - e.r, '#4fe3ff', 14, 240, 'diamond');
      fxRings.push({ kind: 'nova', x: e.x, y: e.y - e.r * 0.5, r: 8, maxR: 72, life: 0.24, max: 0.24, col: '#4fe3ff' });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('void_pulse', e.x, e.y - e.r * 0.5, { size: 96 });
      damageEnemy(e, Math.max(2, Math.round(stats.dmg * 2.5)), e.x, e.y, 160, { color: '#4fe3ff', noFreeze: true, silent: true, isNova: true, source: 'marca_sombria' });
    }
  }
  if (!opts.silent) SFX.hit();
  // Hit-stop otimizado: throttle com intervalo mínimo de 180ms para evitar micro-congelamentos contínuos em hordas
  if (!opts.noFreeze && (crit || isBossType(e.type) || e.elite)) {
    const nowT = typeof time !== 'undefined' ? time : performance.now() / 1000;
    if (!lastHitStopT || nowT - lastHitStopT > 0.18 || nowT < lastHitStopT) {
      lastHitStopT = nowT;
      freeze = Math.min(0.025, crit ? 0.022 : 0.014);
    }
  }
  if (opts.heavyImpact || (isBossType(e.type) && crit)) {
    shake = Math.max(shake, 3);
    addTrauma(0.16);
  }
  if (!e.dead && e.hp <= 0) killEnemy(e);
  return true;
}

function dropItem(kind, x, y, extra = {}) {
  pickups.push({ kind, x: x + rand(-12, 12), y: y + rand(-12, 12), vz: rand(160, 260), z: 0, t: 0, vx: rand(-60, 60), vy: rand(-60, 60), ...extra });
}

const STREAK_CALLS = [
  [15, 'MASSACRE!', '#ffb347', 4],
  [30, 'IMPLACÁVEL!', '#ff6b4a', 8],
  [50, 'LENDÁRIO!', '#ffd23f', 15],
  [80, 'DEUS DA ARENA!', '#ff4df0', 25],
  [120, 'TRANSCENDENTE!', '#4fe3ff', 40],
];

function killEnemy(e) {
  e.dead = true;
  kills++;
  const p = player;
  p.combo++; p.comboT = 2.9;

  // Fever Tier progression
  const fb = getFeverBonus(p);
  if (fb.tier > (p.feverTier || 0)) {
    p.feverTier = fb.tier;
    if (SFX.feverUp) SFX.feverUp();
    if (typeof GPU_FX !== 'undefined') {
      GPU_FX.shockwave(p.x, p.y - 25, 220, 0.035, 0.35);
      GPU_FX.zoomPunch(0.035);
    }
    pushCallout(p.x, p.y - 145, '🔥 FEBRE: ' + fb.label, 1.6, fb.col, 14);
  }

  // Multi-abate rápido (5+ monstros em 0.45s)
  p.multiKillCnt = (p.multiKillCnt || 0) + 1;
  p.multiKillT = 0.45;
  if (p.multiKillCnt >= 5 && p.multiKillCnt % 5 === 0) {
    if (SFX.multiKill) SFX.multiKill();
    if (!p.ult) p.ultMeter = Math.min(100, p.ultMeter + 6 * (stats.furyMul || 1));
    score += p.multiKillCnt * 12;
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(e.x, e.y, 170, 0.028, 0.28);
    pushCallout(e.x, e.y - 52, '⚡ MULTI-ABATE x' + p.multiKillCnt + '!', 1.25, '#62f6ff', 12);
  }

  // Essência Abissal Contínua a cada 100 abates
  const killMilestone = Math.floor(kills / 100);
  if (killMilestone > (p.lastEssenceKillMilestone || 0)) {
    p.lastEssenceKillMilestone = killMilestone;
    soulEssences += 1;
    if (typeof runEssencesGained !== 'undefined') runEssencesGained += 1;
    if (typeof saveProfileSoon === 'function') saveProfileSoon();
    pushCallout(p.x, p.y - 165, '✦ +1 ESSÊNCIA ABISSAL (' + (killMilestone * 100) + ' ABATES)!', 2.0, '#c844ff', 12);
  }

  if (stats.bloodOrb && p.combo % 12 === 0 && p.hp < stats.maxHp) {
    p.hp = Math.min(stats.maxHp, p.hp + 1);
    if (typeof spawnFxAnim === 'function') spawnFxAnim('blood_splash', p.x, p.y - 26, { size: 76 });
  }
  if (p.combo > maxCombo) maxCombo = p.combo;
  bestiaryKills[e.type] = (bestiaryKills[e.type] || 0) + 1;
  if (typeof saveProfileSoon === 'function') saveProfileSoon();
  if (!p.ult) p.ultMeter = Math.min(100, p.ultMeter + (isBossType(e.type) ? 40 : e.elite ? 10 : 3.2) * (stats.furyMul || 1));
  const diff = DIFFICULTY_MODES[difficultyIdx] || DIFFICULTY_MODES[0];
  const mult = 1 + Math.floor(p.combo / 10) * 0.25;
  score += Math.round(e.score * mult * diff.scoreMul);

  for (const [cnt, title, col, bonusCoins] of STREAK_CALLS) {
    if (p.combo === cnt && p.bestStreakMilestone < cnt) {
      p.bestStreakMilestone = cnt;
      coins += bonusCoins;
      score += cnt * 5;
      pushCallout(p.x, p.y - 135, `${title} +${bonusCoins} MOEDAS`, 1.6, col, 15);
      fxRings.push({ kind: 'nova', x: p.x, y: p.y - 25, r: 15, maxR: 150, life: 0.35, max: 0.35, col });
      SFX.magnet();
    }
  }

  burst(e.x, e.y - e.r, e.type === 'slime' || e.type === 'viper' ? '#5fd35f' : e.type === 'ghost' || e.type === 'necromancer' ? '#e8ffd0' : isBossType(e.type) ? '#ff9a2e' : '#c9a0ff', 18, 280, 'spark');
  burst(e.x, e.y - e.r, '#ffffff', 8, 190, 'diamond');
  SFX.kill(e.type);

  // Explosão de Inimigo Volátil (Bomber) ou Inimigo Envenenado (Peçonha Letal)
  if (e.type === 'bomber') {
    hazards.push({ kind: 'meteor', x: e.x, y: e.y, r: 68, t: 0, dur: 0.65 });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_r', e.x, e.y, { size: 110 });
  }
  if (e.poisonT > 0 && stats.venom > 0) {
    const vR = 65 + stats.venom * 18;
    fxRings.push({ kind: 'nova', x: e.x, y: e.y - e.r * 0.5, r: 10, maxR: vR, life: 0.28, max: 0.28, col: '#5dff6b' });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('poison_cloud', e.x, e.y - e.r * 0.5, { size: Math.max(84, vR * 1.1) });
    const vCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(e.x, e.y, vR + 48, _combatGridBuf).slice() : enemies;
    for (let i = 0; i < vCand.length; i++) {
      const o = vCand[i];
      if (o && !o.dead && o !== e && Math.hypot(o.x - e.x, o.y - e.y) < vR + o.r) {
        o.poisonT = Math.max(o.poisonT || 0, 3.0);
        o.poisonDmg = Math.max(o.poisonDmg || 0, stats.venom + 1);
        damageEnemy(o, stats.venom * 2, e.x, e.y, 150, { color: '#5dff6b', noFreeze: true, silent: true, noCrit: true, isPoison: true, source: 'venom' });
      }
    }
  }

  if (e.cursedGuard) {
    const remainingGuard = enemies.some(o => o !== e && !o.dead && o.cursedGuard);
    if (!remainingGuard) {
      const dropX = e.cursedDropPos ? e.cursedDropPos.x : e.x;
      const dropY = e.cursedDropPos ? e.cursedDropPos.y : e.y;
      dropItem('chest', dropX, dropY);
      if (typeof spawnFxAnim === 'function') spawnFxAnim('void_pulse', dropX, dropY - 12, { size: 110 });
      pushCallout(dropX, dropY - 60, '★ EMBOSCADA VENCIDA! BAÚ!', 2.0, '#ffd23f', 13);
    }
  }

  if (e.type === 'goblin') {
    SFX.shrine();
    play('coins_bag', 0.6, 0.08);
    shake = Math.max(shake, 6);
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(e.x, e.y, 240, 0.04, 0.4);
    for (let i = 0; i < 18; i++) dropItem('coin', e.x, e.y);
    for (let i = 0; i < 4; i++) dropItem('ruby', e.x, e.y);
    dropItem('potion', e.x, e.y);
    dropItem(pick(['magnet_orb', 'frenzy_orb']), e.x, e.y);
    banner = { txt: 'DUENDE CAPTURADO!', sub: 'Jackpot de Ouro e Rubis!', life: 2.4, max: 2.4, small: true };
    return;
  }

  if (e.bounty) {
    SFX.shrine();
    for (let i = 0; i < 12; i++) dropItem('coin', e.x, e.y);
    for (let i = 0; i < 3; i++) dropItem('ruby', e.x, e.y);
    p.pendingLevels++;
    pushCallout(e.x, e.y - 80, '★ ALVO ELIMINADO! +1 NÍVEL!', 2.0, '#ffd23f', 14);
  }

  let xp = e.xp;
  while (xp >= 5) { dropItem('ruby', e.x, e.y); xp -= 5; }
  for (let i = 0; i < xp; i++) dropItem('gem', e.x, e.y);
  const coinChance = (waveEvent === 'bloodmoon' ? 0.55 : 0.28) + stats.luck * 0.06;
  if (Math.random() < coinChance) dropItem('coin', e.x, e.y);
  if (Math.random() < 0.025 + stats.luck * 0.01) dropItem('potion', e.x, e.y);

  // Power-ups especiais raros
  const pwrRoll = Math.random();
  const pwrChance = (e.elite ? 0.20 : 0.014) + stats.luck * 0.005;
  if (pwrRoll < pwrChance) {
    dropItem(pick(['magnet_orb', 'frenzy_orb', 'ice_bomb']), e.x, e.y);
  }

  if (e.elite) { for (let i = 0; i < 4; i++) dropItem('coin', e.x, e.y); dropItem('potion', e.x, e.y); }
  if (stats.vamp && Math.random() < stats.vamp * 0.035 && p.hp < stats.maxHp) {
    p.hp++;
    pushCallout(p.x, p.y - 110, '+1', 0.8, '#ff5d7a', 12);
    if (typeof spawnFxAnim === 'function') spawnFxAnim('blood_splash', p.x, p.y - 26, { size: 76 });
  }
  if (e.big) for (let i = 0; i < 3; i++) spawnEnemy('minislime', { x: e.x + rand(-20, 20), y: e.y + rand(-20, 20) }, { instant: true, noElite: true });
  if (e.eliteTrait && e.eliteTrait.id === 'volatile') {
    SFX.explode();
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(e.x, e.y - 12, 180, 0.04, 0.35);
    fxRings.push({ kind: 'nova', x: e.x, y: e.y - 12, r: 12, maxR: 115, life: 0.3, max: 0.3, col: '#ff6420' });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_r', e.x, e.y - 12, { size: 130 });
    burst(e.x, e.y - 12, '#ff6420', 20, 240, 'spark');
    if (player && Math.hypot(player.x - e.x, player.y - e.y) < 115) hurtPlayer(1, e.x, e.y, 'Explosão Volátil');
  }
  if (isBossType(e.type)) {
    const otherBoss = enemies.filter(o => !o.dead && o !== e && isBossType(o.type)).sort((a, b) => b.hp - a.hp)[0];
    boss = otherBoss || null;
    SFX.bossDie();
    shake = 10; freeze = 0.06;
    if (typeof addTrauma === 'function') addTrauma(0.85);
    if (typeof GPU_FX !== 'undefined') {
      GPU_FX.slowMo(0.24, 0.25);
      GPU_FX.shockwave(e.x, e.y - 20, 460, 0.06, 0.55);
      GPU_FX.shockwave(e.x, e.y - 20, 280, 0.04, 0.32);
      GPU_FX.chroma(0.018);
      GPU_FX.zoomPunch(0.07);
      GPU_FX.flash(1, 0.9, 0.6, 0.22);
    }
    burst(e.x, e.y - e.r, '#ffd23f', 36, 360, 'spark');
    const essGain = Math.max(1, Math.round((3 + Math.floor(wave / 5) * 2) * (diff.essenceMul || 1)));
    soulEssences += essGain;
    if (typeof runEssencesGained !== 'undefined') runEssencesGained += essGain;
    if (typeof saveProfile === 'function') saveProfile();
    pushCallout(e.x, e.y - 115, '+' + essGain + ' ESSÊNCIA ABISSAL!', 2.0, '#c844ff', 13);
    for (let i = 0; i < 22; i++) dropItem('coin', e.x, e.y);
    dropItem('chest', e.x, e.y);
    if (!boss) {
      ebullets = [];
      if (typeof stopBossMusic === 'function') stopBossMusic(true);
      banner = { txt: 'CHEFÃO DERROTADO!', sub: 'Pegue o baú do tesouro!', life: 3, max: 3 };
    } else {
      banner = { txt: '1º CHEFÃO ABATIDO!', sub: 'Derrote o Chefão restante!', life: 2.2, max: 2.2, small: true };
    }
  } else if (e.elite || e.big || e.type === 'bigworm' || e.type === 'golem') {
    shake = Math.max(shake, 10); freeze = Math.max(freeze, 0.04);
    if (typeof addTrauma === 'function') addTrauma(0.28);
  }
}

function enemyShoot(e, ang, speed = 200, r = 7, color = 'purple') {
  ebullets.push({
    x: e.x, y: e.y - e.r * 1.2,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    r, life: 6, color,
    dmg: Math.max(1, (e && e.dmg) || 1),
  });
}

function burst(x, y, color, n, spd, kind = 'spark', add = true) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(spd * 0.3, spd);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), max: 0.7, color, size: rand(2, 5), kind, add });
  }
}

// =====================================================================
//  LEVEL UP & LOJA
// =====================================================================
function gainXp(n) {
  const p = player;
  p.xp += n * ((typeof stats !== 'undefined' && stats && stats.xpMul) || 1);
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;
    p.xpNext = Math.floor(10 + p.level * 7 + Math.pow(p.level, 1.65));
    p.pendingLevels++;
  }
}

function pickWeightedUpgrades(pool, count = 3) {
  const remaining = pool.slice();
  const choices = [];
  while (choices.length < count && remaining.length > 0) {
    let totalW = 0;
    const weights = remaining.map(u => {
      const w = ((ups && (ups[u.id] || 0) > 0) || getSynergyHint(u.id)) ? 1.35 : 1;
      totalW += w;
      return w;
    });
    let r = Math.random() * totalW;
    let idx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      r -= weights[i];
      if (r <= 0) { idx = i; break; }
    }
    choices.push(remaining.splice(idx, 1)[0]);
  }
  return choices;
}

function openLevelUp() {
  const avail = UPGRADES.filter(u => !bannedUpgrades.has(u.id) && (ups[u.id] || 0) < u.max);
  if (!avail.length) {
    const levels = Math.max(1, player.pendingLevels);
    player.pendingLevels = 0;
    player.hp = stats.maxHp;
    coins += 25 * levels;
    player.ultMeter = 100;
    pushCallout(player.x, player.y - 120, `★ BÊNÇÃO SUPREMA: VIDA CHEIA + ${25 * levels} MOEDAS!`, 1.8, '#ffd23f', 13);
    SFX.level();
    return;
  }
  levelChoices = pickWeightedUpgrades(avail, 3);
  levelSel = 0;
  state = 'levelup';
  panelOpenAt = performance.now();
  SFX.level();
}
function getRerollCost() {
  return rerollsUsed === 0 ? 0 : 8 + rerollsUsed * 6;
}
function rerollLevelUp() {
  const cost = getRerollCost();
  if (coins < cost) { SFX.shopNo(); return; }
  const avail = UPGRADES.filter(u => !bannedUpgrades.has(u.id) && (ups[u.id] || 0) < u.max);
  if (avail.length <= 1) return;
  coins -= cost;
  rerollsUsed++;
  const curIds = new Set((levelChoices || []).map(c => c.id));
  let choices;
  if (avail.length > 3) {
    const fresh = avail.filter(u => !curIds.has(u.id));
    choices = pickWeightedUpgrades(fresh, 3);
    if (choices.length < 3) {
      const rest = avail.filter(u => !choices.includes(u));
      choices = choices.concat(pickWeightedUpgrades(rest, 3 - choices.length));
    }
  } else {
    choices = pickWeightedUpgrades(avail, 3);
  }
  levelChoices = choices; levelSel = 0;
  SFX.shrine();
}
function banishSelectedUpgrade() {
  if (bansLeft <= 0 || !levelChoices || !levelChoices[levelSel]) { SFX.shopNo(); return; }
  const targetU = levelChoices[levelSel];
  bannedUpgrades.add(targetU.id);
  bansLeft--;
  const avail = UPGRADES.filter(u => !bannedUpgrades.has(u.id) && (ups[u.id] || 0) < u.max && !levelChoices.includes(u));
  if (avail.length > 0) levelChoices[levelSel] = pickWeightedUpgrades(avail, 1)[0];
  else levelChoices.splice(levelSel, 1);
  if (levelChoices.length === 0) {
    player.pendingLevels = Math.max(0, player.pendingLevels - 1);
    state = 'play';
    SFX.shieldBreak();
    return;
  }
  levelSel = Math.min(levelSel, levelChoices.length - 1);
  SFX.shieldBreak();
}
function chooseUpgrade(i) {
  const u = levelChoices[i];
  if (!u) return;
  u.apply(stats, player, ups[u.id] || 0);
  ups[u.id] = (ups[u.id] || 0) + 1;
  if (ups[u.id] === u.max && (u.awakens || ['wave', 'fire', 'bolt', 'axe', 'ice', 'phantom', 'bouncer', 'cross_blades'].includes(u.id))) {
    banner = { txt: '★ FORMA DESPERTA!', sub: u.name.toUpperCase() + ' ATINGIU O NÍVEL MÁXIMO!', life: 2.2, max: 2.2, small: true };
    SFX.shrine();
    if (typeof spawnFxAnim === 'function') spawnFxAnim('holy_slash', player.x, player.y - 28, { size: 120 });
  }
  checkSynergies();
  player.pendingLevels--;
  SFX.select();
  burst(player.x, player.y - 40, '#ffd23f', 30, 300, 'spark');
  if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(player.x, player.y - 28, 220, 0.032, 0.35);
  fxRings.push({ kind: 'nova', x: player.x, y: player.y - 24, r: 16, maxR: 150, life: 0.32, max: 0.32, col: '#ffd23f' });
  if (typeof spawnFxAnim === 'function') spawnFxAnim('bling', player.x, player.y - 28, { size: 104 });
  for (const e of enemies) {
    if (!e.dead && !isBossType(e.type)) {
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < 130 && d > 0.1) {
        e.kx += ((e.x - player.x) / d) * 420;
        e.ky += ((e.y - player.y) / d) * 420;
      }
    }
  }
  state = 'play';
  player.inv = Math.max(player.inv, 0.8);
}

function openShop() {
  shopSel = 0;
  state = 'shop';
  SFX.level();
}

let shopToast = null;
function buyShopItem(i) {
  const item = SHOP_ITEMS[i];
  if (!item) return;
  if (item.maxBuys && (shopBuys[item.id] || 0) >= item.maxBuys) {
    shopToast = { txt: '❌ ESTOQUE ESGOTADO!', until: performance.now() + 1500, col: '#ff5d5d' };
    SFX.shopNo();
    gamepadRumble(0.4, 0.5, 140);
    return;
  }
  if (item.id === 'blood_pact' && player.hp <= 2) {
    shopToast = { txt: '❌ PRECISA DE >1 CORAÇÃO!', until: performance.now() + 1500, col: '#ff5d5d' };
    SFX.shopNo();
    gamepadRumble(0.4, 0.5, 140);
    return;
  }
  const curCost = item.cost;
  if (coins >= curCost) {
    coins -= curCost;
    shopBuys[item.id] = (shopBuys[item.id] || 0) + 1;
    item.buy(stats, player);
    if (item.id === 'blood_pact' && typeof spawnFxAnim === 'function') {
      spawnFxAnim('blood_splash', player.x, player.y - 28, { size: 96 });
    }
    shopToast = { txt: '✓ COMPROU ' + item.name.toUpperCase() + '!', until: performance.now() + 1500, col: '#7aff7a' };
    pushCallout(player.x, player.y - 90, 'COMPRADO!', 0.9, '#7aff7a', 14);
    SFX.shopBuy();
    gamepadRumble(0.2, 0.4, 100);
  } else {
    shopToast = { txt: '❌ MOEDAS INSUFICIENTES (' + curCost + ' necessarias)!', until: performance.now() + 1500, col: '#ff5d5d' };
    SFX.shopNo();
    gamepadRumble(0.4, 0.5, 140);
  }
}

// =====================================================================
//  SISTEMA DE ATAQUE (MANGUINHA, AMXRAL E TUIUBA)
// =====================================================================
function spreadAngles(base, count, step = 0.17) {
  const arr = [];
  for (let i = 0; i < count; i++) arr.push(base + (i - (count - 1) / 2) * step);
  return arr;
}

function getNearestEnemyAngle(p, maxDist = 520) {
  let closest = null, minDist = maxDist;
  for (const m of enemies) {
    if (m.dead || m.hp <= 0 || m.spawn > 0 || ((m.type === 'ghost' || m.type === 'necro_boss') && m.faded)) continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d < minDist) {
      minDist = d;
      closest = m;
    }
  }
  if (closest) {
    return Math.atan2(closest.y - (p.y - 36), closest.x - p.x);
  }
  return null;
}

function startAttack(fromMouse, fromTouch) {
  const p = player;
  if (fromTouch) {
    const autoAng = getNearestEnemyAngle(p, 520);
    if (autoAng !== null) {
      p.aim = autoAng;
    } else if (touch.joyDist > 0.08) {
      p.aim = touch.joyAngle;
    }
  } else if (fromMouse) {
    const z = typeof getActiveCamZoom === 'function' ? getActiveCamZoom() : ((cam && cam.zoom) || 1);
    const wx = (mouse.x - W / 2) / z + cam.x, wy = (mouse.y - H / 2) / z + cam.y;
    p.aim = Math.atan2(wy - (p.y - 40), wx - p.x);
  }
  const a = p.aim, c = Math.cos(a), s = Math.sin(a);
  if (Math.abs(c) > Math.abs(s)) p.dir = c > 0 ? 'right' : 'left'; else p.dir = s > 0 ? 'down' : 'up';
  if (Math.abs(c) > 0.05) p.flip = c < 0;

  const berserkBonus = stats.berserk ? stats.berserk * 0.08 * (Math.min(1, p.combo / 25) + (p.hp <= 2 ? 0.8 : 0)) : 0;
  const feverAtkBonus = getFeverBonus(p).atkBonus;
  const pPrefix = p.prefix;
  const prefSpd = pPrefix ? pPrefix.speedMul : 1;
  const prefSize = pPrefix ? pPrefix.sizeMul : 1;
  const rateMul = stats.atkRate * (1 + berserkBonus + feverAtkBonus) * (p.frenzyT > 0 ? 1.55 : 1) * prefSpd;
  const dur = (p.char.weaponType === 'saber' ? 0.32 : 0.25) / rateMul;
  p.comboSwing = ((p.comboSwing || 0) + 1) % 3;
  p.attack = { t: 0, dur, hit: new Set(), dir: p.dir, flip: c < 0, combo: p.comboSwing, heavy: p.comboSwing === 2, prefSize };

  const shotCount = 1 + (stats.multi || 0);

  if (p.char.weaponType === 'star') {
    // Amxral: Passiva Mira Estelar (a cada 5 tiros, Estrela Gigante)
    p.shotCount = (p.shotCount || 0) + 1;
    const isEmpowered = p.shotCount % 5 === 0;
    SFX.starThrow();
    const starSpeed = (isEmpowered ? 680 : 590) * Math.min(1.5, 0.85 + stats.range * 0.15);
    for (const an of spreadAngles(a, shotCount, 0.16)) {
      pshots.push({
        kind: 'star', x: p.x + Math.cos(an) * 20, y: p.y - 36 + Math.sin(an) * 20,
        vx: Math.cos(an) * starSpeed, vy: Math.sin(an) * starSpeed,
        r: (isEmpowered ? 26 : 16) * stats.range * prefSize, dmg: (stats.dmg + 1) * (isEmpowered ? 2 : 1),
        pierce: isEmpowered ? 5 : 2, life: 1.25, rot: rand(0, 6),
        hit: new Set(), source: 'star'
      });
    }
  } else if (p.char.weaponType === 'orange') {
    // Tuiuba: Arremessa Laranja Suculenta Explosiva
    SFX.orangeThrow();
    const orangeSpeed = 570 * Math.min(1.5, 0.85 + stats.range * 0.15);
    for (const an of spreadAngles(a, shotCount, 0.18)) {
      pshots.push({
        kind: 'orange', x: p.x + Math.cos(an) * 22, y: p.y - 34 + Math.sin(an) * 22,
        vx: Math.cos(an) * orangeSpeed, vy: Math.sin(an) * orangeSpeed,
        r: 16 * stats.range * prefSize, dmg: stats.dmg + 1, pierce: 1, life: 1.3, rot: rand(0, 6),
        hit: new Set(), source: 'orange'
      });
    }
  } else if (p.char.weaponType === 'void_blade') {
    // Nyx: Lâminas Espectrais Perfurantes em Leque Rápido
    SFX.slash();
    const bladeSpeed = 680 * Math.min(1.5, 0.88 + stats.range * 0.15);
    const bladeCount = 1 + (stats.multi || 0);
    for (const an of spreadAngles(a, bladeCount, 0.14)) {
      pshots.push({
        kind: 'dagger', x: p.x + Math.cos(an) * 22, y: p.y - 34 + Math.sin(an) * 22,
        vx: Math.cos(an) * bladeSpeed, vy: Math.sin(an) * bladeSpeed,
        r: 15 * stats.range * prefSize, dmg: stats.dmg,
        pierce: 2, life: 0.95, rot: an,
        hit: new Set(), source: 'nyx_blade'
      });
    }
    burst(p.x + c * 20, p.y - 34 + s * 20, '#4fe3ff', 6, 160, 'spark');
  } else {
    // Manguinha: Golpe de Espada Medieval de Cavaleiro (+ Combo 3 hits & Cortes Cruzados com Ataque Múltiplo)
    const heavyThird = p.comboSwing === 2;
    slashes.push({ a, life: 0.21, max: 0.21, r: (heavyThird ? 82 : 72) * stats.range * prefSize, follow: true, combo: p.comboSwing, big: heavyThird });
    if (heavyThird) burst(p.x + c * 28, p.y - 34 + s * 28, '#ffe08a', 6, 170, 'spark');
    if (stats.multi >= 1) slashes.push({ a: a + 0.45, life: 0.22, max: 0.22, r: 82 * stats.range, follow: true, combo: p.comboSwing });
    if (stats.multi >= 2) slashes.push({ a: a - 0.45, life: 0.22, max: 0.22, r: 82 * stats.range, follow: true, combo: p.comboSwing });
    if (stats.multi >= 3) slashes.push({ a: a + Math.PI, life: 0.22, max: 0.22, r: 74 * stats.range, follow: true, combo: p.comboSwing });
    SFX.slash();
  }

  // Ondas Cósmicas (Poder Roguelite adicional + Forma Desperta)
  if (stats.wave > 0) {
    const lvl = stats.wave;
    const angs = lvl >= 5 ? [a - 0.35, a, a + 0.35, a + Math.PI - 0.25, a + Math.PI + 0.25] : (lvl >= 3 ? [a - 0.3, a, a + 0.3] : [a]);
    for (const an of angs) pshots.push({
      kind: 'wave', x: p.x + Math.cos(an) * 30, y: p.y - 40 + Math.sin(an) * 30,
      vx: Math.cos(an) * (lvl >= 5 ? 580 : 520), vy: Math.sin(an) * (lvl >= 5 ? 580 : 520),
      r: lvl >= 5 ? 30 : (lvl >= 4 ? 26 : 18), dmg: stats.dmg + (lvl >= 5 ? 2 : (lvl >= 4 ? 1 : 0)),
      pierce: lvl >= 5 ? 8 : (lvl >= 2 ? 4 : 2), life: 0.78, hit: new Set(), ang: an,
    });
  }
}


// =====================================================================
//  TERRARIA FALLEN STAR HAZARD & MECHANIC (Star.cs)
// =====================================================================
function spawnTerrariaFallenStar(targetX, targetY) {
  if (!player || state !== 'play') return;
  const tx = targetX !== undefined ? targetX : clamp(player.x + rand(-240, 240), 90, WORLD.w - 90);
  const ty = targetY !== undefined ? targetY : clamp(player.y + rand(-180, 180), 90, WORLD.h - 90);
  const sx = tx + rand(-160, 160);
  const sy = ty - rand(420, 560);
  hazards.push({
    kind: 'fallen_star',
    x: tx, y: ty, r: 85,
    startX: sx, startY: sy,
    targetX: tx, targetY: ty,
    curX: sx, curY: sy,
    dur: 1.15, t: 0, dead: false
  });
}

function clampCam() {
  const z = (cam && cam.zoom) || getCamZoom();
  const halfW = (W / 2) / z, halfH = (H / 2) / z;
  cam.x = clamp(cam.x, Math.min(halfW, WORLD.w / 2), Math.max(WORLD.w - halfW, WORLD.w / 2));
  cam.y = clamp(cam.y, Math.min(halfH, WORLD.h / 2), Math.max(WORLD.h - halfH, WORLD.h / 2));
}

function hitBarrel(b) {
  if (b.dead) return;
  if (b.kind === 'void_rift') return;
  if (b.solid) {
    b.hurt = 0.08;
    play('clang', 0.2, 0.2);
    burst(b.x, b.y - 22, '#a8a4b8', 5, 110);
    return;
  }
  if (b.kind === 'shroom') {
    if (b.shroomCdUntil && time < b.shroomCdUntil) return;
    b.shroomCdUntil = time + 12;
    b.hurt = 0.25;
    burst(b.x, b.y - 12, '#d86bff', 8, 130);
    if (player) player.frenzyT = Math.max(player.frenzyT || 0, 1.5);
    return;
  }
  b.hp = (b.hp || 1) - 1; b.hurt = 0.15;
  SFX.barrel();
  burst(b.x, b.y - 25, b.kind === 'tnt' ? '#ff5533' : b.kind === 'lucky' ? '#ffe042' : b.kind === 'blood_obelisk' ? '#ff2244' : b.kind === 'ice_spire' ? '#7ef4ff' : b.kind === 'solar_monolith' ? '#ffb82e' : '#8a5a2b', 6, 160);
  if (b.hp <= 0) {
    b.dead = true;
    if (b.kind === 'blood_obelisk') {
      SFX.explode();
      fxRings.push({ kind: 'nova', x: b.x, y: b.y - 18, r: 12, maxR: 170, life: 0.4, max: 0.4, col: '#ff2244' });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_r', b.x, b.y - 18, { size: 175 });
      burst(b.x, b.y - 18, '#ff2244', 28, 300);
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 170 + e.r) {
          damageEnemy(e, 10 + wave * 2, b.x, b.y, 460, { color: '#ff2244', source: 'barrel' });
        }
      }
      for (let i = 0; i < 2; i++) dropItem('ruby', b.x + rand(-15, 15), b.y + rand(-15, 15));
      for (let i = 0; i < 5; i++) dropItem('coin', b.x, b.y);
      pushCallout(b.x, b.y - 46, '🩸 OBELISCO SANGRENTO QUEBRADO!', 1.4, '#ff4d6d', 11);
      score += 65;
      return;
    }
    if (b.kind === 'ice_spire') {
      SFX.crystalShatter();
      fxRings.push({ kind: 'nova', x: b.x, y: b.y - 18, r: 12, maxR: 200, life: 0.42, max: 0.42, col: '#7ef4ff' });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_b', b.x, b.y - 18, { size: 190 });
      burst(b.x, b.y - 18, '#7ef4ff', 28, 290);
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 200 + e.r) {
          e.freezeT = Math.max(e.freezeT || 0, 3.0);
          damageEnemy(e, 8 + wave * 2, b.x, b.y, 420, { color: '#7ef4ff', source: 'barrel' });
        }
      }
      for (let i = 0; i < 3; i++) dropItem('gem', b.x + rand(-16, 16), b.y + rand(-16, 16));
      pushCallout(b.x, b.y - 46, '❄️ EXPLOSÃO GLACIAL!', 1.4, '#7ef4ff', 11);
      score += 60;
      return;
    }
    if (b.kind === 'solar_monolith') {
      triggerExplosion(b.x, b.y - 12, 165, 12 + wave * 2, true);
      for (let i = 0; i < 4; i++) dropItem('coin', b.x, b.y);
      dropItem('ruby', b.x, b.y);
      pushCallout(b.x, b.y - 46, '☀️ MONÓLITO SOLAR DETONADO!', 1.4, '#ffb82e', 11);
      score += 70;
      return;
    }
    if (b.kind === 'lucky') {
      SFX.luckyOpen();
      fxRings.push({ kind: 'nova', x: b.x, y: b.y - 16, r: 12, maxR: 130, life: 0.35, max: 0.35, col: '#ffe042' });
      burst(b.x, b.y - 20, '#ffe042', 24, 260);
      const luckRoll = Math.random();
      if (luckRoll < 0.30) {
        for (let i = 0; i < 8; i++) dropItem('coin', b.x, b.y);
        dropItem('ruby', b.x, b.y);
        pushCallout(b.x, b.y - 45, '🍀 LUCKY: CHUVA DE OURO!', 1.5, '#ffe042', 12);
      } else if (luckRoll < 0.58) {
        if (!player.ult) player.ultMeter = 100;
        player.frenzyT = Math.max(player.frenzyT || 0, 7);
        pushCallout(b.x, b.y - 45, '⚡ LUCKY: PODER DO INFINITO!', 1.5, '#d66fff', 12);
      } else if (luckRoll < 0.80) {
        spawnTerrariaFallenStar(b.x + rand(-80, 80), b.y + rand(-80, 80));
        dropItem('potion', b.x, b.y);
        pushCallout(b.x, b.y - 45, '☄ LUCKY: ESTRELA CADENTE!', 1.5, '#62f6ff', 12);
      } else {
        for (let i = 0; i < 4; i++) {
          const pos = typeof safeSpawnNear === 'function'
            ? safeSpawnNear(b.x, b.y, 40, 95, 16)
            : { x: clamp(b.x + rand(-70, 70), 60, WORLD.w - 60), y: clamp(b.y + rand(-70, 70), 100, WORLD.h - 40) };
          spawnEnemy(pick(['slime', 'chaos_imp', 'bat']), pos, { noElite: true });
        }
        dropItem('chest', b.x, b.y);
        pushCallout(b.x, b.y - 45, '🎲 LUCKY: EMBOSCADA + BAÚ!', 1.6, '#ff8a3d', 12);
      }
      if (player && player.hp < stats.maxHp * 0.8 && Math.random() < 0.25) dropItem('feast', b.x, b.y);
      score += 35;
      return;
    }
    if (b.kind === 'crystal' || b.kind === 'geode') {
      SFX.crystalShatter();
      fxRings.push({ kind: 'nova', x: b.x, y: b.y - 14, r: 10, maxR: 180, life: 0.38, max: 0.38, col: '#62f6ff' });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_b', b.x, b.y - 14, { size: 175 });
      burst(b.x, b.y - 16, '#8ef5ff', 24, 280);
      for (const e of enemies) {
        if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < 180 + e.r) {
          e.slow = Math.max(e.slow || 0, 3.0);
          damageEnemy(e, 8 + wave * 2, b.x, b.y, 450, { color: '#62f6ff', source: 'barrel' });
        }
      }
      for (let i = 0; i < 3; i++) dropItem('gem', b.x + rand(-20, 20), b.y + rand(-20, 20));
      if (Math.random() < 0.4) dropItem('ruby', b.x, b.y);
      pushCallout(b.x, b.y - 44, 'GEODO ARCANO EXPLODIU!', 1.2, '#62f6ff', 11);
      score += 50;
      return;
    }
    if (b.kind === 'totem') {
      SFX.explode();
      fxRings.push({ kind: 'nova', x: b.x, y: b.y - 16, r: 12, maxR: 110, life: 0.3, max: 0.3, col: '#c844ff' });
      if (typeof spawnFxAnim === 'function') spawnFxAnim('void_pulse', b.x, b.y - 16, { size: 115 });
      for (let i = 0; i < 4; i++) dropItem('coin', b.x, b.y);
      dropItem('ruby', b.x, b.y);
      pushCallout(b.x, b.y - 45, 'TOTEM DESTRUÍDO!', 1.2, '#c844ff', 11);
      score += 60;
      return;
    }
    if (b.kind === 'tnt') {
      triggerExplosion(b.x, b.y - 10, 140, 8 + wave * 2, true);
      score += 20;
      if (Math.random() < 0.35) dropItem('coin', b.x, b.y);
      return;
    }
    burst(b.x, b.y - 25, '#6b4220', 16, 240);
    if (SFX.barrelBreak) SFX.barrelBreak(); else play('clang', 0.25, 0.3);
    const r = Math.random();
    if (r < 0.28) dropItem('potion', b.x, b.y);
    else if (r < 0.44) dropItem('ruby', b.x, b.y);
    else if (r < 0.54) dropItem(pick(['magnet_orb', 'frenzy_orb', 'ice_bomb']), b.x, b.y);
    if (player && player.hp < stats.maxHp * 0.8 && Math.random() < 0.14) dropItem('feast', b.x, b.y);
    for (let i = 0; i < randi(2, 4); i++) dropItem('coin', b.x, b.y);
    score += 5;
  }
}

function collect(k) {
  k.dead = true;
  const p = player;
  if ((k.kind === 'coin' || k.kind === 'gem' || k.kind === 'ruby') && p.combo > 0) {
    p.comboT = Math.max(p.comboT, 1.9);
  }
  if (k.kind === 'coin') {
    const cm = stats.coinMul || 1;
    const whole = Math.floor(cm);
    const gain = whole + (Math.random() < (cm - whole) ? 1 : 0);
    coins += Math.max(1, gain);
    score += 10;
    SFX.coin();
  }
  else if (k.kind === 'gem') { gainXp(1); SFX.gem(); }
  else if (k.kind === 'ruby') { gainXp(5); SFX.gem(); beep(1600, 0.08, 'triangle', 0.04); if (typeof spawnFxAnim === 'function') spawnFxAnim('bling', p.x, p.y - 24, { size: 64 }); }
  else if (k.kind === 'star') {
    SFX.ult();
    if (!p.ult) p.ultMeter = Math.min(100, (p.ultMeter || 0) + 35 * (stats.furyMul || 1));
    p.frenzyT = Math.max(p.frenzyT || 0, 6);
    score += 50;
    pushCallout(p.x, p.y - 110, '+35 FÚRIA! (Estrela Cadente)', 1.3, '#ffee55', 13);
    burst(p.x, p.y - 40, '#ffee55', 20, 220, 'diamond');
    if (typeof spawnFxAnim === 'function') spawnFxAnim('bling', p.x, p.y - 28, { size: 88 });
  } else if (k.kind === 'potion') {
    p.hp = Math.min(stats.maxHp, p.hp + 2); SFX.potion();
    pushCallout(p.x, p.y - 110, '+2 VIDA', 1.0, '#ff7a9c', 12);
    burst(p.x, p.y - 40, '#ff7a9c', 14, 160, 'diamond');
  } else if (k.kind === 'magnet_orb') {
    SFX.magnet();
    for (const o of pickups) if (o.kind !== 'chest') o.pull = true;
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(p.x, p.y - 25, 280, 0.04, 0.4);
    fxRings.push({ kind: 'nova', x: p.x, y: p.y - 25, r: 16, maxR: 220, life: 0.4, max: 0.4, col: '#57e2ff' });
    pushCallout(p.x, p.y - 115, 'ÍMÃ GLOBAL!', 1.2, '#57e2ff', 13);
  } else if (k.kind === 'frenzy_orb') {
    p.frenzyT = Math.max(p.frenzyT, 8);
    SFX.shrine();
    if (typeof GPU_FX !== 'undefined') GPU_FX.zoomPunch(0.035);
    burst(p.x, p.y - 40, '#ff6438', 24, 240, 'spark');
    pushCallout(p.x, p.y - 115, 'MODO FRENESI!', 1.2, '#ff8a3d', 13);
  } else if (k.kind === 'ice_bomb') {
    SFX.freezeBomb();
    shake = Math.max(shake, 5);
    if (typeof GPU_FX !== 'undefined') { GPU_FX.shockwave(p.x, p.y - 20, 420, 0.045, 0.45); GPU_FX.chroma(0.008); }
    fxRings.push({ kind: 'nova', x: p.x, y: p.y - 20, r: 20, maxR: 380, life: 0.45, max: 0.45, col: '#9beeff' });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('explosion_b', p.x, p.y - 20, { size: 220 });
    for (const e of enemies) {
      if (!e.dead && e.spawn <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 420) {
        e.freezeT = 3.8; e.slow = 4.5;
        damageEnemy(e, 3 + stats.dmg, p.x, p.y, 120, { color: '#9beeff', noFreeze: true, silent: true, source: 'ice_bomb' });
      }
    }
    pushCallout(p.x, p.y - 115, 'BOMBA GLACIAL!', 1.2, '#9beeff', 13);
  } else if (k.kind === 'feast') {
    const heal = Math.max(2, Math.ceil(stats.maxHp * 0.5));
    p.hp = Math.min(stats.maxHp, p.hp + heal);
    p.feastT = Math.max(p.feastT || 0, 4.0);
    SFX.potion();
    pushCallout(p.x, p.y - 54, '🍖 BANQUETE! +' + Math.ceil(heal / 2) + '♥', 1.5, '#ffcf5c', 13);
    burst(p.x, p.y - 30, '#ffcf5c', 20, 220, 'diamond');
    if (typeof spawnFxAnim === 'function') spawnFxAnim('bling', p.x, p.y - 28, { size: 84 });
  } else if (k.kind === 'chest') {
    if (typeof spawnFxAnim === 'function') spawnFxAnim('bling', p.x, p.y - 28, { size: 96 });
    if (typeof openChestRoulette === 'function') {
      openChestRoulette(k);
      return;
    }
    p.hp = stats.maxHp;
    p.pendingLevels += 1;
    p.ultMeter = 100;
    SFX.potion(); SFX.level();
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(p.x, p.y - 24, 300, 0.04, 0.42);
    for (let i = 0; i < 12; i++) dropItem('coin', p.x, p.y - 10);
    for (let i = 0; i < 2; i++) dropItem('ruby', p.x, p.y - 10);
    burst(p.x, p.y - 40, '#ffd23f', 40, 320, 'diamond');
    pushCallout(p.x, p.y - 120, 'TESOURO!', 1.5, '#ffd23f', 16);
  }
}

function hurtPlayer(dmg, fx, fy, sourceName) {
  const p = player;
  if (p.inv > 0 || p.ult || state !== 'play') return;
  if (sourceName) lastDamageSource = sourceName;
  if (p.char && p.char.id === 'manguinha' && sourceName && /explos|meteoro|volátil|bomber/i.test(sourceName)) {
    dmg = Math.max(1, Math.floor(dmg * 0.5));
  }
  if (p.thornsT > 0) {
    const thornsDmg = Math.max(2, dmg * 2 + stats.dmg);
    fxRings.push({ kind: 'nova', x: p.x, y: p.y - 24, r: 14, maxR: 110, life: 0.26, max: 0.26, col: '#7aff61' });
    const tHit = new Set();
    const tCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(p.x, p.y, 160, _combatGridBuf).slice() : enemies;
    for (let i = 0; i < tCand.length; i++) {
      const e = tCand[i];
      if (!e || e.dead || tHit.has(e)) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < 110 + e.r || (fx !== undefined && Math.hypot(e.x - fx, e.y - fy) < 95 + e.r)) {
        tHit.add(e);
        damageEnemy(e, thornsDmg, p.x, p.y, 380, { color: '#7aff61', noFreeze: true, silent: true, source: 'thorns' });
      }
    }
    if (fx !== undefined && fy !== undefined && typeof enemyGrid !== 'undefined') {
      const fxCand = enemyGrid.query(fx, fy, 145, _combatGridBuf).slice();
      for (let i = 0; i < fxCand.length; i++) {
        const e = fxCand[i];
        if (!e || e.dead || tHit.has(e)) continue;
        if (Math.hypot(e.x - fx, e.y - fy) < 95 + e.r) {
          tHit.add(e);
          damageEnemy(e, thornsDmg, p.x, p.y, 380, { color: '#7aff61', noFreeze: true, silent: true, source: 'thorns' });
        }
      }
    }
  }
  if (p.shields > 0) {
    p.shields--;
    p.inv = 0.75;
    SFX.shieldBreak();
    gamepadRumble(0.3, 0.4, 150);
    shake = 5;
    if (typeof GPU_FX !== 'undefined') GPU_FX.shockwave(p.x, p.y - 28, 220, 0.036, 0.34);
    fxRings.push({ kind: 'nova', x: p.x, y: p.y - 28, r: 16, maxR: 135, life: 0.3, max: 0.3, col: '#4fe3ff' });
    if (typeof spawnFxAnim === 'function') spawnFxAnim('holy_slash', p.x, p.y - 28, { size: 110 });
    burst(p.x, p.y - 36, '#7fe8ff', 20, 260, 'spark');
    const sCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(p.x, p.y, 185, _combatGridBuf).slice() : enemies;
    for (let i = 0; i < sCand.length; i++) {
      const e = sCand[i];
      if (e && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 135 + e.r) {
        damageEnemy(e, 2 + (stats.aegis || 0) * 2, p.x, p.y, 480, { color: '#4fe3ff', noFreeze: true, silent: true, source: 'shield' });
      }
    }
    pushCallout(p.x, p.y - 115, 'BLOQUEADO!', 0.9, '#7fe8ff', 13);
    return;
  }
  if (p.ironskinT > 0) {
    if (dmg > 1) dmg = Math.max(1, Math.floor(dmg * 0.5));
    else if (Math.random() < 0.5) {
      p.inv = 0.65;
      SFX.reflect();
      burst(p.x, p.y - 34, '#ffea60', 12, 180, 'spark');
      pushCallout(p.x, p.y - 110, 'PELE DE FERRO!', 0.8, '#ffea60', 11);
      return;
    }
  }
  if (dmg > 1 && stats.armor && Math.random() < stats.armor * 0.25) dmg = Math.max(1, dmg - 1);
  p.hp -= dmg;
  p.inv = stats.invTime;
  p.hurtAnimT = 0.28;
  p.combo = 0; p.bestStreakMilestone = 0; p.feverTier = 0; p.multiKillCnt = 0;
  shake = 7; freeze = 0.05; addTrauma(0.5);
  if (typeof GPU_FX !== 'undefined') {
    GPU_FX.shockwave(p.x, p.y - 28, 300, 0.055, 0.44);
    GPU_FX.chroma(0.026);
    GPU_FX.zoomPunch(-0.055);
    GPU_FX.flash(1, 0.10, 0.14, 0.28);
  }
  SFX.hurt();
  gamepadRumble(0.45, 0.75, 230);
  burst(p.x, p.y - 40, '#ff4d4d', 16, 220, 'spark');
  const a = Math.atan2(p.y - fy, p.x - fx);
  p.x += Math.cos(a) * 28; p.y += Math.sin(a) * 28;
  collideStatic(p, 14);
  pushCallout(p.x, p.y - 110, '-' + dmg, 0.9, '#ff5d5d', 16);
  if (p.hp <= 0) {
    if (stats.revivesLeft > 0) {
      stats.revivesLeft--;
      p.hp = Math.max(2, Math.ceil(stats.maxHp * 0.5));
      p.inv = 2.4;
      SFX.bloodRite();
      if (typeof GPU_FX !== 'undefined') {
        GPU_FX.shockwave(p.x, p.y - 24, 340, 0.055, 0.5);
        GPU_FX.flash(1, 0.85, 0.35, 0.25);
      }
      fxRings.push({ kind: 'nova', x: p.x, y: p.y - 24, r: 20, maxR: 260, life: 0.5, max: 0.5, col: '#ffd23f' });
      const rCand = typeof enemyGrid !== 'undefined' ? enemyGrid.query(p.x, p.y, 310, _combatGridBuf).slice() : enemies;
      for (let i = 0; i < rCand.length; i++) {
        const e = rCand[i];
        if (e && !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 260) {
          damageEnemy(e, 25 + stats.dmg * 4, p.x, p.y, 600, { color: '#ffd23f', noFreeze: true, source: 'revive' });
        }
      }
      pushCallout(p.x, p.y - 125, '✨ SEGUNDA CHANCE!', 2.0, '#ffd23f', 15);
      return;
    }
    gameOver();
  }
}


function recordRunBest() {
  if (score > best) best = score;
  if (player && player.char && typeof bestByChar === 'object' && bestByChar !== null) {
    const cid = player.char.id;
    const rawPrev = bestByChar[cid];
    const prev = typeof rawPrev === 'number'
      ? { wave: 0, score: rawPrev }
      : (rawPrev || { wave: 0, score: 0 });
    bestByChar[cid] = {
      wave: Math.max(prev.wave || 0, wave || 0),
      score: Math.max(prev.score || 0, score || 0),
    };
  }
}

function gameOver() {
  state = 'over';
  time = 0;
  SFX.over();
  if (typeof stopBossMusic === 'function') stopBossMusic(false);
  if (typeof stopEventMusic === 'function') stopEventMusic(false);
  if (typeof applyEventMapMutation === 'function') {
    try { applyEventMapMutation(null); } catch (_) {}
  }
  music.volume = 0.12;
  recordRunBest();
  if (typeof saveProfile === 'function') saveProfile();
}

