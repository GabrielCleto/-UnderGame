// =====================================================================
//  ROLETA DE BAÚ (Survivors Kit v4.1.0)
// =====================================================================
let chestState = null;

function _chestGetUpsMap() {
  if (typeof ups !== 'undefined' && ups) return ups;
  if (typeof upgrades !== 'undefined' && upgrades) return upgrades;
  return {};
}

function _chestIsBanned(id) {
  if (typeof bannedUpgrades === 'undefined' || !bannedUpgrades) return false;
  return typeof bannedUpgrades.has === 'function' ? bannedUpgrades.has(id) : Boolean(bannedUpgrades[id]);
}

function _chestShuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function _chestCompletesSynergy(u, curLvl, upMap, allSyns) {
  if (!u || !allSyns.length || typeof stats === 'undefined' || !stats) return null;
  for (const syn of allSyns) {
    if (!syn || !Array.isArray(syn.parts) || !syn.parts.includes(u.id)) continue;
    const already = typeof player !== 'undefined' && player && player.synergies && player.synergies.has(syn.id);
    if (already) continue;
    const partnersOk = syn.parts.every(pid => {
      if (pid === u.id) return true;
      return ((upMap[pid] || 0) >= 1) || ((stats[pid] || 0) >= 1);
    });
    if (!partnersOk) continue;

    if (typeof syn.req === 'function') {
      const hadKey = Object.prototype.hasOwnProperty.call(stats, u.id);
      const prevVal = stats[u.id];
      let completes = false;
      try {
        stats[u.id] = curLvl + 1;
        completes = Boolean(syn.req());
      } catch (_) {
        completes = false;
      } finally {
        if (hadKey) stats[u.id] = prevVal;
        else delete stats[u.id];
      }
      if (completes) return syn;
    } else {
      return syn;
    }
  }
  return null;
}

function resetChestRoulette() {
  chestState = null;
}

function openChestRoulette(chestPickup) {
  const luck = Math.max(0, (typeof stats !== 'undefined' && stats && stats.luck) || 0);
  const w1 = Math.max(15, 50 - luck * 7);
  const w3 = 35 + luck * 4;
  const w5 = 15 + luck * 3;
  let roll = Math.random() * (w1 + w3 + w5);
  const slotCount = roll < w1 ? 1 : (roll < w1 + w3 ? 3 : 5);

  const upMap = _chestGetUpsMap();
  const allUpgrades = typeof UPGRADES !== 'undefined' && Array.isArray(UPGRADES) ? UPGRADES : [];
  const allSyns = typeof SYNERGIES !== 'undefined' && Array.isArray(SYNERGIES) ? SYNERGIES : [];
  const curWave = (typeof wave !== 'undefined' && wave) ? wave : 1;

  const tier1 = [];
  const tier2 = [];
  const tier3 = [];
  let ownedCount = 0;

  for (const u of allUpgrades) {
    if (!u || !u.id) continue;
    const curLvl = upMap[u.id] || 0;
    const maxLvl = u.max || 5;
    if (curLvl > 0) ownedCount++;
    if (_chestIsBanned(u.id) || curLvl >= maxLvl) continue;

    const syn = _chestCompletesSynergy(u, curLvl, upMap, allSyns);
    const isAwaken = Boolean(u.awakens) && curLvl > 0 && (curLvl + 1 >= maxLvl);

    if ((curLvl > 0 && isAwaken) || syn) {
      tier1.push({ u, curLvl, maxLvl, isAwaken, syn });
    } else if (curLvl > 0) {
      tier2.push({ u, curLvl, maxLvl, isAwaken: false, syn: null });
    } else {
      tier3.push({ u, curLvl: 0, maxLvl, isAwaken: false, syn: null });
    }
  }

  _chestShuffle(tier1);
  _chestShuffle(tier2);
  _chestShuffle(tier3);

  const rewards = [];
  const pickedIds = new Set();

  const pushUpgradeReward = (entry) => {
    if (!entry || pickedIds.has(entry.u.id)) return;
    pickedIds.add(entry.u.id);
    const { u, curLvl, maxLvl, isAwaken, syn } = entry;
    let badge = curLvl === 0 ? 'NOVO' : ('NV ' + (curLvl + 1));
    if (isAwaken) badge = '★ DESPERTAR!';
    else if (syn) badge = '⚡ SINERGIA';
    const descTxt = typeof u.desc === 'function' ? u.desc(curLvl) : (u.desc || '');
    rewards.push({
      kind: 'upgrade',
      id: u.id,
      name: u.name,
      icon: u.icon,
      max: maxLvl,
      lvl: curLvl,
      nextLvl: curLvl + 1,
      badge,
      isAwaken,
      synName: syn ? syn.name : null,
      desc: descTxt,
      upgrade: u
    });
  };

  for (const entry of tier1) {
    if (rewards.length >= slotCount) break;
    pushUpgradeReward(entry);
  }
  for (const entry of tier2) {
    if (rewards.length >= slotCount) break;
    pushUpgradeReward(entry);
  }
  if (rewards.length < slotCount && ownedCount < 6) {
    for (const entry of tier3) {
      if (rewards.length >= slotCount) break;
      pushUpgradeReward(entry);
    }
  }

  while (rewards.length < slotCount) {
    const bagGold = 50 + curWave * 6;
    rewards.push({
      kind: 'gold',
      name: 'Bolsa de Ouro',
      icon: 'I_GoldCoin',
      gold: bagGold,
      badge: 'OURO',
      desc: '+' + bagGold + ' Moedas de Ouro'
    });
  }

  const extraGold = rewards.reduce((sum, r) => sum + (r.kind === 'gold' ? (r.gold || 0) : 0), 0);
  const goldTotal = (35 + curWave * 8) + extraGold;

  chestState = {
    phase: 'spin',
    t: 0,
    spinDur: 1.45,
    tickAcc: 0,
    age: 0,
    rewards,
    revealed: 0,
    revealT: 0,
    goldTotal,
    goldShown: 0,
    reelIdx: Math.floor(Math.random() * Math.max(1, allUpgrades.length)),
    applied: false,
    btnRect: { x: 0, y: 0, w: 0, h: 0 },
    sourcePickup: chestPickup || null
  };

  state = 'chest_open';
  if (typeof mouse !== 'undefined') {
    mouse.click = false;
    mouse.down = false;
  }
  if (typeof pressed !== 'undefined') {
    delete pressed[' '];
    delete pressed['enter'];
  }
  if (typeof SFX !== 'undefined') {
    if (SFX.chestOpen) SFX.chestOpen();
    else if (SFX.lucky) SFX.lucky();
    else if (SFX.luckyOpen) SFX.luckyOpen();
  }
}

function updateChestRoulette(dt) {
  if (!chestState) {
    state = 'play';
    return;
  }
  chestState.age = (chestState.age || 0) + dt;

  if (chestState.phase === 'spin') {
    chestState.t += dt;
    const p = clamp(chestState.t / chestState.spinDur, 0, 1);
    const interval = 0.06 + 0.16 * p;
    chestState.tickAcc += dt;
    const upLen = (typeof UPGRADES !== 'undefined' && UPGRADES.length) ? UPGRADES.length : 1;
    while (chestState.tickAcc >= interval) {
      chestState.tickAcc -= interval;
      chestState.reelIdx = (chestState.reelIdx + 1) % upLen;
      if (typeof SFX !== 'undefined') {
        if (SFX.chestTick) SFX.chestTick();
        else if (SFX.gem) SFX.gem();
      }
    }
    if (chestState.t >= chestState.spinDur) {
      chestState.phase = 'reveal';
      chestState.t = 0;
      chestState.revealT = 0.36;
      if (typeof SFX !== 'undefined' && SFX.level) SFX.level();
    }
  } else if (chestState.phase === 'reveal') {
    chestState.t += dt;
    chestState.revealT += dt;
    const totalRevDur = Math.max(0.36, chestState.rewards.length * 0.36);
    chestState.goldShown = Math.round(chestState.goldTotal * clamp(chestState.t / totalRevDur, 0, 1));

    while (chestState.revealT >= 0.36 && chestState.revealed < chestState.rewards.length) {
      chestState.revealT -= 0.36;
      const rw = chestState.rewards[chestState.revealed];
      chestState.revealed++;
      if (typeof SFX !== 'undefined') {
        if (rw && rw.kind === 'gold') {
          if (SFX.coin) SFX.coin();
        } else {
          if (SFX.shrine) SFX.shrine();
          else if (SFX.coin) SFX.coin();
        }
      }
    }

    if (chestState.revealed >= chestState.rewards.length) {
      chestState.phase = 'done';
      chestState.goldShown = chestState.goldTotal;
      chestState.t = 0;
    }
  } else if (chestState.phase === 'done') {
    chestState.t += dt;
    chestState.goldShown = chestState.goldTotal;
  }
}

function handleChestRouletteInput() {
  if (!chestState) return;
  const gpConfirm = typeof gpState !== 'undefined' && gpState && gpState.justPressed && gpState.justPressed[0];
  const keyConfirm = typeof anyPressed === 'function' && anyPressed('enter', ' ');
  const canAnyClick = (chestState.age || 0) >= 0.25;
  const clickedBtn = typeof mouse !== 'undefined' && mouse.click && chestState.btnRect && chestState.btnRect.w > 0 && inRect(mouse.x, mouse.y, chestState.btnRect);
  const clickedAny = typeof mouse !== 'undefined' && mouse.click && canAnyClick;
  const touchedAny = typeof touch !== 'undefined' && touch.active && touch.justAtk && canAnyClick;

  if (!clickedBtn && !clickedAny && !touchedAny && !keyConfirm && !gpConfirm) return;

  if (chestState.phase === 'spin' || chestState.phase === 'reveal') {
    chestState.phase = 'done';
    chestState.revealed = chestState.rewards.length;
    chestState.goldShown = chestState.goldTotal;
    chestState.t = 0;
    if (typeof mouse !== 'undefined') {
      mouse.click = false;
      mouse.down = false;
    }
    if (typeof SFX !== 'undefined' && SFX.select) SFX.select();
    return;
  }

  if (chestState.phase === 'done' && !chestState.applied) {
    chestState.applied = true;
    const upMap = _chestGetUpsMap();

    for (const r of chestState.rewards) {
      if (r && r.kind === 'upgrade' && r.upgrade) {
        const curLvl = upMap[r.id] || 0;
        if (curLvl < r.max) {
          upMap[r.id] = curLvl + 1;
          r.upgrade.apply(stats, player, curLvl);
        }
      }
    }

    if (typeof checkSynergies === 'function') checkSynergies();

    if (typeof coins !== 'undefined') coins += chestState.goldTotal;
    if (typeof score !== 'undefined') score += 250 + chestState.goldTotal * 2;
    if (typeof player !== 'undefined' && player && typeof stats !== 'undefined' && stats) {
      player.hp = Math.min(stats.maxHp, player.hp + Math.max(2, Math.ceil(stats.maxHp * 0.25)));
      player.inv = Math.max(player.inv || 0, 0.9);
    }

    if (typeof SFX !== 'undefined' && SFX.coin) SFX.coin();
    if (typeof burst === 'function' && typeof player !== 'undefined' && player) {
      burst(player.x, player.y - 36, '#ffd23f', 28, 280, 'diamond');
    }
    if (typeof pushCallout === 'function' && typeof player !== 'undefined' && player) {
      pushCallout(player.x, player.y - 115, '+' + chestState.goldTotal + ' OURO!', 1.4, '#ffd23f', 14);
    }

    chestState = null;
    state = 'play';
    if (typeof mouse !== 'undefined') {
      mouse.click = false;
      mouse.down = false;
    }
  }
}

function drawChestRoulette() {
  if (!chestState) return;
  const now = performance.now() / 1000;
  const reduceMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const s = clamp(Math.min(W / 1280, H / 720), 0.72, 1.35);

  ctx.save();
  ctx.fillStyle = 'rgba(8,6,14,0.78)';
  ctx.fillRect(0, 0, W, H);

  const count = chestState.rewards.length;
  const panelW = Math.round(clamp((count === 5 ? 920 : (count === 3 ? 680 : 440)) * s, 300, W - 28));
  const panelH = Math.round(clamp(435 * s, 320, H - 28));
  const panelX = Math.round(W / 2 - panelW / 2);
  const panelY = Math.round(H / 2 - panelH / 2);

  medPanel(panelX, panelY, panelW, panelH, 'leather');

  const titleY = panelY + Math.round(28 * s);
  txt('✦ BAÚ DO TESOURO ANCESTRAL ✦', W / 2, titleY, Math.round(16 * s), MED.goldLight);
  const subTxt = chestState.phase === 'spin'
    ? 'A Fortuna Ancestral gira seus destinos...'
    : (chestState.phase === 'reveal' ? 'Relíquias sagradas reveladas!' : 'Tesouro conquistado em combate!');
  txt(subTxt, W / 2, titleY + Math.round(18 * s), Math.round(7.5 * s), MED.parch);

  // Baú central + raios dourados giratórios
  const chestCx = W / 2;
  const chestCy = panelY + Math.round(86 * s);
  const isSpin = chestState.phase === 'spin';

  ctx.save();
  ctx.translate(chestCx, chestCy);
  const rayCount = 10;
  const rayRot = reduceMotion ? 0 : now * (isSpin ? 1.8 : 0.65);
  const rayR = Math.round(62 * s);
  ctx.globalAlpha = isSpin ? 0.24 : 0.34;
  ctx.fillStyle = MED.goldLight;
  for (let i = 0; i < rayCount; i++) {
    const a0 = rayRot + (i * Math.PI * 2) / rayCount;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a0 - 0.11) * rayR, Math.sin(a0 - 0.11) * rayR);
    ctx.lineTo(Math.cos(a0 + 0.11) * rayR, Math.sin(a0 + 0.11) * rayR);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const chestImg = isSpin
    ? ((typeof IMG !== 'undefined' && (IMG['i_I_Chest01'] || IMG['I_Chest01'])) || null)
    : ((typeof IMG !== 'undefined' && (IMG['i_I_ChestOpen'] || IMG['I_ChestOpen'] || IMG['i_I_Chest01'] || IMG['I_Chest01'])) || null);
  const chestSz = isSpin ? Math.round(54 * s) : 64;
  const shakeX = (isSpin && !reduceMotion) ? Math.sin(now * 44) * 3.5 : 0;
  const shakeY = (isSpin && !reduceMotion) ? Math.cos(now * 38) * 2.0 : 0;

  if (!isSpin) {
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, chestSz * 0.85);
    glow.addColorStop(0, 'rgba(255, 224, 110, 0.55)');
    glow.addColorStop(1, 'rgba(255, 210, 63, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, chestSz * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.imageSmoothingEnabled = false;
  if (chestImg && chestImg.complete && chestImg.naturalWidth > 0) {
    ctx.drawImage(chestImg, Math.round(-chestSz / 2 + shakeX), Math.round(-chestSz / 2 + shakeY), chestSz, chestSz);
  }
  ctx.restore();

  // Cards de recompensa alinhados horizontalmente
  const gap = Math.round(clamp(12 * s, 6, 16));
  const availW = panelW - Math.round(32 * s);
  const cardW = Math.round(clamp((availW - gap * (count - 1)) / count, 88, 174));
  const cardH = Math.round(clamp(188 * s, 136, 214));
  const rowW = count * cardW + (count - 1) * gap;
  const x0 = Math.round(W / 2 - rowW / 2);
  const y0 = panelY + Math.round(132 * s);

  const allUpgrades = typeof UPGRADES !== 'undefined' && Array.isArray(UPGRADES) ? UPGRADES : [];

  for (let i = 0; i < count; i++) {
    const cx = x0 + i * (cardW + gap);
    const cy = y0;
    const rw = chestState.rewards[i];
    const isRevealed = !isSpin && i < chestState.revealed;

    if (isSpin) {
      medPanel(cx, cy, cardW, cardH, 'wood');
      const spinU = allUpgrades.length ? allUpgrades[(chestState.reelIdx + i * 3) % allUpgrades.length] : null;
      const icSz = Math.round(clamp(44 * s, 32, 52));
      const icX = Math.round(cx + cardW / 2 - icSz / 2);
      const icY = Math.round(cy + cardH * 0.34 - icSz / 2);
      ctx.fillStyle = MED.ink;
      ctx.beginPath();
      ctx.arc(cx + cardW / 2, icY + icSz / 2, icSz * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = MED.goldDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (spinU && typeof IMG !== 'undefined') {
        const im = IMG['i_' + spinU.icon] || IMG[spinU.icon];
        if (im && im.complete && im.naturalWidth > 0) {
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(im, icX, icY, icSz, icSz);
          ctx.restore();
        }
      }
      txt('???', cx + cardW / 2, cy + Math.round(cardH * 0.72), Math.round(10 * s), MED.goldLight);
      txt('SORTEANDO', cx + cardW / 2, cy + cardH - Math.round(16 * s), Math.round(6.5 * s), MED.parchDark);
    } else if (!isRevealed) {
      medPanel(cx, cy, cardW, cardH, 'wood');
      txt('✦', cx + cardW / 2, cy + Math.round(cardH * 0.54), Math.round(22 * s), MED.goldDark);
    } else {
      medPanel(cx, cy, cardW, cardH, 'parch');

      let badgeCol = '#6b21a8';
      let badgeTextCol = '#ffffff';
      if (rw.badge === '★ DESPERTAR!') { badgeCol = '#8c2d08'; badgeTextCol = '#ffe875'; }
      else if (rw.badge === '⚡ SINERGIA') { badgeCol = '#0e4d64'; badgeTextCol = '#7ef4ff'; }
      else if (rw.badge === 'NOVO') { badgeCol = '#166534'; badgeTextCol = '#bbf7d0'; }
      else if (rw.badge === 'OURO') { badgeCol = '#78500b'; badgeTextCol = '#ffe27a'; }

      ctx.strokeStyle = rw.badge === '★ DESPERTAR!' ? '#ffd23f' : (rw.badge === '⚡ SINERGIA' ? '#4fe3ff' : MED.gold);
      ctx.lineWidth = 2;
      ctx.strokeRect(cx, cy, cardW, cardH);

      // Badge no topo
      const bw = Math.round(cardW - 14);
      const bh = Math.round(18 * s);
      const bx = Math.round(cx + cardW / 2 - bw / 2);
      const by = cy + Math.round(8 * s);
      ctx.fillStyle = badgeCol;
      ctx.fillRect(bx, by, bw, bh);
      txt(rw.badge, cx + cardW / 2, by + Math.round(12.5 * s), Math.round(6.4 * s), badgeTextCol);

      // Ícone nítido
      const icSz = Math.round(clamp(42 * s, 30, 50));
      const icX = Math.round(cx + cardW / 2 - icSz / 2);
      const icY = by + bh + Math.round(10 * s);
      ctx.fillStyle = MED.ink;
      ctx.beginPath();
      ctx.arc(cx + cardW / 2, icY + icSz / 2, icSz * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = MED.gold;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const im = typeof IMG !== 'undefined' ? (IMG['i_' + rw.icon] || IMG[rw.icon]) : null;
      if (im && im.complete && im.naturalWidth > 0) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(im, icX, icY, icSz, icSz);
        ctx.restore();
      }

      // Título
      const nameFs = Math.round(clamp(7.8 * s, 6.2, 8.8));
      const nameLines = wrap(rw.name.toUpperCase(), cardW - 12, nameFs);
      const nameY = icY + icSz + Math.round(15 * s);
      nameLines.slice(0, 2).forEach((l, li) => {
        inkTxt(l, cx + cardW / 2, nameY + li * Math.round(10 * s), nameFs, '#8c2d08');
      });

      // Descrição curta
      const descFs = Math.round(clamp(6.4 * s, 5.4, 7.2));
      const descY = nameY + Math.min(2, nameLines.length) * Math.round(10 * s) + Math.round(4 * s);
      const dLines = wrap(rw.desc || '', cardW - 14, descFs);
      dLines.slice(0, 3).forEach((l, li) => {
        inkTxt(l, cx + cardW / 2, descY + li * Math.round(9 * s), descFs, MED.parchInk);
      });
    }
  }

  // Contador animado de ouro + cura
  const goldY = y0 + cardH + Math.round(24 * s);
  const coinIm = typeof IMG !== 'undefined' ? (IMG['i_I_GoldCoin'] || IMG['I_GoldCoin']) : null;
  const goldStr = '+' + chestState.goldShown.toLocaleString('pt-BR') + ' MOEDAS';
  const goldFs = Math.round(11 * s);
  ctx.font = `${goldFs}px ${FONT}`;
  const goldW = ctx.measureText(goldStr).width;
  const cSz = Math.round(18 * s);
  if (coinIm && coinIm.complete && coinIm.naturalWidth > 0) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(coinIm, Math.round(W / 2 - goldW / 2 - cSz - 6), Math.round(goldY - cSz + 3 * s), cSz, cSz);
    ctx.restore();
  }
  txt(goldStr, W / 2 + Math.round(cSz * 0.4), goldY, goldFs, MED.goldLight);
  txt('♥ +25% VIDA RECUPERADA', W / 2, goldY + Math.round(15 * s), Math.round(6.8 * s), MED.leafLight);

  // Botão inferior
  const btnW = Math.round(clamp(280 * s, 210, panelW - 40));
  const btnH = Math.round(clamp(34 * s, 28, 42));
  const btnX = Math.round(W / 2 - btnW / 2);
  const btnY = panelY + panelH - btnH - Math.round(14 * s);
  const btnRect = { x: btnX, y: btnY, w: btnW, h: btnH };
  const btnHov = typeof mouse !== 'undefined' && inRect(mouse.x, mouse.y, btnRect);
  const isDone = chestState.phase === 'done';

  medPanel(btnX, btnY, btnW, btnH, (btnHov || isDone) ? 'parch' : 'wood');
  if (btnHov || isDone) {
    ctx.strokeStyle = MED.goldLight;
    ctx.lineWidth = 2;
    ctx.strokeRect(btnX, btnY, btnW, btnH);
  }
  const btnLabel = isDone ? 'COLETAR [ESPAÇO / CLIQUE]' : 'PULAR [ESPAÇO / CLIQUE]';
  txt(btnLabel, W / 2, btnY + Math.round(btnH * 0.64), Math.round(8.2 * s), (btnHov || isDone) ? '#8c2d08' : MED.parch);
  chestState.btnRect = btnRect;

  ctx.restore();
}
