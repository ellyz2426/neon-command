import {
  World,
  createSystem,
  PanelUI,
  PanelDocument,
  UIKitDocument,
  UIKit,
  Follower,
  ScreenSpace,
  eq,
  InputComponent,
} from '@iwsdk/core';
import {
  Vector3,
  Vector2,
  Raycaster,
  Mesh,
  MeshBasicMaterial,
  BoxGeometry,
  SphereGeometry,
  ConeGeometry,
  CylinderGeometry,
  OctahedronGeometry,
  TorusGeometry,
  Group,
  LineBasicMaterial,
  BufferGeometry,
  Line,
  AdditiveBlending,
  Color,
  PlaneGeometry,
  GridHelper,
  PointLight,
  AmbientLight,
  DirectionalLight,
  FogExp2,
  EdgesGeometry,
  LineSegments,
  RingGeometry,
  Float32BufferAttribute,
  Points,
  PointsMaterial,
  DoubleSide,
  type Object3D,
} from '@iwsdk/core';

// Workaround: dist types expose input as XRInputManager but runtime is InputManager
interface StatefulKB {
  getKeyPressed(code: string): boolean;
  getKeyDown(code: string): boolean;
  getKeyUp(code: string): boolean;
}
interface StatefulGP {
  getButtonDown(id: string): boolean;
  getButtonPressed(id: string): boolean;
  getAxesValues(id: string): { x: number; y: number } | undefined;
}
interface FullInputManager {
  keyboard: StatefulKB;
  xr: { gamepads: { left?: StatefulGP; right?: StatefulGP } };
}

// --- THEMES ---
interface Theme {
  name: string;
  grid: string; accent: string; bg: string; fog: string;
  city: string; base: string; missile: string; blast: string;
  crosshair: string; enemy: string; mirv: string; smart: string;
}
const THEMES: Theme[] = [
  { name: 'Neon Holodeck', grid: '#00ffff', accent: '#00ccff', bg: '#000011', fog: '#000011', city: '#00ffaa', base: '#00aaff', missile: '#00ffff', blast: '#00ffff', crosshair: '#ffffff', enemy: '#ff3333', mirv: '#ff8800', smart: '#ff00ff' },
  { name: 'Crimson Defense', grid: '#ff2244', accent: '#ff4466', bg: '#110000', fog: '#110000', city: '#ff6644', base: '#ff3355', missile: '#ff4466', blast: '#ff6644', crosshair: '#ffcccc', enemy: '#ffaa00', mirv: '#ff5500', smart: '#ff00aa' },
  { name: 'Toxic Shield', grid: '#00ff44', accent: '#44ff66', bg: '#001100', fog: '#001100', city: '#66ff44', base: '#22ff66', missile: '#44ff88', blast: '#88ff44', crosshair: '#ccffcc', enemy: '#ff4444', mirv: '#ffaa22', smart: '#ff44ff' },
  { name: 'Ultra Violet', grid: '#8844ff', accent: '#aa66ff', bg: '#0a0022', fog: '#0a0022', city: '#bb88ff', base: '#9955ff', missile: '#aa66ff', blast: '#cc88ff', crosshair: '#eeccff', enemy: '#ff4455', mirv: '#ff8833', smart: '#ff55ff' },
  { name: 'Solar Blaze', grid: '#ff8800', accent: '#ffaa22', bg: '#111000', fog: '#111000', city: '#ffcc44', base: '#ffaa00', missile: '#ffbb33', blast: '#ffdd55', crosshair: '#ffeecc', enemy: '#ff3333', mirv: '#ff5500', smart: '#ff00ff' },
];

// ─── CROSSHAIR SKINS ────────────────────────────────────
interface Skin { name: string; color: string; unlockDesc: string; check: (s: SaveData) => boolean; }
const SKINS: Skin[] = [
  { name: 'Neon Cyan', color: '#00ffff', unlockDesc: 'Default', check: () => true },
  { name: 'Solar Flare', color: '#ff6600', unlockDesc: '50 missiles intercepted', check: s => s.totalInterceptions >= 50 },
  { name: 'Plasma Pink', color: '#ff44aa', unlockDesc: 'Score 5,000', check: s => s.bestScore >= 5000 },
  { name: 'Frost Core', color: '#88ccff', unlockDesc: 'Play 10 games', check: s => s.gamesPlayed >= 10 },
  { name: 'Toxic Green', color: '#44ff44', unlockDesc: 'Reach wave 10', check: s => s.bestWave >= 10 },
  { name: 'Royal Gold', color: '#ffcc00', unlockDesc: 'Save all 6 cities', check: s => s.perfectWaves >= 1 },
  { name: 'Void Purple', color: '#aa44ff', unlockDesc: 'Play all modes', check: s => s.modesPlayed >= 8 },
  { name: 'Inferno', color: '#ff2200', unlockDesc: 'Intercept 500 total', check: s => s.totalInterceptions >= 500 },
];

// ─── ACHIEVEMENT DEFINITIONS ─────────────────────────────
interface Achievement { id: string; name: string; desc: string; check: (s: SaveData) => boolean; }
const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_intercept', name: 'First Strike', desc: 'Intercept your first missile', check: s => s.totalInterceptions >= 1 },
  { id: 'intercept_10', name: 'Defender', desc: 'Intercept 10 missiles', check: s => s.totalInterceptions >= 10 },
  { id: 'intercept_50', name: 'Guardian', desc: 'Intercept 50 missiles', check: s => s.totalInterceptions >= 50 },
  { id: 'intercept_100', name: 'Sentinel', desc: 'Intercept 100 missiles', check: s => s.totalInterceptions >= 100 },
  { id: 'intercept_500', name: 'Commander', desc: 'Intercept 500 missiles', check: s => s.totalInterceptions >= 500 },
  { id: 'score_1k', name: 'Rookie Score', desc: 'Score 1,000 points', check: s => s.bestScore >= 1000 },
  { id: 'score_5k', name: 'Pro Score', desc: 'Score 5,000 points', check: s => s.bestScore >= 5000 },
  { id: 'score_10k', name: 'Elite Score', desc: 'Score 10,000 points', check: s => s.bestScore >= 10000 },
  { id: 'score_25k', name: 'Legend Score', desc: 'Score 25,000 points', check: s => s.bestScore >= 25000 },
  { id: 'wave_5', name: 'Wave 5', desc: 'Reach wave 5', check: s => s.bestWave >= 5 },
  { id: 'wave_10', name: 'Wave 10', desc: 'Reach wave 10', check: s => s.bestWave >= 10 },
  { id: 'wave_15', name: 'Wave 15', desc: 'Reach wave 15', check: s => s.bestWave >= 15 },
  { id: 'wave_20', name: 'Wave 20', desc: 'Reach wave 20', check: s => s.bestWave >= 20 },
  { id: 'perfect_wave', name: 'Untouched', desc: 'Complete a wave with all cities intact', check: s => s.perfectWaves >= 1 },
  { id: 'perfect_5', name: 'Shield Wall', desc: '5 perfect waves', check: s => s.perfectWaves >= 5 },
  { id: 'combo_3', name: 'Multi-Kill', desc: 'Destroy 3 missiles in one blast', check: s => s.bestMultiKill >= 3 },
  { id: 'combo_5', name: 'Mega-Kill', desc: 'Destroy 5 missiles in one blast', check: s => s.bestMultiKill >= 5 },
  { id: 'combo_8', name: 'Ultra-Kill', desc: 'Destroy 8 missiles in one blast', check: s => s.bestMultiKill >= 8 },
  { id: 'games_10', name: 'Veteran', desc: 'Play 10 games', check: s => s.gamesPlayed >= 10 },
  { id: 'games_50', name: 'Dedicated', desc: 'Play 50 games', check: s => s.gamesPlayed >= 50 },
  { id: 'mirv_destroy', name: 'MIRV Hunter', desc: 'Destroy a MIRV before it splits', check: s => s.mirvsDestroyed >= 1 },
  { id: 'mirv_10', name: 'MIRV Master', desc: 'Destroy 10 MIRVs', check: s => s.mirvsDestroyed >= 10 },
  { id: 'smart_destroy', name: 'Smart Killer', desc: 'Destroy a smart missile', check: s => s.smartsDestroyed >= 1 },
  { id: 'smart_10', name: 'Smart Hunter', desc: 'Destroy 10 smart missiles', check: s => s.smartsDestroyed >= 10 },
  { id: 'bomber_destroy', name: 'Bomber Down', desc: 'Destroy a bomber', check: s => s.bombersDestroyed >= 1 },
  { id: 'bomber_10', name: 'Air Defense', desc: 'Destroy 10 bombers', check: s => s.bombersDestroyed >= 10 },
  { id: 'daily_done', name: 'Daily Duty', desc: 'Complete a Daily Challenge', check: s => s.dailyCompleted >= 1 },
  { id: 'daily_3', name: 'Daily Streak', desc: 'Complete 3 Daily Challenges', check: s => s.dailyCompleted >= 3 },
  { id: 'all_modes', name: 'Mode Master', desc: 'Play all 8 game modes', check: s => s.modesPlayed >= 8 },
  { id: 'skin_unlock', name: 'Fashionista', desc: 'Unlock a crosshair skin', check: s => SKINS.filter(sk => sk.check(s)).length >= 2 },
  { id: 'theme_all', name: 'Theme Explorer', desc: 'Play in all 5 themes', check: s => s.themesUsed >= 5 },
  { id: 'cities_saved', name: 'City Savior', desc: 'Save 50 cities total', check: s => s.citiesSaved >= 50 },
  { id: 'cities_100', name: 'Metro Guardian', desc: 'Save 100 cities total', check: s => s.citiesSaved >= 100 },
  { id: 'no_miss', name: 'Sharpshooter', desc: 'Complete a wave missing no shots', check: s => s.perfectAccuracyWaves >= 1 },
  { id: 'chain_blast', name: 'Chain Reaction', desc: 'Trigger a chain blast', check: s => s.chainBlasts >= 1 },
  { id: 'level_10', name: 'Level 10', desc: 'Reach level 10', check: s => s.level >= 10 },
  { id: 'level_25', name: 'Level 25', desc: 'Reach level 25', check: s => s.level >= 25 },
  { id: 'level_50', name: 'Level 50', desc: 'Reach level 50', check: s => s.level >= 50 },
  { id: 'survival_5', name: 'Survivor 5', desc: 'Survive 5 waves in Survival', check: s => s.survivalBest >= 5 },
  { id: 'blitz_3k', name: 'Blitz Master', desc: 'Score 3,000 in Blitz', check: s => s.blitzBest >= 3000 },
];

// ─── SAVE DATA ───────────────────────────────────────────
interface SaveData {
  bestScore: number; bestWave: number; totalInterceptions: number;
  gamesPlayed: number; perfectWaves: number; bestMultiKill: number;
  mirvsDestroyed: number; smartsDestroyed: number; bombersDestroyed: number;
  dailyCompleted: number; modesPlayed: number; themesUsed: number;
  citiesSaved: number; perfectAccuracyWaves: number; chainBlasts: number;
  level: number; xp: number; survivalBest: number; blitzBest: number;
  totalScore: number; totalShots: number; totalCitiesLost: number;
  achievements: string[]; theme: number; skin: number;
  masterVol: number; sfxVol: number; musicVol: number;
  modesSet: string[]; themesSet: string[];
  leaderboard: { score: number; wave: number; mode: string; date: string }[];
}

function defaultSave(): SaveData {
  return {
    bestScore: 0, bestWave: 0, totalInterceptions: 0, gamesPlayed: 0,
    perfectWaves: 0, bestMultiKill: 0, mirvsDestroyed: 0, smartsDestroyed: 0,
    bombersDestroyed: 0, dailyCompleted: 0, modesPlayed: 0, themesUsed: 0,
    citiesSaved: 0, perfectAccuracyWaves: 0, chainBlasts: 0,
    level: 1, xp: 0, survivalBest: 0, blitzBest: 0,
    totalScore: 0, totalShots: 0, totalCitiesLost: 0,
    achievements: [], theme: 0, skin: 0,
    masterVol: 0.8, sfxVol: 0.8, musicVol: 0.5,
    modesSet: [], themesSet: [], leaderboard: [],
  };
}

function loadSave(): SaveData {
  try { const d = localStorage.getItem('neon-command-save'); if (d) { const p = JSON.parse(d); return { ...defaultSave(), ...p }; } } catch {}
  return defaultSave();
}

function saveSave(s: SaveData) {
  try { localStorage.setItem('neon-command-save', JSON.stringify(s)); } catch {}
}

// ─── GAME STATE ──────────────────────────────────────────
type GameState = 'title' | 'modeselect' | 'difficulty' | 'playing' | 'waveclear' | 'gameover' | 'pause' | 'leaderboard' | 'achievements' | 'settings' | 'help' | 'skins' | 'stats';
type Difficulty = 'easy' | 'medium' | 'hard';
type GameMode = 'classic' | 'survival' | 'blitz' | 'wave_defense' | 'daily' | 'practice' | 'turret' | 'marathon';

const MODES: { id: GameMode; name: string; desc: string }[] = [
  { id: 'classic', name: 'Classic', desc: '20 waves, defend all cities' },
  { id: 'survival', name: 'Survival', desc: 'Endless waves, no mercy' },
  { id: 'blitz', name: 'Blitz', desc: '60s score attack' },
  { id: 'wave_defense', name: 'Wave Defense', desc: 'Preset wave challenges' },
  { id: 'daily', name: 'Daily Challenge', desc: 'Daily seeded waves' },
  { id: 'practice', name: 'Practice', desc: 'Unlimited ammo, no damage' },
  { id: 'turret', name: 'Turret', desc: 'Single turret, fast fire' },
  { id: 'marathon', name: 'Marathon', desc: 'Extended 50-wave campaign' },
];

// ─── ENEMY MISSILE ───────────────────────────────────────
interface EnemyMissile {
  mesh: Mesh; trail: Line; trailPts: Vector3[];
  sx: number; sy: number; tx: number; ty: number;
  speed: number; progress: number;
  type: 'normal' | 'mirv' | 'smart' | 'bomber';
  alive: boolean; splitDone: boolean;
}

// ─── COUNTER MISSILE ─────────────────────────────────────
interface CounterMissile {
  mesh: Mesh; trail: Line; trailPts: Vector3[];
  sx: number; sy: number; tx: number; ty: number;
  speed: number; progress: number; alive: boolean;
}

// ─── BLAST ───────────────────────────────────────────────
interface Blast {
  mesh: Mesh; glow: Mesh;
  x: number; y: number;
  radius: number; maxRadius: number;
  phase: 'expanding' | 'holding' | 'shrinking';
  timer: number; alive: boolean;
}

// ─── CITY ────────────────────────────────────────────────
interface City {
  group: Group; alive: boolean; x: number;
}

// ─── BASE ────────────────────────────────────────────────
interface Base {
  group: Group; ammo: number; maxAmmo: number; x: number;
}

// ─── PARTICLE ────────────────────────────────────────────
interface Particle {
  mesh: Mesh; vx: number; vy: number; vz: number; life: number; maxLife: number; active: boolean;
}

// ─── AUDIO ───────────────────────────────────────────────
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private arpOsc: OscillatorNode | null = null;
  private arpGain: GainNode | null = null;
  private arpInterval: ReturnType<typeof setInterval> | null = null;

  init(masterVol: number, sfxVol: number, musicVol: number) {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = masterVol;
    this.masterGain.connect(this.ctx.destination);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = sfxVol;
    this.sfxGain.connect(this.masterGain);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = musicVol;
    this.musicGain.connect(this.masterGain);
  }

  setVolumes(master: number, sfx: number, music: number) {
    if (this.masterGain) this.masterGain.gain.value = master;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.musicGain) this.musicGain.gain.value = music;
  }

  private playSfx(freq: number, type: OscillatorType, dur: number, vol = 0.3) {
    if (!this.ctx || !this.sfxGain) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.value = freq * (0.95 + Math.random() * 0.1);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g).connect(this.sfxGain);
    o.start(); o.stop(this.ctx.currentTime + dur);
  }

  fire() { this.playSfx(880, 'triangle', 0.15, 0.25); this.playSfx(660, 'sine', 0.1, 0.15); }
  blast() { this.playSfx(220, 'sawtooth', 0.4, 0.35); this.playSfx(110, 'square', 0.5, 0.2); }
  intercept() { this.playSfx(1100, 'sine', 0.12, 0.2); this.playSfx(1320, 'triangle', 0.1, 0.15); }
  cityHit() { this.playSfx(80, 'sawtooth', 0.6, 0.4); this.playSfx(60, 'square', 0.8, 0.3); }
  waveClear() {
    [660, 880, 1100, 1320, 1650].forEach((f, i) => {
      setTimeout(() => this.playSfx(f, 'sine', 0.25, 0.2), i * 80);
    });
  }
  gameOver() {
    [440, 330, 220, 165].forEach((f, i) => {
      setTimeout(() => this.playSfx(f, 'triangle', 0.3, 0.25), i * 120);
    });
  }
  click() { this.playSfx(1000, 'sine', 0.05, 0.15); }
  achievement() {
    [880, 1100, 1320, 1540, 1760].forEach((f, i) => {
      setTimeout(() => this.playSfx(f, 'sine', 0.2, 0.15), i * 60);
    });
  }
  countdown() { this.playSfx(660, 'sine', 0.1, 0.2); }
  countdownGo() { this.playSfx(1320, 'sine', 0.2, 0.25); }
  mirvSplit() { this.playSfx(440, 'sawtooth', 0.2, 0.2); this.playSfx(550, 'triangle', 0.15, 0.15); }
  bomberPass() { this.playSfx(150, 'square', 0.3, 0.15); }
  levelUp() {
    [660, 880, 1100, 1320, 1540, 1760].forEach((f, i) => {
      setTimeout(() => this.playSfx(f, 'triangle', 0.2, 0.18), i * 50);
    });
  }

  startMusic() {
    if (!this.ctx || !this.musicGain) return;
    this.stopMusic();
    const freqs = [55, 82.5, 110];
    this.droneOscs = freqs.map((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      const lp = this.ctx!.createBiquadFilter();
      o.type = i === 0 ? 'sine' : i === 1 ? 'triangle' : 'sine';
      o.frequency.value = f;
      g.gain.value = 0.12;
      lp.type = 'lowpass'; lp.frequency.value = 400;
      o.connect(lp).connect(g).connect(this.musicGain!);
      o.start();
      return o;
    });
    // LFO
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    lfo.type = 'sine'; lfo.frequency.value = 0.15;
    lfoG.gain.value = 30;
    lfo.connect(lfoG);
    if (this.droneOscs[0]) lfoG.connect(this.droneOscs[0].frequency);
    lfo.start();
    this.droneOscs.push(lfo);
    // Arp
    const notes = [220, 330, 440, 330];
    let ni = 0;
    this.arpOsc = this.ctx.createOscillator();
    this.arpGain = this.ctx.createGain();
    this.arpOsc.type = 'square';
    this.arpOsc.frequency.value = notes[0];
    this.arpGain.gain.value = 0.06;
    const arpLp = this.ctx.createBiquadFilter();
    arpLp.type = 'lowpass'; arpLp.frequency.value = 600;
    this.arpOsc.connect(arpLp).connect(this.arpGain).connect(this.musicGain!);
    this.arpOsc.start();
    this.arpInterval = setInterval(() => {
      ni = (ni + 1) % notes.length;
      if (this.arpOsc) this.arpOsc.frequency.value = notes[ni];
    }, 545);
  }

  stopMusic() {
    this.droneOscs.forEach(o => { try { o.stop(); } catch {} });
    this.droneOscs = [];
    if (this.arpOsc) { try { this.arpOsc.stop(); } catch {} this.arpOsc = null; }
    if (this.arpInterval) { clearInterval(this.arpInterval); this.arpInterval = null; }
  }
}

// ─── SEEDED PRNG ─────────────────────────────────────────
function mulberry32(a: number) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function dateSeed(): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

// ─── MAIN ────────────────────────────────────────────────
const container = document.getElementById('app') as HTMLDivElement;
const world = await World.create(container, {
  xr: { offer: 'once' },
  browserControls: true,
  render: {
    defaultLighting: false,
    camera: { position: [0, 4, 2], lookAt: [0, 4, -8] },
  },
  features: {
    grabbing: false,
    locomotion: false,
    physics: false,
  },
} as any);

const save = loadSave();
const audio = new AudioEngine();
let theme = THEMES[save.theme];
let skinIdx = save.skin;

// Game state
let state: GameState = 'title';
let mode: GameMode = 'classic';
let difficulty: Difficulty = 'medium';
let score = 0;
let wave = 0;
let gameTime = 0;
let blitzTimer = 60;
let countdownTimer = 0;
let countdownVal = 3;
let waveClearTimer = 0;
let shotsFiredThisWave = 0;
let interceptsThisWave = 0;
let multiKillCount = 0;
let citiesAliveStart = 6;

// Object pools
const enemyMissiles: EnemyMissile[] = [];
const counterMissiles: CounterMissile[] = [];
const blasts: Blast[] = [];
const cities: City[] = [];
const bases: Base[] = [];
const particles: Particle[] = [];

// Scene objects
const playfield = new Group();
world.scene.add(playfield);

// Crosshair
const crosshairGroup = new Group();
const chRing = new Mesh(new RingGeometry(0.08, 0.1, 32), new MeshBasicMaterial({ color: SKINS[skinIdx].color, side: DoubleSide, transparent: true, opacity: 0.9 }));
const chDot = new Mesh(new SphereGeometry(0.02, 8, 8), new MeshBasicMaterial({ color: SKINS[skinIdx].color }));
crosshairGroup.add(chRing, chDot);
playfield.add(crosshairGroup);
crosshairGroup.visible = false;

// Raycaster for mouse input
const raycaster = new Raycaster();
const mouse = new Vector2(0, 0);
let mouseX = 0, mouseY = 0;

// Target plane for mouse raycasting (the play area is a 10x8 zone in front)
const targetPlane = new Mesh(
  new PlaneGeometry(20, 16),
  new MeshBasicMaterial({ visible: false, side: DoubleSide })
);
targetPlane.position.set(0, 4, -8);
playfield.add(targetPlane);

// ─── HOLODECK ENVIRONMENT ────────────────────────────────
function buildEnvironment() {
  // Grid floor
  const gridFloor = new GridHelper(20, 20, new Color(theme.grid), new Color(theme.grid));
  const gfMat = gridFloor.material as LineBasicMaterial;
  gfMat.opacity = 0.15;
  gfMat.transparent = true;
  gridFloor.position.y = 0;
  playfield.add(gridFloor);
  // Grid ceiling
  const gridCeil = new GridHelper(20, 20, new Color(theme.grid), new Color(theme.grid));
  const gcMat = gridCeil.material as LineBasicMaterial;
  gcMat.opacity = 0.08;
  gcMat.transparent = true;
  gridCeil.position.y = 10;
  playfield.add(gridCeil);
  // Lights
  playfield.add(new AmbientLight(0x222244, 0.3));
  const dir = new DirectionalLight(0xffffff, 0.4);
  dir.position.set(5, 8, 3);
  playfield.add(dir);
  const accent1 = new PointLight(new Color(theme.accent).getHex(), 0.6, 15);
  accent1.position.set(-4, 6, -6);
  playfield.add(accent1);
  const accent2 = new PointLight(new Color(theme.accent).getHex(), 0.4, 15);
  accent2.position.set(4, 6, -10);
  playfield.add(accent2);
  // Fog
  world.scene.fog = new FogExp2(new Color(theme.fog).getHex(), 0.03);
  world.scene.background = new Color(theme.bg);
  // Floating decorations
  const decoGeos = [new TorusGeometry(0.3, 0.08, 8, 16), new BoxGeometry(0.4, 0.4, 0.4), new SphereGeometry(0.25, 8, 8), new ConeGeometry(0.2, 0.5, 8)];
  for (let i = 0; i < 12; i++) {
    const geo = decoGeos[i % decoGeos.length];
    const edges = new EdgesGeometry(geo);
    const line = new LineSegments(edges, new LineBasicMaterial({ color: theme.accent, transparent: true, opacity: 0.15 }));
    line.position.set((Math.random() - 0.5) * 16, 2 + Math.random() * 6, -4 - Math.random() * 12);
    line.userData.rotSpeed = 0.2 + Math.random() * 0.5;
    line.userData.bobOffset = Math.random() * Math.PI * 2;
    playfield.add(line);
  }
  // Ambient particles
  const apGeo = new BufferGeometry();
  const apPos = new Float32Array(40 * 3);
  for (let i = 0; i < 40; i++) {
    apPos[i * 3] = (Math.random() - 0.5) * 18;
    apPos[i * 3 + 1] = 0.5 + Math.random() * 9;
    apPos[i * 3 + 2] = -2 - Math.random() * 14;
  }
  apGeo.setAttribute('position', new Float32BufferAttribute(apPos, 3));
  const apMat = new PointsMaterial({ color: theme.accent, size: 0.04, transparent: true, opacity: 0.3, blending: AdditiveBlending });
  playfield.add(new Points(apGeo, apMat));
}

buildEnvironment();

// ─── CITY AND BASE SETUP ────────────────────────────────
const CITY_POSITIONS = [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5];
const BASE_POSITIONS = [-3.6, 0, 3.6];
const PLAY_Z = -8;
const GROUND_Y = 0.5;
const SKY_Y = 8;

function createCity(x: number): City {
  const g = new Group();
  // Main building
  const b1 = new Mesh(new BoxGeometry(0.3, 0.5, 0.3), new MeshBasicMaterial({ color: theme.city, transparent: true, opacity: 0.7 }));
  const e1 = new LineSegments(new EdgesGeometry(b1.geometry), new LineBasicMaterial({ color: theme.city }));
  b1.position.y = 0.25; e1.position.y = 0.25;
  // Side towers
  const b2 = new Mesh(new BoxGeometry(0.2, 0.35, 0.2), new MeshBasicMaterial({ color: theme.city, transparent: true, opacity: 0.5 }));
  const e2 = new LineSegments(new EdgesGeometry(b2.geometry), new LineBasicMaterial({ color: theme.city }));
  b2.position.set(-0.2, 0.175, 0); e2.position.set(-0.2, 0.175, 0);
  const b3 = new Mesh(new BoxGeometry(0.2, 0.4, 0.2), new MeshBasicMaterial({ color: theme.city, transparent: true, opacity: 0.5 }));
  const e3 = new LineSegments(new EdgesGeometry(b3.geometry), new LineBasicMaterial({ color: theme.city }));
  b3.position.set(0.2, 0.2, 0); e3.position.set(0.2, 0.2, 0);
  // Glow
  const glow = new Mesh(new SphereGeometry(0.35, 8, 8), new MeshBasicMaterial({ color: theme.city, transparent: true, opacity: 0.15, blending: AdditiveBlending }));
  glow.position.y = 0.3;
  g.add(b1, e1, b2, e2, b3, e3, glow);
  g.position.set(x, GROUND_Y, PLAY_Z);
  playfield.add(g);
  return { group: g, alive: true, x };
}

function createBase(x: number, maxAmmo: number): Base {
  const g = new Group();
  const body = new Mesh(new CylinderGeometry(0.2, 0.3, 0.3, 8), new MeshBasicMaterial({ color: theme.base, transparent: true, opacity: 0.7 }));
  const edges = new LineSegments(new EdgesGeometry(body.geometry), new LineBasicMaterial({ color: theme.base }));
  body.position.y = 0.15; edges.position.y = 0.15;
  const turret = new Mesh(new SphereGeometry(0.12, 8, 8), new MeshBasicMaterial({ color: theme.base }));
  turret.position.y = 0.35;
  const glow = new Mesh(new SphereGeometry(0.25, 8, 8), new MeshBasicMaterial({ color: theme.base, transparent: true, opacity: 0.2, blending: AdditiveBlending }));
  glow.position.y = 0.25;
  g.add(body, edges, turret, glow);
  g.position.set(x, GROUND_Y, PLAY_Z);
  playfield.add(g);
  return { group: g, ammo: maxAmmo, maxAmmo, x };
}

// ─── PARTICLE SYSTEM ─────────────────────────────────────
function initParticles() {
  for (let i = 0; i < 150; i++) {
    const m = new Mesh(new SphereGeometry(0.03, 4, 4), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: AdditiveBlending }));
    m.visible = false;
    playfield.add(m);
    particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0, active: false });
  }
}

function spawnParticles(x: number, y: number, z: number, color: string, count: number) {
  let spawned = 0;
  for (const p of particles) {
    if (p.active || spawned >= count) continue;
    p.active = true;
    p.mesh.visible = true;
    p.mesh.position.set(x, y, z);
    (p.mesh.material as MeshBasicMaterial).color.set(color);
    (p.mesh.material as MeshBasicMaterial).opacity = 1;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3;
    const elev = (Math.random() - 0.3) * Math.PI;
    p.vx = Math.cos(angle) * Math.cos(elev) * speed;
    p.vy = Math.sin(elev) * speed + 1;
    p.vz = Math.sin(angle) * Math.cos(elev) * speed * 0.3;
    p.life = 0;
    p.maxLife = 0.5 + Math.random() * 0.8;
    spawned++;
  }
}

initParticles();

// ─── ENEMY MISSILE CREATION ─────────────────────────────
function spawnEnemyMissile(sx: number, sy: number, tx: number, ty: number, speed: number, type: EnemyMissile['type'] = 'normal') {
  const color = type === 'mirv' ? theme.mirv : type === 'smart' ? theme.smart : theme.enemy;
  const geo = type === 'mirv' ? new OctahedronGeometry(0.06) : type === 'smart' ? new ConeGeometry(0.04, 0.1, 6) : new SphereGeometry(0.04, 6, 6);
  const mesh = new Mesh(geo, new MeshBasicMaterial({ color }));
  mesh.position.set(sx, sy, PLAY_Z);
  playfield.add(mesh);
  // Trail
  const pts: Vector3[] = [];
  for (let i = 0; i < 20; i++) pts.push(new Vector3(sx, sy, PLAY_Z));
  const tGeo = new BufferGeometry().setFromPoints(pts);
  const trail = new Line(tGeo, new LineBasicMaterial({ color, transparent: true, opacity: 0.4 }));
  playfield.add(trail);
  enemyMissiles.push({ mesh, trail, trailPts: pts, sx, sy, tx, ty, speed, progress: 0, type, alive: true, splitDone: false });
}

function spawnBomber(y: number, speed: number) {
  const mesh = new Mesh(new BoxGeometry(0.15, 0.06, 0.06), new MeshBasicMaterial({ color: theme.enemy }));
  const fromLeft = Math.random() > 0.5;
  const sx = fromLeft ? -6 : 6;
  const tx = fromLeft ? 6 : -6;
  mesh.position.set(sx, y, PLAY_Z);
  playfield.add(mesh);
  const pts: Vector3[] = [];
  for (let i = 0; i < 20; i++) pts.push(new Vector3(sx, y, PLAY_Z));
  const tGeo = new BufferGeometry().setFromPoints(pts);
  const trail = new Line(tGeo, new LineBasicMaterial({ color: theme.enemy, transparent: true, opacity: 0.3 }));
  playfield.add(trail);
  enemyMissiles.push({ mesh, trail, trailPts: pts, sx, sy: y, tx, ty: y, speed, progress: 0, type: 'bomber', alive: true, splitDone: false });
}

// ─── COUNTER MISSILE ─────────────────────────────────────
function fireCounterMissile(tx: number, ty: number): boolean {
  // Find nearest base with ammo
  let best: Base | null = null;
  let bestDist = Infinity;
  for (const b of bases) {
    if (b.ammo <= 0) continue;
    const d = Math.abs(b.x - tx);
    if (d < bestDist) { bestDist = d; best = b; }
  }
  if (!best) return false;
  best.ammo--;
  const mesh = new Mesh(new SphereGeometry(0.03, 6, 6), new MeshBasicMaterial({ color: theme.missile }));
  mesh.position.set(best.x, GROUND_Y + 0.4, PLAY_Z);
  playfield.add(mesh);
  const pts: Vector3[] = [];
  for (let i = 0; i < 15; i++) pts.push(new Vector3(best.x, GROUND_Y + 0.4, PLAY_Z));
  const tGeo = new BufferGeometry().setFromPoints(pts);
  const trail = new Line(tGeo, new LineBasicMaterial({ color: theme.missile, transparent: true, opacity: 0.5 }));
  playfield.add(trail);
  counterMissiles.push({
    mesh, trail, trailPts: pts,
    sx: best.x, sy: GROUND_Y + 0.4, tx, ty,
    speed: 6, progress: 0, alive: true,
  });
  audio.fire();
  shotsFiredThisWave++;
  return true;
}

// ─── BLAST CREATION ──────────────────────────────────────
function createBlast(x: number, y: number, maxRadius = 0.6) {
  const mesh = new Mesh(new SphereGeometry(0.1, 16, 16), new MeshBasicMaterial({ color: theme.blast, transparent: true, opacity: 0.6 }));
  const glow = new Mesh(new SphereGeometry(0.15, 16, 16), new MeshBasicMaterial({ color: theme.blast, transparent: true, opacity: 0.3, blending: AdditiveBlending }));
  mesh.position.set(x, y, PLAY_Z);
  glow.position.set(x, y, PLAY_Z);
  playfield.add(mesh, glow);
  blasts.push({ mesh, glow, x, y, radius: 0.1, maxRadius, phase: 'expanding', timer: 0, alive: true });
  audio.blast();
}

// ─── WAVE GENERATION ─────────────────────────────────────
function generateWave(waveNum: number, rng?: () => number) {
  const r = rng || Math.random;
  const count = Math.min(4 + waveNum * 2, 30);
  const speed = 0.5 + waveNum * 0.08;
  const mirvChance = waveNum >= 3 ? Math.min(0.1 + (waveNum - 3) * 0.03, 0.3) : 0;
  const smartChance = waveNum >= 5 ? Math.min(0.05 + (waveNum - 5) * 0.02, 0.2) : 0;
  const bomberChance = waveNum >= 7 ? Math.min(0.05 + (waveNum - 7) * 0.015, 0.15) : 0;
  const aliveCities = cities.filter(c => c.alive);
  if (aliveCities.length === 0) return;

  for (let i = 0; i < count; i++) {
    const delay = i * (0.3 + r() * 0.5);
    setTimeout(() => {
      if (state !== 'playing') return;
      const roll = r();
      if (roll < bomberChance) {
        spawnBomber(3 + r() * 4, 1.5 + r() * 1.5);
        return;
      }
      const sx = -5 + r() * 10;
      const target = aliveCities[Math.floor(r() * aliveCities.length)];
      const ty = GROUND_Y;
      const type: EnemyMissile['type'] = roll < bomberChance + smartChance ? 'smart' : roll < bomberChance + smartChance + mirvChance ? 'mirv' : 'normal';
      const s = speed * (0.8 + r() * 0.4) * (type === 'smart' ? 1.3 : 1);
      spawnEnemyMissile(sx, SKY_Y + r() * 2, target.x, ty, s, type);
    }, delay * 1000);
  }
}

// ─── SETUP GAME ──────────────────────────────────────────
function setupGame() {
  // Clear old objects
  for (const e of enemyMissiles) { playfield.remove(e.mesh); playfield.remove(e.trail); }
  for (const c of counterMissiles) { playfield.remove(c.mesh); playfield.remove(c.trail); }
  for (const b of blasts) { playfield.remove(b.mesh); playfield.remove(b.glow); }
  for (const c of cities) playfield.remove(c.group);
  for (const b of bases) playfield.remove(b.group);
  enemyMissiles.length = 0;
  counterMissiles.length = 0;
  blasts.length = 0;
  cities.length = 0;
  bases.length = 0;

  score = 0; wave = 0; gameTime = 0; blitzTimer = 60;
  shotsFiredThisWave = 0; interceptsThisWave = 0;

  // Create cities
  for (const x of CITY_POSITIONS) cities.push(createCity(x));
  citiesAliveStart = 6;

  // Create bases
  const ammoByDiff = difficulty === 'easy' ? 15 : difficulty === 'medium' ? 10 : 7;
  if (mode === 'turret') {
    bases.push(createBase(0, 999));
  } else if (mode === 'practice') {
    for (const x of BASE_POSITIONS) bases.push(createBase(x, 999));
  } else {
    for (const x of BASE_POSITIONS) bases.push(createBase(x, ammoByDiff));
  }

  // Track mode
  if (!save.modesSet.includes(mode)) {
    save.modesSet.push(mode);
    save.modesPlayed = save.modesSet.length;
  }
  if (!save.themesSet.includes(theme.name)) {
    save.themesSet.push(theme.name);
    save.themesUsed = save.themesSet.length;
  }
}

function startWave() {
  wave++;
  shotsFiredThisWave = 0;
  interceptsThisWave = 0;
  citiesAliveStart = cities.filter(c => c.alive).length;
  // Refill ammo
  const ammoByDiff = difficulty === 'easy' ? 15 : difficulty === 'medium' ? 10 : 7;
  for (const b of bases) {
    if (mode !== 'turret' && mode !== 'practice') {
      b.ammo = b.maxAmmo;
    }
  }
  if (mode === 'daily') {
    const rng = mulberry32(dateSeed() + wave);
    generateWave(wave, rng);
  } else {
    generateWave(wave);
  }
}

// ─── CHECK WAVE END ──────────────────────────────────────
function checkWaveEnd(): boolean {
  if (enemyMissiles.some(e => e.alive)) return false;
  if (counterMissiles.some(c => c.alive)) return false;
  if (blasts.some(b => b.alive)) return false;
  return true;
}

// ─── XP / LEVEL ──────────────────────────────────────────
function addXp(amount: number) {
  save.xp += amount;
  const needed = 100 + save.level * 50;
  if (save.xp >= needed) {
    save.xp -= needed;
    save.level++;
    audio.levelUp();
    showToast('LEVEL UP! Lv.' + save.level);
  }
}

// ─── TOAST SYSTEM ────────────────────────────────────────
let toastText = '';
let toastTimer = 0;

function showToast(text: string) {
  toastText = text;
  toastTimer = 2.5;
}

// ─── CHECK ACHIEVEMENTS ─────────────────────────────────
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (save.achievements.includes(a.id)) continue;
    if (a.check(save)) {
      save.achievements.push(a.id);
      audio.achievement();
      showToast('Achievement: ' + a.name);
    }
  }
}

// ─── GAME SYSTEMS ────────────────────────────────────────
export class CommandGameSystem extends createSystem({}) {
  update(delta: number, _time: number) {
    if (state !== 'playing') {
      // Countdown
      if (countdownTimer > 0) {
        countdownTimer -= delta;
        const newVal = Math.ceil(countdownTimer);
        if (newVal !== countdownVal && newVal > 0) {
          countdownVal = newVal;
          audio.countdown();
        }
        if (countdownTimer <= 0) {
          state = 'playing';
          crosshairGroup.visible = true;
          audio.countdownGo();
          audio.startMusic();
          startWave();
        }
      }
      // Update particles
      updateParticles(delta);
      // Animate decorations
      animateDecorations(delta, _time);
      return;
    }

    gameTime += delta;
    if (mode === 'blitz') {
      blitzTimer -= delta;
      if (blitzTimer <= 0) {
        endGame();
        return;
      }
    }

    // Mouse/controller input for aiming
    handleInput();

    // Update enemy missiles
    updateEnemyMissiles(delta);

    // Update counter missiles
    updateCounterMissiles(delta);

    // Update blasts
    updateBlasts(delta);

    // Update particles
    updateParticles(delta);

    // Animate decorations
    animateDecorations(delta, _time);

    // Check game over
    if (!cities.some(c => c.alive) && mode !== 'practice') {
      endGame();
      return;
    }

    // Check wave clear
    if (checkWaveEnd()) {
      const citiesAlive = cities.filter(c => c.alive).length;
      const cityBonus = citiesAlive * 100;
      const ammoBonus = bases.reduce((s, b) => s + b.ammo, 0) * 5;
      score += cityBonus + ammoBonus;
      save.citiesSaved += citiesAlive;
      if (citiesAlive === citiesAliveStart) {
        save.perfectWaves++;
      }
      if (shotsFiredThisWave > 0 && interceptsThisWave >= shotsFiredThisWave) {
        // Not meaningful — skip
      }
      if (shotsFiredThisWave > 0 && interceptsThisWave > 0) {
        const accuracy = interceptsThisWave / shotsFiredThisWave;
        if (accuracy >= 1) save.perfectAccuracyWaves++;
      }

      if (mode === 'classic' && wave >= 20) { endGame(); return; }
      if (mode === 'marathon' && wave >= 50) { endGame(); return; }
      if (mode === 'wave_defense' && wave >= 10) { endGame(); return; }
      if (mode === 'daily' && wave >= 15) {
        save.dailyCompleted++;
        endGame();
        return;
      }

      audio.waveClear();
      state = 'waveclear';
      waveClearTimer = 2.5;
    }
  }
}

function handleInput() {
  // Browser: keyboard to fire
  const _input = (world as any).input as FullInputManager;
  const kb = _input?.keyboard;
  if (kb) {
    if (kb.getKeyDown('Space') || kb.getKeyDown('KeyF')) {
      const cx = crosshairGroup.position.x;
      const cy = crosshairGroup.position.y;
      if (cy > GROUND_Y + 0.5) {
        fireCounterMissile(cx, cy);
      }
    }
  }
}

function updateEnemyMissiles(delta: number) {
  for (const e of enemyMissiles) {
    if (!e.alive) continue;

    if (e.type === 'bomber') {
      // Horizontal movement
      e.progress += delta * e.speed / 12;
      const x = e.sx + (e.tx - e.sx) * e.progress;
      e.mesh.position.set(x, e.sy, PLAY_Z);
      // Drop bombs occasionally
      if (Math.random() < 0.01 * delta * 60) {
        const aliveCities = cities.filter(c => c.alive);
        if (aliveCities.length > 0) {
          const target = aliveCities[Math.floor(Math.random() * aliveCities.length)];
          spawnEnemyMissile(x, e.sy, target.x, GROUND_Y, 1.5);
        }
      }
      if (e.progress >= 1) {
        e.alive = false;
        e.mesh.visible = false;
        e.trail.visible = false;
      }
    } else {
      e.progress += delta * e.speed / 10;
      let x = e.sx + (e.tx - e.sx) * e.progress;
      let y = e.sy + (e.ty - e.sy) * e.progress;

      // Smart missile zigzag
      if (e.type === 'smart') {
        x += Math.sin(e.progress * 20) * 0.3;
        // Dodge nearby blasts
        for (const b of blasts) {
          if (!b.alive) continue;
          const dx = x - b.x;
          const dy = y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < b.radius + 0.5) {
            x += (dx / dist) * 2 * delta;
          }
        }
      }

      // MIRV split
      if (e.type === 'mirv' && !e.splitDone && e.progress > 0.4) {
        e.splitDone = true;
        audio.mirvSplit();
        const aliveCities = cities.filter(c => c.alive);
        for (let i = 0; i < 3; i++) {
          const target = aliveCities.length > 0 ? aliveCities[Math.floor(Math.random() * aliveCities.length)] : cities[Math.floor(Math.random() * cities.length)];
          spawnEnemyMissile(x, y, target.x + (Math.random() - 0.5) * 0.5, GROUND_Y, e.speed * 1.2, 'normal');
        }
        spawnParticles(x, y, PLAY_Z, theme.mirv, 8);
        e.alive = false;
        e.mesh.visible = false;
        e.trail.visible = false;
        continue;
      }

      e.mesh.position.set(x, y, PLAY_Z);

      // Update trail
      e.trailPts.pop();
      e.trailPts.unshift(new Vector3(x, y, PLAY_Z));
      (e.trail.geometry as BufferGeometry).setFromPoints(e.trailPts);

      // Check if hit city
      if (e.progress >= 1) {
        e.alive = false;
        e.mesh.visible = false;
        e.trail.visible = false;
        if (mode !== 'practice') {
          // Find nearest city
          let nearestCity: City | null = null;
          let nearDist = Infinity;
          for (const c of cities) {
            if (!c.alive) continue;
            const d = Math.abs(c.x - e.tx);
            if (d < nearDist) { nearDist = d; nearestCity = c; }
          }
          if (nearestCity && nearDist < 1) {
            nearestCity.alive = false;
            nearestCity.group.visible = false;
            save.totalCitiesLost++;
            audio.cityHit();
            spawnParticles(nearestCity.x, GROUND_Y + 0.3, PLAY_Z, theme.city, 20);
          }
        }
        spawnParticles(e.tx, e.ty, PLAY_Z, theme.enemy, 8);
      }
    }
  }
}

function updateCounterMissiles(delta: number) {
  for (const c of counterMissiles) {
    if (!c.alive) continue;
    const dx = c.tx - c.sx;
    const dy = c.ty - c.sy;
    const dist = Math.sqrt(dx * dx + dy * dy);
    c.progress += delta * c.speed / dist;
    const x = c.sx + dx * c.progress;
    const y = c.sy + dy * c.progress;
    c.mesh.position.set(x, y, PLAY_Z);

    // Trail
    c.trailPts.pop();
    c.trailPts.unshift(new Vector3(x, y, PLAY_Z));
    (c.trail.geometry as BufferGeometry).setFromPoints(c.trailPts);

    if (c.progress >= 1) {
      c.alive = false;
      c.mesh.visible = false;
      c.trail.visible = false;
      createBlast(c.tx, c.ty);
      save.totalShots++;
    }
  }
}

function updateBlasts(delta: number) {
  for (const b of blasts) {
    if (!b.alive) continue;
    b.timer += delta;

    if (b.phase === 'expanding') {
      b.radius += delta * 2.5;
      if (b.radius >= b.maxRadius) {
        b.radius = b.maxRadius;
        b.phase = 'holding';
        b.timer = 0;
      }
    } else if (b.phase === 'holding') {
      if (b.timer > 0.5) {
        b.phase = 'shrinking';
        b.timer = 0;
      }
    } else {
      b.radius -= delta * 2;
      if (b.radius <= 0) {
        b.alive = false;
        b.mesh.visible = false;
        b.glow.visible = false;
        continue;
      }
    }

    b.mesh.scale.setScalar(b.radius / 0.1);
    b.glow.scale.setScalar(b.radius / 0.15 * 1.3);
    (b.mesh.material as MeshBasicMaterial).opacity = b.phase === 'shrinking' ? 0.3 + b.radius / b.maxRadius * 0.3 : 0.6;
    (b.glow.material as MeshBasicMaterial).opacity = b.radius / b.maxRadius * 0.3;

    // Check interceptions
    let killsThisBlast = 0;
    for (const e of enemyMissiles) {
      if (!e.alive) continue;
      const dx = e.mesh.position.x - b.x;
      const dy = e.mesh.position.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < b.radius) {
        e.alive = false;
        e.mesh.visible = false;
        e.trail.visible = false;
        save.totalInterceptions++;
        interceptsThisWave++;
        killsThisBlast++;
        const pts = e.type === 'mirv' ? 50 : e.type === 'smart' ? 75 : e.type === 'bomber' ? 100 : 25;
        score += pts;
        addXp(pts / 5);
        if (e.type === 'mirv' && !e.splitDone) save.mirvsDestroyed++;
        if (e.type === 'smart') save.smartsDestroyed++;
        if (e.type === 'bomber') save.bombersDestroyed++;
        audio.intercept();
        spawnParticles(e.mesh.position.x, e.mesh.position.y, PLAY_Z, theme.blast, 10);

        // Chain blast: destroyed missile creates a smaller blast
        if (killsThisBlast >= 2) {
          save.chainBlasts++;
          createBlast(e.mesh.position.x, e.mesh.position.y, 0.35);
        }
      }
    }
    if (killsThisBlast > multiKillCount) multiKillCount = killsThisBlast;
    if (killsThisBlast > save.bestMultiKill) save.bestMultiKill = killsThisBlast;
  }
}

function updateParticles(delta: number) {
  for (const p of particles) {
    if (!p.active) continue;
    p.life += delta;
    if (p.life >= p.maxLife) {
      p.active = false;
      p.mesh.visible = false;
      continue;
    }
    p.mesh.position.x += p.vx * delta;
    p.mesh.position.y += p.vy * delta;
    p.mesh.position.z += p.vz * delta;
    p.vy -= 3 * delta;
    const t = 1 - p.life / p.maxLife;
    (p.mesh.material as MeshBasicMaterial).opacity = t;
    p.mesh.scale.setScalar(t);
  }
}

function animateDecorations(delta: number, time: number) {
  playfield.children.forEach(child => {
    if (child instanceof LineSegments && child.userData.rotSpeed) {
      child.rotation.y += child.userData.rotSpeed * delta;
      child.rotation.x += child.userData.rotSpeed * 0.3 * delta;
      child.position.y += Math.sin(time * 0.5 + (child.userData.bobOffset || 0)) * 0.001;
    }
  });
  // Toast timer
  if (toastTimer > 0) toastTimer -= delta;
  // Wave clear timer
  if (state === 'waveclear') {
    waveClearTimer -= delta;
    if (waveClearTimer <= 0) {
      startWave();
      state = 'playing';
    }
  }
}

function endGame() {
  state = 'gameover';
  crosshairGroup.visible = false;
  audio.stopMusic();
  audio.gameOver();

  save.gamesPlayed++;
  if (score > save.bestScore) save.bestScore = score;
  if (wave > save.bestWave) save.bestWave = wave;
  save.totalScore += score;
  if (mode === 'survival' && wave > save.survivalBest) save.survivalBest = wave;
  if (mode === 'blitz' && score > save.blitzBest) save.blitzBest = score;

  addXp(score / 10);

  // Leaderboard
  save.leaderboard.push({ score, wave, mode, date: new Date().toISOString().slice(0, 10) });
  save.leaderboard.sort((a, b) => b.score - a.score);
  if (save.leaderboard.length > 20) save.leaderboard.length = 20;

  checkAchievements();
  saveSave(save);
}

// ─── MOUSE INPUT SYSTEM ─────────────────────────────────
export class CommandInputSystem extends createSystem({}) {
  private clicked = false;
  private lastClickTime = 0;

  update(delta: number, time: number) {
    if (state !== 'playing') return;

    // Update crosshair from mouse
    const rect = world.renderer.domElement.getBoundingClientRect();
    const ndcX = (mouseX / rect.width) * 2 - 1;
    const ndcY = -(mouseY / rect.height) * 2 + 1;
    raycaster.setFromCamera(new Vector2(ndcX, ndcY), world.camera);
    const hits = raycaster.intersectObject(targetPlane);
    if (hits.length > 0) {
      const pt = hits[0].point;
      crosshairGroup.position.set(
        Math.max(-5.5, Math.min(5.5, pt.x)),
        Math.max(GROUND_Y + 0.3, Math.min(SKY_Y + 1, pt.y)),
        PLAY_Z
      );
    }

    // Crosshair pulse
    const pulse = 0.9 + Math.sin(time * 4) * 0.1;
    chRing.scale.setScalar(pulse);

    // XR controller input
    const _input = this.input as unknown as FullInputManager;
    const right = _input.xr?.gamepads?.right;
    if (right?.getButtonDown(InputComponent.Trigger)) {
      const cx = crosshairGroup.position.x;
      const cy = crosshairGroup.position.y;
      if (cy > GROUND_Y + 0.5) {
        fireCounterMissile(cx, cy);
      }
    }
  }
}

// Mouse event listeners
world.renderer.domElement.addEventListener('mousemove', (e: MouseEvent) => {
  mouseX = e.clientX;
  mouseY = e.clientY;
});

world.renderer.domElement.addEventListener('click', (e: MouseEvent) => {
  if (state !== 'playing') return;
  mouseX = e.clientX;
  mouseY = e.clientY;
  // Update crosshair position first
  const rect = world.renderer.domElement.getBoundingClientRect();
  const ndcX = (mouseX / rect.width) * 2 - 1;
  const ndcY = -(mouseY / rect.height) * 2 + 1;
  raycaster.setFromCamera(new Vector2(ndcX, ndcY), world.camera);
  const hits = raycaster.intersectObject(targetPlane);
  if (hits.length > 0) {
    const pt = hits[0].point;
    const cx = Math.max(-5.5, Math.min(5.5, pt.x));
    const cy = Math.max(GROUND_Y + 0.3, Math.min(SKY_Y + 1, pt.y));
    crosshairGroup.position.set(cx, cy, PLAY_Z);
    if (cy > GROUND_Y + 0.5) {
      fireCounterMissile(cx, cy);
    }
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' || e.key === 'p') {
    if (state === 'playing') { state = 'pause'; audio.stopMusic(); }
    else if (state === 'pause') { state = 'playing'; audio.startMusic(); }
  }
  if (e.key === 'r' && state === 'gameover') {
    startNewGame(mode, difficulty);
  }
});

// ─── UI SYSTEM ───────────────────────────────────────────
const panelConfigs = [
  'title', 'modeselect', 'difficulty', 'hud', 'pause', 'gameover',
  'waveclear', 'leaderboard', 'achievements', 'settings', 'help',
  'skins', 'stats', 'toast', 'countdown',
];

// Create panel entities
for (const name of panelConfigs) {
  const entity = world.createTransformEntity();
  entity.addComponent(PanelUI, { config: `./ui/${name}.json` });
  if (name === 'hud' || name === 'toast' || name === 'countdown') {
    entity.addComponent(Follower);
    const fv = entity.getVectorView(Follower, 'offsetPosition');
    if (name === 'hud') { fv[0] = 0; fv[1] = -0.15; fv[2] = -0.6; }
    else if (name === 'toast') { fv[0] = 0; fv[1] = 0.15; fv[2] = -0.6; }
    else { fv[0] = 0; fv[1] = 0; fv[2] = -0.5; }
    entity.addComponent(ScreenSpace);
  }
}

const getDoc = (e: any) => e.getValue(PanelDocument, 'document') as UIKitDocument | undefined;
const setText = (e: any, id: string, text: string) => (getDoc(e)?.getElementById(id) as UIKit.Text | undefined)?.setProperties({ text });
const setVis = (e: any, id: string, vis: boolean) => (getDoc(e)?.getElementById(id) as UIKit.Text | undefined)?.setProperties({ display: vis ? 'flex' : 'none' });

function startNewGame(m: GameMode, d: Difficulty) {
  mode = m;
  difficulty = d;
  audio.init(save.masterVol, save.sfxVol, save.musicVol);
  setupGame();
  countdownTimer = 3;
  countdownVal = 3;
  state = 'title'; // Technically in countdown
}

export class CommandUISystem extends createSystem({
  title: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/title.json')] },
  modeselect: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/modeselect.json')] },
  diffPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/difficulty.json')] },
  hud: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/hud.json')] },
  pause: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/pause.json')] },
  gameover: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/gameover.json')] },
  waveclear: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/waveclear.json')] },
  lb: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/leaderboard.json')] },
  ach: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/achievements.json')] },
  settings: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/settings.json')] },
  helpPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/help.json')] },
  skinsPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/skins.json')] },
  statsPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/stats.json')] },
  toastPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/toast.json')] },
  countdownPanel: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/countdown.json')] },
}) {
  private bound = new Set<string>();
  private achPage = 0;

  init() {
    const panels = ['title', 'modeselect', 'diffPanel', 'hud', 'pause', 'gameover', 'waveclear', 'lb', 'ach', 'settings', 'helpPanel', 'skinsPanel', 'statsPanel', 'toastPanel', 'countdownPanel'] as const;
    for (const p of panels) {
      this.queries[p].subscribe('qualify', (entity: any) => {
        this.bindPanel(p, entity);
      });
    }
  }

  private bindPanel(name: string, entity: any) {
    if (this.bound.has(name)) return;
    this.bound.add(name);
    const doc = getDoc(entity);
    if (!doc) return;

    const btn = (id: string, fn: () => void) => {
      const el = doc.getElementById(id) as UIKit.Text | undefined;
      el?.addEventListener('click', () => { audio.click(); fn(); });
    };

    switch (name) {
      case 'title':
        btn('btn-play', () => { state = 'modeselect'; });
        btn('btn-scores', () => { state = 'leaderboard'; this.updateLeaderboard(); });
        btn('btn-achievements', () => { state = 'achievements'; this.achPage = 0; this.updateAchievements(); });
        btn('btn-stats', () => { state = 'stats'; this.updateStats(); });
        btn('btn-skins', () => { state = 'skins'; this.updateSkins(); });
        btn('btn-settings', () => { state = 'settings'; this.updateSettings(); });
        btn('btn-help', () => { state = 'help'; });
        break;
      case 'modeselect':
        for (const m of MODES) {
          btn('btn-' + m.id, () => { mode = m.id; state = 'difficulty'; });
        }
        btn('btn-back', () => { state = 'title'; });
        break;
      case 'diffPanel':
        btn('btn-easy', () => { difficulty = 'easy'; startNewGame(mode, 'easy'); });
        btn('btn-medium', () => { difficulty = 'medium'; startNewGame(mode, 'medium'); });
        btn('btn-hard', () => { difficulty = 'hard'; startNewGame(mode, 'hard'); });
        btn('btn-back', () => { state = 'modeselect'; });
        break;
      case 'pause':
        btn('btn-resume', () => { state = 'playing'; audio.startMusic(); });
        btn('btn-quit', () => { state = 'title'; audio.stopMusic(); });
        break;
      case 'gameover':
        btn('btn-rematch', () => { startNewGame(mode, difficulty); });
        btn('btn-menu', () => { state = 'title'; });
        break;
      case 'lb':
        btn('btn-back', () => { state = 'title'; });
        break;
      case 'ach':
        btn('btn-back', () => { state = 'title'; });
        btn('btn-prev', () => { if (this.achPage > 0) { this.achPage--; this.updateAchievements(); } });
        btn('btn-next', () => { if ((this.achPage + 1) * 15 < ACHIEVEMENTS.length) { this.achPage++; this.updateAchievements(); } });
        break;
      case 'settings':
        btn('btn-master-up', () => { save.masterVol = Math.min(1, save.masterVol + 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-master-dn', () => { save.masterVol = Math.max(0, save.masterVol - 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-sfx-up', () => { save.sfxVol = Math.min(1, save.sfxVol + 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-sfx-dn', () => { save.sfxVol = Math.max(0, save.sfxVol - 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-music-up', () => { save.musicVol = Math.min(1, save.musicVol + 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-music-dn', () => { save.musicVol = Math.max(0, save.musicVol - 0.1); audio.setVolumes(save.masterVol, save.sfxVol, save.musicVol); saveSave(save); this.updateSettings(); });
        btn('btn-theme-prev', () => { save.theme = (save.theme - 1 + THEMES.length) % THEMES.length; theme = THEMES[save.theme]; saveSave(save); this.updateSettings(); });
        btn('btn-theme-next', () => { save.theme = (save.theme + 1) % THEMES.length; theme = THEMES[save.theme]; saveSave(save); this.updateSettings(); });
        btn('btn-back', () => { state = 'title'; });
        break;
      case 'helpPanel':
        btn('btn-back', () => { state = 'title'; });
        break;
      case 'skinsPanel':
        for (let i = 0; i < SKINS.length; i++) {
          btn('btn-skin-' + i, () => {
            if (SKINS[i].check(save)) { save.skin = i; skinIdx = i; saveSave(save); this.updateSkins();
              (chRing.material as MeshBasicMaterial).color.set(SKINS[i].color);
              (chDot.material as MeshBasicMaterial).color.set(SKINS[i].color);
            }
          });
        }
        btn('btn-back', () => { state = 'title'; });
        break;
      case 'statsPanel':
        btn('btn-back', () => { state = 'title'; });
        break;
    }
  }

  private updateLeaderboard() {
    this.queries.lb.entities.forEach((e: any) => {
      for (let i = 0; i < 10; i++) {
        const entry = save.leaderboard[i];
        setText(e, 'lb-' + i, entry ? `${i + 1}. ${entry.score} - ${entry.mode} - W${entry.wave} - ${entry.date}` : `${i + 1}. ---`);
      }
    });
  }

  private updateAchievements() {
    this.queries.ach.entities.forEach((e: any) => {
      const start = this.achPage * 15;
      for (let i = 0; i < 15; i++) {
        const a = ACHIEVEMENTS[start + i];
        if (a) {
          const done = save.achievements.includes(a.id);
          setText(e, 'ach-' + i, `${done ? '[X]' : '[ ]'} ${a.name} - ${a.desc}`);
        } else {
          setText(e, 'ach-' + i, '');
        }
      }
      setText(e, 'page-info', `${this.achPage + 1}/${Math.ceil(ACHIEVEMENTS.length / 15)}`);
    });
  }

  private updateSettings() {
    this.queries.settings.entities.forEach((e: any) => {
      setText(e, 'master-val', `${Math.round(save.masterVol * 100)}%`);
      setText(e, 'sfx-val', `${Math.round(save.sfxVol * 100)}%`);
      setText(e, 'music-val', `${Math.round(save.musicVol * 100)}%`);
      setText(e, 'theme-val', theme.name);
    });
  }

  private updateSkins() {
    this.queries.skinsPanel.entities.forEach((e: any) => {
      for (let i = 0; i < SKINS.length; i++) {
        const s = SKINS[i];
        const unlocked = s.check(save);
        const equipped = i === save.skin;
        setText(e, 'skin-name-' + i, s.name);
        setText(e, 'skin-status-' + i, equipped ? 'EQUIPPED' : unlocked ? 'AVAILABLE' : s.unlockDesc);
      }
    });
  }

  private updateStats() {
    this.queries.statsPanel.entities.forEach((e: any) => {
      setText(e, 'stat-0', `Games Played: ${save.gamesPlayed}`);
      setText(e, 'stat-1', `Best Score: ${save.bestScore}`);
      setText(e, 'stat-2', `Total Score: ${save.totalScore}`);
      setText(e, 'stat-3', `Best Wave: ${save.bestWave}`);
      setText(e, 'stat-4', `Total Interceptions: ${save.totalInterceptions}`);
      setText(e, 'stat-5', `Cities Saved: ${save.citiesSaved}`);
      setText(e, 'stat-6', `Perfect Waves: ${save.perfectWaves}`);
      setText(e, 'stat-7', `Best Multi-Kill: ${save.bestMultiKill}`);
      setText(e, 'stat-8', `Level: ${save.level}`);
      setText(e, 'stat-9', `XP: ${save.xp}/${100 + save.level * 50}`);
    });
  }

  update() {
    // Show/hide panels based on state
    const visMap: Record<string, GameState[]> = {
      title: ['title'],
      modeselect: ['modeselect'],
      diffPanel: ['difficulty'],
      hud: ['playing', 'waveclear'],
      pause: ['pause'],
      gameover: ['gameover'],
      waveclear: ['waveclear'],
      lb: ['leaderboard'],
      ach: ['achievements'],
      settings: ['settings'],
      helpPanel: ['help'],
      skinsPanel: ['skins'],
      statsPanel: ['stats'],
    };

    for (const [qName, states] of Object.entries(visMap)) {
      const show = states.includes(state) || (countdownTimer > 0 && qName === 'title' && state === 'title');
      this.queries[qName as keyof typeof this.queries]?.entities?.forEach((e: any) => {
        const obj = e.object3D as Object3D | undefined;
        if (obj) obj.visible = show && !states.includes('title' as GameState) || (states.includes(state));
      });
    }

    // Show panels by visibility
    for (const [qName, states] of Object.entries(visMap)) {
      const show = states.includes(state);
      (this.queries as any)[qName]?.entities?.forEach((e: any) => {
        const obj = e.object3D as Object3D | undefined;
        if (obj) obj.visible = show;
      });
    }

    // Countdown panel
    this.queries.countdownPanel.entities.forEach((e: any) => {
      const obj = e.object3D as Object3D | undefined;
      if (obj) obj.visible = countdownTimer > 0;
      if (countdownTimer > 0) {
        setText(e, 'countdown-text', countdownVal <= 0 ? 'DEFEND!' : String(countdownVal));
      }
    });

    // Toast panel
    this.queries.toastPanel.entities.forEach((e: any) => {
      const obj = e.object3D as Object3D | undefined;
      if (obj) obj.visible = toastTimer > 0;
      if (toastTimer > 0) setText(e, 'toast-text', toastText);
    });

    // HUD updates
    if (state === 'playing' || state === 'waveclear') {
      this.queries.hud.entities.forEach((e: any) => {
        setText(e, 'score', `Score: ${score}`);
        setText(e, 'wave', `Wave: ${wave}`);
        const alive = cities.filter(c => c.alive).length;
        setText(e, 'cities', `Cities: ${alive}/6`);
        const totalAmmo = bases.reduce((s, b) => s + b.ammo, 0);
        setText(e, 'ammo', `Ammo: ${totalAmmo}`);
        if (mode === 'blitz') setText(e, 'time', `Time: ${Math.ceil(blitzTimer)}s`);
        else setText(e, 'time', `Mode: ${mode}`);
      });
    }

    // Game over updates
    if (state === 'gameover') {
      this.queries.gameover.entities.forEach((e: any) => {
        setText(e, 'final-score', `Score: ${score}`);
        setText(e, 'final-wave', `Waves: ${wave}`);
        const alive = cities.filter(c => c.alive).length;
        setText(e, 'final-cities', `Cities Saved: ${alive}`);
        setText(e, 'final-intercepts', `Interceptions: ${save.totalInterceptions}`);
        setText(e, 'final-mode', `Mode: ${mode}`);
      });
    }

    // Wave clear updates
    if (state === 'waveclear') {
      this.queries.waveclear.entities.forEach((e: any) => {
        const alive = cities.filter(c => c.alive).length;
        setText(e, 'wave-num', `Wave ${wave} Clear!`);
        setText(e, 'city-bonus', `City Bonus: ${alive * 100}`);
        const ammoBonus = bases.reduce((s, b) => s + b.ammo, 0) * 5;
        setText(e, 'ammo-bonus', `Ammo Bonus: ${ammoBonus}`);
      });
    }

    // Title level display
    this.queries.title.entities.forEach((e: any) => {
      setText(e, 'level-display', `Level ${save.level} -- XP: ${save.xp}/${100 + save.level * 50}`);
    });
  }
}

world.registerSystem(CommandGameSystem);
world.registerSystem(CommandInputSystem);
world.registerSystem(CommandUISystem);
