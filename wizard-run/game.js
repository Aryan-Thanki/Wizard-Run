{
const $ = id => document.getElementById(id), T = THREE, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- saved progress ---------- */
let save = { open: 0, pick: 0, gems: {}, wand: -1, outfit: 0, wands: [], outfits: [0], stash: null, coins: 0, best: {}, sound: true, steps: true, buzz: true, v: 4 };
try { save = { ...save, ...JSON.parse(localStorage.getItem('wizard-run') || '{}') }; if (save.v !== 4) { if (save.v !== 3) save.gems = {}; Object.assign(save, { wand: -1, outfit: 0, wands: [], outfits: [0], stash: null, v: 4 }); } } catch (e) {}
if (save.pick >= LEVELS.length) save.pick = 0;
const store = () => { try { localStorage.setItem('wizard-run', JSON.stringify(save)); } catch (e) {} };
const READY = 8;      // Chambers playable so far. The rest stay sealed until they are redesigned for running.
const SCALE = .75;    // Size of the dungeon on screen. Lower is further away.
const VIEW = { tilt: 34, turn: 24, lead: 3.6 }; // Camera: degrees above the floor, degrees round to the right, and how far past the wizard it looks.
const PACE = 267;     // Milliseconds per tile while running.
const SLIDE = PACE / 3; // The same on ice and belts. The rules count three tiles of either as one beat.
const allGems = () => LEVELS.slice(0, READY).reduce((a, _, i) => a + (save.gems[i] || 0), 0);

const WANDS = [
  { name: 'Blink wand', info: 'Leap over one tile, wall or gap.', col: 0x6ff0d0, aim: 'Swipe to blink two tiles that way' },
  { name: 'Stone wand', info: 'Turn one wall or gap into floor.', col: 0xffb347, aim: 'Swipe toward a wall or gap' },
  { name: 'Time wand', info: 'Rewind your last three moves.', col: 0xff8c8f },
  { name: 'Feather wand', info: 'The next three tiles don\'t fall.', col: 0xf7f3e6 },
  { name: 'Fire wand', info: 'Burn webs and monsters up to four tiles ahead.', col: 0xff6a2b, aim: 'Swipe toward a web or monster' },
];
// robe, shade, trim colour and headwear
const OUTFITS = [
  { name: 'White robe', info: 'Plain and simple. No trim, just a hood.', robe: 0xf1f1ee, shade: 0xc4c6ca },
  { name: 'Ash robe', info: 'Dull grey, to match the dungeon stone.', robe: 0x85878c, shade: 0x5c5e63 },
  { name: 'Black robe', info: 'For wizards who like the dark.', robe: 0x35363b, shade: 0x232428 },
  { name: 'Red robe', info: 'The old robe, with its pointed hat.', robe: 0xa83a48, shade: 0x6e2430, hat: true },
  // Those with a price are sold at the shop and never turn up in dungeon chests. Together they cost no more than the coins there are to earn.
  { name: 'Moss robe', info: 'Soft and green, with a sprout on top.', robe: 0x5f8f4a, shade: 0x3d6636, top: 'sprout', price: 8 },
  { name: 'Petal robe', info: 'Pink, with a crown of flowers.', robe: 0xe79ab5, shade: 0xb56a88, top: 'crown', price: 12 },
  { name: 'Slime robe', info: 'A small slime rides along. It is friendly.', robe: 0x7a3f9e, shade: 0x54296f, top: 'slime', price: 15 },
];
// Colours for a level's theme. Anything left out keeps its plain dungeon colour.
const THEMES = {
  hall: { stone: 0x8fae7c, wall: 0x47604a, post: 0x47604a, abyss: 0x040a06, mist: [0x86b08c, 0x5f8a68, 0x436650], dust: 0xdcea86, dustGlow: .6, decor: 'green' },
  cellar: { stone: 0x9c8cb4, wall: 0x54456c, post: 0x54456c, abyss: 0x07040c, mist: [0x8d7cab, 0x67578a, 0x483a66], dust: 0xe4dcf0, dustGlow: .45, decor: 'webs' },
  catacombs: { stone: 0x8996a8, ice: 0x7fd4f2, wall: 0x3f5672, post: 0x3f5672, abyss: 0x03070d, mist: [0x8fb4d6, 0x5f86ad, 0x3f5f85], dust: 0xf2faff, dustGlow: .8, decor: 'frost' },
  forge: { stone: 0x8f8580, wall: 0x643c33, post: 0x643c33, abyss: 0x0c0402, mist: [0xe0702a, 0xb04418, 0x7a2a10], dust: 0xffa548, dustGlow: .95, rise: true, decor: 'coals' }, // rise: its dust floats up, as embers do.
  sea: { stone: 0x86aca4, wall: 0x2f6470, post: 0x2f6470, abyss: 0x02090d, mist: [0x3f9aa8, 0x2a7486, 0x1c5266], dust: 0xc8f4ff, dustGlow: .7, rise: true, water: 0x1c7f96, decor: 'reef' }, // water: the abyss is flooded, so whatever falls splashes.
  raze: { stone: 0x8b979a, wall: 0x343c44, post: 0x343c44, abyss: 0x020806, mist: [0x5fc832, 0x2f8f3c, 0x1f5a48], dust: 0xb4ff3c, dustGlow: .95, rise: true, decor: 'blight', bog: true },
  keep: { stone: 0xb3aaa4, wall: 0x4b3540, post: 0x4b3540, abyss: 0x080305, mist: [0xa04a58, 0x6e3040, 0x45202c], dust: 0xffc890, dustGlow: .55, rise: true, decor: 'arms' },
  // bog: poison bogs lie in the tops of its walls, and its stone is flecked with poison.
};
const HOME = ['###E####', '#......#', '#......#', '#M.....#', '#......#', '#W.S..O#', '#......#', '#......#', '#......#', '########'];
const SIGHT = 13, DIM = 6; // Rows in front of the wizard before it is pitch black, and how many of them the dark takes to close in.
const AHEAD = SIGHT + 3;   // Rows are put in place this far ahead, where it is too dark to see them arrive.
// One chamber, picked at random, holds a chest with a wand or outfit he doesn't have yet. Opening it hides the next one.
const any = a => a[Math.floor(Math.random() * a.length)];
function hide() {
  if (save.stash) return;
  const loot = [...WANDS.map((_, k) => ['wands', k]), ...OUTFITS.map((_, k) => ['outfits', k])].filter(([own, k]) => !save[own].includes(k) && !(own === 'outfits' && OUTFITS[k].price));
  const spots = LEVELS.slice(0, READY).flatMap((l, n) => l.chests ? [n] : []); if (!loot.length || !spots.length) return;
  const n = any(spots), [own, k] = any(loot); save.stash = { lvl: n, at: any(LEVELS[n].chests), own, k }; store(); // at = a tile, or in a level made of parts, which of its spots.
}
const HINTS = [
  'Swipe to turn. Swipe at a wall to stop. Turning back means a long fall.',
  'Pick a lane. Slimes keep hopping while you stand at a wall, so wait for a gap.',
  'Spiders drop when you line up with them. Wait at a wall, then run under as they climb.',
  'You can\'t turn on ice. Look where you will stop before you swipe.',
  'Belts turn you. Swipe while you ride to leave at the next stone.',
  'Spikes and tentacles keep time. Stop at a wall and count before you go.',
  'Wait for a snake to pass, then follow it. Never meet one head-on.', 'A zombie follows what it sees. Lead it away, then slip round it.', '', '', '', 'The last chamber. Everything at once.'];

/* ---------- sound ---------- */
let ac, menu = false;
function tone(f, f2, len, type = 'square', vol = .06, wait = 0) {
  if (!save.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
  } catch (e) {}
}
const chord = (ns, gap = .08) => ns.forEach((n, i) => tone(n, n, .22, 'triangle', .1, i * gap));
const SFX = {
  step: () => save.steps && tone(190, 110, .08, 'triangle', .12), fall: () => { if (save.steps) tone(95, 38, .4, 'sawtooth', .05, .1); buzz(12); }, crack: () => tone(320, 120, .1),
  coin: () => chord([1175, 1568], .04), splat: () => { tone(260, 60, .3, 'sawtooth', .08); buzz(60); }, gem: () => chord([880, 1318], .06), key: () => chord([660, 880, 990], .06), gate: () => tone(140, 60, .3, 'square', .08),
  plate: () => tone(70, 160, .5, 'sawtooth', .07), warp: () => tone(300, 1400, .3, 'sine', .1), slide: () => tone(900, 700, .1, 'sine', .04),
  rattle: () => [0, .05, .11].forEach((w, n) => tone(620 - n * 90, 300, .05, 'square', .022, w)),
  roar: () => { tone(70, 190, .5, 'sawtooth', .05); tone(110, 60, .7, 'sawtooth', .04, .12); }, sizzle: () => tone(2400, 900, .3, 'sawtooth', .025), belt: () => tone(210, 250, .07, 'square', .02),
  squelch: () => { tone(120, 330, .22, 'sine', .09); tone(520, 180, .16, 'triangle', .03, .05); }, shing: () => tone(1300, 2100, .09, 'triangle', .035), wood: () => save.steps && tone(330, 210, .06, 'triangle', .13), splash: () => { tone(900, 180, .3, 'triangle', .05); tone(500, 90, .4, 'sine', .07, .05); }, flow: () => tone(420, 560, .09, 'sine', .035),
  groan: () => { tone(120, 74, .55, 'sawtooth', .04); tone(92, 60, .6, 'triangle', .07, .06); }, lift: () => tone(240, 620, .3, 'sawtooth', .04), cleave: () => { tone(900, 90, .25, 'sawtooth', .08); tone(70, 35, .4, 'square', .08, .05); },
  slither: () => tone(1900, 1100, .16, 'sawtooth', .012),
  puff: () => { tone(180, 90, .35, 'sawtooth', .03); tone(760, 420, .25, 'sine', .03, .03); }, sick: () => { tone(330, 150, .35, 'sawtooth', .05); tone(247, 110, .4, 'triangle', .09, .08); buzz(40); }, tick: () => tone(210, 150, .09, 'sine', .09), cure: () => chord([523, 784, 1046, 1318], .06),
  web: () => tone(240, 150, .25, 'sine', .1), hiss: () => tone(1500, 500, .18, 'sawtooth', .03), thud: () => tone(130, 60, .16, 'triangle', .12), burn: () => { tone(180, 700, .35, 'sawtooth', .06); tone(90, 40, .5, 'sawtooth', .06, .05); }, crumble: () => tone(150, 70, .3, 'sawtooth', .035),
  blink: () => tone(500, 1600, .2, 'sine', .1), conjure: () => chord([330, 494, 659]), exit: () => chord([523, 659, 784, 1046], .1),
  lose: () => { tone(520, 40, 1.7, 'triangle', .11); buzz([40, 40, 90]); }, no: () => tone(120, 100, .07), rewind: () => tone(900, 220, .4, 'triangle', .1),
};
const buzz = p => { try { save.buzz && navigator.userActivation?.hasBeenActive && navigator.vibrate?.(p); } catch (e) {} };

/* ---------- dungeon ambience: a minute of dripping water that loops without a seam, made in code ---------- */
const LOOP = 60, TAIL = 5, RATE = 22050;
let caveGain = null, caveMaking = false;
async function caveLoop() {
  let s = 77; const r = (a = 0, b = 1) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647);
  const render = async build => { const c = new OfflineAudioContext(2, (LOOP + TAIL) * RATE, RATE); build(c); return c.startRendering(); };
  const noise = (c, len, shape = () => 1) => { const b = c.createBuffer(2, len * RATE, RATE); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = r(-1, 1) * shape(i / d.length); } return b; };
  // Hollow air moving through stone.
  const air = await render(c => {
    const hiss = noise(c, LOOP + TAIL);
    for (const [type, f, q, vol, speed] of [['lowpass', 130, .7, .16, .05], ['bandpass', 310, 5, .05, .083]]) {
      const n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
      n.buffer = hiss; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol; o.frequency.value = speed; og.gain.value = vol * .45;
      o.connect(og).connect(g.gain); n.connect(fl).connect(g).connect(c.destination); n.start(); o.start();
    }
  });
  // Drops landing in shallow water: a short rising blip, then a long stone echo.
  const drips = await render(c => {
    const echo = c.createConvolver(), wet = c.createGain(), dry = c.createGain(), soft = c.createBiquadFilter();
    echo.buffer = noise(c, 3.4, k => Math.exp(-k * 7)); soft.type = 'lowpass'; soft.frequency.value = 2600; wet.gain.value = .85; dry.gain.value = .5;
    dry.connect(c.destination); echo.connect(soft).connect(wet).connect(c.destination);
    const drop = (t, f, vol, pan) => {
      const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(), len = r(.05, .1);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * r(1.5, 2.1), t + len);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + len);
      p.pan.value = pan; o.connect(g).connect(p); p.connect(dry); p.connect(echo); o.start(t); o.stop(t + len + .02);
    };
    // Three steady leaks at different distances, plus the odd stray drop.
    for (const [every, f, vol, pan] of [[3.3, 820, .34, -.45], [5.1, 1240, .22, .55], [7.7, 560, .28, .1]]) for (let t = r(.2, every); t < LOOP; t += every * r(.75, 1.3)) { drop(t, f * r(.94, 1.07), vol * r(.7, 1), pan); if (r() < .3) drop(t + r(.11, .2), f * r(1.2, 1.5), vol * .4, pan); }
    for (let i = 0; i < 12; i++) drop(r(0, LOOP), r(700, 2000), r(.05, .13), r(-.9, .9));
  });
  // Air crossfades into itself; echoes that run past the end carry on over the start.
  const b = ac.createBuffer(2, LOOP * RATE, RATE);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch), a = air.getChannelData(ch), w = drips.getChannelData(ch), n = TAIL * RATE;
    for (let i = 0; i < d.length; i++) { const k = i / n; d[i] = i < n ? a[i] * Math.sqrt(k) + a[i + d.length] * Math.sqrt(1 - k) + w[i] + w[i + d.length] : a[i] + w[i]; }
  }
  return b;
}
// Browsers only allow sound after a touch or key press, so this is called from those as well as on every load.
function ambience() {
  if (!ac && navigator.userActivation?.hasBeenActive && save.sound) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  if (!ac) return;
  if (ac.state === 'suspended' && save.sound && !document.hidden) ac.resume().catch(() => {});
  if (caveGain) { const v = caveGain.gain.value; caveGain.gain.cancelScheduledValues(ac.currentTime); caveGain.gain.setValueAtTime(v, ac.currentTime); caveGain.gain.setTargetAtTime(save.sound && lvl >= 0 ? 2 : 0, ac.currentTime, save.sound ? .7 : .05); return; }
  if (caveMaking || !save.sound) return; // Made while he is still at home, so it is ready when a level starts.
  caveMaking = true;
  caveLoop().then(b => { const n = ac.createBufferSource(); caveGain = ac.createGain(); caveGain.gain.value = 0; n.buffer = b; n.loop = true; n.connect(caveGain).connect(ac.destination); n.start(); ambience(); }).catch(() => {});
}
for (const e of ['pointerup', 'keydown']) addEventListener(e, () => ambience());
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ambience(); });

/* ---------- scene ---------- */
const rend = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
rend.outputEncoding = T.sRGBEncoding; rend.shadowMap.enabled = true; rend.shadowMap.type = T.PCFSoftShadowMap;
// Things darken with depth below the floor as well as with distance, so whatever falls fades into the abyss.
// The way ahead also sinks into the dark, by rows in front of the wizard (from the camera's z). How far he sees travels in fogFar: near + 59 + rows.
{
  const c = Math.cos(VIEW.turn * Math.PI / 180), f = v => v.toFixed(4);
  T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n uniform float fogNear;\n uniform float fogFar;\n#endif';
  T.ShaderChunk.fog_vertex = `#ifdef USE_FOG
 vec4 fogAt = modelMatrix * vec4( transformed, 1.0 );
 float fogRows = - dot( viewMatrix[ 2 ].xyz, viewMatrix[ 3 ].xyz ) - fogAt.z - ( fogNear - 3.0 ) * ${f(Math.cos(VIEW.tilt * Math.PI / 180) * c)} + ${f(VIEW.lead * c)};
 vFogDepth = - mvPosition.z + max( 0.0, - fogAt.y - 0.6 ) * 0.6 + fogFar * clamp( ( fogRows - ( fogFar - fogNear - 59.0 ) ) / ${f(DIM)} + 1.0, 0.0, 1.0 );
#endif`;
}
const scene = new T.Scene(), ABYSS = 0x040405, DEPTH = 46; // DEPTH = how far things drop before they are removed.
scene.background = new T.Color(ABYSS); scene.fog = new T.Fog(ABYSS, 14, 40);
const cam = new T.PerspectiveCamera(34, 1, 1, 160);
scene.add(new T.HemisphereLight(0xe4e6ea, 0x3a3b3e, .5));
const sun = new T.DirectionalLight(0xfff6ea, .62);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 11, bottom: -9, near: 1, far: 36 });
scene.add(sun, sun.target);
const lamp = new T.PointLight(0xff9d4a, .35, 5); scene.add(lamp);

// Everything is plain flat colour. SLAB is the thickness of a floor tile; walls are three of them stacked.
const SLAB = .3;
const mat = (o) => new T.MeshLambertMaterial(o), lin = c => new T.Color(c).convertSRGBToLinear(), col = (c, glow) => mat(glow ? { color: lin(c), emissive: lin(c), emissiveIntensity: glow } : { color: lin(c) });
const M = { stone: col(0xa4a7ac), tough: col(0x8b8f96), ice: col(0xb5d3de), wall: mat({ color: lin(0x4e5055), vertexColors: true }), post: col(0x4e5055), gate: col(0x6f4e31),
  gem: col(0xe8203f, .3), key: col(0xffc83d, .3), plate: col(0x48c774, .4), warp: col(0x57d9ff, .7), portal: col(0xd9c58a, .7), shut: col(0x2a2b2e), iron: col(0x39423f), flame: col(0xd98a45, .7),
  coin: col(0xffc83d, .35), slime: col(0xb14fe0, .25), slimeTop: col(0xd38cf5, .25), eye: col(0x1c1024), awning: col(0xf3ecd2), web: col(0xe6e0f0, .25), spider: col(0x2b2036), spiderBack: col(0xe0662f, .3), spiderEye: col(0xff4338, .8), bone: col(0xe9e4d3, .12), soul: col(0x4fe3ff, .9), grave: col(0x101826), glint: col(0xe4f8ff, .35), belt: col(0x34302f), arrow: col(0xffb02e, .6), hot: col(0xff5a1c, .75), hotRim: col(0x4a2c26), ember: col(0xffd23f, .9), mouth: col(0x1a0c08), scorch: col(0x2a1c18), plank: col(0x9a6b3f), plankDark: col(0x6b4527), rotten: col(0xc9682f, .3), limb: col(0xc23f78, .22), sucker: col(0xffc4d4, .25), spike: col(0xdfe8ea, .18), spikeHole: col(0x0c1c22), wet: col(0x2c5560), stream: col(0x2a9fd6, .35), foam: col(0xe2faff, .5), sea: col(0x1c7f96, .25), crackGap: col(0x2a2136), venom: col(0x9be01f, .55), froth: col(0xe2ff8a, .6), caps: [col(0xe0263c, .25), col(0x9a3fd0, .25), col(0x2f7be8, .25)], spot: col(0xfff4ea, .25), stem: col(0xdfe3d6, .08), bog: col(0x3c7d22, .22), scum: col(0x86d420, .35), spore: col(0x56803a, .1), flag: col(0x5f6c86), flagTop: col(0x76849f), rivet: col(0xe0b04a, .2), rot: col(0x7fa35a, .1), rotDark: col(0x56743f), rag: col(0x5b4a78), ragDark: col(0x3b3050), wound: col(0x8e2432, .1), armour: col(0x24252e, .05), armourLit: col(0x454856, .05), cape: col(0xa3182c, .2), blade: col(0xb9c6dc, .25), glare: col(0xff2a22, 1), snake: col(0x2fe04a, .38), snakeDark: col(0x0c6a34, .12), snakeEye: col(0xffe23a, .8), black: col(0x131316), stripe: col(0xff1f2e, .6), flask: col(0x4fe8ff, .65), gas: mat({ color: lin(0xa8e832), emissive: lin(0x6fae1a), emissiveIntensity: .5, transparent: true, opacity: .38, depthWrite: false }), cracked: col(0xd0703f, .35), fire: col(0xff7a2b, .8), decor: mat({ color: 0xffffff, vertexColors: true }) };
const unit = new T.BoxGeometry(1, 1, 1);
// A wall is three stacked floor slabs around a dark core, merged into one shape so a long maze stays quick to draw.
const wallGeo = new T.BufferGeometry();
{
  const pos = [], nor = [], tint = [], idx = [];
  const add = (w, h, y, c) => { const b = unit.clone().scale(w, h, w).translate(0, y, 0), at = pos.length / 3; pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array); for (let i = 0; i < 24; i++) tint.push(c, c, c); idx.push(...[...b.index.array].map(i => i + at)); };
  for (let n = 0; n < 3; n++) add(.95, SLAB - .04, SLAB * (n - .5) + .02, 1);
  add(.94, SLAB * 3 - .06, SLAB / 2, .08);
  for (const [k, v] of [['position', pos], ['normal', nor], ['color', tint]]) wallGeo.setAttribute(k, new T.Float32BufferAttribute(v, 3));
  wallGeo.setIndex(idx);
}
// Greenery for the hall, each piece merged into one shape: [w, h, d, x, y, z, colour] per box.
const merge = list => {
  const pos = [], nor = [], tint = [], idx = [], g = new T.BufferGeometry();
  for (const [w, h, d, x, y, z, c] of list) { const b = unit.clone().scale(w, h, d).translate(x, y, z), at = pos.length / 3, q = lin(c); pos.push(...b.attributes.position.array); nor.push(...b.attributes.normal.array); for (let i = 0; i < 24; i++) tint.push(q.r, q.g, q.b); idx.push(...[...b.index.array].map(i => i + at)); }
  for (const [k, v] of [['position', pos], ['normal', nor], ['color', tint]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3));
  g.setIndex(idx); return g;
};
const LEAF = 0x5f9a3f, LIGHT = 0x86bf4d, DEEP = 0x3b7036;
const KELP = 0x3f8f5a, CORAL = 0xe8705f, SHELL = 0xf3dcc0, SAND = 0xcdb98a;
const COAL = 0x1f1a1a, GLOW = 0xff7a22, IRON = 0x4a4b52, STEEL = 0x8d9098;
const SNOW = 0xeef6fb, ICE = 0xa6e0f5, TOMB = 0x6d7f95;
const RUIN = 0x78868c, MOLD = 0x86e01c, THORN = 0x2a5a44, STALK = 0xdfe3d6, PALE = 0xfff4ea, CAPS3 = [0xe0263c, 0x9a3fd0, 0x2f7be8]; // Toadstools come in red, purple and blue.
const CLOTH = 0xa81c30, GOLD = 0xe0b04a, PLATE = 0x50525e, DARK = 0x2a2430;
const WEB = 0xd9d1e6, BONE = 0xe6dfcf, WOOD = 0x7a5535, HOOP = 0x3a3448;
const DECOR = { green: {
  wall: [ // Tops of the walls are .6 above the floor.
    [[.8, .06, .7, 0, .62, 0, LEAF], [.4, .05, .3, .15, .67, .1, LIGHT], [.12, .5, .05, -.25, .37, .49, LEAF], [.1, .3, .05, .1, .47, .49, DEEP]],
    [[.1, .62, .05, -.3, .31, .49, DEEP], [.1, .4, .05, 0, .42, .49, LEAF], [.1, .55, .05, .28, .35, .49, LIGHT], [.8, .06, .2, 0, .62, .38, LEAF], [.05, .5, .1, .49, .37, -.1, LEAF]],
    [[.5, .3, .46, -.05, .74, 0, DEEP], [.34, .22, .34, .14, .84, .08, LEAF], [.22, .16, .22, -.18, .94, -.04, LIGHT], [.09, .09, .09, .2, .99, .14, 0xf3ecd2], [.09, .09, .09, -.16, .92, .16, 0xf3ecd2]],
    [[.95, .05, .95, 0, .615, 0, LEAF], [.3, .05, .4, -.2, .66, -.1, LIGHT]],
  ].map(merge),
  floor: [
    [[.05, .16, .05, -.36, .08, -.34, LIGHT], [.05, .22, .05, -.3, .11, -.39, LEAF], [.05, .13, .05, -.4, .06, -.27, LEAF]],
    [[.22, .03, .18, .34, .015, .32, LEAF], [.05, .14, .05, .38, .07, .38, LIGHT]],
    [[.04, .14, .04, .36, .07, -.36, LEAF], [.1, .06, .1, .36, .16, -.36, 0xf3ecd2]],
  ].map(merge),
}, webs: { // For the cellar: dust sheets of web, barrels, candles and bones.
  wall: [
    [[.9, .03, .06, 0, .615, 0, WEB], [.06, .03, .9, 0, .615, 0, WEB], [.5, .03, .05, 0, .615, .24, WEB], [.5, .03, .05, 0, .615, -.24, WEB], [.05, .03, .5, .24, .615, 0, WEB], [.05, .03, .5, -.24, .615, 0, WEB], [.04, .4, .03, .3, .42, .49, WEB], [.04, .22, .03, .1, .5, .49, WEB]],
    [[.46, .5, .46, 0, .85, 0, WOOD], [.52, .34, .4, 0, .85, 0, WOOD], [.4, .34, .52, 0, .85, 0, WOOD], [.49, .06, .49, 0, .72, 0, HOOP], [.49, .06, .49, 0, .98, 0, HOOP]],
    [[.14, .24, .14, -.16, .72, .1, BONE], [.05, .09, .05, -.16, .88, .1, 0xffb347], [.12, .13, .12, .1, .665, .2, BONE], [.05, .08, .05, .1, .77, .2, 0xffb347], [.24, .03, .2, -.12, .612, .1, BONE]],
    [[.05, .5, .03, -.3, .36, .49, WEB], [.05, .34, .03, -.12, .44, .49, WEB], [.05, .2, .03, .06, .51, .49, WEB], [.5, .03, .05, -.15, .5, .49, WEB], [.34, .03, .05, -.23, .36, .49, WEB], [.8, .03, .3, 0, .615, .32, WEB]],
  ].map(merge),
  floor: [
    [[.3, .02, .03, -.32, .01, -.44, WEB], [.03, .02, .3, -.44, .01, -.32, WEB], [.18, .02, .03, -.36, .01, -.34, WEB], [.03, .02, .18, -.34, .01, -.36, WEB]],
    [[.22, .04, .05, .32, .02, .36, BONE], [.06, .05, .12, .43, .025, .36, BONE], [.06, .05, .12, .21, .025, .36, BONE]],
    [[.1, .06, .1, .38, .03, -.36, HOOP], [.07, .04, .07, .26, .02, -.4, HOOP]],
  ].map(merge),
}, frost: { // For the catacombs: snow, icicles, headstones, skulls and cold blue candles.
  wall: [
    [[.95, .07, .95, 0, .63, 0, SNOW], [.5, .06, .4, -.12, .69, -.1, SNOW], [.09, .3, .06, -.32, .45, .49, ICE], [.07, .18, .06, -.16, .51, .49, ICE], [.09, .38, .06, .08, .41, .49, ICE], [.07, .22, .06, .3, .49, .49, ICE]],
    [[.95, .05, .95, 0, .62, 0, SNOW], [.5, .5, .14, 0, .88, -.05, TOMB], [.36, .1, .14, 0, 1.17, -.05, TOMB], [.38, .05, .16, 0, 1.24, -.05, SNOW], [.06, .26, .02, 0, .92, .03, 0x33455c], [.2, .06, .02, 0, .97, .03, 0x33455c]],
    [[.3, .22, .28, -.08, .72, .08, BONE], [.2, .08, .2, -.08, .63, .12, BONE], [.07, .08, .02, -.14, .72, .225, 0x101826], [.07, .08, .02, -.02, .72, .225, 0x101826], [.3, .05, .07, .22, .625, .2, BONE], [.6, .04, .5, .1, .61, -.2, SNOW]],
    [[.12, .26, .12, -.16, .73, .1, 0xdfe9f2], [.05, .1, .05, -.16, .91, .1, 0x6fe6ff], [.11, .15, .11, .1, .675, .2, 0xdfe9f2], [.05, .09, .05, .1, .795, .2, 0x6fe6ff], [.08, .28, .06, .3, .46, .49, ICE], [.06, .16, .06, .18, .52, .49, ICE], [.7, .04, .5, 0, .61, -.2, SNOW]],
  ].map(merge),
  floor: [
    [[.34, .05, .16, -.28, .025, -.38, SNOW], [.16, .05, .32, -.38, .025, -.28, SNOW], [.14, .09, .12, -.38, .045, -.38, SNOW]],
    [[.24, .04, .05, .3, .02, .36, BONE], [.06, .05, .12, .42, .025, .36, BONE], [.06, .05, .12, .18, .025, .36, BONE]],
    [[.4, .04, .18, .24, .02, -.37, SNOW], [.2, .04, .1, -.3, .02, .4, SNOW]],
  ].map(merge),
}, coals: { // For the forge: anvils, heaps of coal, ingots, pipes and chains.
  wall: [
    [[.3, .12, .24, 0, .66, 0, IRON], [.2, .14, .16, 0, .78, 0, IRON], [.56, .14, .26, 0, .92, 0, STEEL], [.16, .08, .16, .34, .94, 0, STEEL], [.06, .34, .06, -.12, 1.04, .04, WOOD], [.2, .1, .1, -.12, 1.2, .04, IRON]],
    [[.7, .12, .6, 0, .66, 0, COAL], [.46, .14, .4, -.04, .78, .02, COAL], [.22, .1, .2, .04, .89, 0, COAL], [.12, .08, .12, -.2, .8, .22, GLOW], [.1, .08, .1, .2, .74, .24, GLOW], [.1, .07, .1, .02, .94, .05, 0xffc24a]],
    [[.2, .1, .56, -.24, .65, 0, STEEL], [.2, .1, .56, 0, .65, 0, STEEL], [.2, .1, .56, .24, .65, 0, STEEL], [.2, .1, .56, -.12, .75, 0, STEEL], [.2, .1, .56, .12, .75, 0, STEEL], [.2, .1, .56, 0, .85, 0, 0xa8502a]],
    [[.95, .14, .14, 0, .68, -.2, IRON], [.1, .2, .2, -.3, .68, -.2, STEEL], [.1, .2, .2, .3, .68, -.2, STEEL], [.07, .1, .04, .2, .52, .49, STEEL], [.04, .1, .04, .2, .42, .49, IRON], [.07, .1, .04, .2, .32, .49, STEEL], [.04, .1, .04, .2, .22, .49, IRON], [.1, .08, .05, .2, .14, .49, STEEL]],
  ].map(merge),
  floor: [
    [[.14, .08, .12, -.36, .04, -.36, COAL], [.1, .06, .1, -.24, .03, -.4, COAL], [.08, .06, .08, -.38, .03, -.24, GLOW]],
    [[.2, .05, .07, .32, .025, .36, STEEL], [.07, .05, .16, .38, .025, .28, IRON]],
    [[.1, .06, .1, .36, .03, -.36, COAL], [.06, .05, .06, .26, .025, -.4, GLOW]],
  ].map(merge),
}, reef: { // For the flooded level: coral, kelp, shells and barnacles.
  wall: [
    [[.12, .4, .12, -.1, .8, 0, CORAL], [.3, .1, .1, .05, .86, 0, CORAL], [.1, .26, .1, .2, 1, 0, CORAL], [.1, .24, .1, -.26, .84, .06, CORAL], [.16, .08, .08, -.2, .76, .06, CORAL], [.5, .05, .4, 0, .62, 0, SAND]],
    [[.95, .05, .95, 0, .615, 0, KELP], [.1, .56, .05, -.28, .34, .49, KELP], [.1, .36, .05, -.08, .44, .49, 0x5fb36c], [.1, .48, .05, .16, .38, .49, KELP], [.1, .26, .05, .34, .49, .49, 0x5fb36c]],
    [[.34, .16, .26, .05, .68, .05, SHELL], [.26, .1, .2, .05, .8, .02, SHELL], [.16, .08, .12, .05, .88, 0, 0xe9a58f], [.14, .1, .14, -.28, .65, .22, SHELL], [.5, .04, .5, -.1, .61, -.1, SAND]],
    [[.12, .12, .1, -.28, .3, .49, SHELL], [.1, .1, .1, -.14, .42, .49, SHELL], [.09, .09, .08, -.32, .46, .49, SHELL], [.6, .05, .5, .1, .62, 0, KELP], [.08, .3, .08, .1, .76, 0, KELP], [.08, .44, .08, .24, .82, .1, 0x5fb36c], [.08, .22, .08, .3, .72, -.14, KELP]],
  ].map(merge),
  floor: [
    [[.12, .05, .12, -.36, .025, -.36, SHELL], [.07, .04, .07, -.25, .02, -.4, 0xe9a58f]],
    [[.22, .04, .07, .34, .02, .34, CORAL], [.07, .04, .22, .34, .02, .34, CORAL]],
    [[.05, .2, .05, .38, .1, -.36, KELP], [.05, .13, .05, .3, .065, -.4, 0x5fb36c]],
  ].map(merge),
}, blight: { // For the razed ruins: broken columns, thorns, rubble and toadstools, all splashed with poison.
  wall: [
    [[.5, .1, .5, 0, .65, 0, RUIN], [.36, .5, .36, 0, .94, 0, RUIN], [.2, .16, .34, -.08, 1.26, 0, RUIN], [.1, .1, .2, .1, 1.22, .05, RUIN], [.1, .5, .03, -.06, .9, .19, MOLD], [.06, .3, .03, .08, 1, .19, MOLD], [.22, .03, .2, .3, .615, .3, MOLD]],
    [[.95, .07, .09, 0, .65, .2, THORN], [.09, .07, .8, -.2, .67, 0, THORN], [.07, .5, .06, .28, .36, .49, THORN], [.07, .34, .06, -.2, .44, .49, THORN], [.05, .16, .05, .1, .74, .2, THORN], [.05, .14, .05, -.2, .76, -.2, THORN], [.12, .05, .05, .36, .4, .49, THORN], [.1, .1, .1, -.34, .71, .2, CAPS3[0]], [.1, .1, .1, .3, .71, .2, CAPS3[0]], [.16, .03, .12, .2, .615, -.2, MOLD]],
    [[.34, .22, .3, -.2, .71, .05, RUIN], [.24, .16, .26, .16, .68, -.14, RUIN], [.18, .12, .16, .24, .66, .24, RUIN], [.2, .12, .2, -.1, .86, 0, RUIN], [.3, .03, .16, .05, .615, .3, MOLD], [.08, .34, .03, .1, .44, .49, MOLD], [.06, .18, .03, .2, .52, .49, MOLD]],
    ...CAPS3.map((c, n) => [[.1, .24, .1, -.16, .72, .1, STALK], [.36, .1, .36, -.16, .88, .1, c], [.22, .08, .22, -.16, .97, .1, c], [.07, .04, .07, -.24, .95, .24, PALE], [.07, .04, .07, -.04, .94, .2, PALE], [.08, .12, .08, .24, .66, -.14, STALK], [.24, .09, .24, .24, .76, -.14, CAPS3[(n + 1) % 3]], [.06, .08, .06, .22, .64, .28, STALK], [.16, .07, .16, .22, .71, .28, CAPS3[(n + 2) % 3]], [.1, .4, .03, .1, .42, .49, MOLD], [.07, .22, .03, .24, .51, .49, MOLD], [.3, .03, .12, .16, .615, .42, MOLD]]),
  ].map(merge),
  floor: [
    [[.14, .1, .12, -.36, .05, -.36, RUIN], [.09, .07, .09, -.24, .035, -.4, RUIN], [.16, .012, .05, -.3, .006, -.28, MOLD]],
    ...CAPS3.map(c => [[.05, .1, .05, .37, .05, .36, STALK], [.15, .06, .15, .37, .12, .36, c], [.04, .06, .04, .26, .03, .41, STALK], [.1, .05, .1, .26, .08, .41, c]]),
    [[.34, .012, .05, .26, .006, -.42, MOLD], [.05, .012, .22, .42, .006, -.32, MOLD], [.07, .012, .07, .28, .006, -.3, MOLD]],
  ].map(merge),
}, arms: { // For the keep: banners, suits of armour, racks of swords, braziers and bones.
  wall: [
    [[.66, .06, .07, 0, .63, .46, GOLD], [.54, .5, .03, 0, .36, .49, CLOTH], [.2, .1, .03, -.17, .08, .49, CLOTH], [.2, .1, .03, .17, .08, .49, CLOTH], [.08, .28, .02, 0, .38, .51, GOLD], [.24, .07, .02, 0, .42, .51, GOLD]],
    [[.5, .1, .5, 0, .65, 0, DARK], [.34, .34, .26, 0, .87, 0, PLATE], [.24, .22, .24, 0, 1.15, 0, PLATE], [.16, .04, .02, 0, 1.16, .125, DARK], [.06, .14, .18, 0, 1.3, 0, CLOTH], [.12, .28, .14, -.24, .88, .02, PLATE], [.12, .28, .14, .24, .88, .02, PLATE], [.05, .8, .05, .33, 1, .12, WOOD], [.09, .18, .05, .33, 1.46, .12, STEEL]].map(([w, h, d, x, y, z, c]) => [w * .7, h * .6, d * .7, x * .7, .6 + (y - .6) * .6, z * .7, c]), // Small, so it hides no lane and passes for no enemy.
    [[.3, .1, .3, 0, .65, 0, DARK], [.1, .22, .1, 0, .78, 0, DARK], [.42, .12, .42, 0, .92, 0, IRON], [.3, .1, .3, 0, 1, 0, 0xff7a2b], [.18, .16, .18, .02, 1.1, 0, 0xffb347], [.08, .12, .08, 0, 1.22, .02, 0xffe07a]],
    [[.44, .46, .04, 0, .34, .49, CLOTH], [.3, .1, .04, 0, .07, .49, CLOTH], [.44, .05, .05, 0, .56, .5, GOLD], [.05, .42, .05, 0, .34, .5, GOLD], [.05, .56, .03, -.34, .32, .49, STEEL], [.14, .05, .04, -.34, .5, .5, GOLD], [.05, .56, .03, .34, .32, .49, STEEL], [.14, .05, .04, .34, .5, .5, GOLD]],
    [[.26, .2, .24, -.16, .71, .1, BONE], [.06, .07, .02, -.22, .71, .225, DARK], [.06, .07, .02, -.1, .71, .225, DARK], [.24, .18, .22, .16, .7, -.1, BONE], [.3, .05, .07, .18, .625, .24, BONE], [.22, .16, .2, -.02, .86, 0, BONE]],
  ].map(merge),
  floor: [
    [[.22, .04, .05, .32, .02, .36, BONE], [.06, .05, .12, .43, .025, .36, BONE], [.06, .05, .12, .21, .025, .36, BONE]],
    [[.05, .03, .34, -.38, .015, -.26, STEEL], [.14, .04, .05, -.38, .02, -.14, GOLD]],
    [[.12, .07, .1, .36, .035, -.36, DARK], [.08, .05, .08, .25, .025, -.4, DARK]],
  ].map(merge),
} };
function box(parent, m, w, h, d, x = 0, y = 0, z = 0, shade = true) {
  const b = new T.Mesh(unit, m); b.scale.set(w, h, d); b.position.set(x, y, z); b.castShadow = shade; b.receiveShadow = true; parent.add(b); return b;
}

/* ---------- wizard ---------- */
const wiz = new T.Group(), body = new T.Group(); wiz.add(body); scene.add(wiz);
const robeM = col(0xf1f1ee), robeD = col(0xc4c6ca), staffM = col(0x6ff0d0, .4);
const hood = new T.Group(), hat = new T.Group(), tops = { sprout: new T.Group(), crown: new T.Group(), slime: new T.Group() }; // tops sit on the hood
{
  const skin = col(0xf0b98d), white = col(0xf7f3e6), dark = col(0x2a1a12), wood = col(0x7d5532);
  box(body, dark, .16, .1, .22, -.12, .05, .03); box(body, dark, .16, .1, .22, .12, .05, .03);
  box(body, robeM, .54, .24, .44, 0, .2); box(body, robeM, .44, .26, .36, 0, .44);
  box(body, robeD, .14, .3, .2, -.3, .42, .04); box(body, robeD, .14, .3, .2, .3, .42, .04);
  box(body, skin, .12, .09, .14, -.3, .24, .06); box(body, skin, .12, .09, .14, .3, .24, .06);
  box(body, skin, .38, .28, .34, 0, .68); box(body, dark, .06, .07, .02, -.09, .7, .175); box(body, dark, .06, .07, .02, .09, .7, .175);
  box(body, skin, .09, .08, .08, 0, .64, .2);
  box(body, white, .34, .12, .1, 0, .56, .17); box(body, white, .22, .12, .09, 0, .45, .19);
  body.add(hood, hat, ...Object.values(tops)); hat.position.y = .82; for (const k in tops) tops[k].position.set(0, .91, -.02);
  const leaf = col(0x86bf4d), petal = col(0xf3ecd2), rose = col(0xd8486f), { sprout, crown, slime } = tops;
  box(sprout, leaf, .05, .16, .05, 0, .08); box(sprout, leaf, .16, .05, .1, .09, .17); box(sprout, leaf, .14, .05, .1, -.08, .13);
  box(crown, leaf, .54, .06, .5, 0, 0); for (const [x, z, m] of [[-.2, .22, petal], [0, .24, rose], [.2, .22, petal], [-.25, 0, rose], [.25, 0, rose], [-.18, -.22, petal], [.18, -.22, petal]]) box(crown, m, .12, .12, .12, x, .06, z);
  box(slime, M.slime, .3, .17, .27, 0, .085); box(slime, M.slimeTop, .21, .07, .18, 0, .2); for (const x of [-.065, .065]) box(slime, M.eye, .05, .07, .02, x, .11, .14, false);
  box(hood, robeM, .48, .1, .44, 0, .86, -.02); box(hood, robeM, .48, .34, .12, 0, .68, -.18); box(hood, robeM, .07, .34, .36, -.21, .68, -.02); box(hood, robeM, .07, .34, .36, .21, .68, -.02); box(hood, robeD, .2, .1, .14, 0, .8, -.27);
  box(hat, robeD, .68, .06, .62, 0, .03); box(hat, robeM, .42, .2, .38, 0, .16); box(hat, robeM, .3, .16, .28, .02, .34, -.02); box(hat, robeM, .19, .14, .18, .07, .47, -.05); box(hat, robeD, .12, .1, .12, .15, .54, -.08);
  box(body, wood, .07, .5, .07, .44, .52, .1).name = 'staff'; box(body, staffM, .16, .16, .16, .44, .84, .1).name = 'orb';
}
const orb = body.getObjectByName('orb'), staff = body.getObjectByName('staff');

/* ---------- board ---------- */
let board = new T.Group(), tiles = [], items = [], slimes = [], spiders = [], graves = [], jets = [], arms = [], spikes = [], shrooms = [], snakes = [], zombies = [], knights = [], theme = {}, S, lvl = -1, hist = [], aim = false, charge = 0, over = false, idle = 0;
scene.add(board);
const X = i => i % S.w - (S.w - 1) / 2, Z = i => Math.floor(i / S.w) - (S.h - 1);
const anims = [], bits = [];
// Runs fn(0..1) over a time and resolves when finished.
const tween = (ms, fn, wait = 0, exact) => new Promise(ok => anims.push({ t: -wait, ms: still && !exact ? Math.min(ms, 90) : ms, fn, ok }));
const inOut = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3;

function wandMesh(k) {
  const o = new T.Group(); if (k < 0) return o; // No wand yet.
  const r = new T.Group(), m = col(WANDS[k].col, .35); o.add(r);
  r.rotation.z = .3; box(r, M.gate, .08, .6, .08, 0, -.05); box(r, M.iron, .11, .1, .11, 0, -.3); box(r, M.key, .11, .05, .11, 0, .23);
  if (k === 0) box(r, m, .2, .2, .2, 0, .37).rotation.set(Math.PI / 4, 0, .615);
  if (k === 1) { box(r, m, .24, .12, .24, 0, .32); box(r, m, .15, .12, .15, 0, .44); }
  if (k === 2) { box(r, m, .22, .08, .22, 0, .3); box(r, m, .08, .1, .08, 0, .39); box(r, m, .22, .08, .22, 0, .48); }
  if (k === 4) { box(r, M.gem, .24, .1, .24, 0, .31); box(r, m, .19, .16, .19, 0, .42); box(r, M.key, .11, .14, .11, .02, .56); }
  if (k === 3) for (const x of [-.12, 0, .12]) box(r, m, .08, .26 - Math.abs(x), .08, x, .4);
  return o;
}
function robeMesh(g, a, b) { box(g, a, .5, .3, .24, 0, -.12); box(g, a, .36, .24, .22, 0, .12); box(g, b, .16, .26, .2, -.27, .08); box(g, b, .16, .26, .2, .27, .08); return g; }
function chestMesh(g) {
  const lid = new T.Group(); lid.name = 'lid'; lid.position.set(0, .4, -.24);
  box(g, M.gate, .8, .4, .5, 0, .2); box(g, M.iron, .84, .06, .54, 0, .05); g.add(lid);
  box(lid, M.gate, .8, .18, .5, 0, .09, .24); for (const x of [-.32, .32]) { box(lid, M.iron, .08, .2, .53, x, .1, .24); box(g, M.iron, .08, .4, .53, x, .2); }
  box(lid, M.key, .14, .16, .06, 0, .02, .51); return g;
}
let lush = false; // Every tile gets greenery, for the picture in the level picker.
// The same tile always gets the same greenery.
function grow(g, i, kind, odds) {
  if (!theme.decor) return; const h = theme.decor === 'arms' ? hash(i, 7) : Math.imul(i + 11, 2654435761) >>> 0; if (h % 100 >= (theme.bog ? odds * 1.3 : odds) && !lush) return;
  const m = new T.Mesh(any2(DECOR[theme.decor][kind], h >>> 8), M.decor); m.receiveShadow = true; g.add(m);
}
const any2 = (a, n) => a[n % a.length];
function slimeMesh(i) {
  const g = new T.Group(), b = new T.Group(); g.position.set(X(i), 0, Z(i)); g.add(b); g.userData.b = b;
  box(b, M.slime, .66, .34, .6, 0, .17); box(b, M.slimeTop, .48, .14, .42, 0, .4);
  for (const x of [-.14, .14]) box(b, M.eye, .1, .13, .03, x, .24, .31, false);
  return g;
}
// A spider hangs on a thread over its tile, with a dark spot below it to show where it will land.
const UP = 1.75, lift = c => c === WR.SPIN - 1 ? 1.1 : c <= WR.SPIN - 2 && c >= WR.SPIN - 4 ? 0 : c === WR.SPIN - 5 ? .9 : UP;
function spiderMesh(i, m) {
  const g = new T.Group(), b = new T.Group(); g.position.set(X(i), 0, Z(i)); g.add(b); g.userData.b = b; b.position.y = lift(m.c);
  const body = m.venom ? M.black : M.spider; // A poisonous one is black with red along its middle, and green eyes.
  box(b, body, .4, .26, .34, 0, .3, .12);
  if (m.venom) { box(b, body, .5, .38, .4, 0, .38, -.2); box(b, M.stripe, .2, .4, .44, 0, .39, -.2); box(b, M.stripe, .3, .395, .16, 0, .385, -.2); box(b, M.stripe, .13, .04, .2, 0, .43, .08); }
  else { box(b, M.spiderBack, .5, .38, .4, 0, .38, -.2); box(b, M.spider, .2, .4, .42, 0, .385, -.2); }
  for (const x of [-.1, .1]) box(b, m.venom ? M.venom : M.spiderEye, .09, .09, .03, x, .34, .3, false);
  for (const x of [-1, 1]) for (const z of [-.24, -.06, .1, .26]) { box(b, body, .24, .06, .06, x * .28, .42, z, false); box(b, body, .06, .42, .06, x * .41, .21, z * 1.25); }
  box(b, M.web, .025, 7, .025, 0, 4, -.1, false); box(g, M.crackGap, .5, .012, .5, 0, .008, 0, false);
  if (m.key) { const k = itemMesh('k', i); k.position.set(0, -.02, .1); k.scale.setScalar(.8); k.name = 'key'; b.add(k); }
  return g;
}
// A grave: a dark pit with a small headstone, and the skeleton that climbs out of it. It is part of its tile, so it falls with it.
const SUNK = [-1.25, -.62, 0]; // How far down the skeleton is when buried, with its hands out, and standing.
function graveMesh(m) {
  const g = new T.Group(), b = new T.Group(), q = WR.stage(S, m); b.position.y = SUNK[q]; b.visible = q > 0; g.userData.b = b;
  box(g, M.grave, .62, .012, .66, 0, .008, .02, false); for (const x of [-.34, .34]) box(g, M.post, .07, .07, .74, x, .035, .02); box(g, M.post, .75, .07, .07, 0, .035, .38);
  box(g, M.post, .5, .3, .1, 0, .15, -.38); box(g, M.post, .34, .09, .1, 0, .34, -.38); box(g, M.glint, .36, .04, .12, 0, .4, -.38, false);
  box(b, M.bone, .36, .3, .32, 0, .86); box(b, M.bone, .24, .1, .24, 0, .68, .03); for (const x of [-.09, .09]) { box(b, M.grave, .11, .12, .02, x, .87, .165, false); box(b, M.soul, .05, .05, .02, x, .87, .178, false); }
  box(b, M.bone, .08, .5, .08, 0, .42); for (const y of [.38, .48, .58]) box(b, M.bone, .38, .05, .22, 0, y); box(b, M.bone, .28, .08, .16, 0, .24);
  for (const x of [-1, 1]) { box(b, M.bone, .08, .26, .08, x * .09, .1); box(b, M.bone, .07, .4, .07, x * .27, .74, .1); box(b, M.bone, .13, .09, .1, x * .27, .97, .1); } // Arms held up, so the hands come out first.
  g.add(b); return g;
}
// Skeletons climb and sink on the beat. Those near him rattle as a warning.
function haunt(e) {
  graves.forEach((g, n) => {
    if (!g || !g.parent) return; const b = g.userData.b, y = b.position.y, to = SUNK[e.c[n]]; if (y === to) return;
    const near = Math.abs(S.graves[n].i % S.w - S.pos % S.w) + Math.abs(row(S.graves[n].i) - row(S.pos)) < 7; if (near && to === SUNK[1]) SFX.rattle();
    b.visible = true; tween(PACE * .75, k => { b.position.y = y + (to - y) * out(k); b.rotation.y = Math.sin(k * 18) * .14 * (1 - k); b.visible = k < 1 || to > SUNK[0]; }, 0, true);
  });
}
// A furnace: a chimney on the wall with a grate on its open side, and the fire it breathes over the floor there.
function jetMesh(m) {
  const g = new T.Group(), q = WR.stage(S, m), [dx, dz] = m.d; g.rotation.y = Math.atan2(dx, dz); // Built facing the camera, then turned.
  box(g, M.iron, .8, .5, .8, 0, .85); box(g, M.post, .56, .3, .56, 0, 1.22); box(g, M.iron, .64, .08, .64, 0, 1.38);
  box(g, M.mouth, .62, .42, .04, 0, .4, .49, false); for (const x of [-.2, 0, .2]) box(g, M.iron, .06, .44, .05, x, .4, .515, false);
  const lit = new T.Group(); box(lit, M.hot, .84, .12, .84, 0, .85, 0, false); box(lit, M.ember, .5, .3, .03, 0, .38, .505, false); box(lit, M.hot, .4, .06, .4, 0, 1.43, 0, false); lit.visible = q > 0;
  const fire = new T.Group(); m.r.forEach((_, n) => { const z = n + 1, w = .62 - n * .1;
    const f = new T.Group(); f.position.z = z; f.userData.fire = n; fire.add(f);
    box(f, M.hot, w, .3, 1, 0, .24, 0, false); box(f, M.fire, w * .7, .26, .9, 0, .46, .05, false); box(f, M.ember, w * .4, .3, .7, 0, .42, .12, false); box(f, M.ember, w * .3, .16, .3, .05, .66, -.1, false);
  }); fire.visible = q > 1; fire.name = 'blaze'; g.add(lit, fire); Object.assign(g.userData, { lit, fire }); return g;
}
// Furnaces glow for a beat, then breathe. The near ones can be heard.
function breathe(e) {
  jets.forEach((g, n) => {
    if (!g || !g.parent) return; const { lit, fire } = g.userData, q = e.c[n], was = fire.visible; lit.visible = q > 0; if (was === q > 1) return;
    const i = S.jets[n].i; if (q > 1 && Math.abs(i % S.w - S.pos % S.w) + Math.abs(row(i) - row(S.pos)) < 8) SFX.roar();
    fire.visible = true; tween(PACE * .5, k => { fire.scale.z = q > 1 ? .2 + .8 * out(k) : 1 - .8 * k; fire.visible = k < 1 || q > 1; }, 0, true);
  });
}
// How near something is to him, in tiles. Only what is near makes a sound.
const away = i => Math.abs(i % S.w - S.pos % S.w) + Math.abs(row(i) - row(S.pos));
// A tentacle: a dark hole in the open side of its wall, and an arm of blocks that uncoils out of it over the floor.
const BITS = 11;
function armMesh(m) {
  const g = new T.Group(), a = new T.Group(), [dx, dz] = m.d; g.rotation.y = Math.atan2(dx, dz);
  box(g, M.spikeHole, .66, .5, .04, 0, .3, .485, false); for (const [w, h, x, y] of [[.74, .08, 0, .57], [.74, .08, 0, .04], [.08, .5, -.36, .3], [.08, .5, .36, .3]]) box(g, M.wet, w, h, .08, x, y, .49, false);
  for (let n = 0; n < BITS; n++) { const w = .42 - n * .026, b = new T.Group(); box(b, M.limb, w, w, 1); for (const x of [-.24, .24]) box(b, M.sucker, w * .34, .05, .5, x * w, w * .5, 0, false); a.add(b); }
  g.add(a); g.userData.arm = a; a.userData.len = lengthOf(WR.reach(S, m)); sway(a, 0); return g;
}
const lengthOf = q => q < 0 ? 0 : q || .3;
// Lays the arm's blocks out along its length, winding from side to side, with the tip curled up.
function sway(a, t) {
  const L = a.userData.len, s = L / BITS; a.visible = L > .02;
  a.children.forEach((b, n) => { const f = (n + 1) / BITS; b.scale.z = 1; b.children[0].scale.z = s + .05; b.children[1].scale.z = b.children[2].scale.z = s * .5; b.position.set(Math.sin(t * 6 - n * .75 + a.id) * .16 * f * Math.min(1, L), .3 + Math.sin(t * 4 - n * .6) * .05 * f + (f > .7 ? (f - .7) * .9 : 0) * Math.min(1, L), .45 + s * (n + .5)); });
}
function reachOut(e) {
  arms.forEach((g, n) => {
    if (!g || !g.parent) return; const a = g.userData.arm, from = a.userData.len, to = lengthOf(e.c[n]); if (from === to) return;
    if (e.c[n] === 0 && away(S.arms[n].i) < 8) SFX.squelch();
    tween(PACE * .6, k => { a.userData.len = from + (to - from) * out(k); sway(a, k); }, 0, true);
  });
}
// Spikes: nine holes that never close, so he can always see where they are. The points show for a beat before they shoot up.
const POINT = [-.62, -.36, 0];
function spikeMesh(m) {
  const g = new T.Group(), b = new T.Group(), q = WR.stage(S, m); b.position.y = POINT[q]; b.visible = q > 0; g.userData.b = b; box(g, theme.water ? M.wet : M.post, .86, .012, .86, 0, .006, 0, false);
  for (const x of [-.27, 0, .27]) for (const z of [-.27, 0, .27]) { box(g, M.spikeHole, .17, .012, .17, x, .014, z, false); box(b, M.spike, .11, .3, .11, x, .15, z); box(b, M.spike, .065, .16, .065, x, .37, z); box(b, M.gem, .03, .07, .03, x, .48, z, false); }
  g.add(b); return g;
}
function stab(e) {
  spikes.forEach((g, n) => {
    if (!g || !g.parent) return; const b = g.userData.b, y = b.position.y, to = POINT[e.c[n]]; if (y === to) return;
    if (e.c[n] === 2 && away(S.spikes[n].i) < 6) SFX.shing();
    b.visible = true; tween(PACE * (to ? .5 : .3), k => { b.position.y = y + (to - y) * out(k); b.visible = k < 1 || to > POINT[0]; }, 0, true);
  });
}
// A toadstool: it swells for a beat, then its cloud hangs over the floor around it. A burned one is only a stump.
const SWELL = [1, 1.2, .82];
function shroomMesh(m) {
  const g = new T.Group(), b = new T.Group(), gas = new T.Group(), q = WR.stage(S, m), w = S.w, cap = M.caps[(m.i * 7 + row(m.i) * 3) % 3]; g.userData = { b, gas, cap };
  box(g, M.stone, .95, SLAB, .95, 0, -SLAB / 2); box(g, M.stem, .34, m.gone ? .2 : .5, .34, 0, m.gone ? .1 : .25); if (m.gone) return g;
  b.position.y = .48; b.scale.set(SWELL[q], SWELL[q], SWELL[q]); g.add(b, gas);
  box(b, cap, .84, .2, .84, 0, .1); box(b, cap, .64, .16, .64, 0, .27); box(b, cap, .36, .1, .36, 0, .39); box(b, M.venom, .5, .05, .5, 0, -.02, 0, false);
  for (const [x, y, z] of [[-.22, .2, .28], [.2, .2, .3], [0, .35, .2], [-.3, .2, -.1], [.32, .2, 0], [.1, .44, 0]]) box(b, M.spot, .14, .07, .14, x, y, z, false);
  m.r.forEach((i, n) => { // One puff over every tile it reaches.
    const p = new T.Group(); p.position.set(i % w - m.i % w, 0, row(i) - row(m.i)); p.userData.gas = n + 1; gas.add(p);
    for (const [s, x, y, z] of [[.66, -.08, .36, .06], [.5, .2, .62, -.14], [.4, -.22, .74, .18], [.3, .24, .3, .28]]) { const c = box(p, M.gas, s, s * .8, s, x, y, z, false); c.receiveShadow = false; }
  });
  gas.visible = q > 1; return g;
}
function puff(e) {
  shrooms.forEach((g, n) => {
    if (!g || !g.parent) return; const { b, gas, q: old } = g.userData, q = e.c[n]; if (!gas.parent || old === q) return; g.userData.q = q;
    const from = b.scale.x, to = SWELL[q], was = gas.visible; if (q === 2 && !was && away(S.shrooms[n].i) < 7) SFX.puff();
    tween(PACE * .5, k => { b.scale.setScalar(from + (to - from) * out(k)); if (was === q > 1) return; const s = q > 1 ? out(k) : 1 - k; gas.scale.set(.3 + .7 * s, .2 + .8 * s, .3 + .7 * s); gas.visible = k < 1 || q > 1; }, 0, true);
  });
}
// The poison left in him: one drop for every beat, and the edges of the screen go green.
let sickly = -1;
function toxin(left) {
  if (left === sickly) return; sickly = left; const v = $('venom'); v.hidden = !left; $('fumes').style.opacity = left ? .35 + .65 * (1 - left / WR.VENOM) : 0;
  v.classList.toggle('low', left > 0 && left < 4); v.innerHTML = left ? Array.from({ length: WR.VENOM }, (_, n) => `<i class="${n < left ? 'on' : ''}"></i>`).join('') : ''; v.setAttribute('aria-label', left ? `Poisoned, ${left} beats left` : '');
}
// A snake: a chain of blocks laid along the tiles it has just crossed, head first. It keeps to the right of its path, so it can double back beside itself.
const LINKS = 12;
function snakeMesh(m) {
  const g = new T.Group(); g.userData.path = [m.i, ...m.b]; g.userData.k = 1;
  for (let n = 0; n < LINKS; n++) {
    const b = new T.Group(), w = n ? .33 - Math.max(0, n - 5) * .038 : .4; g.add(b);
    if (n) { box(b, n % 3 === 0 ? M.snakeDark : M.snake, w, w * .8, .24, 0, w * .4); box(b, M.snakeDark, w * .4, .03, .15, 0, w * .8 + .01, 0, false); continue; }
    box(b, M.snake, .42, .26, .4, 0, .2, .04); box(b, M.snake, .3, .18, .2, 0, .17, .3); box(b, M.snakeDark, .2, .04, .36, 0, .34, 0, false);
    for (const x of [-1, 1]) { box(b, M.snakeEye, .09, .1, .1, x * .17, .31, .16, false); box(b, M.black, .03, .1, .04, x * .17, .31, .205, false); box(b, M.bone, .04, .09, .04, x * .09, .07, .36, false); }
    const t = new T.Group(); t.name = 'tongue'; t.position.set(0, .14, .4); box(t, M.stripe, .04, .02, .2, 0, 0, .08, false); for (const x of [-.03, .03]) box(t, M.stripe, .025, .02, .08, x, 0, .2, false); b.add(t);
  }
  crawl(g, 0); return g;
}
// Lays the links out behind the head, which is k of the way into its newest tile.
function crawl(g, t) {
  const { path: p, k } = g.userData, side = .13;
  g.children.forEach((b, n) => {
    const q = Math.min(p.length - 1.001, 1 - k + n * .19), i = Math.floor(q), f = q - i, [x1, z1, x2, z2] = [X(p[i]), Z(p[i]), X(p[i + 1]), Z(p[i + 1])];
    let dx = x1 - x2, dz = z1 - z2; if (!dx && !dz) dz = 1; // Facing the way it goes.
    const wave = Math.sin(t * 7 + q * 4.2) * .1 * Math.min(1, n / 3) - side; b.position.set(x1 + (x2 - x1) * f + dz * wave, n ? 0 : .03 + Math.sin(t * 3) * .02, z1 + (z2 - z1) * f - dx * wave);
    const a = Math.atan2(dx, dz); b.rotation.y += Math.atan2(Math.sin(a - b.rotation.y), Math.cos(a - b.rotation.y)) * (t ? .35 : 1);
  });
  const o = g.children[0].getObjectByName('tongue'); o.visible = Math.sin(t * 2.3 + g.id) > .2; o.scale.z = .6 + Math.abs(Math.sin(t * 16)) * .5;
}
function slitherOn(e) {
  snakes.forEach((g, n) => {
    if (!g || !g.parent) return; const u = g.userData, now = e.c[n]; if (now[0] === u.path[0]) return;
    u.path = [now[0], ...u.path.slice(0, 3)]; u.k = 0; if (away(now[0]) < 5 && S.beat % 3 === 0) SFX.slither();
    tween(PACE * .97, k => { u.k = k; if (still) crawl(g, 0); }, 0, true);
  });
}
// A zombie: green and ragged, with its arms held out in front of it.
const turned = (i, to) => to === i ? null : row(to) === row(i) ? to > i ? Math.PI / 2 : -Math.PI / 2 : to > i ? 0 : Math.PI;
function zombieMesh(m) {
  const g = new T.Group(), b = new T.Group(); g.position.set(X(m.i), 0, Z(m.i)); g.add(b); b.userData.limp = m.i % 7 + 1; Object.assign(g.userData, { b, i: m.i, see: m.to >= 0 });
  for (const x of [-.12, .12]) { box(b, M.ragDark, .15, .28, .17, x, .16); box(b, M.rotDark, .15, .06, .2, x, .03, .03); }
  box(b, M.rag, .46, .36, .28, 0, .47); box(b, M.ragDark, .2, .1, .29, -.1, .31, .005); box(b, M.rot, .15, .16, .02, .1, .5, .145, false); for (const y of [.46, .54]) box(b, M.wound, .13, .03, .02, .1, y, .155, false);
  box(b, M.rot, .38, .34, .36, .02, .84, .03).rotation.z = -.14; box(b, M.rotDark, .4, .09, .38, .05, 1.03, .01).rotation.z = -.14;
  box(b, M.spiderEye, .09, .09, .02, -.07, .88, .215, false); box(b, M.spiderEye, .07, .05, .02, .11, .85, .215, false); box(b, M.mouth, .2, .07, .02, .01, .73, .215, false); box(b, M.bone, .05, .04, .02, .05, .745, .225, false);
  for (const [x, y] of [[-.29, .6], [.29, .52]]) { box(b, M.rag, .13, .14, .2, x, y, .04); box(b, M.rot, .11, .11, .36, x, y, .28); box(b, M.rotDark, .13, .08, .1, x, y - .02, .49); }
  return g;
}
function shamble(e) {
  zombies.forEach((g, n) => {
    if (!g || !g.parent) return; const u = g.userData, to = e.c[n], x = g.position.x, z = g.position.z, turn = turned(u.i, to !== u.i ? to : e.see[n] ? S.zombies[n].to : u.i);
    if (e.see[n] && !u.see && away(to) < 9) SFX.groan(); u.see = e.see[n];
    if (turn !== null) { const f = g.rotation.y, d = Math.atan2(Math.sin(turn - f), Math.cos(turn - f)); if (d) tween(PACE, k => g.rotation.y = f + d * k, 0, true); }
    if (to === u.i) return; u.i = to; tween(PACE * 1.5, k => { g.position.x = x + (X(to) - x) * k; g.position.z = z + (Z(to) - z) * k; }, 0, true);
  });
}
// The Death Knight: a head taller than anyone, in black armour, with a greatsword it lifts when he comes too near.
const SWORD = [Math.PI, .5, -.35, 1.75];
function knightMesh(m) {
  const g = new T.Group(), b = new T.Group(), w = new T.Group(); g.position.set(X(m.i), 0, Z(m.i)); g.add(b); b.scale.setScalar(1.3); Object.assign(g.userData, { b, w });
  for (const x of [-.14, .14]) { box(b, M.armour, .19, .36, .22, x, .2); box(b, M.armourLit, .21, .08, .28, x, .04, .03); box(b, M.rivet, .12, .05, .03, x, .33, .12, false); }
  box(b, M.armour, .52, .4, .32, 0, .58); box(b, M.armourLit, .36, .22, .04, 0, .63, .17); box(b, M.rivet, .5, .05, .34, 0, .4); box(b, M.glare, .07, .12, .02, 0, .64, .195, false); box(b, M.cape, .22, .3, .03, 0, .24, .16);
  box(b, M.cape, .58, .76, .06, 0, .42, -.2); for (const x of [-1, 1]) { box(b, M.armourLit, .25, .17, .32, x * .35, .78); box(b, M.rivet, .26, .04, .33, x * .35, .7); box(b, M.blade, .06, .15, .06, x * .4, .92); box(b, M.armour, .14, .32, .16, x * .36, .55, .05); }
  box(b, M.armour, .35, .33, .35, 0, .99); box(b, M.armourLit, .37, .07, .37, 0, 1.13); box(b, M.mouth, .27, .1, .02, 0, .99, .18, false); for (const x of [-.075, .075]) box(b, M.glare, .07, .05, .02, x, .995, .195, false);
  for (const x of [-1, 1]) { box(b, M.bone, .16, .08, .08, x * .24, 1.12); box(b, M.bone, .07, .2, .07, x * .31, 1.23); }
  w.position.set(.36, .5, .24); w.rotation.x = SWORD[Math.min(3, m.c)]; box(w, M.blade, .13, .82, .04, 0, .5); box(w, M.glare, .03, .66, .05, 0, .46, 0, false); box(w, M.rivet, .34, .07, .09, 0, .08); box(w, M.ragDark, .06, .2, .06, 0, -.06); b.add(w);
  return g;
}
function loom(e) {
  knights.forEach((g, n) => {
    if (!g || !g.parent) return; const w = g.userData.w, f = w.rotation.x, c = Math.min(3, e.c[n]), to = SWORD[c]; if (f === to) return; if (c === 1) SFX.lift(); if (c === 3) SFX.cleave();
    tween(PACE * (c === 3 ? .45 : .8), k => { w.rotation.x = f + (to - f) * (c === 3 ? k * k : out(k)); }, 0, true);
  });
}
// A bog in the top of a wall: glowing poison behind a rim of stone, which is left out where the next wall is a bog too.
const hash = (x, y) => { let h = Math.imul(x + 31, 374761393) ^ Math.imul(y + 17, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };
function boggy(i) {
  if (!theme.bog || i < 0 || S.t[i] !== '#' || S.shrooms.some(m => m.i === i)) return false; const x = i % S.w, y = row(i), up = S.h - 1 - y;
  return hash(x >> 1, up >> 1) % 100 < 20 || hash(x, up + 99) % 100 < 5;
}
function bogMesh(g, i) {
  const h = hash(i, 5), y = SLAB * 2; box(g, M.bog, 1, .05, 1, 0, y + .02, 0, false);
  for (const [d, x, z] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]]) if (!boggy(d === 'left' && i % S.w === 0 || d === 'right' && i % S.w === S.w - 1 ? -1 : WR.at(S, i, WR.DIRS[d]))) {
    box(g, M.post, x ? .14 : .96, .14, z ? .14 : .96, x * .41, y + .05, z * .41);
    if (d === 'down') for (const [q, len] of [[-.24, .34], [-.1, .18], [.2, .5]]) if (h >> Math.abs(q * 50) & 1) { box(g, M.scum, .1, len, .03, q, y + .08 - len / 2, .495, false); box(g, M.scum, .1, .02, .16, q, y + .125, .42, false); } // Runs down the front.
  }
  for (const [s, x, z] of [[.16, -.16, .12], [.1, .2, -.14], [.12, .1, .22]].slice(0, 1 + h % 3)) box(g, M.scum, s, s * .7, s, x, y + .05, z, false).userData.bubble = s;
  if (h % 5 < 2) { const c = M.caps[h % 3]; box(g, M.stem, .1, .26, .1, .16, y + .15, .02); box(g, c, .36, .1, .36, .16, y + .31, .02); box(g, c, .22, .08, .22, .16, y + .4, .02); box(g, M.spot, .07, .04, .07, .08, y + .37, .14, false); box(g, M.spot, .07, .04, .07, .26, y + .37, .1, false); }
  else if (h % 5 === 2) for (const [x, z, q] of [[-.2, -.2, .4], [-.12, -.26, .55], [-.26, -.12, .3]]) { box(g, M.snakeDark, .04, q, .04, x, y + q / 2, z); box(g, M.caps[0], .07, .13, .07, x, y + q, z); }
}
// A cobweb strung across a lane.
function webMesh() {
  const g = new T.Group(); g.name = 'web';
  for (let n = 0; n < 4; n++) box(g, M.web, n % 2 ? 1.05 : .92, .03, .03, 0, .46, 0, false).rotation.z = n * Math.PI / 4;
  for (const [r, turn] of [[.17, 0], [.3, Math.PI / 4], [.42, 0]]) { const s = new T.Group(); s.position.y = .46; s.rotation.z = turn; for (const d of [-r, r]) { box(s, M.web, r * 2, .025, .025, 0, d, 0, false); box(s, M.web, .025, r * 2, .025, d, 0, 0, false); } g.add(s); }
  box(g, M.web, .8, .015, .05, 0, .01, .1, false); box(g, M.web, .05, .015, .8, .1, .01, 0, false); return g;
}
// The shop: a counter with a striped awning and a coin turning above it.
function stallMesh(g) {
  box(g, M.gate, .86, .42, .5, 0, .21); box(g, M.post, .94, .06, .6, 0, .45); box(g, M.coin, .2, .2, .04, 0, .23, .26);
  for (const x of [-.4, .4]) for (const z of [-.22, .22]) box(g, M.gate, .07, .7, .07, x, .8, z);
  for (let n = 0; n < 5; n++) box(g, n % 2 ? M.awning : M.gem, .2, .08, .74, -.4 + n * .2, 1.16, 0);
  const s = new T.Group(); s.position.y = 1.55; s.userData.spin = 1.4; box(s, M.coin, .26, .34, .07); box(s, M.coin, .34, .2, .07); box(s, M.gate, .07, .16, .09); g.add(s);
}
// Wet trails show how far a tentacle reaches.
function slick(g) { for (const [w, d, x, z] of [[.5, .34, 0, .04], [.26, .56, .06, -.02], [.14, .14, -.32, -.26], [.12, .12, .34, .3]]) box(g, M.wet, w, .012, d, x, .008, z, false); for (const [x, z] of [[-.12, .1], [.14, -.1]]) box(g, M.limb, .09, .014, .09, x, .012, z, false); }
function tileMesh(c, i) {
  const g = new T.Group(); g.position.set(X(i), 0, Z(i)); g.userData.c = c;
  const q = S.shrooms.findIndex(m => m.i === i);
  if (c === '#' && q >= 0) { g.add(shrooms[q] = shroomMesh(S.shrooms[q])); return g; }
  if (c === '#') {
    const w = new T.Mesh(wallGeo, M.wall), j = S.jets.findIndex(m => m.i === i), a = S.arms.findIndex(m => m.i === i && !m.gone); w.castShadow = w.receiveShadow = true; g.add(w); if (a >= 0) g.add(arms[a] = armMesh(S.arms[a])); if (j < 0) { if (a < 0) boggy(i) ? bogMesh(g, i) : grow(g, i, 'wall', 34); } else g.add(jets[j] = jetMesh(S.jets[j]));
    return g;
  }
  const kind = c === '=' ? 'tough' : c === 'i' ? 'ice' : 'stone';
  if (c === '-' || c === '|') { // A bridge: planks on two beams, standing on posts.
    const b = new T.Group(); if (c === '-') b.rotation.y = Math.PI / 2; g.add(b);
    for (let n = 0; n < 4; n++) box(b, (n + i) % 3 ? M.plank : M.plankDark, .86 + (n * 7 + i) % 3 * .05, .09, .21, 0, -.045, -.37 + n * .247);
    for (const x of [-.32, .32]) { box(b, M.plankDark, .09, .1, 1, x, -.14, 0); if (i % 2 === 0 || row(i) % 2 === 0) box(b, M.plankDark, .1, 1.5, .1, x, -.9, 0); }
    if (S.arms.some(m => m.r.includes(i))) slick(g); return g;
  }
  if (c === 'x' && theme.water) { // Rotten planks: snapped boards with a hole through the middle, and splinters in the air.
    for (const [w, x, z, a] of [[.36, -.28, -.36, .12], [.3, .32, -.36, -.16], [.24, -.35, -.1, -.2], [.4, .26, .14, .18], [.3, -.3, .36, .1], [.26, .34, .38, -.1]]) box(g, M.rotten, w, .08, .18, x, -.06, z).rotation.set(0, a, a);
    const s = new T.Group(); s.position.y = .8; s.userData.spin = .9; g.add(s); for (const [q, x, y, z] of [[.24, .2, 0, .06], [.2, -.16, .16, .14], [.22, -.08, -.14, -.2]]) box(s, M.rotten, q, .06, .08, x, y, z, false).rotation.set(x * 3, y * 4, y * 3); return g;
  }
  // Cracked floor is loose pieces with the dark showing between them.
  if (c === 'x') { for (const [w, d, x, z, y, a] of [[.42, .36, -.24, -.27, -.05, .05], [.4, .5, .25, -.2, -.1, -.06], [.5, .3, -.2, .1, -.12, -.04], [.3, .26, .3, .24, -.04, .08], [.42, .16, -.14, .38, -.08, .05]]) box(g, M.cracked, w, .16, d, x, y - .04, z).rotation.set(a, a * 2, a);
    const s = new T.Group(); s.position.y = .85; s.userData.spin = .9; g.add(s); for (const [q, x, y, z] of [[.17, .2, 0, .06], [.13, -.16, .16, .14], [.15, -.08, -.14, -.2], [.1, .1, .3, -.1]]) box(s, M.cracked, q, q * .7, q, x, y, z, false).rotation.set(x * 4, 0, y * 3); // Chips in the air, so a wall in front can't hide it.
    return g; }
  const belt = '<>^v'.includes(c), base = box(g, belt ? theme.water ? M.stream : M.belt : c === 'h' ? M.hotRim : M[kind], .95, SLAB, .95, 0, -SLAB / 2); base.name = 'base'; if (c === 'w') g.add(webMesh());
  if (c === 'i') for (const [w, x, z] of [[.4, -.12, -.16], [.22, .16, -.02], [.3, .12, .26]]) box(g, M.glint, w, .012, .05, x, .004, z, false).rotation.y = .7; // Scratches that catch the light.
  if (belt) { // Arrows that run along it the way it goes.
    g.rotation.y = { '^': Math.PI, '<': -Math.PI / 2, '>': Math.PI / 2, v: 0 }[c]; const a = new T.Group(); a.userData.belt = true; g.add(a);
    for (const x of [-.42, .42]) box(g, theme.water ? M.stone : M.iron, .08, .05, .95, x, .02, 0, false);
    for (const z of [-.24, .24]) for (const x of [-1, 1]) box(a, theme.water ? M.foam : M.arrow, .3, .02, .09, x * .1, .012, z, false).rotation.y = x * .75;
  }
  if (c === 'h') { box(g, M.hot, .78, .03, .78, 0, .005, 0, false); for (const x of [-.2, .06, .28]) box(g, M.ember, .05, .012, .6, x, .024, 0, false); }
  if (c === '.' && S.jets.some(m => m.r.includes(i))) { box(g, M.scorch, .7, .012, .7, 0, .004, 0, false); for (const [x, z] of [[-.2, .1], [.18, -.16], [.08, .24]]) box(g, M.hot, .08, .014, .08, x, .008, z, false); } // Scorched floor shows how far the fire reaches.
  else if (c === '.' && S.arms.some(m => m.r.includes(i))) slick(g);
  else if (c === '.' && ![...S.graves, ...S.spikes].some(m => m.i === i)) grow(g, i, 'floor', 40);
  if (c === 'u') { // A pool of poison: thick and green, with bubbles in it.
    box(g, M.venom, .78, .03, .78, 0, .005, 0, false); box(g, M.venom, .9, .024, .5, 0, .003, 0, false); box(g, M.venom, .5, .024, .9, 0, .003, 0, false);
    for (const [s, x, z] of [[.16, -.18, .1], [.11, .2, -.2], [.13, .14, .24], [.08, -.24, -.24]]) { const b = box(g, M.froth, s, s * .7, s, x, .03, z, false); b.userData.bubble = s; }
  }
  else if (S.shrooms.some(m => m.r.includes(i))) { box(g, M.spore, .8, .01, .8, 0, .004, 0, false); for (const [s, x, z] of [[.1, -.3, .24], [.07, .3, -.28], [.08, .26, .32], [.06, -.24, -.34], [.07, .02, -.12]]) box(g, M.venom, s, .018, s, x, .01, z, false); } // Spores show how far the cloud reaches.
  if (c === '_' || c === 'D') { // A flagstone: a dark slab with a lighter face and a gold rivet in each corner.
    base.material = M.flag; box(g, M.flagTop, .68, .02, .68, 0, .008, 0, false); for (const x of [-.39, .39]) for (const z of [-.39, .39]) box(g, M.rivet, .09, .035, .09, x, .012, z, false);
  }
  if (c === 'D') { // The great gate: iron bars, gold bands and a lock as big as his head.
    const d = new T.Group(); d.name = 'gate'; d.position.y = .47; d.userData.tall = 1.5; g.add(d); for (const x of [-.36, -.18, 0, .18, .36]) { box(d, M.iron, .1, 1.3, .1, x, .14); box(d, M.blade, .06, .12, .06, x, .84); }
    for (const y of [-.25, .2, .6]) box(d, M.rivet, .94, .08, .14, 0, y); box(d, M.key, .34, .34, .12, 0, .2, .09); box(d, M.mouth, .09, .09, .02, 0, .24, .155, false); box(d, M.mouth, .05, .13, .02, 0, .15, .155, false);
  }
  if (c === 'b') { g.position.y = -1.5; }
  if (c === 'G') { const d = box(g, M.gate, .92, .95, .24, 0, .47); d.name = 'gate'; }
  if (c === 'p') { box(g, M.iron, .66, .05, .66, 0, .02); box(g, M.plate, .5, .1, .5, 0, .06).name = 'plate'; }
  if (c === 'a') { const r = new T.Group(); r.name = 'warp'; for (const [w, d, x, z] of [[.7, .1, 0, .3], [.7, .1, 0, -.3], [.1, .5, .3, 0], [.1, .5, -.3, 0]]) box(r, M.warp, w, .05, d, x, .03, z, false); box(r, M.warp, .2, .2, .2, 0, .4, 0, false).userData.spin = 2; g.add(r); }
  if (c === 'E') {
    box(g, M.post, .2, 1.5, .3, -.42, .75, -.2); box(g, M.post, .2, 1.5, .3, .42, .75, -.2); box(g, M.post, 1.2, .26, .36, 0, 1.6, -.2);
    const p = box(g, S.crossed >= S.need ? M.portal : M.shut, .64, 1.4, .06, 0, .74, -.26, false); p.name = 'door';
    const bars = new T.Group(); bars.name = 'bars'; bars.visible = S.crossed < S.need; for (const x of [-.22, 0, .22]) box(bars, M.iron, .07, 1.4, .07, x, .74, -.14); box(bars, M.iron, .64, .07, .08, 0, .95, -.14); g.add(bars);
  }
  if (c === 'M') { g.rotation.y = Math.PI / 2; stallMesh(g); } // Against the left wall, facing into the room like the wand chest.
  if (c === 'W' || c === 'O') {
    g.rotation.y = c === 'W' ? Math.PI / 2 : -Math.PI / 2; chestMesh(g);
    const sign = c === 'W' ? wandMesh(save.wand) : new T.Group(); sign.name = 'sign'; sign.position.y = 1.15; sign.userData.spin = 1; sign.scale.setScalar(.8);
    if (c === 'O') robeMesh(sign, robeM, robeD);
    g.add(sign);
  }
  return g;
}
function itemMesh(k, i) {
  const g = new T.Group(); g.position.set(X(i), .42, Z(i)); g.userData.spin = 1.4;
  if (k === 'C') { chestMesh(g); g.position.y = 0; g.userData.spin = 0; g.scale.setScalar(.85); }
  else if (k === 'o') { box(g, M.coin, .26, .34, .07); box(g, M.coin, .34, .2, .07); box(g, M.gate, .07, .16, .09); }
  else if (k === '+') { box(g, M.flask, .3, .24, .3, 0, -.06); box(g, M.flask, .2, .1, .2, 0, .1); box(g, M.glint, .1, .16, .1, 0, .2); box(g, M.gate, .14, .08, .14, 0, .3); box(g, M.awning, .14, .05, .32, 0, -.06, 0, false); box(g, M.awning, .05, .14, .32, 0, -.06, 0, false); }
  else if (k === '!') { const w = wandMesh(4); w.scale.setScalar(1.15); w.position.y = .12; g.add(w); }
  else if (k === '*') { const b = box(g, M.gem, .24, .24, .24); b.rotation.set(Math.PI / 4, 0, .615); }
  else { box(g, M.key, .22, .22, .08, 0, .14); box(g, M.iron, .09, .09, .1, 0, .14); box(g, M.key, .07, .3, .07, 0, -.08); box(g, M.key, .14, .06, .07, .07, -.2); box(g, M.key, .1, .06, .07, .05, -.09); }
  return g;
}
// The track is simply there, coming out of the dark as he gets near, and stays for good. Only tiles he has walked on fall, so he can always come back for something he missed.
const row = i => Math.floor(i / S.w); let top = 0, end = 0;
function addRow(y) {
  for (let i = y * S.w; i < (y + 1) * S.w; i++) {
    if (S.t[i] !== ' ') board.add(tiles[i] = tileMesh(S.t[i], i));
    if (S.it[i]) board.add(items[i] = itemMesh(S.it[i], i));
    S.spiders.forEach((m, n) => { if (m.i === i && !m.gone) board.add(spiders[n] = spiderMesh(i, m)); });
    S.mobs.forEach((m, n) => { if (m.i === i && !m.gone) board.add(slimes[n] = slimeMesh(i)); });
    S.knights.forEach((m, n) => { if (m.i === i && !m.gone) board.add(knights[n] = knightMesh(m)); });
    S.graves.forEach((m, n) => { if (m.i === i && !m.gone && tiles[i]) tiles[i].add(graves[n] = graveMesh(m)); });
    S.spikes.forEach((m, n) => { if (m.i === i && tiles[i]) tiles[i].add(spikes[n] = spikeMesh(m)); });
  }
  S.zombies.forEach((m, n) => { if (!zombies[n] && !m.gone && row(m.i) >= y) board.add(zombies[n] = zombieMesh(m)); });
  S.snakes.forEach((m, n) => { if (!snakes[n] && !m.gone && row(m.i) >= y) board.add(snakes[n] = snakeMesh(m)); }); // It may have crossed into a row that is already there.
}
function build(keep) { // keep: a rewind, so rows already seen stay.
  scene.remove(board); board = new T.Group(); scene.add(board); tiles = []; items = []; slimes = []; spiders = []; graves = []; jets = []; arms = []; spikes = []; shrooms = []; snakes = []; zombies = []; knights = [];
  const at = row(S.pos) - AHEAD; end = S.h; top = S.safe ? 0 : Math.max(0, keep ? Math.min(top, at) : at);
  for (let y = end - 1; y >= top; y--) addRow(y);
}
function reveal() {
  if (S.safe) return;
  const at = row(S.pos);
  while (top > 0 && top > at - AHEAD) addRow(--top);
}
// The abyss: soft sheets of mist far below, each deeper one dimmer, and dust hanging at every depth.
const mist = [], DUST = 60, dust = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0x9aa0ab, size: .1, transparent: true, opacity: .3, depthWrite: false }));
{
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) { const x = r() * 256, y = r() * 256, q = 22 + r() * 46; for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { const f = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, q); f.addColorStop(0, 'rgba(255,255,255,.2)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x + a - q, y + b - q, q * 2, q * 2); } }
  [[-8, .6, 22, 0x8d99ab], [-18, .6, 28, 0x6c7688], [-32, .7, 36, 0x4f586a]].forEach(([y, opacity, size, color], n) => {
    const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(1.6, 1.6); map.rotation = n;
    const geo = new T.CircleGeometry(size, 40), tint = []; for (let i = 0; i < geo.attributes.position.count; i++) tint.push(1, 1, 1, i ? 0 : 1); geo.setAttribute('color', new T.Float32BufferAttribute(tint, 4));
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map, color: lin(color), transparent: true, opacity, vertexColors: true, depthWrite: false, fog: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -y; m.userData = { size, n }; mist.push(m); scene.add(m);
  });
  const p = []; for (let i = 0; i < DUST; i++) p.push(r() * 40, -1.5 - r() * 30, r() * 40); dust.userData.home = p; dust.geometry.setAttribute('position', new T.Float32BufferAttribute(p.slice(), 3)); dust.frustumCulled = false; scene.add(dust);
}
// Water over the abyss: one sheet that follows the camera, with a pattern of ripples that stays put in the world and drifts.
const SEA = -1.1, TILE = 8; let water;
{
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); let s = 5; const r = n => Math.floor((s = s * 16807 % 2147483647) / 2147483647 * n);
  g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 128, 128);
  for (let n = 0; n < 26; n++) { const x = r(32) * 4, y = r(32) * 4, w = 8 + r(5) * 4; g.fillStyle = n % 3 ? '#cfcfcf' : '#ffffff'; for (const a of [0, -128]) { g.fillRect(x + a, y, w, 2); g.fillRect(x + a + w, y + 2, 6, 2); g.fillRect(x + a - 6, y + 2, 6, 2); } }
  const map = new T.CanvasTexture(c); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.NearestFilter; map.repeat.set(56 / TILE, 56 / TILE);
  water = new T.Mesh(new T.PlaneGeometry(56, 56, 56, 56), new T.MeshBasicMaterial({ map, transparent: true, opacity: .84, depthWrite: false })); water.rotation.x = -Math.PI / 2; water.position.y = SEA; water.renderOrder = 60; water.visible = false; scene.add(water);
}
function splash(x, z) { if (theme.water) { SFX.splash(); burst(x, SEA + .1, z, M.foam, 9, 3.4); } }
// Dresses the dungeon in a level's theme.
const PLAIN = { stone: 0xa4a7ac, ice: 0xb5d3de, wall: 0x4e5055, post: 0x4e5055, abyss: ABYSS, mist: [0x8d99ab, 0x6c7688, 0x4f586a], dust: 0x9aa0ab, dustGlow: .3 };
function paint(name) {
  theme = { ...PLAIN, ...THEMES[name] };
  for (const k of ['stone', 'ice', 'wall', 'post']) M[k].color.copy(lin(theme[k]));
  water.visible = !!theme.water; if (theme.water) water.material.color.copy(lin(theme.water));
  scene.background.set(theme.abyss); scene.fog.color.set(theme.abyss);
  mist.forEach((m, n) => m.material.color.copy(lin(theme.mist[n]))); dust.material.color.set(theme.dust); dust.material.opacity = theme.dustGlow;
}
// Keeps the abyss centred under the camera while its mist and dust stay put in the world, which gives the sense of depth.
function abyss(t) {
  if (still) t = 0;
  for (const m of mist) { const { size, n } = m.userData, a = .8 / size; m.position.x = look.x; m.position.z = look.z + m.position.y * .72; const x = m.position.x + t * (.5 - n * .12), z = m.position.z + t * .2, c = Math.cos(n), q = Math.sin(n); m.material.map.offset.set((x * c - z * q) * a, (-z * c - x * q) * a); }
  if (water.visible) { water.position.x = look.x; water.position.z = look.z - 8; water.material.map.offset.set((look.x + t * .25) / TILE, -(look.z - 8 + Math.sin(t * .5) * .3) / TILE); }
  const h = dust.userData.home, p = dust.geometry.attributes.position, wrap = (v, c) => c - 20 + (((v - c + 20) % 40) + 40) % 40;
  for (let i = 0; i < DUST; i++) p.setXYZ(i, wrap(h[i * 3] + Math.sin(t * .2 + i) * .8, look.x), -1.5 - (((-h[i * 3 + 1] - 1.5 + t * (theme.rise ? -.9 : .25)) % 30) + 30) % 30, wrap(h[i * 3 + 2] + t * .1, look.z));
  p.needsUpdate = true;
}
function burst(x, y, z, m, n = 8, up = 2.4) {
  if (still) return;
  for (let i = 0; i < n; i++) { const b = box(scene, m, .09, .09, .09, x + (Math.random() - .5) * .6, y, z + (Math.random() - .5) * .6, false); bits.push({ b, v: [(Math.random() - .5) * 2.4, Math.random() * up, (Math.random() - .5) * 2.4], t: 0 }); }
}

/* ---------- playing events from the rules ---------- */
const face = dir => { const a = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 }[dir]; let d = a - body.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); const f = body.rotation.y; tween(110, k => body.rotation.y = f + d * k); };
function hop(i, ms, h) {
  const x = wiz.position.x, z = wiz.position.z, tx = X(i), tz = Z(i);
  return tween(ms, k => { wiz.position.set(x + (tx - x) * k, Math.sin(k * Math.PI) * h, z + (tz - z) * k); const q = h ? Math.sin(k * Math.PI) * .12 : 0; body.scale.set(1 - q, 1 + q, 1 - q); }, 0, true);
}
function drop(i, now) { // now: without trembling first.
  const m = tiles[i]; tiles[i] = null; if (!m) return;
  const x = m.position.x, z = m.position.z, a = Math.random() - .5, b = Math.random() - .5, wood = '-|x'.includes(m.userData.c) && theme.water;
  tween(170, k => { m.position.x = x + Math.sin(k * 40) * .035; }, now ? -230 : 60).then(() => {
    burst(x, -.3, z, wood ? M.plank : M.stone, 6, .8); if (theme.water) tween(290, () => {}).then(() => splash(x, z));
    tween(1900, k => { m.position.y = -DEPTH * k * k; m.rotation.set(a * k * 6, 0, b * k * 6); }, 0, true).then(() => board.remove(m));
  });
}
// A chest in a chamber springs open as he steps onto it, and what was inside rises over his head.
const flash = (t, ms = 3000) => { say(t); tween(ms, () => {}, 0, true).then(() => $('hint').textContent === t && say('')); }; // A message that goes away by itself.
let loot = null, found = '';
const shed = () => { if (loot) loot.parent.remove(loot); loot = null; };
function spring(i) {
  const m = items[i]; if (!m || S.it[i] === 'C' || !m.getObjectByName('lid')) return;
  items[i] = null; tween(200, k => m.getObjectByName('lid').rotation.x = -1.7 * out(k)); tween(260, k => m.scale.setScalar(.85 * (1 - k) + .001), 150).then(() => board.remove(m));
}
function take(x, z) {
  const f = save.stash; if (!f) return; const thing = (f.own === 'wands' ? WANDS : OUTFITS)[f.k], first = f.own === 'wands' && save.wand < 0;
  if (!save[f.own].includes(f.k)) save[f.own] = [...save[f.own], f.k].sort((a, b) => a - b);
  if (first) { save.wand = f.k; charge = 1; dress(); }
  save.stash = null; store(); hide(); found = thing.name;
  hist.forEach(s => s.it = s.it.map(c => c === 'C' ? '' : c)); // A rewind must not bring it back.
  SFX.conjure(); burst(x, .6, z, M.key, 16, 3.4); shed();
  const g = loot = f.own === 'wands' ? wandMesh(f.k) : robeMesh(new T.Group(), col(thing.robe), col(thing.shade)); wiz.add(g);
  tween(1500, k => { g.position.y = 1.2 + out(Math.min(1, k * 3)) * .5; g.rotation.y = k * 7; g.scale.setScalar(k > .85 ? (1 - k) / .15 + .001 : 1.1); }, 0, true).then(() => g === loot && shed());
  const t = `You found the ${thing.name}! ` + (first ? 'Tap it below to use it.' : 'It is waiting at the home base.'); say(t); tween(3500, () => {}, 0, true).then(() => $('hint').textContent === t && say(''));
  hud();
}
// Slimes hop at the same moment as the wizard moves.
function ooze(e) {
  const ms = { blink: 240 }[e.how] || PACE;
  slimes.forEach((g, n) => {
    if (!g || !g.parent) return; const b = g.userData.b, x = g.position.x, tx = X(e.to[n]), go = tx !== x;
    tween(ms, k => { g.position.x = x + (tx - x) * k; const a = Math.sin(k * Math.PI); b.position.y = go ? a * .26 : 0; b.scale.set(1 - a * .1, go ? 1 + a * .18 : 1 - a * .12, 1 - a * .1); }, 0, true);
  });
}
// Spiders drop, wait and climb on the same beats.
function dangle(e) {
  spiders.forEach((g, n) => {
    if (!g || !g.parent) return; const b = g.userData.b, c = e.c[n], y = b.position.y, to = lift(c);
    if (c === WR.SPIN) { SFX.hiss(); tween(PACE, k => b.rotation.z = Math.sin(k * 25) * .16 * (1 - k), 0, true); }
    if (y !== to) tween(PACE * (to ? 1 : .8), k => b.position.y = y + (to - y) * (to < y ? k * k : k), 0, true).then(() => { if (!to) { SFX.thud(); burst(g.position.x, .05, g.position.z, M.stone, 4, .8); } });
  });
}
function unhook(n) { const g = spiders[n]; spiders[n] = null; if (!g) return; burst(g.position.x, g.userData.b.position.y + .4, g.position.z, M.fire, 14, 2.6); tween(260, k => g.scale.setScalar(1 - k * .98)).then(() => board.remove(g)); }
function unweb(i, m) { const w = tiles[i] && tiles[i].getObjectByName('web'); if (w) { w.parent.remove(w); burst(X(i), .5, Z(i), m, 10, 1.6); } }
// Coins are kept even if he falls, but only pay when he beats his best haul here, so running the same level again is no gold mine.
function pay() { if (S.coins <= (save.best[lvl] || 0)) return; save.best[lvl] = S.coins; save.coins++; earned++; store(); }
let earned = 0;
async function play(ev) {
  for (const e of ev) {
    if (e.k === 'mobs') { ooze(e); continue; }
    if (e.k === 'spiders') { dangle(e); continue; }
    if (e.k === 'graves') { haunt(e); continue; }
    if (e.k === 'jets') { breathe(e); continue; }
    if (e.k === 'arms') { reachOut(e); continue; }
    if (e.k === 'spikes') { stab(e); continue; }
    if (e.k === 'snakes') { slitherOn(e); continue; }
    if (e.k === 'zombies') { shamble(e); continue; }
    if (e.k === 'knights') { loom(e); continue; }
    if (e.k === 'puffs') { puff(e); continue; }
    if (e.k === 'venom') { toxin(e.left); if (e.left) { SFX.tick(); burst(wiz.position.x, .9, wiz.position.z, M.venom, 3, 1.6); } continue; }
    if (e.k === 'sick') { toxin(e.left); SFX.sick(); say('Poisoned! Find an antidote!'); burst(X(e.i), .4, Z(e.i), M.venom, 14, 2.4); continue; }
    if (e.k === 'sizzle') { SFX.sizzle(); say('Hot! Keep moving!'); burst(X(e.i), .1, Z(e.i), M.ember, 8, 2); continue; }
    const x = X(e.i), z = Z(e.i);
    if (e.k === 'lay') { // The spider leaves its key on the floor.
      spiders.forEach(g => { const k = g && g.position.x === x && g.position.z === z && g.getObjectByName('key'); if (k) k.parent.remove(k); });
      board.add(items[e.i] = itemMesh('k', e.i)); SFX.key();
    }
    if (e.k === 'web') { SFX.web(); say('Stuck in a web!'); }
    if (e.k === 'hold') { const me = run; await tween(PACE, k => { body.rotation.z = Math.sin(k * Math.PI * 4) * .13; body.scale.y = 1 - Math.sin(k * Math.PI) * .06; }, 0, true); if (me !== run) return; body.rotation.z = 0; if (!e.left) { unweb(e.i, M.web); say(''); } }
    if (e.k === 'burn') { SFX.burn(); e.path.forEach((i, n) => tween(1, () => burst(X(i), .4, Z(i), M.fire, 9, 2.2), n * 45)); e.webs.forEach(i => unweb(i, M.fire)); e.arms.forEach(n => { const g = arms[n]; arms[n] = null; if (g) { const a = g.userData.arm, L = a.userData.len; burst(X(S.arms[n].i), .5, Z(S.arms[n].i), M.limb, 14, 2.6); tween(260, k => { a.userData.len = L * (1 - k); sway(a, k); }); } }); e.shrooms.forEach(n => { const g = shrooms[n]; shrooms[n] = null; if (g) { const { b, gas } = g.userData; gas.visible = false; burst(X(S.shrooms[n].i), .6, Z(S.shrooms[n].i), g.userData.cap, 14, 2.6); tween(260, k => b.scale.setScalar(1 - k * .98)).then(() => g.remove(b, gas)); } }); e.snakes.forEach(n => { const g = snakes[n]; snakes[n] = null; if (g) { g.userData.path.forEach(i => burst(X(i), .3, Z(i), M.snake, 6, 2.4)); tween(260, k => g.scale.y = 1 - k * .98).then(() => board.remove(g)); } }); e.spiders.forEach(unhook); e.zombies.forEach(n => { const g = zombies[n]; zombies[n] = null; if (g) { burst(g.position.x, .6, g.position.z, M.rot, 16, 2.8); tween(300, k => g.scale.setScalar(1 - k * .98)).then(() => board.remove(g)); } }); e.knights.forEach(n => { const g = knights[n]; knights[n] = null; if (g) { SFX.roar(); SFX.cleave(); flash('The Death Knight is no more!'); burst(g.position.x, 1, g.position.z, M.fire, 26, 4); burst(g.position.x, .8, g.position.z, M.armourLit, 20, 3.4); tween(620, k => { g.rotation.z = Math.sin(k * 30) * .08; g.position.y = -1.9 * k * k; }, 0, true).then(() => board.remove(g)); } }); e.graves.forEach(n => { const g = graves[n]; graves[n] = null; if (g) { const b = g.userData.b; burst(X(S.graves[n].i), .5, Z(S.graves[n].i), M.bone, 12, 2.4); tween(260, k => b.scale.setScalar(1 - k * .98)).then(() => g.remove(b)); } }); e.slimes.forEach(n => { const g = slimes[n]; slimes[n] = null; if (g) tween(260, k => g.scale.setScalar(1 - k * .98)).then(() => board.remove(g)); }); await tween(200, () => {}, 0, true); }
    if (e.k === 'step' || e.k === 'slide' || e.k === 'ride' || e.k === 'blink') spring(e.i);
    if (e.k === 'chest') take(x, z);
    if (e.k === 'wand') { SFX.conjure(); const m = items[e.i]; items[e.i] = null; if (m) tween(260, k => { m.position.y = .42 + k * 1.3; m.scale.setScalar(1 - k * .9); }).then(() => board.remove(m)); burst(x, .6, z, M.fire, 16, 3); dress(); hud(); flash('You found an attack wand! It has one use, so save it for the Death Knight.', 4500); }
    if (e.k === 'fall') { drop(e.i); SFX.fall(); }
    if (e.k === 'float') burst(x, .1, z, M.warp, 4, 1);
    if (e.k === 'crack') { SFX.crack(); burst(x, .1, z, M.key, 6); board.remove(tiles[e.i]); board.add(tiles[e.i] = tileMesh('.', e.i)); }
    if (e.k === 'step') { await hop(e.i, S.safe ? 140 : PACE, .12); SFX['-|'.includes(tiles[e.i] ? tiles[e.i].userData.c : '.') ? 'wood' : 'step'](); if (!S.safe) count(); }
    if (e.k === 'slide') { SFX.slide(); await hop(e.i, SLIDE, 0); count(); }
    if (e.k === 'ride') { SFX[theme.water ? 'flow' : 'belt'](); face(e.d); await hop(e.i, SLIDE, 0); count(); }
    if (e.k === 'blink') { SFX.blink(); burst(wiz.position.x, .5, wiz.position.z, M.portal, 12); await hop(e.i, 240, .9); count(); burst(x, .4, z, M.portal, 12); }
    if (e.k === 'cure') {
      toxin(0); SFX.cure(); if ($('hint').textContent.startsWith('Poisoned')) say(''); const m = items[e.i]; items[e.i] = null; if (m) tween(260, k => { m.position.y = .42 + k * 1.1; m.scale.setScalar(1 - k * .9); }).then(() => board.remove(m)); burst(x, .6, z, M.flask, 14, 2.6);
    }
    if (e.k === 'coin') pay();
    if (e.k === 'gem' || e.k === 'key' || e.k === 'coin') { SFX[e.k](); const m = items[e.i]; items[e.i] = null; if (m) tween(260, k => { m.position.y = .42 + k * 1.3; m.scale.setScalar(1 - k * .9); }).then(() => board.remove(m)); burst(x, .5, z, M[e.k], 9); }
    if (e.k === 'gate') { SFX.gate(); const d = tiles[e.i] && tiles[e.i].getObjectByName('gate'); if (d) tween(d.userData.tall ? 420 : 260, k => d.position.y = .47 - k * (d.userData.tall || 1.1)).then(() => d.parent && d.parent.remove(d)); }
    if (e.k === 'plate') {
      SFX.plate(); const p = tiles[e.i].getObjectByName('plate'); if (p) p.position.y = .02;
      e.up.forEach((j, n) => { const m = tiles[j]; m && tween(420, k => m.position.y = -1.5 * (1 - out(k)), n * 90); });
    }
    if (e.k === 'warp') { SFX.warp(); await tween(150, k => body.scale.setScalar(1 - k * .95)); wiz.position.set(x, 0, z); const r = tiles[e.i] && tiles[e.i].getObjectByName('warp'); if (r) r.visible = false; burst(x, .5, z, M.warp, 14); await tween(150, k => body.scale.setScalar(.05 + k * .95)); }
    if (e.k === 'conjure') { SFX.conjure(); if (tiles[e.i]) board.remove(tiles[e.i]); const m = tiles[e.i] = tileMesh('.', e.i); board.add(m); burst(x, .2, z, M.key, 12); await tween(260, k => m.scale.setScalar(.1 + .9 * out(k))); }
    if (e.k === 'exit') { SFX.exit(); burst(x, .8, z, M.portal, 20, 4); await tween(520, k => { body.rotation.y += .35; body.scale.setScalar(1 - k * .96); body.position.y = k * .5; }); }
  }
  body.scale.setScalar(1);
}

/* ---------- flow ---------- */
function place() { shed(); wiz.position.set(X(S.pos), 0, Z(S.pos)); wiz.visible = true; body.position.y = 0; body.scale.setScalar(1); body.rotation.set(0, Math.PI, 0); }
// An attack wand found in the dungeon is in his hand until he uses it. Then he has his own again.
const held = () => S && S.fire ? 4 : save.wand, armed = () => S.fire > 0 || charge > 0;
function dress() { const o = OUTFITS[save.outfit]; robeM.color.copy(lin(o.robe)); robeD.color.copy(lin(o.shade)); hat.visible = !!o.hat; hood.visible = !o.hat; for (const k in tops) tops[k].visible = o.top === k; const k = held(); orb.visible = staff.visible = k >= 0; if (k >= 0) { const r = lin(WANDS[k].col); staffM.color.copy(r); staffM.emissive.copy(r); } }
let fresh = true, run = 0; // Changes whenever a new board loads, so late animations can tell they are stale.
async function load(n, state) {
  const me = ++run; lvl = n; anims.length = 0; hist = []; aim = false; over = false; want = null; heading = null; mode = 'enter'; wake = null; charge = n < 0 || state || save.wand < 0 ? 0 : 1; found = ''; earned = 0; $('panel').hidden = $('levels').hidden = true; picking = false; document.body.classList.remove('shop');
  const L = n < 0 ? { map: HOME, chests: [] } : WR.layout(LEVELS[n], Math.random);
  S = state || WR.parse(L.map, n < 0, n < 0 ? 0 : LEVELS[n].need);
  if (!state && save.stash && save.stash.lvl === n) { const at = save.stash.at, [x, y] = Array.isArray(at) ? at : L.chests[at]; S.it[y * S.w + x] = 'C'; }
  S.goal = n < 0 ? 0 : LEVELS[n].parts ? S.h - 2 : LEVELS[n].tiles || S.need; paint(n < 0 ? '' : LEVELS[n].theme);
  toxin(S.poison); place(); build(); dress(); hud(); ambience(); fresh = true;
  say(n < 0 ? 'Swipe left for wands, right for outfits, up to leave. Tap the shop to open it.' : '');
  body.position.y = 6; cv.style.opacity = 0; tween(650, k => cv.style.opacity = inOut(k), 60, true); // The whole place comes up out of the dark at once.
  await tween(320, k => body.position.y = 6 * (1 - k * k), 450); if (me !== run) return;
  body.position.y = 0; burst(wiz.position.x, .05, wiz.position.z, M.stone, 8); SFX.step();
  rest(); if (want) { const d = want.dir; want = null; steer(d); }
}
// mode: enter (dropping in), ready (waiting for the first swipe), run, blocked (stopped by a wall until the next swipe).
let wake = null, mode = 'enter', heading = null, want = null;
function rest() { mode = 'ready'; heading = null; hud(); snap(); }
const CAST = { 0: WR.blink, 1: WR.conjure, 4: WR.burn }, MISS = { 0: 'Nowhere to land there', 1: 'That only works on a wall or gap', 4: 'Nothing to burn that way' }; // Wands that are aimed.
const attempt = dir => aim ? CAST[held()](S, dir) : WR.move(S, dir);
function steer(dir) {
  if (menu || over || chest || !$('panel').hidden) return;
  if (mode !== 'ready') { want = { dir, ttl: 2 }; if (wake) { const w = wake; wake = null; w(); } return; }
  if (chestAt(dir)) { face(dir); return openChest(chestAt(dir)); }
  if (!attempt(dir)) { SFX.no(); face(dir); say(aim ? MISS[held()] : sealed(dir) ? doorNote() : barNote(dir) || 'No floor that way'); return; }
  say(lvl >= 0 && !hist.length ? HINTS[lvl] : ''); heading = dir; mode = 'run'; if (aim) want = { dir, ttl: 1 }; hud(); go(run);
}
const sealed = dir => { const n = WR.at(S, S.pos, WR.DIRS[dir]); return n >= 0 && S.t[n] === 'E' && S.crossed < S.need; };
const barNote = dir => { // What stands in his way, if it is something he can deal with.
  const n = WR.at(S, S.pos, WR.DIRS[dir]); if (n < 0) return '';
  return WR.barred(S, n) ? armed() && held() === 4 ? 'The Death Knight bars the way. Use your wand!' : 'The Death Knight bars the way. Only an attack wand can remove it.' : 'GD'.includes(S.t[n]) && !S.keys ? 'Locked. Find the key.' : '';
};
let note = ''; // The one of these that is showing. It goes when he moves on.
const doorNote = () => { const n = S.need - S.crossed; return `The door is sealed. Cross ${n} more tile${n === 1 ? '' : 's'}.`; };
// Where lanes differ in length, progress is counted in tiles towards the door, not every tile he steps on.
const lanes = () => lvl >= 0 && !!LEVELS[lvl].parts;
const far = () => lanes() ? S.h - 2 - row(S.pos) : S.crossed;
const farText = () => `You crossed ${far()} of ${S.goal} tiles.`;
// Every way to die says what did it.
const DEATHS = { zombie: 'A zombie caught you.', knight: 'The Death Knight cut you down.', slime: 'A slime melted you.', spider: 'A spider grabbed you.', skeleton: 'A skeleton dragged you into its grave.', fire: 'A furnace burned you.', iron: 'You stood on hot iron for too long.', tentacle: 'A tentacle dragged you under.', spikes: 'You were caught on the spikes.', snake: 'A snake sank its fangs into you.', poison: 'The poison got you before you found an antidote.', gap: 'The cracked floor gave way under you.', abyss: 'You fell into the abyss.' }, WET = { gap: 'The rotten planks broke under you.', abyss: 'You fell into the deep water.' };
// A swipe made a tile early still turns him at the next tile. Not if a trap is waiting there and he is safe here: then he stops short of it.
function soon(dir) {
  const n = WR.move(S, heading);
  return !!n && !n.s.dead && !n.s.won && !!WR.move(n.s, dir) && (WR.risky(S, S.pos) || !WR.risky(n.s, n.s.pos));
}
// The run itself: keep heading the same way, and turn where the last swipe is possible. A swipe at a wall or gap stops him, facing it.
async function go(me) {
  let tried = false; // True once he has stopped here, so a second useless swipe makes a sound.
  while (me === run) {
    let r = null; const came = S.face || heading, back = want && came && WR.DIRS[want.dir].every((v, i) => v === -WR.DIRS[came][i]) ? want.dir : null; // came: he may have turned to a wall since.
    if (want) { r = attempt(want.dir); if (r) { heading = want.dir; want = null; } else if (aim || S.safe) { if (--want.ttl <= 0) want = null; } }
    // Swiping back the way he came sends him into the gap his own steps left behind.
    if (!r && back && !aim && !S.safe && S.t[WR.at(S, S.pos, WR.DIRS[back])] === ' ') { face(back); return fall(me, back); }
    if (!r && want && !aim && !S.safe && !soon(want.dir)) { heading = want.dir; want = null; face(heading); }
    const wand = !!r && aim;
    if (!r) r = WR.move(S, heading);
    if (!r) {
      if (S.safe) { const c = chestAt(heading); rest(); if (c) openChest(c); return; }
      if (want === null && tried) SFX.no();
      mode = 'blocked'; want = null; tried = true; hud(); snap();
      if (sealed(heading)) say(doorNote());
      else if (barNote(heading)) say(note = barNote(heading));
      else if (!WR.moves(S).length) say(wandHelps() ? `Dead end. Use your ${WANDS[held()].name.toLowerCase()}, or turn back and fall.` : 'Dead end. The only way is back, and down.');
      if (WR.live(S)) { // Slimes and spiders don't wait for him.
        while (me === run && !want) { const w = WR.wait(S); S = w.s; play(w.ev); await tween(PACE, () => {}, 0, true); if (me !== run) return; if (S.dead) return fall(me, null, true); }
      } else await new Promise(ok => wake = ok);
      continue;
    }
    if (wand) { if (!S.fire) charge = 0; aim = false; }
    if (note) { if ($('hint').textContent === note) say(''); note = ''; }
    if (S.heat) say(''); // Off the hot iron.
    tried = false; hist.push(S); S = r.s; mode = 'run'; face(heading); hud(); if (wand) dress();
    reveal(); await play(r.ev); if (me !== run) return; heading = S.face || heading; // A belt may have turned him.
    if (S.dead) return fall(me, null, true);
    snap();
    if (S.won) return win();
  }
}
function count() {
  hud(); if (S.crossed === 9) say(''); const e = S.t.indexOf('E'), g = tiles[e], d = g && g.getObjectByName('door');
  if (d && d.material === M.shut && S.crossed >= S.need) { d.material = M.portal; g.getObjectByName('bars').visible = false; burst(X(e), .8, Z(e), M.portal, 14); SFX.plate(); say('The door is open'); }
}
/* ---------- chests: a strip of everything inside down the left of the screen; the one it snaps to is chosen and described on the right ---------- */
let chest = null;
const CHESTS = { W: { title: 'Wands', all: WANDS, key: 'wand', own: 'wands' }, O: { title: 'Outfits', all: OUTFITS, key: 'outfit', own: 'outfits' }, M: { title: 'Shop', all: OUTFITS, key: 'outfit', own: 'outfits' } };
// The chests show everything, with what he doesn't have yet as a dark shape. The shop shows whatever has a price.
const stock = c => c === 'M' ? OUTFITS.flatMap((o, k) => o.price ? [k] : []) : CHESTS[c].all.map((_, k) => k);
const locked = k => chest !== 'M' && !save[CHESTS[chest].own].includes(k);
const LOCK = '<svg viewBox="0 0 16 16"><path d="M5 2h6v2h1v3h1v7H3V7h1V4h1zm1 2v3h4V4zm1 5v3h2V9z" fill-rule="evenodd"/></svg>';
let page = 0; // Which one of them is in the middle.
// Draws a small model once and returns it as a picture.
function photo(obj, zoom, y, w = 320, back = 0x2c2d30, dark) { // dark: only its outline, filled in black.
  const flat = dark ? new T.MeshBasicMaterial({ color: lin(0x0e0f11) }) : null;
  const s = new T.Scene(), c = new T.PerspectiveCamera(30, w / 400, .1, 20), l = new T.DirectionalLight(0xffffff, .7);
  s.background = new T.Color(back); s.overrideMaterial = flat; l.position.set(2, 4, 4); s.add(new T.HemisphereLight(0xffffff, 0x555555, .55), l, obj); c.position.set(.9 * zoom, y + .5 * zoom, 2.6 * zoom); c.lookAt(0, y, 0);
  rend.setPixelRatio(1); rend.setSize(w, 400, false); rend.render(s, c); const u = rend.domElement.toDataURL(); W = 0; return u;
}
function photos() {
  WANDS.forEach((w, k) => { w.pic = photo(wandMesh(k), .85, .08); w.shape = photo(wandMesh(k), .85, .08, 320, 0x2c2d30, true); });
  const was = save.outfit, home = wiz.parent, rot = body.rotation.y; wiz.position.set(0, 0, 0); body.rotation.y = 0;
  OUTFITS.forEach((o, k) => { save.outfit = k; dress(); const y = o.hat ? .66 : o.top ? .58 : .5; o.pic = photo(wiz, 1.05, y); o.shape = photo(wiz, 1.05, y, 320, 0x2c2d30, true); }); save.outfit = was; dress(); body.rotation.y = rot; home.add(wiz);
  LEVELS.forEach((l, n) => l.pic = vista(l, n));
}
/* ---------- choosing a level: opens when he walks through the portal at home, dressed like the level showing ---------- */
let picking = false; const vistas = {};
// The doorway of a level in its own colours. Levels that look alike share one picture.
function vista(l, n) {
  const shut = n >= READY, id = `${l.theme} ${shut}`; if (vistas[id]) return vistas[id];
  const was = S, g = new T.Group(); S = WR.parse({ hall: ['##E##', '#...#', '#mo.#'], cellar: ['##E##', '#s..#', '#.ow#'], catacombs: ['##E##', '#r.i#', '#io*#'], forge: ['##E##', 'f..^#', '#h*^#'], sea: ['##E##', 'T..y#', ' |*| '], raze: ['###E###', '#q...z#', '##J..##'], keep: ['##E##', '#Z_N#', '#._*#'] }[l.theme] || ['##E##', '#...#', '#.*.#'], false, shut ? 99 : 0); S.beat = WR.ROUND - 2; paint(l.theme); lush = true;
  S.t.forEach((c, i) => { g.add(tileMesh(c, i)); if (S.it[i] && !shut) g.add(itemMesh(S.it[i], i)); }); S.mobs.forEach(m => g.add(slimeMesh(m.i))); S.snakes.forEach(m => { m.i = S.w * 2 + 2; m.b = [m.i + 1, m.i + 2]; g.add(snakeMesh(m)); }); S.zombies.forEach(m => g.add(zombieMesh(m))); S.knights.forEach(m => g.add(knightMesh(m))); S.spiders.forEach(m => { const s = spiderMesh(m.i, m); s.userData.b.position.y = .7; g.add(s); }); S.graves.forEach(m => { const s = graveMesh(m), b = s.userData.b; s.position.set(X(m.i), 0, Z(m.i)); b.position.y = 0; b.visible = true; g.add(s); }); S.spikes.forEach(m => { const s = spikeMesh(m); s.position.set(X(m.i), 0, Z(m.i)); g.add(s); }); if (theme.water) box(g, M.sea, 14, .1, 14, 0, SEA + .2, 0, false);
  g.children.forEach(m => m.position.z += 1.2); const pic = photo(g, 2.5, .55, 640, theme.abyss); S = was; lush = false; return vistas[id] = pic;
}
const css = (c, k = 1) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
const svg = (w, h, s) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${s}</svg>`, rect = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
// The frame is laid in the level's own wall stone.
const bricks = c => `url("data:image/svg+xml,${encodeURIComponent(svg(72, 48, rect(0, 0, 72, 48, css(c, .42)) + [[0, 0, 33, 1], [36, 0, 33, 1.14], [-18, 24, 33, 1.08], [18, 24, 33, .9], [54, 24, 33, 1.08]].map(([x, y, w, k]) => rect(x, y, w, 21, css(c, k)) + rect(x, y, w, 3, css(c, k * 1.25))).join('')))}")`;
// Moss along the top of the frame, vines down its side and grass at its foot. Drawn for the left half; the right is its mirror image.
function vines(long) {
  const [L, G, D] = [LEAF, LIGHT, DEEP].map(c => css(c)), F = '#f3ecd2'; let s = '';
  for (const [x, len] of long) for (let y = 8, n = 0; y < len; y += 8, n++) { const q = x + (n >> 1) % 2 * 3; s += rect(q, y, 4, 8, D) + (n % 2 ? rect(q + (n % 4 === 1 ? 4 : -7), y, 7, 6, n % 3 ? L : G) : ''); if (n % 9 === 7) s += rect(q - 3, y, 9, 9, F) + rect(q, y + 3, 3, 3, '#e3cf94'); }
  for (let x = 0, n = 0; x < 324; x += 12, n++) { const h = [14, 18, 11, 21, 13, 16][n % 6]; s += rect(x, 3, 12, h, L) + rect(x, n % 3 ? 1 : 0, 12, 5, G) + (n % 4 === 1 ? rect(x + 3, h, 6, 7, D) : ''); }
  return svg(324, 460, s);
}
const FOOT = () => svg(180, 26, [[2, 18], [8, 24], [14, 14], [24, 20], [31, 12], [52, 15], [58, 21], [64, 11], [104, 13], [110, 19]].map(([x, h], n) => rect(x, 26 - h, 5, h, css([LEAF, LIGHT, DEEP][n % 3]))).join('') + rect(0, 21, 74, 5, css(DEEP)));
const GROWTH = `<i>${vines([[7, 330], [24, 34], [62, 30], [112, 26]])}</i><i>${vines([[7, 250], [36, 32], [88, 28]])}</i><i>${FOOT()}</i><i>${FOOT()}</i>`;
// Cobwebs in the top corners of the frame, one with a spider on its thread.
function cobweb(size, hang) {
  const at = (a, r) => [Math.sin(a * Math.PI / 8) * r, 8 + Math.cos(a * Math.PI / 8) * r].map(v => v.toFixed(1)).join(' '), line = [0, 1, 2, 3, 4].map(a => `M0 8L${at(a, size)}`).join('') + [.3, .52, .74, .94].map(k => 'M' + [0, 1, 2, 3, 4].map(a => (a ? `Q${at(a - .5, size * k * .84)} ` : '') + at(a, size * k)).join('')).join('');
  const s = `<path d="${line}" fill="none" stroke="${css(WEB)}" stroke-width="2" opacity=".85" shape-rendering="auto"/>`, y = hang, D = '#2b2036';
  return svg(324, 460, rect(0, 6, 324, 3, css(WEB)) + s + (hang ? rect(10, 8, 2, y, css(WEB)) + [0, 5, 10].map(q => rect(0, y + 6 + q, 22, 2, D)).join('') + rect(4, y, 14, 18, D) + rect(6, y + 2, 10, 9, '#e0662f') + rect(6, y + 14, 3, 3, '#ff4338') + rect(13, y + 14, 3, 3, '#ff4338') : ''));
}
// Snow lying along the top of the frame, with icicles under it.
function frost(long) {
  const [N, I, D] = [SNOW, ICE, 0x5fb4d6].map(c => css(c)); let s = '';
  for (const [x, len] of long) for (let y = 12, n = 0; y < len; y += 8, n++) { const w = Math.max(3, Math.round(12 * (1 - n * 8 / len))); s += rect(x + Math.floor((12 - w) / 2), y, w, 8, I) + rect(x + Math.floor((12 - w) / 2) + w - 2, y, 2, 8, D); }
  for (let x = 0, n = 0; x < 324; x += 12, n++) { const h = [12, 16, 10, 18, 13, 9][n % 6]; s += rect(x, 2, 12, h, N) + rect(x, h, 12, 3, I); }
  return svg(324, 460, s);
}
const DRIFT = () => svg(180, 26, [[0, 60, 7], [0, 42, 13], [0, 24, 19], [96, 44, 5], [106, 22, 9]].map(([x, w, h]) => rect(x, 26 - h, w, h, css(SNOW))).join(''));
// A row of riveted iron along the top of the frame with chains hanging from it, and flames at its foot.
function chains(long) {
  const [I, L] = [IRON, STEEL].map(c => css(c)); let s = '';
  for (const [x, len] of long) { for (let y = 12, n = 0; y < len; y += 9, n++) s += n % 2 ? rect(x + 4, y - 2, 4, 13, I) : rect(x, y, 12, 9, L) + rect(x + 4, y + 3, 4, 3, I); s += rect(x - 2, len + 8, 16, 7, L) + rect(x + 2, len + 15, 8, 5, css(GLOW)); }
  s += rect(0, 0, 324, 14, I) + rect(0, 0, 324, 3, L); for (let x = 8; x < 324; x += 22) s += rect(x, 6, 5, 5, L);
  return svg(324, 460, s);
}
const FLAMES = () => svg(180, 26, [[0, 22], [9, 14], [18, 24], [27, 11], [36, 18], [45, 8], [54, 13], [63, 6], [92, 9], [101, 15], [110, 7]].map(([x, h]) => rect(x, 26 - h, 9, h, css(0xff5a1c)) + rect(x + 2, 26 - h * .65, 5, h * .65, css(0xffa52e)) + rect(x + 3, 26 - h * .3, 3, h * .3, '#ffe07a')).join(''));
// Waves along the top of the frame with kelp hanging from them, and a tentacle reaching up at its foot.
function kelp(long) {
  const [A, B, K, L] = [0x1c7f96, 0x6fd0e0, KELP, 0x5fb36c].map(c => css(c)); let s = '';
  for (const [x, len] of long) for (let y = 12, n = 0; y < len; y += 8, n++) { const q = x + [0, 2, 4, 2][n % 4]; s += rect(q, y, 5, 8, K) + rect(q + (n % 2 ? 5 : -6), y + 1, 6, 5, n % 3 ? L : K); }
  for (let x = 0, n = 0; x < 324; x += 12, n++) { const h = [8, 12, 16, 12][n % 4]; s += rect(x, 0, 12, h + 4, A) + rect(x, h, 12, 4, B); }
  return svg(324, 460, s);
}
const GRASP = () => svg(180, 26, [[4, 0, 12, 26], [8, 0, 14, 12], [18, 0, 12, 6], [44, 14, 9, 12], [47, 10, 12, 7], [104, 12, 9, 14], [98, 8, 12, 7]].map(([x, y, w, h]) => rect(x, y, w, h, css(0xc23f78))).join('') + [[6, 22], [6, 15], [10, 7], [20, 4], [46, 21], [106, 20]].map(([x, y]) => rect(x, y, 4, 3, css(0xffc4d4))).join(''));
// Poison running down from the top of the frame, and toadstools at its foot.
function drips(long) {
  const [V, F, D] = [0x9be01f, 0xe2ff8a, 0x5f8f14].map(c => css(c)); let s = '';
  for (const [x, len] of long) s += rect(x, 8, 8, len - 8, V) + rect(x + 6, 8, 2, len - 8, D) + rect(x - 2, len - 4, 12, 12, V) + rect(x, len - 2, 3, 5, F);
  for (let x = 0, n = 0; x < 324; x += 12, n++) { const h = [13, 18, 11, 16, 21, 12][n % 6]; s += rect(x, 2, 12, h, V) + rect(x, h, 12, 2, D) + (n % 3 ? '' : rect(x + 3, 5, 4, 3, F)); }
  return svg(324, 460, s);
}
const CAPS = () => svg(180, 26, [[4, 26, 20, 0], [34, 18, 13, 1], [58, 12, 8, 2], [98, 20, 15, 2]].map(([x, w, h, k]) => rect(x + w / 2 - 3, 26 - h, 6, h, css(STALK)) + rect(x, 26 - h, w, h * .4, css(CAPS3[k])) + rect(x + 3, 26 - h - 3, w - 6, 3, css(CAPS3[k])) + rect(x + 4, 27 - h, 4, 3, css(PALE)) + rect(x + w - 7, 28 - h, 3, 3, css(PALE))).join(''));
// Banners hanging from a gold rail along the top of the frame, and swords standing at its foot.
function banners(long) {
  const [R, G, D] = [CLOTH, GOLD, 0x6e1220].map(c => css(c)); let s = '';
  for (const [x, len, w] of long) s += rect(x, 10, w, len - 10, R) + rect(x, 10, 3, len - 10, D) + rect(x, len, w / 3, 8, R) + rect(x + w * 2 / 3, len, w / 3, 8, R) + rect(x + w / 2 - 2, 20, 4, Math.max(6, len * .45), G) + rect(x + 6, 26, w - 12, 4, G) + rect(x, len - 6, w, 3, G);
  s += rect(0, 2, 324, 9, G) + rect(0, 9, 324, 2, css(0x8a6420)); for (let x = 10; x < 324; x += 26) s += rect(x, 0, 6, 13, css(0xffd878));
  return svg(324, 460, s);
}
const SWORDS = () => svg(180, 26, [[6, 0], [26, 6], [100, 4]].map(([x, y]) => rect(x + 4, y, 4, 4, css(GOLD)) + rect(x, y + 5, 12, 3, css(GOLD)) + rect(x + 3, y + 8, 6, 18 - y, css(0xb9c6dc)) + rect(x + 7, y + 8, 2, 18 - y, css(PLATE))).join('') + rect(50, 14, 16, 9, css(BONE)) + rect(53, 22, 10, 4, css(BONE)) + rect(53, 17, 3, 3, css(DARK)) + rect(60, 17, 3, 3, css(DARK)));
const GROWTHS = { arms: `<i>${banners([[4, 120, 24], [60, 30, 30]])}</i><i>${banners([[4, 96, 24], [84, 32, 30]])}</i><i>${SWORDS()}</i><i>${SWORDS()}</i>`, blight: `<i>${drips([[8, 130], [30, 60], [66, 34], [112, 26]])}</i><i>${drips([[8, 84], [34, 108], [90, 30]])}</i><i>${CAPS()}</i><i>${CAPS()}</i>`, reef: `<i>${kelp([[6, 150], [32, 32], [76, 34]])}</i><i>${kelp([[6, 96], [28, 44], [96, 30]])}</i><i>${GRASP()}</i><i>${GRASP()}</i>`, coals: `<i>${chains([[6, 130], [90, 14]])}</i><i>${chains([[6, 74]])}</i><i>${FLAMES()}</i><i>${FLAMES()}</i>`, frost: `<i>${frost([[4, 120], [18, 74], [44, 30], [70, 36], [108, 32]])}</i><i>${frost([[6, 84], [18, 112], [52, 34], [92, 30]])}</i><i>${DRIFT()}</i><i>${DRIFT()}</i>`, green: GROWTH, webs: `<i>${cobweb(74, 0)}</i><i>${cobweb(58, 200)}</i>` };
function openLevels() { picking = true; want = null; say(''); $('levels').hidden = false; document.body.classList.add('shop'); showLevel(); }
function showLevel() {
  const n = save.pick, l = LEVELS[n], th = { ...PLAIN, ...THEMES[l.theme] }, shut = n >= READY, best = save.gems[n], b = $('levels');
  b.style.cssText = `--bricks:${bricks(th.wall)};--stone:${css(th.wall)};--deep:${css(th.wall, .5)};--lit:${css(th.stone)};--dark:${css(th.abyss)}`;
  b.classList.toggle('shut', shut); $('lGrow').innerHTML = GROWTHS[th.decor] || '';
  $('lPic').src = l.pic; $('lName').textContent = `${n + 1}. ${l.name}`;
  $('lInfo').textContent = shut ? 'Still sealed' : l.parts ? `${l.parts.flat().length - 2} tiles to cross` : `${l.tiles} tiles to cross`;
  $('lGems').innerHTML = shut ? '' : [0, 1, 2].map(i => `<i class="${i < (best || 0) ? 'on' : ''}"></i>`).join(''); $('lGems').setAttribute('aria-label', shut ? '' : `Best run: ${best || 0} of 3 gems`);
  $('prev').disabled = n === 0; $('next').disabled = n >= LEVELS.length - 1; $('lGo').disabled = shut; $('lGo').textContent = shut ? 'Sealed' : 'Enter';
  (shut ? $('lBack') : $('lGo')).focus({ preventScroll: true });
}
function turnTo(d) { const n = save.pick + d; if (n < 0 || n >= LEVELS.length) return SFX.no(); save.pick = n; store(); tone(520, 700, .06, 'triangle', .08); showLevel(); }
function openChest(c) {
  const C = CHESTS[c], i = S.t.indexOf(c), lid = tiles[i].getObjectByName('lid'), all = stock(c); chest = c; want = null;
  if (lid) tween(260, k => lid.rotation.x = -1.7 * out(k)); SFX.key(); say('');
  $('cList').innerHTML = all.map(k => locked(k) ? `<button class="locked" aria-label="Locked"><img src="${C.all[k].shape}" alt="">${LOCK}</button>` : `<button aria-label="${C.all[k].name}"><img src="${C.all[k].pic}" alt=""></button>`).join('');
  document.body.classList.add('shop', 'chests'); $('chest').hidden = false; page = -1; $('cList').scrollTop = Math.max(0, c === 'M' ? all.findIndex(k => !save.outfits.includes(k)) : all.indexOf(save[C.key])) * pitch(); picked(); equip(); $('cDone').focus({ preventScroll: true });
}
// The distance from one item to the next.
const pitch = () => { const [a, b] = $('cList').children; return b ? b.offsetTop - a.offsetTop : 1; };
function picked() {
  const C = CHESTS[chest], own = stock(chest), i = Math.max(0, Math.min(own.length - 1, Math.round($('cList').scrollTop / pitch()))), o = C.all[own[i]];
  if (i === page) return; if (page >= 0) tone(520, 700, .06, 'triangle', .08); page = i;
  [...$('cList').children].forEach((b, n) => { b.classList.toggle('on', n === i); b.setAttribute('aria-pressed', n === i); });
  const no = locked(own[i]); $('cPic').src = no ? o.shape : o.pic; $('cName').textContent = no && !o.price ? 'Not found yet' : o.name;
  $('cInfo').textContent = !no ? o.info : o.price ? `Locked. Sold at the shop for ${coinText(o.price)}.` : 'Locked. Look for a chest in the dungeon.'; price();
}
// Takes what the strip came to rest on, so scrolling past something doesn't. In the shop he only changes when a button is pressed.
function equip() {
  const C = CHESTS[chest], all = stock(chest), k = all[page];
  if (chest !== 'M' && !locked(k) && save[C.key] !== k) { save[C.key] = k; store(); dress(); }
  [...$('cList').children].forEach((b, n) => b.classList.toggle('worn', all[n] === save[C.key]));
}
let settle = 0;
const show = n => $('cList').scrollTo({ top: n * pitch(), behavior: still ? 'auto' : 'smooth' });
// The shop button: buy, then wear.
const coinText = n => `${n} coin${n === 1 ? '' : 's'}`;
function price() {
  const b = $('cBuy'), shop = chest === 'M'; b.hidden = !shop; $('cTitle').textContent = shop ? `Shop, ${coinText(save.coins)}` : CHESTS[chest].title;
  if (!shop) return;
  const k = stock(chest)[page], short = OUTFITS[k].price - save.coins, own = save.outfits.includes(k);
  b.textContent = own ? (save.outfit === k ? 'Wearing' : 'Wear') : short > 0 ? `${coinText(short)} short` : `Buy for ${OUTFITS[k].price}`;
  b.disabled = own ? save.outfit === k : short > 0; b.classList.toggle('own', own);
}
function buy(k) {
  const o = OUTFITS[k];
  if (!save.outfits.includes(k)) {
    if (save.coins < o.price) return;
    save.coins -= o.price; save.outfits = [...save.outfits, k].sort((a, b) => a - b); SFX.conjure();
  } else tone(520, 700, .06, 'triangle', .08);
  save.outfit = k; store(); dress(); price(); equip(); hud(); $('cDone').focus({ preventScroll: true });
}
$('cBuy').onclick = () => buy(stock(chest)[page]);
$('cList').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show([...$('cList').children].indexOf(b)); });
function closeChest() {
  clearTimeout(settle); picked(); equip();
  const C = CHESTS[chest], i = S.t.indexOf(chest), g = tiles[i], lid = g.getObjectByName('lid'); if (lid) tween(220, k => lid.rotation.x = -1.7 * (1 - k)); SFX.gate();
  if (chest === 'W') { const old = g.getObjectByName('sign'), n = wandMesh(save.wand); n.name = 'sign'; n.position.copy(old.position); n.scale.copy(old.scale); n.userData.spin = 1; g.remove(old); g.add(n); }
  chest = null; $('chest').hidden = true; document.body.classList.remove('shop', 'chests'); say(save[C.key] < 0 ? 'No wands yet. Look for a chest in the dungeon.' : C.all[save[C.key]].name + (C.key === 'wand' ? ' equipped. One use per run.' : ' on.'));
}
$('cList').addEventListener('scroll', () => { if (!chest) return; picked(); clearTimeout(settle); settle = setTimeout(() => chest && equip(), 140); }); $('cDone').onclick = closeChest;
const chestAt = dir => { const n = WR.at(S, S.pos, WR.DIRS[dir]); return S.safe && n >= 0 && 'WOM'.includes(S.t[n]) ? S.t[n] : null; };

function wandHelps() {
  if (!charge || S.fire) return false;
  if (save.wand === 2) return hist.length > 0;
  return save.wand < 2 && Object.keys(WR.DIRS).some(d => CAST[save.wand](S, d));
}
async function fall(me, dir, hit) {
  const by = hit ? S.by : 'abyss';
  over = true; toxin(0); hud(); say(''); if (hit && by !== 'gap') { SFX.splat(); burst(wiz.position.x, .4, wiz.position.z, { zombie: M.rot, knight: M.glare, spider: M.spiderBack, skeleton: M.bone, fire: M.fire, iron: M.ember, tentacle: M.limb, spikes: M.spike, snake: M.snake, poison: M.venom }[by] || M.slime, 16, 3); }
  if (dir) { // He runs off the edge himself, and the tile he left goes too.
    const d = WR.DIRS[dir], x = wiz.position.x, z = wiz.position.z;
    await tween(PACE * .8, k => wiz.position.set(x + d[0] * k, Math.sin(k * Math.PI) * .12, z + d[1] * k), 0, true); if (me !== run) return;
  }
  if (by === 'gap') SFX.crumble(); drop(S.pos, by === 'gap'); SFX.lose();
  const head = new T.Vector3(); let wet = false;
  await new Promise(ok => {
    const a = { t: -90, ms: 9000, ok, fn: () => {
      const q = a.t / 1000; if (theme.water && !wet && -13 * q * q < SEA) { wet = true; splash(wiz.position.x, wiz.position.z); } wiz.position.y = -13 * q * q; body.rotation.x = q * 2.2; body.rotation.z = q * .9;
      head.copy(wiz.position); head.y += 1.6; head.project(cam); if (head.y < -1) a.ms = a.t; // Fully below the bottom edge.
    } };
    anims.push(a);
  }); if (me !== run) return;
  wiz.visible = false;
  panel('Game over', null, `${farText()}${purse()}${news()}`, 'Try again', () => load(lvl), 'Home base', () => load(-1), theme.water && WET[by] || DEATHS[by]);
}
function win() {
  over = true; toxin(0); wiz.visible = false;
  if (S.safe) return openLevels();
  const n = lvl; save.gems[n] = Math.max(save.gems[n] || 0, S.gems); store();
  panel('Chamber cleared', S.gems, `You crossed ${lanes() ? far() : S.crossed} tiles. ` + (S.gems === 3 ? 'A perfect run.' : 'Some forks hide a gem.') + purse() + news(), 'Return to base', () => load(-1), 'Run it again', () => load(n));
}
const purse = () => S.coins ? ` Coins: ${S.coins}${earned === S.coins ? '' : `, ${earned} new`}.` : '';
const news = () => found ? ` You keep the ${found}.` : '';
function panel(title, gems, text, a, fa, b, fb, why = '') {
  $('pWhy').textContent = why; $('pWhy').hidden = !why;
  $('pTitle').textContent = title; $('pText').textContent = text; $('pGems').hidden = gems === null;
  $('pGems').innerHTML = [0, 1, 2].map(i => `<i class="${i < gems ? 'on' : ''}"></i>`).join('');
  $('pMain').textContent = a; $('pMain').onclick = fa; $('pAlt').textContent = b; $('pAlt').onclick = fb; $('panel').hidden = false; $('pMain').focus({ preventScroll: true });
}
const say = t => { $('hint').textContent = t; };
function hud() {
  const home = lvl < 0, r = WANDS[held()], brief = !home && mode !== 'run' && mode !== 'blocked' && !hist.length && !over;
  $('name').textContent = home ? 'Wizard Run' : LEVELS[lvl].name;
  $('sub').textContent = home ? `Home base, ${allGems()} of ${READY * 3} gems` + (save.coins ? `, ${coinText(save.coins)}` : '') : (lanes() ? `Gems ${S.gems}, coins ${S.coins}${S.keys ? S.keys > 1 ? `, ${S.keys} keys` : ', key' : ''}` : `Gems ${S.gems} of 3` + (S.keys ? ', key in hand' : '')) + (S.feather ? `, feather steps ${S.feather}` : '');
  $('tally').hidden = home || brief; $('tally').classList.toggle('open', far() >= S.goal); $('done').textContent = far(); $('goal').textContent = ' / ' + S.goal;
  $('brief').hidden = !brief; $('need').textContent = S.goal; $('needOf').textContent = 'Tiles to cross';
  $('briefText').textContent = lanes() ? LEVELS[lvl].tip + ' Swipe at a wall or gap to stop. Swipe up to start.' : "The path comes out of the dark as you run. Swipe at a wall to stop while spikes are up. Watch for dead ends: you can't turn back. Swipe up to start.";
  $('retry').hidden = $('home').hidden = home; document.body.classList.toggle('base', home);

  $('wand').hidden = home || brief || over || !r; $('wand').disabled = !armed() || over; $('wand').classList.toggle('aim', aim);
  if (r) $('wandName').textContent = aim ? 'Cancel' : S.fire ? 'Attack wand' : r.name; if (r) $('wandInfo').textContent = aim ? r.aim : armed() ? r.info : 'Used on this run';
}
function useWand() {
  if (menu || over || !armed() || mode === 'enter' || lvl < 0) return;
  if (CAST[held()]) { aim = !aim; want = null; return hud(); }
  if (save.wand === 2) {
    if (!hist.length) return say('Nothing to rewind yet');
    run++; anims.length = 0; cv.style.opacity = 1; want = null; wake = null; const back = Math.min(3, hist.length); S = hist[hist.length - back]; hist.length -= back; charge = 0; SFX.rewind(); build(true); place(); mode = 'ready'; heading = null; burst(wiz.position.x, .5, wiz.position.z, M.key, 14); toxin(S.poison); dress(); say('Swipe to run on');
  } else { charge = 0; S = WR.clone(S); S.feather = 3; SFX.conjure(); burst(wiz.position.x, .3, wiz.position.z, M.warp, 14); say('The next three tiles will hold'); }
  hud(); snap();
}

/* ---------- input ---------- */
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
addEventListener('keydown', e => {
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (menu) { if (k === 'Escape') setMenu(false); return; }
  if (chest) { if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); show(page + (k === 'ArrowUp' ? -1 : 1)); } else if (k === 'Escape') closeChest(); return; }
  if (picking) { const d = { left: -1, right: 1 }[KEYS[k]]; if (d) { e.preventDefault(); turnTo(d); } else if (k === 'Escape') $('lBack').click(); return; }
  if (KEYS[k]) { e.preventDefault(); if (!e.repeat) steer(KEYS[k]); }
  else if (k === 'r' && lvl >= 0) load(lvl); else if (k === 'e' && lvl >= 0) useWand();
});
let from = null; const cv = $('view');
const toDir = (x, y) => Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up');
// The paths run diagonally on screen, so a swipe counts whether it goes straight up or along the path: each direction is aimed halfway between the two.
function swipeDir(x, y) {
  const a = VIEW.turn * Math.PI / 180, q = Math.sin(VIEW.tilt * Math.PI / 180), unit = (u, v) => { const l = Math.hypot(u, v); return [u / l, v / l]; };
  const [ux, uy] = unit(Math.sin(a), -Math.cos(a) * q), [rx, ry] = unit(Math.cos(a), Math.sin(a) * q), up = unit(ux, uy - 1), right = unit(rx + 1, ry);
  const u = x * up[0] + y * up[1], v = x * right[0] + y * right[1];
  return Math.abs(v) > Math.abs(u) ? (v > 0 ? 'right' : 'left') : (u > 0 ? 'up' : 'down');
}
cv.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, done: false }; try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
cv.addEventListener('pointermove', e => { if (!from || from.done) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) > 26) { from.done = true; steer(swipeDir(x, y)); } });
cv.addEventListener('pointerup', e => {
  if (from && !from.done) { // A tap: step toward the tapped spot on the floor.
    const ray = new T.Raycaster(), p = new T.Vector3(); ray.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam);
    const hit = S.safe && mode === 'ready' && !over && !chest && ['W', 'O', 'M'].map(c => [c, ray.intersectObject(tiles[S.t.indexOf(c)], true)[0]]).filter(h => h[1]).sort((a, b) => a[1].distance - b[1].distance)[0];
    if (hit) { from = null; return openChest(hit[0]); } // Anywhere on the chest or stall, however tall.
    if (ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), p)) {
      const c = S.safe && mode === 'ready' && !over && ['W', 'O', 'M'].find(c => { const i = S.t.indexOf(c); return Math.hypot(p.x - X(i), p.z - Z(i)) < .9; });
      if (c && !chest) { from = null; return openChest(c); }
      const x = p.x - wiz.position.x, z = p.z - wiz.position.z; if (Math.max(Math.abs(x), Math.abs(z)) > .5) steer(toDir(x, z)); }
  }
  from = null;
});
cv.addEventListener('pointercancel', () => from = null);
$('retry').onclick = () => load(lvl); $('home').onclick = () => load(-1); $('wand').onclick = useWand;
// The menu. The game stands still while it is open.
const canBuzz = 'vibrate' in navigator;
function switches() {
  for (const [id, key] of [['setSound', 'sound'], ['setSteps', 'steps'], ['setBuzz', 'buzz']]) $(id).setAttribute('aria-checked', save[key] && (key !== 'buzz' || canBuzz));
  $('setSteps').disabled = !save.sound; $('setBuzz').disabled = !canBuzz; if (!canBuzz) $('setBuzzInfo').textContent = 'Not available on this device';
}
function setMenu(on) { menu = on; from = null; $('menuBox').hidden = !on; if (on) { switches(); $('menuDone').textContent = lvl >= 0 && !over ? 'Resume' : 'Done'; $('setSound').focus({ preventScroll: true }); } }
const flick = (id, key, demo) => $(id).onclick = () => { save[key] = !save[key]; store(); switches(); ambience(); if (save[key]) demo(); };
flick('setSound', 'sound', () => SFX.gem()); flick('setSteps', 'steps', () => SFX.step()); flick('setBuzz', 'buzz', () => buzz(60));
$('menu').onclick = () => setMenu(true); $('menuDone').onclick = () => setMenu(false); $('menuBox').onclick = e => { if (e.target === $('menuBox')) setMenu(false); };
$('prev').onclick = () => turnTo(-1); $('next').onclick = () => turnTo(1); $('lBack').onclick = () => load(-1); $('lGo').onclick = () => load(save.pick);
{ let x0 = null; const b = $('levels'); b.addEventListener('pointerdown', e => x0 = e.clientX); b.addEventListener('pointerup', e => { const d = e.clientX - x0; if (x0 !== null && Math.abs(d) > 40) turnTo(d < 0 ? 1 : -1); x0 = null; }); b.addEventListener('pointercancel', () => x0 = null); }
document.querySelectorAll('button').forEach(b => b.addEventListener('click', () => b.id !== 'pMain' && b.id !== 'menu' && !b.closest('#levels') && !b.role && b.blur()));

/* ---------- frame loop ---------- */
const look = new T.Vector3(); let lastT = 0, zoom = 0, W = 0, H = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = menu ? 0 : Math.min(50, now - lastT); lastT = now;
  if (W !== innerWidth || H !== innerHeight) { W = innerWidth; H = innerHeight; rend.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); rend.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); fresh = true; }
  for (const a of anims.slice()) { a.t += dt; if (a.t < 0) continue; const k = Math.min(1, a.t / a.ms); a.fn(k); if (k === 1) { const n = anims.indexOf(a); if (n >= 0) anims.splice(n, 1); a.ok(); } }
  for (let i = bits.length; i--;) { const p = bits[i]; p.t += dt; const s = dt / 1000; p.v[1] -= 9 * s; p.b.position.x += p.v[0] * s; p.b.position.y += p.v[1] * s; p.b.position.z += p.v[2] * s; p.b.scale.setScalar(Math.max(.001, .09 * (1 - p.t / 700))); if (p.t > 700) { scene.remove(p.b); bits.splice(i, 1); } }
  const t = now / 1000;
  if (!still) {
    const wob = o => { const u = o.userData; if (u.path) crawl(o, t || .01); if (u.limp) { o.rotation.z = Math.sin(t * 4.5 + u.limp) * .1; o.position.y = Math.abs(Math.sin(t * 4.5 + u.limp)) * .04; } if (u.spin) o.rotation.y += dt / 1000 * u.spin; if (u.len) sway(o, t); if (u.belt) o.position.z = (t * 1.4 % .48) - .24; if (u.fire >= 0) { o.scale.y = 1 + Math.sin(t * 23 + u.fire * 2 + o.id) * .22; o.scale.x = 1 + Math.sin(t * 31 + u.fire) * .1; } if (u.gas) { o.position.y = Math.sin(t * 2.2 + u.gas * 1.7) * .07; o.rotation.y = Math.sin(t * .9 + u.gas) * .35; } if (u.bubble) o.scale.y = u.bubble * (.3 + .6 * Math.abs(Math.sin(t * 1.8 + o.id))); if (u.flame) o.scale.y = .24 + Math.sin(t * 9 + o.id) * .05; };
    board.traverse(wob); orb.rotation.y = t * 1.5;
    if (mode === 'ready' || mode === 'blocked') body.scale.y = 1 + Math.sin(t * 3) * .015;
  }
  // The camera frames the board's full width, and follows the wizard along its length.
  const half = Math.tan(cam.fov * Math.PI / 360), wide = (S.w + (S.safe ? 3 : 1.8)) / 2 / (half * cam.aspect), dist = Math.max(lvl < 0 ? 15 : 14, Math.min(31, wide + 1.5)) / SCALE;
  const tilt = VIEW.tilt * Math.PI / 180, turn = VIEW.turn * Math.PI / 180, ty = Math.max(0, wiz.position.y);
  const goal = S.safe ? new T.Vector3(0, -.3, -(S.h - 1) / 2 + .9) : new T.Vector3(wiz.position.x - Math.sin(turn) * VIEW.lead, ty * .2 - .3, wiz.position.z - Math.cos(turn) * VIEW.lead);
  const cutTo = fresh; if (fresh) { look.copy(goal); fresh = false; } else look.lerp(goal, 1 - Math.exp(-dt / 220));
  zoom = zoom && !cutTo ? zoom + (dist - zoom) * (1 - Math.exp(-dt / 260)) : dist;
  cam.position.set(look.x + zoom * Math.cos(tilt) * Math.sin(turn), look.y + zoom * Math.sin(tilt), look.z + zoom * Math.cos(tilt) * Math.cos(turn)); cam.lookAt(look);
  abyss(t); scene.fog.near = dist + 3; scene.fog.far = scene.fog.near + 59 + (S.safe ? 40 : SIGHT);
  sun.target.position.copy(look); sun.position.set(look.x - 6, 13, look.z + 5); lamp.position.set(wiz.position.x + .3, 1.3, wiz.position.z + .3);
  rend.render(scene, cam);
}
// Keeps a run going when a new version of the page is published.
function snap() { try { window.claude?.hot?.snapshot(() => ({ lvl, S })); } catch (e) {} }
const start = d => { const ok = d && d.S && d.lvl >= 0 && LEVELS[d.lvl] && !d.S.won && d.S.goal && d.S.t.length === WR.parse(WR.layout(LEVELS[d.lvl]).map).t.length; load(ok ? d.lvl : -1, ok ? { coins: 0, mobs: [], spiders: [], graves: [], jets: [], arms: [], spikes: [], shrooms: [], snakes: [], zombies: [], knights: [], fire: 0, poison: 0, beat: 0, heat: 0, ...d.S } : null); requestAnimationFrame(frame); };
photos(); hide();
window.WizardRun = { caveLoop, get cave() { return caveGain && { on: ac.state, level: caveGain.gain.value }; }, load, VIEW, swipeDir, get chest() { return chest; }, steer, useWand, rend, scene, cam, get state() { return { lvl, S, mode, over, save }; } };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
