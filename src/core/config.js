// =====================================================================
//  UNDERGROUND GAME  —  Ação Roguelite Top-Down no Navegador
//  Personagens: Manguinha, Amxral e Tuiuba
// =====================================================================
// Se o navegador bloquear localStorage (privacidade estrita), usa um shim em memoria
(function () {
  try { localStorage.getItem('__t'); } catch (e) {
    const m = {};
    const shim = {
      getItem: k => (k in m ? m[k] : null),
      setItem: (k, v) => { m[k] = String(v); },
      removeItem: k => { delete m[k]; },
    };
    try { Object.defineProperty(window, 'localStorage', { value: shim, configurable: true }); } catch (_) { }
  }
})();
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0;
var cam = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

function getCamZoom() {
  const userZoom = typeof GFX_SETTINGS !== 'undefined' ? (GFX_SETTINGS.zoomScale || 1) : 1;
  if (H <= 450) {
    // Celular em modo paisagem (ex: 844x390, 896x414): afasta a câmera para abrir bem o campo de visão!
    return clamp(H / 540, 0.65, 0.76) * userZoom;
  }
  if (W <= 480) {
    // Celular em modo retrato (ex: 390x844)
    return clamp(W / 560, 0.70, 0.82) * userZoom;
  }
  if (H <= 620) {
    // Telas médias
    return clamp(H / 740, 0.74, 0.84) * userZoom;
  }
  // Desktop: câmera tática dinâmica escalada com a altura da tela e preferência de zoom
  return clamp(H / 900, 0.78, 1.05) * userZoom;
}

function resize() {
  W = canvas.width = window.innerWidth || document.documentElement.clientWidth;
  H = canvas.height = window.innerHeight || document.documentElement.clientHeight;
  ctx.imageSmoothingEnabled = false;
  if (typeof cam !== 'undefined' && cam) cam.zoom = getCamZoom();
  if (window.__touchReady) updateTouchLayout();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 100));
resize();

const FONT = '"Press Start 2P", monospace';
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

// PRNG determinístico (Mulberry32) para runs com seed reproduzível
let _seedState = (Date.now() >>> 0) || 1;
function mulberry32(a) {
  return function () {
    let t = (a += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let _seededRng = mulberry32(_seedState);
function setRunSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  _seedState = (h >>> 0) || 1;
  _seededRng = mulberry32(_seedState);
  return _seedState;
}
function seededRand(a, b) {
  const r = _seededRng();
  if (a === undefined) return r;
  if (b === undefined) return r * a;
  return a + r * (b - a);
}


// =====================================================================
//  SABRE DE LUZ CORES
// =====================================================================
const SABER_COLORS = [
  { name: 'Azul Celeste', hex: '#3aa2ff', glow: 'rgba(60,160,255,', blade: '#bfe8ff' },
  { name: 'Verde Esmeralda', hex: '#3aff75', glow: 'rgba(60,255,120,', blade: '#c2ffd5' },
  { name: 'Roxo Estelar', hex: '#c844ff', glow: 'rgba(200,70,255,', blade: '#f2c8ff' },
  { name: 'Laranja Flamejante', hex: '#ff7728', glow: 'rgba(255,120,40,', blade: '#ffe0b2' },
  { name: 'Rubi Sith', hex: '#ff264a', glow: 'rgba(255,40,70,', blade: '#ffccd4' },
];
let saberColorIndex = +localStorage.getItem('gabriel_saber_color') || 0;

