// =====================================================================
//  ASSETS & IMAGENS (Carregador Otimizado)
// =====================================================================
const IMG = {}, WHITE = {};
const IMAGE_LIST = {
  // Personagens & Retratos
  player_manguinha: 'assets/sprites/characters/personagem_transparente.png?v=3.3.0',
  player_amxral: 'assets/sprites/characters/amxral_transparente.png?v=3.3.0',
  player_tuiuba: 'assets/sprites/characters/tuiuba_transparente.png?v=3.3.0',
  knight_sword: 'assets/sprites/characters/knight_sword.png?v=3.3.0',
  player_nyx: 'assets/sprites/characters/nyx_transparente.png?v=2.9.0',
  portrait_manguinha: 'assets/sprites/characters/manguinha_portrait.png',
  portrait_amxral: 'assets/sprites/characters/amxral_portrait.png',
  portrait_tuiuba: 'assets/sprites/characters/tuiuba_portrait.png',
  portrait_nyx: 'assets/sprites/characters/nyx_portrait.png',
  manguinha_atk: 'assets/sprites/characters/manguinha_attack_strip.png',

  // Projéteis Especiais
  terraria_star: 'assets/icons/terraria_star.png',
  orange_ball: 'assets/icons/orange_pure.png',
  orange_splash: 'assets/icons/orange_splash.png',

  // Mundo & Cenário
  grass: 'assets/sprites/world/grass.png',
  grassalt: 'assets/sprites/world/grassalt.png',
  dirt: 'assets/sprites/world/dirt.png',
  water: 'assets/sprites/world/water.png',
  treetop: 'assets/sprites/world/treetop.png',
  trunk: 'assets/sprites/world/trunk.png',
  rock: 'assets/sprites/world/rock.png',
  barrel: 'assets/sprites/world/barrel.png',
  altar_frenzy: 'assets/sprites/world/altar_frenzy.png',
  altar_shield: 'assets/sprites/world/altar_shield.png',
  altar_fortune: 'assets/sprites/world/altar_fortune.png',
  altar_storm: 'assets/sprites/world/altar_storm.png',
  altar_pact: 'assets/sprites/world/altar_pact.png',
  altar_cursed: 'assets/sprites/world/altar_cursed.png',
  void_totem: 'assets/sprites/world/void_totem.png',
  ruin_pillar: 'assets/sprites/world/ruin_pillar.png',
  crystal_geode: 'assets/sprites/world/crystal_geode.png',
  hero_statue: 'assets/sprites/world/hero_statue.png',
  magic_mushroom: 'assets/sprites/world/magic_mushroom.png',
  void_rift: 'assets/sprites/world/void_rift.png',
  noir_lamp: 'assets/sprites/world/noir_lamp.png',
  blood_obelisk: 'assets/sprites/world/blood_obelisk.png',
  ice_spire: 'assets/sprites/world/ice_spire.png',
  solar_monolith: 'assets/sprites/world/solar_monolith.png',
  decor_flower_white: 'assets/sprites/world/decor_flower_white.png',
  decor_flower_yellow: 'assets/sprites/world/decor_flower_yellow.png',
  decor_flower_purple: 'assets/sprites/world/decor_flower_purple.png',
  decor_rock_grass: 'assets/sprites/world/decor_rock_grass.png',
  decor_pebbles: 'assets/sprites/world/decor_pebbles.png',
  decor_stump_green: 'assets/sprites/world/decor_stump_green.png',
  decor_bush: 'assets/sprites/world/decor_bush.png',
  decor_lilypad: 'assets/sprites/world/decor_lilypad.png',
  decor_reeds1: 'assets/sprites/world/decor_reeds1.png',
  decor_reeds2: 'assets/sprites/world/decor_reeds2.png',
  decor_boat: 'assets/sprites/world/decor_boat.png',
  decor_rock_dark: 'assets/sprites/world/decor_rock_dark.png',
  decor_pebbles_dark: 'assets/sprites/world/decor_pebbles_dark.png',
  decor_stump_burned: 'assets/sprites/world/decor_stump_burned.png',
  decor_banner_red: 'assets/sprites/world/decor_banner_red.png',
  decor_torch: 'assets/sprites/world/decor_torch.png',
  decor_pillar_dark: 'assets/sprites/world/decor_pillar_dark.png',
  decor_banner_blue: 'assets/sprites/world/decor_banner_blue.png',
  decor_grave_cross: 'assets/sprites/world/decor_grave_cross.png',
  decor_grave_round: 'assets/sprites/world/decor_grave_round.png',
  decor_grave_double: 'assets/sprites/world/decor_grave_double.png',
  fx_explosion_r: 'assets/sprites/fx/explosion_r.png',
  fx_explosion_b: 'assets/sprites/fx/explosion_b.png',
  fx_bling: 'assets/sprites/fx/bling.png',
  tree_oak: 'assets/sprites/world/tree_oak.png',
  tree_pine: 'assets/sprites/world/tree_pine.png',
  tree_tall_pine: 'assets/sprites/world/tree_tall_pine.png',
  tree_autumn: 'assets/sprites/world/tree_autumn.png',
  tree_dead: 'assets/sprites/world/tree_dead.png',
  tile_grass_1: 'assets/sprites/world/tile_grass_1.png',
  tile_grass_2: 'assets/sprites/world/tile_grass_2.png',
  tile_dirt_1: 'assets/sprites/world/tile_dirt_1.png',
  tile_dirt_2: 'assets/sprites/world/tile_dirt_2.png',
  tile_flagstone_1: 'assets/sprites/world/tile_flagstone_1.png',
  tile_flagstone_2: 'assets/sprites/world/tile_flagstone_2.png',
  tile_flagstone_3: 'assets/sprites/world/tile_flagstone_3.png',
  tile_dungeon_dark_1: 'assets/sprites/world/tile_dungeon_dark_1.png',
  tile_dungeon_dark_2: 'assets/sprites/world/tile_dungeon_dark_2.png',
  tile_bridge_h: 'assets/sprites/world/tile_bridge_h.png',
  tile_bridge_v: 'assets/sprites/world/tile_bridge_v.png',
  tile_water_rock: 'assets/sprites/world/tile_water_rock.png',
  decor_signpost: 'assets/sprites/world/decor_signpost.png',
  decor_crate: 'assets/sprites/world/decor_crate.png',
  decor_stained_glass: 'assets/sprites/world/decor_stained_glass.png',
  decor_fern: 'assets/sprites/world/decor_fern.png',
  fx_fire_burst: 'assets/sprites/fx/fire_burst.png',
  fx_lightning: 'assets/sprites/fx/lightning.png',
  fx_poison_cloud: 'assets/sprites/fx/poison_cloud.png',
  fx_void_pulse: 'assets/sprites/fx/void_pulse.png',
  fx_holy_slash: 'assets/sprites/fx/holy_slash.png',
  fx_blood_splash: 'assets/sprites/fx/blood_splash.png',
};

const FX_ANIM_DEFS = {
  explosion_r:  { imgKey: 'fx_explosion_r',  frames: 10, fw: 48, fh: 48, fps: 20, scale: 2.0, blend: 'add' },
  explosion_b:  { imgKey: 'fx_explosion_b',  frames: 10, fw: 48, fh: 48, fps: 20, scale: 2.0, blend: 'add' },
  bling:        { imgKey: 'fx_bling',        frames: 8,  fw: 32, fh: 32, fps: 18, scale: 1.6, blend: 'add' },
  fire_burst:   { imgKey: 'fx_fire_burst',   frames: 6,  fw: 32, fh: 32, fps: 18, scale: 1.8, blend: 'add' },
  lightning:    { imgKey: 'fx_lightning',    frames: 6,  fw: 32, fh: 32, fps: 22, scale: 1.9, blend: 'add' },
  poison_cloud: { imgKey: 'fx_poison_cloud', frames: 5,  fw: 32, fh: 32, fps: 14, scale: 2.0, blend: 'source-over' },
  void_pulse:   { imgKey: 'fx_void_pulse',   frames: 4,  fw: 32, fh: 32, fps: 14, scale: 2.1, blend: 'add' },
  holy_slash:   { imgKey: 'fx_holy_slash',   frames: 6,  fw: 32, fh: 32, fps: 22, scale: 2.0, blend: 'add' },
  blood_splash: { imgKey: 'fx_blood_splash', frames: 5,  fw: 32, fh: 32, fps: 18, scale: 1.6, blend: 'source-over' },
};

const MONSTER_SPRITES = [
  'slime', 'bat', 'bee', 'snake', 'small_worm', 'eyeball', 'ghost',
  'big_worm', 'man_eater_flower', 'pumpking',
  'chaos_imp', 'void_spider', 'boss_void_overlord', 'boss_magma_colossus',
  'twilight_lich', 'aether_slider', 'carminite_ghast',
  'goblin', 'necromancer', 'golem', 'sniper', 'viper', 'bomber',
  'necro_boss', 'hydra_boss', 'beholder_boss',
  'fly_skull', 'crow', 'healer_fairy', 'flame_fairy', 'frost_fairy', 'runic_wasp'
];
MONSTER_SPRITES.forEach(m => {
  IMAGE_LIST['m_' + m] = `assets/sprites/monsters/${m}.png`;
});

[
  'I_GoldCoin', 'I_Sapphire', 'I_Ruby', 'P_Red01', 'P_Red02', 'A_Shoes03', 'Ac_Ring01', 'I_Clock', 'I_Clover', 'S_Buff04',
  'S_Buff08', 'S_Fire01', 'S_Fire02', 'S_Ice01', 'S_Holy01', 'S_Light01', 'S_Light02', 'S_Light03', 'S_Light04', 'S_Magic02',
  'I_Chest01', 'A_Armour01', 'I_Diamond', 'heart_full', 'heart_empty', 'S_Dagger03', 'S_Earth01', 'S_Axe03', 'I_Book',
  'Ac_Medal01', 'S_Buff01', 'S_Buff03', 'S_Magic03', 'S_Magic04', 'P_Medicine01',
  'mod_gauntlet', 'mod_gem_power', 'mod_gem_time', 'mod_blood_orb', 'mod_air_sigil', 'mod_charm', 'mod_carminite', 'mod_ambrosium',
  'I_Bouncer', 'I_CrossBlades', 'I_MagnetEclipse', 'I_RoastHeal', 'I_ChestOpen', 'I_CurseIdol', 'I_OrbFire', 'I_OrbFrost', 'I_OrbNature',
  'S_Holy08', 'S_Fire06', 'S_Sword01', 'S_Bow07', 'Ac_Necklace04', 'I_Scroll02', 'I_GoldBar',
  'A_Armour02', 'E_Metal08', 'S_Fire08'
].forEach(i => (IMAGE_LIST['i_' + i] = `assets/icons/${i}.png`));

function makeWhite(img) {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

let loaded = 0, total = Object.keys(IMAGE_LIST).length, ready = false;
const loadPromises = Object.entries(IMAGE_LIST).map(([k, src]) => new Promise(res => {
  const im = new Image();
  im.onload = () => { IMG[k] = im; loaded++; res(); };
  im.onerror = () => { console.warn('Falha ao carregar imagem:', src); loaded++; res(); };
  im.src = src;
}));
function onAssetsReady() {
  for (const k in IMG) {
    if (k.startsWith('player_') || k.startsWith('m_')) {
      WHITE[k] = makeWhite(IMG[k]);
    }
  }
  // Alias sem prefixo m_ para compatibilidade direta e zero duplicação de memória
  MONSTER_SPRITES.forEach(m => {
    IMG[m] = IMG['m_' + m];
    WHITE[m] = WHITE['m_' + m];
  });

  if (typeof buildWorld === 'function') {
    try {
      buildWorld();
    } catch (e) {
      console.warn('Erro em buildWorld:', e);
    }
  }

  if (typeof initPixiRenderer === 'function') {
    try {
      initPixiRenderer();
      if (typeof usePixi !== 'undefined' && usePixi && typeof buildPixiWorld === 'function') {
        buildPixiWorld();
      }
    } catch (e) {
      console.warn('Fallback PixiJS para Canvas 2D:', e);
      if (typeof usePixi !== 'undefined') usePixi = false;
    }
  }
  ready = true;
}

Promise.all([...loadPromises, document.fonts ? document.fonts.load('16px "Press Start 2P"').catch(() => { }) : null])
  .then(() => {
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', onAssetsReady);
    } else {
      onAssetsReady();
    }
  })
  .catch((err) => {
    console.error('Falha no carregamento de recursos:', err);
    ready = true; // Garante que nunca trave a tela de carregamento
  });
