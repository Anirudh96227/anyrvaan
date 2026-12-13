import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as sfx from './sound';
import { AquariumArt, BlankArt, CityArt, ColourArt, DunesArt, FruitArt, RoofLife, SnowArt, StairsArt, TrainArt, STAIR_STEPS } from './worlds';
import SeaWater from './SeaWater';
import GodRays from './GodRays';
import './steal-the-moon.css';

// Steal the Moon v3. The museum after hours. A guard walks the room with a torch; the only other light is the
// painted moon. Pull the moon off the sky while he is away and get it out of the room before the torch finds
// it. The moment it comes off, the whole website goes dark and the moon is the only light you have. Hang it in
// another painting, read the page by it, or put it back. Steal it three times and it hatches.
//
// There is only ever one moon: a lit sphere in a layer on <body>, in page coordinates. While it is home the
// painted moon in the plate shows instead, and the plates swap (lit / moon gone / dark) under it.

const BASE = '/lab/steal-the-moon/v2';

// Where things sit, as fractions of the scene (plate 1920 x 1081, measured in tools/curious3-web-plates.py).
const SCENE_RATIO = 1920 / 1081;
const MOON_HOME = { x: 0.6148, y: 0.305 };
const MOON_D = 0.0443; // fraction of scene width
const CANVAS = { x0: 0.2763, y0: 0.238, x1: 0.7237, y1: 0.661 }; // the painted area inside the gold frame
const MAN = { homeX: 0.16, groundY: 0.93, height: 0.457, ref: 458 }; // ref = standing cut-out height in px
const POSE = {
	look: { file: 'look-a', w: 142, h: 457 },
	point: { file: 'point', w: 178, h: 460 },
	walk: { file: 'walk', w: 266, h: 456 },
	hold: { file: 'hold', w: 148, h: 461 },
} as const;
type Pose = keyof typeof POSE;

// the torch: an ellipse on the wall, as fractions of the scene
const TORCH = { rx: 0.1, ry: 0.19, hit: 0.62 };
const BEAM_FROM = { x: 1.14, y: 0.8 }; // the guard stands just out of shot, on the right

type PlaceId = sfx.Kind;
// measured on shiva-closed/open (1024x1536): the painted crescent in his hair (its full circle), third eye centre
const SHIVA_CRESCENT = { x: 0.4304, y: 0.177, d: 0.0892 };
const SHIVA_EYE = { x: 0.493, y: 0.234 };
const SHIVA_BASE = '/lab/steal-the-moon/v5';
const SHIVA_PATCHES = '/lab/steal-the-moon/v6'; // painted details, laid exactly on the painting: the crescent, three lid positions
const SHIVA_LIDS = ['slit', 'half', 'open'] as const;
const LID_MS = 125; // every painted lid position is held, then cut to the next: stop motion
const SHIVA_IMAGES = ['closed', 'open'] as const;
const SEA_MOON = { x: 0.64, y: 0.645, r: 0.055 }; // where the water cuts the moon
type ShivaImage = (typeof SHIVA_IMAGES)[number];
const TRAIN_LOOP = 1.12;
type Find = PlaceId | 'egg';
type WorldId = 'sea' | 'snow' | 'dunes' | 'city' | 'aquarium'; // paintings with a small sound of their own
const WORLDS: WorldId[] = ['sea', 'snow', 'dunes', 'city', 'aquarium'];
const PLACES: {
	id: PlaceId;
	title: string;
	img?: string; // the painted ones are pictures; the newer ones are drawn in code (worlds.tsx)
	ratio: number;
	spot: { x: number; y: number };
	size: number; // moon diameter, fraction of the painting width
	line: string;
}[] = [
	{ id: 'sea', title: 'Night sea', img: 'paint-sea.webp', ratio: 900 / 507, spot: { x: 0.64, y: 0.6 }, size: 0.11, line: 'The sea stands up to look at it. The moon rides the swell.' },
	{ id: 'roof', title: 'Rooftops', img: 'paint-roof.webp', ratio: 900 / 874, spot: { x: 0.62, y: 0.22 }, size: 0.14, line: 'Somebody on those roofs has been waiting for this.' },
	{ id: 'saturn', title: 'Saturn', img: 'paint-saturn.webp', ratio: 532 / 428, spot: { x: 0.5, y: 0.5 }, size: 0.09, line: 'It found itself a new orbit.' },
	{ id: 'snow', title: 'Snow forest', ratio: 900 / 700, spot: { x: 0.72, y: 0.2 }, size: 0.1, line: 'Snow starts to fall and the pines light up like they were waiting.' },
	{ id: 'dunes', title: 'Dunes', ratio: 900 / 560, spot: { x: 0.28, y: 0.24 }, size: 0.1, line: 'The sand starts to move and one dune is showing off.' },
	{ id: 'city', title: 'Night city', ratio: 800 / 640, spot: { x: 0.7, y: 0.22 }, size: 0.12, line: 'Every window in the city wakes up, one by one.' },
	{ id: 'aquarium', title: 'Aquarium', ratio: 800 / 600, spot: { x: 0.5, y: 0.2 }, size: 0.12, line: 'Every fish in the tank swims over to look.' },
	{ id: 'colour', title: 'Colour field', ratio: 4 / 3, spot: { x: 0.66, y: 0.33 }, size: 0.12, line: "The painting blushes and pretends it didn't" },
	{ id: 'fruit', title: 'Still life', ratio: 4 / 3, spot: { x: 0.55, y: 0.615 }, size: 0.145, line: 'For a second the moon is just fruit' },
	{ id: 'train', title: 'The night train', ratio: 5 / 3, spot: { x: 0.28, y: 0.57 }, size: 0.042, line: 'The last train finally has a light' },
	{ id: 'stairs', title: 'Staircase', ratio: 4 / 3, spot: { x: 0.17, y: 0.26 }, size: 0.079, line: 'It takes the stairs one bounce at a time' },
	{ id: 'blank', title: 'Pencil grid', ratio: 4 / 3, spot: { x: 0.69, y: 0.27 }, size: 0.12, line: 'The blank canvas finally knows what to paint' },
	{ id: 'shiva', title: 'Shiva', ratio: 4 / 5, spot: { x: 0.5, y: 0.55 }, size: 0.12, line: 'The moon was always his to wear' },
];
const FINDS: Find[] = [...PLACES.map((p) => p.id), 'egg'];
const SEA_SRC = `${BASE}/paint-sea.webp`;
const ART = { snow: memo(SnowArt), dunes: memo(DunesArt), city: memo(CityArt), aquarium: memo(AquariumArt), colour: memo(ColourArt), fruit: memo(FruitArt), train: memo(TrainArt), stairs: memo(StairsArt), blank: memo(BlankArt) } as const;
const WORLD_LABEL: Record<PlaceId, string> = {
	sea: 'the sea painting: waves rise and the moon rides them',
	roof: 'the rooftops painting',
	saturn: 'the Saturn painting',
	snow: 'the snow forest: snow falls and the pines glow',
	dunes: 'the dunes: sand drifts and a dune shimmers',
	city: 'the night city: the windows light up one by one',
	aquarium: 'the aquarium: the fish swim to the moon and bubbles rise',
	colour: 'the colour field',
	fruit: 'the still life',
	train: 'the night train',
	stairs: 'the staircase',
	blank: 'the pencil grid',
	shiva: 'the Shiva painting',
};
const THEME = 'Some things are more beautiful when they don’t belong to us.';
const START_LINE = 'A guard walks this room with a torch. Take the moon while he is away, and keep it out of his light.';
const ESCAPE_LINES = [
	'Out of the room. And the whole place has gone dark.',
	'Again. He walks faster now.',
	'Three times. It feels warm in your hand. Let it go somewhere.',
	'He has stopped pretending not to notice.',
];

type Mode = 'home' | 'pull' | 'drag' | 'free' | 'placed' | 'pocket' | 'mouse' | 'gliding' | 'hatching';
type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type Leg = { x0: number; y0: number; x1: number; y1: number; dur: number; walk: boolean };
type GuardState = 'quiet' | 'near' | 'here';

// ---- the moon: NASA's lunar map on a sphere, lit full-on and warmed to match the painted moon ------------
type MoonMap = { w: number; h: number; px: Float32Array };
let mapPromise: Promise<MoonMap> | null = null;
function loadMap(): Promise<MoonMap> {
	if (!mapPromise) {
		mapPromise = new Promise((resolve, reject) => {
			const img = new Image();
			img.decoding = 'async';
			img.onload = () => {
				const w = 512,
					h = 256;
				const c = document.createElement('canvas');
				c.width = w;
				c.height = h;
				const ctx = c.getContext('2d')!;
				ctx.drawImage(img, 0, 0, w, h);
				const raw = ctx.getImageData(0, 0, w, h).data;
				const px = new Float32Array(w * h);
				for (let i = 0; i < w * h; i++) px[i] = (0.3 * raw[i * 4] + 0.59 * raw[i * 4 + 1] + 0.11 * raw[i * 4 + 2]) / 255;
				resolve({ w, h, px });
			};
			img.onerror = reject;
			img.src = '/lab/steal-the-moon/moon-lroc-1k.jpg';
		});
	}
	return mapPromise;
}
const LIGHT = (() => {
	const v = [-0.12, -0.1, 1]; // almost full, the way the painting has it
	const n = Math.hypot(v[0], v[1], v[2]);
	return v.map((c) => c / n);
})();
function paintSphere(canvas: HTMLCanvasElement, map: MoonMap, yaw: number, tilt: number) {
	const N = canvas.width;
	const ctx = canvas.getContext('2d');
	if (!ctx || N < 2) return;
	const img = ctx.createImageData(N, N);
	const out = img.data;
	const ct = Math.cos(tilt),
		st = Math.sin(tilt);
	for (let py = 0; py < N; py++) {
		const ny = ((py + 0.5) / N) * 2 - 1;
		for (let px = 0; px < N; px++) {
			const nx = ((px + 0.5) / N) * 2 - 1;
			const rr = nx * nx + ny * ny;
			if (rr >= 1) continue;
			const nz = Math.sqrt(1 - rr);
			const y1 = ny * ct - nz * st;
			const z1 = ny * st + nz * ct;
			const lon = Math.atan2(nx, z1) + yaw;
			const lat = Math.asin(Math.max(-1, Math.min(1, -y1)));
			let u = (lon / (Math.PI * 2) + 0.5) % 1;
			if (u < 0) u += 1;
			const v = 0.5 - lat / Math.PI;
			const albedo = map.px[Math.min(map.h - 1, (v * map.h) | 0) * map.w + Math.min(map.w - 1, (u * map.w) | 0)];
			const mu0 = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
			const lit = mu0 > 0 ? (2 * mu0) / (mu0 + nz) : 0;
			const a = 0.42 + 0.9 * albedo;
			const k = lit * 0.92 + 0.04;
			const limb = Math.pow(1 - nz, 2.2) * 0.35; // the slightly darker rim of a real moon
			const o = (py * N + px) * 4;
			const edge = Math.min(1, (1 - Math.sqrt(rr)) * N * 0.8);
			out[o] = Math.min(255, a * k * (1 - limb) * 246);
			out[o + 1] = Math.min(255, a * k * (1 - limb) * 236);
			out[o + 2] = Math.min(255, a * k * (1 - limb) * 212);
			out[o + 3] = edge * 255;
		}
	}
	ctx.putImageData(img, 0, 0);
}

// ---- helpers ------------------------------------------------------------------------------------------
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const inRect = (p: Pt, r: Rect) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
function pageRect(el: Element): Rect {
	const r = el.getBoundingClientRect();
	return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
}

// One round of the guard: a rest out of shot (the window to steal in), then in with the torch, a look, and
// out again. Later rounds are faster, the rests shorter, and sometimes he turns back halfway.
const OFF = 1.32;
function makeRound(level: number, rest?: number): Leg[] {
	const speed = Math.min(0.56, 0.24 + 0.08 * level); // scene widths per second
	const legs: Leg[] = [];
	const wait = rest ?? Math.max(0.9, 3.1 - 0.7 * level) + rand(0, 1.3);
	legs.push({ x0: OFF, y0: 0.4, x1: OFF, y1: 0.4, dur: wait, walk: false });
	let x = OFF,
		y = rand(0.26, 0.5);
	const go = (x1: number, y1: number) => {
		legs.push({ x0: x, y0: y, x1, y1, dur: Math.abs(x1 - x) / speed + 0.05, walk: true });
		x = x1;
		y = y1;
	};
	const look = (s: number) => legs.push({ x0: x, y0: y, x1: x, y1: y + rand(-0.04, 0.04), dur: s, walk: false });
	if (level >= 1 && Math.random() < 0.3 + 0.12 * level) {
		// the fake-out: he comes halfway, goes back, then comes again
		go(rand(0.45, 0.72), rand(0.24, 0.45));
		look(rand(0.3, 0.6));
		go(rand(0.95, 1.1), rand(0.3, 0.5));
		look(rand(0.3, 0.7));
	}
	go(rand(-0.22, 0.22), rand(0.26, 0.55));
	look(rand(0.3, 0.9));
	go(OFF, rand(0.3, 0.5));
	return legs;
}

export default function StealTheMoon() {
	const sceneRef = useRef<HTMLDivElement>(null);
	const moonRef = useRef<HTMLButtonElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const slotRefs = useRef<Partial<Record<PlaceId, HTMLDivElement | null>>>({});
	const pocketRef = useRef<HTMLButtonElement>(null);
	const holeRef = useRef<HTMLSpanElement>(null);
	const shivaRefs = useRef<Partial<Record<ShivaImage, HTMLImageElement | null>>>({});
	const manRef = useRef<HTMLDivElement>(null);
	const beamRef = useRef<HTMLDivElement>(null);
	const nightRef = useRef<HTMLDivElement>(null);
	const guardRef = useRef<HTMLButtonElement>(null);
	const [mounted, setMounted] = useState(false);
	const [scene, setScene] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
	const [slots, setSlots] = useState<Partial<Record<PlaceId, Rect>>>({});
	const [mode, setMode] = useState<Mode>('home');
	const [pos, setPos] = useState<Pt>({ x: 0, y: 0 }); // moon centre (page px) for drag / free / gliding
	const [pullV, setPullV] = useState<Pt>({ x: 0, y: 0 }); // how far it has been pulled while still stuck
	const [placed, setPlaced] = useState<PlaceId | null>(null);
	const [settling, setSettling] = useState(false);
	const [orbit, setOrbit] = useState(0);
	const [motion, setMotion] = useState(0);
	const [shivaPhase, setShivaPhase] = useState<'rest' | 'crown' | 'eye'>('rest');
	const [worn, setWorn] = useState(false); // once the moon has reached Shiva the crescent stays in his hair; what leaves is a duplicate
	const [lid, setLid] = useState(0); // 0 closed, 1..3 = SHIVA_LIDS
	const [rayPulse, setRayPulse] = useState(0);
	const [born, setBorn] = useState(false); // the duplicate growing out of the crescent
	const [shivaAssets, setShivaAssets] = useState<Partial<Record<ShivaImage, number>>>({});
	const [mousePhase, setMousePhase] = useState<'in' | 'inside' | 'out'>('in');
	const [wink, setWink] = useState(false);
	const [sleeping, setSleeping] = useState(false);
	const [hover, setHover] = useState(false);
	const [steals, setSteals] = useState(0);
	const [caughtN, setCaughtN] = useState(0);
	const [alarm, setAlarm] = useState(0);
	const [alarmOn, setAlarmOn] = useState(false);
	const [found, setFound] = useState<Find[]>([]);
	const [pops, setPops] = useState(0);
	const [ripples, setRipples] = useState<{ id: number; x: number; y: number; big: boolean }[]>([]);
	const [hatch, setHatch] = useState<{ phase: 'crack' | 'open' | 'fly' | 'after'; at: Pt; bird: Pt; k: number } | null>(null);
	const [man, setMan] = useState<{ x: number; dur: number; pose: Pose; left: boolean }>({ x: MAN.homeX, dur: 0, pose: 'look', left: false });
	const [line, setLine] = useState('');
	const [announce, setAnnounce] = useState('');
	const [sound, setSoundState] = useState(true);
	const reduced = useRef(false);
	const [reducedMo, setReducedMo] = useState(false);
	const drag = useRef<{ id: number; dx: number; dy: number; from: Mode } | null>(null);
	const lastPointer = useRef<Pt>({ x: 0, y: 0 });
	const guardClicks = useRef(0);
	const asleep = useRef(false);
	const signatureTimer = useRef(0);
	const eggTimer = useRef(0);
	const settleTimer = useRef(0);
	const bornTimer = useRef(0);
	const rippleAt = useRef(0);
	const rippleId = useRef(0);
	const manX = useRef(MAN.homeX);
	const modeRef = useRef<Mode>('home');
	const sceneRect = useRef<Rect>({ x: 0, y: 0, w: 0, h: 0 });
	const stealsRef = useRef(0);
	const escapedRef = useRef(false);
	const caughtRef = useRef<() => void>(() => {});
	const guard = useRef<{ legs: Leg[]; i: number; t: number; x: number; y: number; nextStep: number; state: GuardState }>({
		legs: makeRound(0, 1.4),
		i: 0,
		t: 0,
		x: OFF,
		y: 0.4,
		nextStep: 0,
		state: 'quiet',
	});
	modeRef.current = mode;
	stealsRef.current = steals;
	const wornRef = useRef(false);
	wornRef.current = worn;

	// ---- geometry ---------------------------------------------------------------------------------------
	const d = Math.max(30, scene.w * MOON_D);
	const home: Pt = { x: scene.x + scene.w * MOON_HOME.x, y: scene.y + scene.h * MOON_HOME.y };
	const canvasRect: Rect = {
		x: scene.x + scene.w * CANVAS.x0,
		y: scene.y + scene.h * CANVAS.y0,
		w: scene.w * (CANVAS.x1 - CANVAS.x0),
		h: scene.h * (CANVAS.y1 - CANVAS.y0),
	};
	const placeSpot = (id: PlaceId): { c: Pt; d: number } | null => {
		const r = slots[id];
		const p = PLACES.find((q) => q.id === id)!;
		if (!r) return null;
		const spot = id === 'shiva' ? SHIVA_CRESCENT : p.spot;
		const c = { x: r.x + r.w * spot.x, y: r.y + r.h * spot.y };
		if (id === 'saturn') {
			// an ellipse around the planet; smaller and dimmer on the far side
			c.x += Math.cos(orbit) * r.w * 0.36;
			c.y += Math.sin(orbit) * r.h * 0.13;
		}
		if (id === 'train') {
			const x = p.spot.x + motion;
			c.x = r.x + r.w * (x > 1 ? x - TRAIN_LOOP : x);
		}
		if (id === 'stairs') {
			const descent = motion * STAIR_STEPS;
			const hop = descent % 1;
			c.x += r.w * descent * 0.1;
			c.y += r.h * (descent * 0.09 - Math.sin(hop * Math.PI) * 0.065);
		}
		return { c, d: r.w * (id === 'shiva' ? SHIVA_CRESCENT.d : p.size) };
	};
	let centre: Pt = home;
	let dNow = d;
	if (mode === 'pull') centre = { x: home.x + pullV.x * 0.32, y: home.y + pullV.y * 0.32 };
	else if (mode === 'placed' && placed) {
		const s = placeSpot(placed);
		if (s) {
			centre = s.c;
			dNow = s.d * (placed === 'saturn' ? 0.85 + 0.15 * Math.sin(orbit) : 1);
		}
	} else if (mode !== 'home') centre = pos;
	if (mode === 'mouse' && mousePhase !== 'out') dNow = d * 0.48;
	const away = mode !== 'home' && mode !== 'pull'; // the garden has lost its moon, and the lights are out
	const posRef = useRef(centre);
	posRef.current = centre;
	// the painting the moon hangs in, if that painting has a sound. What a painting does stays inside its frame:
	// outside it nothing changes except the darkness and the moon's own light.
	const activeWorld: WorldId | null = mode === 'placed' && placed && (WORLDS as string[]).includes(placed) ? (placed as WorldId) : null;
	// Hung in a painting, the moon lights that painting as a whole, leaning a little towards itself. Where it travels
	// and starts over (train, stairs) the light stays put, so nothing outside the frame ever jumps.
	const litSlot = mode === 'placed' && placed ? slots[placed] : null;
	const lamp = useRef<{ x: number; y: number; rx: number; ry: number } | null>(null);
	if (litSlot) {
		const lean = placed === 'train' || placed === 'stairs' ? 0 : 0.25;
		const mid = { x: litSlot.x + litSlot.w / 2, y: litSlot.y + litSlot.h / 2 };
		const spill = Math.max(litSlot.w, litSlot.h) * 0.5 + 20; // how far it runs on past the canvas
		lamp.current = {
			x: mid.x + (centre.x - mid.x) * lean,
			y: mid.y + (centre.y - mid.y) * lean,
			rx: litSlot.w / 2 + spill,
			ry: litSlot.h / 2 + spill,
		};
	}
	const lampOn = useRef(0); // 0 = the moon lights a circle around itself, 1 = the painting is the lamp

	// ---- measure the scene and the paintings (page coordinates) -------------------------------------
	const measure = useCallback(() => {
		if (sceneRef.current) {
			const r = pageRect(sceneRef.current);
			sceneRect.current = r;
			setScene(r);
		}
		const s: Partial<Record<PlaceId, Rect>> = {};
		for (const p of PLACES) {
			const el = slotRefs.current[p.id];
			if (el) s[p.id] = pageRect(el);
		}
		setSlots(s);
	}, []);
	const measureShiva = useCallback((state: ShivaImage, img: HTMLImageElement) => {
		if (!img.naturalHeight) return;
		const ratio = img.naturalWidth / img.naturalHeight;
		setShivaAssets((assets) => assets[state] === ratio ? assets : { ...assets, [state]: ratio });
	}, []);
	useLayoutEffect(() => {
		setMounted(true);
		const mq = matchMedia('(prefers-reduced-motion: reduce)');
		reduced.current = mq.matches;
		setReducedMo(mq.matches);
		const onMq = () => {
			reduced.current = mq.matches;
			setReducedMo(mq.matches);
		};
		mq.addEventListener('change', onMq);
		setSoundState(sfx.loadSoundPref());
		for (const state of SHIVA_IMAGES) {
			const img = shivaRefs.current[state];
			if (img?.complete) measureShiva(state, img);
		}
		measure();
		const ro = new ResizeObserver(measure);
		if (sceneRef.current) ro.observe(sceneRef.current);
		for (const el of Object.values(slotRefs.current)) if (el) ro.observe(el);
		ro.observe(document.body);
		window.addEventListener('resize', measure);
		window.addEventListener('load', measure);
		// sound can only start after a gesture
		const wake = () => sfx.unlock();
		window.addEventListener('pointerdown', wake);
		window.addEventListener('keydown', wake);
		// a hidden tab pauses every animation of the paintings, and quiets the painting's sound
		const root = document.documentElement;
		const vis = () => {
			root.classList.toggle('stm-tab-hidden', document.hidden);
			if (document.hidden) sfx.stopWorld();
		};
		document.addEventListener('visibilitychange', vis);
		const leave = () => sfx.stopWorld();
		window.addEventListener('pagehide', leave);
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', measure);
			window.removeEventListener('load', measure);
			window.removeEventListener('pointerdown', wake);
			window.removeEventListener('keydown', wake);
			mq.removeEventListener('change', onMq);
			document.removeEventListener('visibilitychange', vis);
			window.removeEventListener('pagehide', leave);
			root.classList.remove('stm-tab-hidden');
			sfx.stopWorld();
		};
	}, [measure, measureShiva]);

	// ---- paint the moon and turn it slowly --------------------------------------------------------------
	useEffect(() => {
		let raf = 0,
			alive = true,
			yaw = 0.5,
			last = 0,
			visible = true;
		const cv = canvasRef.current;
		if (!cv) return;
		const N = Math.round(clamp(d * Math.min(2, window.devicePixelRatio || 1), 48, 220));
		cv.width = cv.height = N;
		const io = new IntersectionObserver((e) => (visible = e[0]?.isIntersecting ?? true));
		io.observe(cv);
		loadMap().then((map) => {
			if (!alive) return;
			paintSphere(cv, map, yaw, 0.1);
			if (reduced.current) return;
			const tick = (t: number) => {
				raf = requestAnimationFrame(tick);
				if (!visible || document.hidden || t - last < 60) return;
				const dt = last ? (t - last) / 1000 : 0;
				last = t;
				yaw += dt * 0.06;
				paintSphere(cv, map, yaw, 0.1);
			};
			raf = requestAnimationFrame(tick);
		});
		return () => {
			alive = false;
			cancelAnimationFrame(raf);
			io.disconnect();
		};
	}, [d, mounted]);

	// ---- Saturn: the orbit ------------------------------------------------------------------------------
	useEffect(() => {
		if (mode !== 'placed' || placed !== 'saturn' || reduced.current) return;
		let raf = 0,
			last = 0;
		const tick = (t: number) => {
			raf = requestAnimationFrame(tick);
			if (t - last < 33) return;
			const dt = last ? (t - last) / 1000 : 0;
			last = t;
			setOrbit((a) => a + dt * 0.9);
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, [mode, placed]);

	useEffect(() => {
		if (mode !== 'placed' || (placed !== 'train' && placed !== 'stairs') || reducedMo) return;
		let raf = 0;
		let last = 0;
		let elapsed = 0;
		const tick = (now: number) => {
			raf = requestAnimationFrame(tick);
			if (now - last < 30) return;
			if (last && !document.hidden) elapsed += Math.min(now - last, 60);
			last = now;
			const phase = (elapsed / (placed === 'train' ? 7400 : 3400)) % 1;
			if (placed === 'train') {
				const travel = phase * TRAIN_LOOP;
				slotRefs.current.train?.style.setProperty('--train-x', `${travel * 500}px`);
				setMotion(travel);
			} else setMotion(phase);
		};
		const timer = window.setTimeout(() => {
			raf = requestAnimationFrame(tick);
		}, 420);
		return () => {
			clearTimeout(timer);
			cancelAnimationFrame(raf);
			slotRefs.current.train?.style.removeProperty('--train-x');
			setMotion(0);
		};
	}, [mode, placed, reducedMo]);

	useEffect(() => {
		if (mode !== 'placed' || placed !== 'shiva') return;
		if (reducedMo) {
			setWorn(true);
			return;
		}
		const first = !wornRef.current;
		const timers: number[] = [];
		const at = (ms: number, f: () => void) => timers.push(window.setTimeout(f, ms));
		const lids = (ms: number, seq: number[]) => seq.forEach((n, i) => at(ms + i * LID_MS, () => setLid(n)));
		// the moon glides up into his hair and becomes the crescent
		at(1450, () => {
			setShivaPhase('crown');
			setWorn(true);
			setRayPulse((n) => n + 1);
		});
		if (first) {
			// a short stillness, his eyes open, one blink, the third eye, and back into meditation
			lids(2700, [1, 2, 3]);
			lids(5300, [2, 1, 0, 0, 1, 2, 3]);
			at(7300, () => setShivaPhase('eye'));
			lids(10200, [2, 1, 0]);
		} else {
			lids(2300, [1, 2, 3]);
			at(3100, () => setShivaPhase('eye'));
			lids(4800, [2, 1, 0]);
		}
		return () => {
			timers.forEach(clearTimeout);
			setLid(0);
		};
	}, [mode, placed, reducedMo]);

	// in the dark he looks up now and then, softly, as long as he wears the moon
	useEffect(() => {
		if (!worn || !away || reducedMo) return;
		let timer = 0;
		const steps: [number, number][] = [[1, LID_MS], [2, LID_MS], [3, 1900], [2, LID_MS], [1, LID_MS], [0, 0]];
		const look = (i: number) => {
			setLid(steps[i][0]);
			timer = i < steps.length - 1 ? window.setTimeout(() => look(i + 1), steps[i][1]) : window.setTimeout(() => look(0), rand(8000, 12000));
		};
		timer = window.setTimeout(() => look(0), placed === 'shiva' ? 20000 : rand(6000, 9000));
		return () => {
			clearTimeout(timer);
			setLid(0);
		};
	}, [worn, away, reducedMo, placed]);

	useEffect(() => {
		if (mode !== 'drag') return;
		let raf = 0;
		let last = performance.now();
		const scroll = (now: number) => {
			raf = requestAnimationFrame(scroll);
			const dt = Math.min(now - last, 32);
			last = now;
			const g = drag.current;
			if (!g) return;
			const p = lastPointer.current;
			const y = p.y - window.scrollY;
			const edge = Math.min(96, window.innerHeight * 0.18);
			const speed = clamp((y - window.innerHeight + edge) / edge, 0, 1) - clamp(1 - y / edge, 0, 1);
			if (!speed) return;
			const oldY = window.scrollY;
			window.scrollBy({ top: speed * dt * 0.85, behavior: 'instant' });
			if (window.scrollY === oldY) return;
			p.y += window.scrollY - oldY;
			setPos({ x: p.x + g.dx, y: p.y + g.dy });
		};
		raf = requestAnimationFrame(scroll);
		return () => cancelAnimationFrame(raf);
	}, [mode]);

	// ---- the guard ----------------------------------------------------------------------------------------
	// Runs outside React: it writes the torch position straight into CSS variables, plays his footsteps, and
	// calls caughtRef when the light lands on the moon anywhere in the room.
	useEffect(() => {
		let raf = 0,
			last = 0;
		const tick = (now: number) => {
			raf = requestAnimationFrame(tick);
			const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
			last = now;
			if (document.hidden) return;
			const g = guard.current;
			const lvl = Math.min(4, stealsRef.current);
			// advance along the route
			if (!asleep.current) g.t += dt;
			while (g.t >= g.legs[g.i].dur) {
				g.t -= g.legs[g.i].dur;
				g.i++;
				if (g.i >= g.legs.length) {
					g.legs = makeRound(lvl);
					g.i = 0;
				}
			}
			const leg = g.legs[g.i];
			const k = leg.walk ? easeInOut(clamp(g.t / leg.dur, 0, 1)) : clamp(g.t / leg.dur, 0, 1);
			g.x = leg.x0 + (leg.x1 - leg.x0) * k;
			g.y = leg.y0 + (leg.y1 - leg.y0) * k + (leg.walk ? Math.sin(now / 260) * 0.012 : Math.sin(now / 700) * 0.008);

			// draw it
			const sc = sceneRef.current;
			const S = sceneRect.current;
			const vis = asleep.current ? 0 : clamp((1.2 - g.x) / 0.14, 0, 1);
			if (sc) {
				sc.style.setProperty('--tx', `${(g.x * 100).toFixed(2)}%`);
				sc.style.setProperty('--ty', `${(g.y * 100).toFixed(2)}%`);
				sc.style.setProperty('--ton', vis.toFixed(3));
			}
			const beam = beamRef.current;
			if (beam && S.w) {
				// a soft cone of haze from the guard's hand to the spot: a conic gradient, faded along its length
				const dx = (g.x - BEAM_FROM.x) * S.w,
					dy = (g.y - BEAM_FROM.y) * S.h;
				beam.style.setProperty('--ba', `${((Math.atan2(dx, -dy) * 180) / Math.PI).toFixed(2)}deg`);
				beam.style.setProperty('--bl', `${Math.hypot(dx, dy).toFixed(0)}px`);
				beam.style.opacity = vis.toFixed(3);
			}
			const man = manRef.current;
			if (man && sc) {
				// he is caught in the light too, when it passes him
				const mx = man.offsetLeft / (sc.clientWidth || 1);
				const lit = vis * clamp(1 - Math.abs(g.x - mx) / 0.13, 0, 1) * clamp((g.y + TORCH.ry - 0.5) / 0.15, 0, 1);
				man.style.setProperty('--mlit', lit.toFixed(3));
			}
			const night = nightRef.current;
			if (night && S.w) {
				// the torch cuts through the blackout too, but only inside the room
				const inRoom = vis * clamp((1.1 - g.x) / 0.12, 0, 1) * clamp((g.x + 0.1) / 0.12, 0, 1);
				night.style.setProperty('--torch-vx', `${(S.x - window.scrollX + g.x * S.w).toFixed(1)}px`);
				night.style.setProperty('--torch-vy', `${(S.y - window.scrollY + g.y * S.h).toFixed(1)}px`);
				night.style.setProperty('--torch-rx', `${Math.max(1, S.w * TORCH.rx * 1.25 * inRoom).toFixed(1)}px`);
				night.style.setProperty('--torch-ry', `${Math.max(1, S.h * TORCH.ry * 1.25 * inRoom).toFixed(1)}px`);
			}

			// is the moon in his light?
			const m = modeRef.current;
			const vulnerable = m === 'pull' || m === 'drag' || m === 'free';
			const mp = posRef.current;
			const inRoom = S.w > 0 && inRect(mp, S);
			if (vulnerable && inRoom && vis > 0.5) {
				const ex = (mp.x - (S.x + g.x * S.w)) / (S.w * TORCH.rx);
				const ey = (mp.y - (S.y + g.y * S.h)) / (S.h * TORCH.ry);
				if (ex * ex + ey * ey < TORCH.hit) caughtRef.current();
			}

			// footsteps, louder the nearer he is to the moon
			const moonFx = S.w ? (mp.x - S.x) / S.w : MOON_HOME.x;
			if (!asleep.current && leg.walk && now >= g.nextStep) {
				const near = 1 - clamp(Math.abs(g.x - moonFx) / 1.5, 0, 1);
				sfx.step(0.25 + near * near * (vulnerable ? 1 : 0.55), clamp((g.x - 0.5) * 1.3, -1, 1));
				g.nextStep = now + 520 / (1 + lvl * 0.18);
			}
			// what he is doing, in words
			const state: GuardState = g.x > 1.12 ? (leg.walk ? 'near' : 'quiet') : 'here';
			if (!asleep.current && (state !== g.state || guardRef.current?.dataset.state === 'asleep')) {
				g.state = state;
				const el = guardRef.current;
				if (el) {
					el.dataset.state = state;
					el.textContent = state === 'quiet' ? 'Quiet. Go now' : state === 'near' ? 'Footsteps' : 'The torch is in the room';
				}
			}
		};
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	}, []);

	// ---- the man ----------------------------------------------------------------------------------------
	// He walks with a CSS transition on `left`; poses are cut-outs from the film's pose sheet.
	const moonFracX = scene.w ? (centre.x - scene.x) / scene.w : MOON_HOME.x;
	useEffect(() => {
		const timers: number[] = [];
		const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
		const face = (x: number) => x < manX.current;
		const stand = (pose: Pose, left: boolean) => setMan({ x: manX.current, dur: 0, pose, left });
		const walkTo = (target: number, then: () => void) => {
			const dist = Math.abs(target - manX.current);
			if (dist < 0.02 || reduced.current) {
				manX.current = target;
				then();
				return;
			}
			const dur = dist / 0.12;
			const left = target < manX.current;
			manX.current = target;
			setMan({ x: target, dur, pose: 'walk', left });
			at(dur * 1000, then);
		};
		if (mode === 'home') walkTo(MAN.homeX, () => stand(hover ? 'point' : 'look', false));
		else if (mode === 'pull') stand('point', false);
		else if (mode === 'drag' || mode === 'gliding' || mode === 'hatching') stand('look', face(moonFracX));
		else if (mode === 'free' || mode === 'placed') {
			stand('look', face(moonFracX));
			// give it a moment, then go and get it (as far as the wall allows)
			at(900, () => {
				let target = clamp(moonFracX, 0.07, 0.93);
				// never stop in front of the painting: wait beside the frame on the moon's side
				const fx0 = CANVAS.x0 - 0.06,
					fx1 = CANVAS.x1 + 0.06;
				if (target > fx0 && target < fx1) target = target < (fx0 + fx1) / 2 ? fx0 : fx1;
				walkTo(target, () => stand('point', moonFracX < manX.current - 0.01));
			});
		}
		return () => {
			timers.forEach(clearTimeout);
			// stop exactly where he is if a walk is interrupted
			const el = manRef.current,
				sc = sceneRef.current;
			if (el && sc && sc.clientWidth) {
				const r = el.getBoundingClientRect(),
					s = sc.getBoundingClientRect();
				const x = (r.left + r.width / 2 - s.left) / s.width;
				if (Math.abs(x - manX.current) > 0.005) {
					manX.current = x;
					setMan((m) => ({ ...m, x, dur: 0 }));
				}
			}
		};
		// moonFracX is read at the moment of each change on purpose; following every pixel of a drag would
		// restart his walk on every frame.
	}, [mode, hover, placed]); // eslint-disable-line react-hooks/exhaustive-deps

	// ---- moonlight on the page (same contract as v1: --moon-vx/vy/glow, [data-moonlit] → --lit) ------
	useEffect(() => {
		const root = document.documentElement;
		let raf = 0,
			last = 0;
		const gliding = (settling || (placed === 'shiva' && shivaPhase === 'rest')) && mode === 'placed' && !reducedMo;
		const lampGoal = lamp.current && mode === 'placed' ? 1 : 0;
		const lit = Array.from(document.querySelectorAll<HTMLElement>('[data-moonlit]'));
		const his = worn && away ? slots.shiva : undefined; // his own crescent keeps his painting softly lit
		const paint = (now: number) => {
			raf = 0;
			root.style.setProperty('--his-vx', his ? `${(his.x + his.w / 2 - window.scrollX).toFixed(1)}px` : '-9999px');
			root.style.setProperty('--his-vy', his ? `${(his.y + his.h * 0.36 - window.scrollY).toFixed(1)}px` : '-9999px');
			root.style.setProperty('--his-rx', `${his ? (his.w * 0.78).toFixed(0) : 1}px`);
			root.style.setProperty('--his-ry', `${his ? (his.h * 0.78).toFixed(0) : 1}px`);
			const dt = last ? Math.min(64, now - last) : 16;
			last = now;
			const step = reduced.current ? 1 : dt / 420;
			lampOn.current = clamp(lampOn.current + clamp(lampGoal - lampOn.current, -step, step), 0, 1);
			const k = lampOn.current * lampOn.current * (3 - 2 * lampOn.current);
			const m = posRef.current;
			// while CSS is still sliding the moon into place, the light stays with what you see
			const seen = gliding ? moonRef.current?.getBoundingClientRect() : null;
			const mx = seen ? seen.left + seen.width / 2 : m.x - window.scrollX;
			const my = seen ? seen.top + seen.height / 2 : m.y - window.scrollY;
			const to = lamp.current ?? { x: m.x, y: m.y, rx: 0, ry: 0 };
			const vx = mx + (to.x - window.scrollX - mx) * k;
			const vy = my + (to.y - window.scrollY - my) * k;
			const own = Math.max(190, dNow * 6);
			root.style.setProperty('--moon-vx', `${vx.toFixed(1)}px`);
			root.style.setProperty('--moon-vy', `${vy.toFixed(1)}px`);
			root.style.setProperty('--moon-rx', `${(own + (to.rx - own) * k).toFixed(0)}px`);
			root.style.setProperty('--moon-ry', `${(own + (to.ry - own) * k).toFixed(0)}px`);
			root.style.setProperty('--moon-glow', away && mode !== 'hatching' ? (0.16 * (1 - k)).toFixed(3) : '0');
			for (const el of lit) {
				const r = el.getBoundingClientRect();
				const lx = vx - r.left,
					ly = vy - r.top;
				const dist = Math.hypot(lx - clamp(lx, 0, r.width), ly - clamp(ly, 0, r.height));
				const reach = Number(el.dataset.moonlit) || 260;
				el.style.setProperty('--lx', `${lx.toFixed(0)}px`);
				el.style.setProperty('--ly', `${ly.toFixed(0)}px`);
				el.style.setProperty('--lit', (away ? clamp(1 - dist / reach, 0, 1) : 0).toFixed(3));
			}
			if (gliding || lampOn.current !== lampGoal) queue();
			else last = 0;
		};
		const queue = () => {
			if (!raf) raf = requestAnimationFrame(paint);
		};
		queue();
		window.addEventListener('scroll', queue, { passive: true });
		window.addEventListener('resize', queue);
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('scroll', queue);
			window.removeEventListener('resize', queue);
		};
	}, [mode, placed, settling, shivaPhase, worn, reducedMo, away, centre.x, centre.y, dNow, slots]);

	useEffect(() => {
		document.documentElement.classList.toggle('moon-stolen', away);
		return () => document.documentElement.classList.remove('moon-stolen');
	}, [away]);

	// each painting has its own small sound; it starts with the moon and fades the moment the moon leaves
	useEffect(() => {
		if (activeWorld) sfx.world(activeWorld);
		else sfx.stopWorld();
	}, [activeWorld]);

	// ---- small things -------------------------------------------------------------------------------
	const addFind = useCallback((f: Find) => setFound((x) => (x.includes(f) ? x : [...x, f])), []);
	const ripple = useCallback((p: Pt, big: boolean) => {
		if (reduced.current || !sceneRef.current) return;
		const s = sceneRef.current.getBoundingClientRect();
		const id = ++rippleId.current;
		setRipples((r) => [...r.slice(-5), { id, x: p.x - window.scrollX - s.left, y: p.y - window.scrollY - s.top, big }]);
		window.setTimeout(() => setRipples((r) => r.filter((q) => q.id !== id)), 1400);
	}, []);

	// taken from Shiva: a full moon grows out of the crescent, and the crescent stays where it is
	const leaveShiva = () => {
		if (mode !== 'placed' || placed !== 'shiva' || !wornRef.current) return;
		setLine('He keeps his. This one is yours.');
		setAnnounce('Shiva keeps the crescent in his hair. A second moon comes with you.');
		clearTimeout(bornTimer.current);
		setBorn(true);
		bornTimer.current = window.setTimeout(() => setBorn(false), 280);
	};
	const rideSea = useCallback((ride: { y: number; tilt: number } | null) => {
		const el = moonRef.current;
		if (!el) return;
		const h = slotRefs.current.sea?.clientHeight ?? 0;
		el.style.translate = ride ? `0 ${(ride.y * h).toFixed(2)}px` : '';
		el.style.rotate = ride ? `${ride.tilt.toFixed(2)}deg` : '';
	}, []);

	// ---- moving the moon ----------------------------------------------------------------------------
	const wakeGuard = () => {
		if (!asleep.current) return;
		asleep.current = false;
		setSleeping(false);
	};
	const tapGuard = () => {
		if (asleep.current || ++guardClicks.current < 5) return;
		guardClicks.current = 0;
		asleep.current = true;
		setSleeping(true);
		if (guardRef.current) {
			guardRef.current.dataset.state = 'asleep';
			guardRef.current.textContent = 'Zzz';
		}
	};
	const glideHome = (opts?: { line?: string; fast?: boolean }) => {
		if (mode === 'home' || mode === 'gliding' || mode === 'hatching') return;
		wakeGuard();
		clearTimeout(eggTimer.current);
		if (mode === 'pull') {
			setPullV({ x: 0, y: 0 });
			setMode('home');
			if (opts?.line) setLine(opts.line);
			return;
		}
		const from = { ...posRef.current };
		leaveShiva();
		setPlaced(null);
		const arrive = () => {
			setMode('home');
			sfx.lightsOn();
			setLine(opts?.line ?? 'Back where it belongs. The lights come on. For now.');
			setAnnounce('The moon is back in the painting and the lights are on.');
		};
		if (reduced.current) {
			arrive();
			return;
		}
		setPos(from);
		setMode('gliding');
		const to = home;
		const dist = Math.hypot(to.x - from.x, to.y - from.y);
		const dur = opts?.fast ? clamp(dist * 0.5, 350, 800) : clamp(dist * 0.9, 500, 1500);
		const t0 = performance.now();
		const step = (t: number) => {
			const k = easeInOut(clamp((t - t0) / dur, 0, 1));
			const lift = Math.sin(k * Math.PI) * Math.min(140, dist * 0.2);
			setPos({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - lift });
			if (k < 1) requestAnimationFrame(step);
			else arrive();
		};
		requestAnimationFrame(step);
	};

	// the torch found it
	caughtRef.current = () => {
		const m = modeRef.current;
		if (m !== 'pull' && m !== 'drag' && m !== 'free') return;
		modeRef.current = 'gliding'; // so the next frame does not catch it twice
		drag.current = null;
		sfx.stretchStop();
		sfx.alarm();
		setCaughtN((n) => n + 1);
		setAlarm((n) => n + 1);
		setAlarmOn(true);
		window.setTimeout(() => setAlarmOn(false), 1700);
		const line = m === 'pull' ? 'Caught with your hand on the sky.' : 'Caught. He puts it back and pretends nothing happened.';
		setLine(line);
		setAnnounce(`Alarm. ${line}`);
		glideHome({ line, fast: true });
		// he lingers on the painting, then leaves, and stays away a little longer than usual
		const g = guard.current;
		g.legs = [
			{ x0: g.x, y0: g.y, x1: MOON_HOME.x, y1: MOON_HOME.y, dur: 0.6, walk: true },
			{ x0: MOON_HOME.x, y0: MOON_HOME.y, x1: MOON_HOME.x, y1: MOON_HOME.y + 0.02, dur: 1.1, walk: false },
			{ x0: MOON_HOME.x, y0: MOON_HOME.y, x1: OFF, y1: 0.4, dur: 1.6, walk: true },
			...makeRound(Math.min(4, stealsRef.current), 3.2),
		];
		g.i = 0;
		g.t = 0;
	};

	// out of the room with it
	const checkEscape = (c: Pt) => {
		if (escapedRef.current) return;
		const S = sceneRect.current;
		const m = d * 0.5;
		if (c.x > S.x - m && c.x < S.x + S.w + m && c.y > S.y - m && c.y < S.y + S.h + m) return;
		escapedRef.current = true;
		const n = stealsRef.current + 1;
		stealsRef.current = n;
		setSteals(n);
		sfx.escaped();
		setLine(ESCAPE_LINES[Math.min(ESCAPE_LINES.length - 1, n - 1)]);
		setAnnounce('You got the moon out of the room. The page is dark; the moon is the only light.');
	};

	const place = (id: PlaceId) => {
		clearTimeout(eggTimer.current);
		clearTimeout(settleTimer.current);
		setShivaPhase('rest');
		setMotion(0);
		setPlaced(id);
		setMode('placed');
		setSettling(true);
		settleTimer.current = window.setTimeout(() => setSettling(false), 420);
		addFind(id);
		sfx.chime(id);
		const p = PLACES.find((q) => q.id === id)!;
		setLine(p.line);
		setAnnounce(`The moon is in the ${p.title} painting. ${p.line}`);
	};

	// the egg: after the third steal, a moon let go of outside the room cracks and something flies home
	const startHatch = (at: Pt, fromPocket = false) => {
		if (reduced.current) {
			addFind('egg');
			setLine(THEME);
			setMode('home');
			if (fromPocket) sfx.chirp();
			return;
		}
		wakeGuard();
		setPos(at);
		setMode('hatching');
		if (!fromPocket) setLine('Wait.');
		sfx.crack();
		setHatch({ phase: 'crack', at, bird: at, k: 0 });
		window.setTimeout(() => {
			setHatch((h) => h && { ...h, phase: 'open' });
			sfx.chirp();
		}, 1300);
		window.setTimeout(() => {
			setHatch((h) => h && { ...h, phase: 'fly' });
			if (!fromPocket) setLine(THEME);
			const to = fromPocket ? { x: window.scrollX - d * 2, y: Math.max(window.scrollY + 45, at.y - window.innerHeight * 0.4) } : home;
			const dist = Math.hypot(to.x - at.x, to.y - at.y);
			const dur = clamp(dist * 2.2, 1600, 2800);
			const t0 = performance.now();
			const step = (t: number) => {
				const k = clamp((t - t0) / dur, 0, 1);
				const e = easeInOut(k);
				const lift = Math.sin(k * Math.PI) * Math.min(220, dist * 0.35);
				const bird = { x: at.x + (to.x - at.x) * e + Math.sin(k * 14) * 6 * (1 - k), y: at.y + (to.y - at.y) * e - lift };
				setHatch((h) => h && { ...h, bird, k });
				if (k < 1) requestAnimationFrame(step);
				else {
					setMode('home');
					sfx.lightsOn();
					addFind('egg');
					if (!fromPocket) setAnnounce('The moon hatched. A small bird flew back into the painting and became the moon again.');
					setHatch((h) => h && { ...h, phase: 'after' });
					window.setTimeout(() => setHatch(null), 1800);
				}
			};
			requestAnimationFrame(step);
		}, 2500);
	};

	useEffect(() => {
		if (mode !== 'pocket') return;
		const updatePocket = () => {
			if (!pocketRef.current) return;
			const r = pageRect(pocketRef.current);
			setPos({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
		};
		updatePocket();
		window.addEventListener('scroll', updatePocket, { passive: true });
		window.addEventListener('resize', updatePocket);
		const timer = window.setTimeout(() => startHatch(posRef.current, true), 20000);
		return () => {
			clearTimeout(timer);
			window.removeEventListener('scroll', updatePocket);
			window.removeEventListener('resize', updatePocket);
		};
	}, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		if (mode !== 'mouse') return;
		const timers = [
			window.setTimeout(() => setMousePhase('inside'), 440),
			window.setTimeout(() => {
				const hole = holeRef.current && pageRect(holeRef.current);
				if (hole) setPos({ x: hole.x + hole.w + d * 0.82, y: hole.y + hole.h - d * 0.48 });
				setMousePhase('out');
			}, 3000),
			window.setTimeout(() => {
				wakeGuard();
				setMode('free');
			}, 3440),
		];
		return () => timers.forEach(clearTimeout);
	}, [mode, d]);

	useEffect(() => () => {
		clearTimeout(signatureTimer.current);
		clearTimeout(eggTimer.current);
		clearTimeout(settleTimer.current);
		clearTimeout(bornTimer.current);
	}, []);

	const pop = () => {
		escapedRef.current = false;
		setPops((n) => n + 1);
		ripple(home, true);
		sfx.stretchStop();
		sfx.pop();
		setLine('It came off. Now get it out of the room.');
		setAnnounce('The moon came off the sky. Every light has gone out. Get it out of the room before the torch finds it.');
	};

	const pointerPage = (e: React.PointerEvent) => ({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });
	const nearHole = (p: Pt) => {
		if (!holeRef.current) return false;
		const r = pageRect(holeRef.current);
		return Math.hypot(p.x - r.x - r.w / 2, p.y - r.y - r.h / 2) < Math.max(r.w, d * 0.8);
	};
	const rollIntoHole = () => {
		clearTimeout(eggTimer.current);
		const r = pageRect(holeRef.current!);
		setMousePhase('in');
		setPos({ x: r.x + r.w / 2, y: r.y + r.h * 0.68 });
		setMode('mouse');
	};
	const togglePocket = () => {
		wakeGuard();
		clearTimeout(eggTimer.current);
		if (mode === 'pocket') {
			setPos({ x: posRef.current.x, y: posRef.current.y - d });
			setMode('free');
		} else {
			leaveShiva();
			setPlaced(null);
			setMode('pocket');
		}
	};
	const stopWink = () => {
		clearTimeout(signatureTimer.current);
		setWink(false);
	};
	const waitForWink = () => {
		clearTimeout(signatureTimer.current);
		signatureTimer.current = window.setTimeout(() => {
			setWink(true);
			signatureTimer.current = window.setTimeout(() => setWink(false), 570);
		}, 2000);
	};

	const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		if (mode === 'gliding' || mode === 'hatching' || mode === 'mouse' || mode === 'pocket') return;
		e.preventDefault();
		sfx.unlock();
		if (mode !== 'home') wakeGuard();
		clearTimeout(eggTimer.current);
		clearTimeout(settleTimer.current);
		setSettling(false);
		const p = pointerPage(e);
		lastPointer.current = p;
		const r = pageRect(e.currentTarget);
		const c = mode === 'home' ? home : { x: r.x + r.w / 2, y: r.y + r.h / 2 };
		drag.current = { id: e.pointerId, dx: c.x - p.x, dy: c.y - p.y, from: mode };
		e.currentTarget.setPointerCapture(e.pointerId);
		if (mode === 'home') {
			setPullV({ x: 0, y: 0 });
			setMode('pull');
			setLine('It is stuck to the sky. Pull harder.');
		} else {
			leaveShiva();
			setPos(c);
			setPlaced(null);
			setMode('drag');
		}
	};
	const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		const p = pointerPage(e);
		lastPointer.current = p;
		if (mode === 'pull') {
			const v = { x: p.x + g.dx - home.x, y: p.y + g.dy - home.y };
			const len = Math.hypot(v.x, v.y);
			if (len > 1) wakeGuard();
			if (len > d * 2.4) {
				// it comes off the sky
				setPos({ x: p.x + g.dx, y: p.y + g.dy });
				setMode('drag');
				pop();
			} else {
				setPullV(v);
				sfx.stretch(len / (d * 2.4));
			}
			return;
		}
		if (mode !== 'drag') return;
		const maxX = document.documentElement.scrollWidth - d / 2,
			maxY = document.documentElement.scrollHeight - d / 2;
		const c = { x: clamp(p.x + g.dx, d / 2, maxX), y: clamp(p.y + g.dy, d / 2, maxY) };
		setPos(c);
		checkEscape(c);
	};
	const endDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		drag.current = null;
		if (mode === 'pull') {
			// let go too early: it snaps back onto the sky
			sfx.stretchStop();
			setPullV({ x: 0, y: 0 });
			setMode('home');
			setLine('Almost. It is stuck harder than it looks.');
			return;
		}
		if (mode !== 'drag') return;
		const c = posRef.current;
		const p = pointerPage(e);
		checkEscape(c);
		const slot = PLACES.find((q) => slots[q.id] && inRect(p, slots[q.id]!));
		if (pocketRef.current && inRect(p, pageRect(pocketRef.current))) togglePocket();
		else if (nearHole(c) || nearHole(p)) rollIntoHole();
		else if (slot) place(slot.id);
		else if (inRect(c, canvasRect)) glideHome();
		else {
			setMode('free');
			const inRoom = inRect(c, sceneRect.current);
			const egg = !inRoom && stealsRef.current >= 3 && !found.includes('egg');
			setLine(inRoom ? 'You left it in the room. He will find it.' : egg ? 'It is getting warmer.' : 'In the dark the moon is the only light. Read by it.');
			setAnnounce(inRoom ? 'The moon is loose in the room.' : 'The moon is out on the page.');
			if (egg) eggTimer.current = window.setTimeout(() => {
				if (modeRef.current === 'free') startHatch({ ...c });
			}, 1200);
		}
	};

	const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		const stepPx = e.shiftKey ? 90 : 26;
		const dirs: Record<string, [number, number]> = { ArrowLeft: [-stepPx, 0], ArrowRight: [stepPx, 0], ArrowUp: [0, -stepPx], ArrowDown: [0, stepPx] };
		if (dirs[e.key] && mode !== 'gliding' && mode !== 'hatching' && mode !== 'mouse' && mode !== 'pocket') {
			e.preventDefault();
			wakeGuard();
			clearTimeout(eggTimer.current);
			const c0 = posRef.current;
			if (mode === 'home') pop();
			leaveShiva();
			setPlaced(null);
			const c = {
				x: clamp(c0.x + dirs[e.key][0], d / 2, document.documentElement.scrollWidth - d / 2),
				y: clamp(c0.y + dirs[e.key][1], d / 2, document.documentElement.scrollHeight - d / 2),
			};
			setPos(c);
			setMode('free');
			checkEscape(c);
			if (c.y < window.scrollY + 72 || c.y > window.scrollY + window.innerHeight - 72) {
				window.scrollTo({ top: c.y - window.innerHeight / 2, behavior: 'instant' });
			}
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			const c = posRef.current;
			const slot = PLACES.find((q) => slots[q.id] && inRect(c, slots[q.id]!));
			if (mode === 'free' && nearHole(c)) rollIntoHole();
			else if (slot && mode === 'free') place(slot.id);
			else glideHome();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			glideHome();
		}
	};

	// the canvas answers a touch with ripples, like water
	const onScenePointer = (e: React.PointerEvent<HTMLDivElement>, big: boolean) => {
		const p = pointerPage(e);
		if (!inRect(p, canvasRect)) return;
		const now = performance.now();
		if (!big && now - rippleAt.current < 280) return;
		rippleAt.current = now;
		ripple(p, big);
	};

	const toggleSound = () => {
		sfx.unlock();
		const v = !sound;
		setSoundState(v);
		sfx.setSound(v);
	};

	// ---- layout of the man ------------------------------------------------------------------------------
	const pose = POSE[man.pose];
	const manH = scene.h * MAN.height * (pose.h / MAN.ref);
	const manW = (manH * pose.w) / pose.h;

	// ---- render -----------------------------------------------------------------------------------------
	const plate = mode === 'home' ? 'lit' : mode === 'pull' ? 'nomoon' : 'dark';
	const pullLen = Math.hypot(pullV.x, pullV.y);
	const stretch = mode === 'pull' ? 1 + Math.min(0.35, pullLen / (d * 7)) : 1;
	const angle = (Math.atan2(pullV.y, pullV.x) * 180) / Math.PI;
	const showMoon = mode !== 'home' && mode !== 'pocket' && !(hatch && hatch.phase !== 'after');
	const canPutBack = away && mode !== 'gliding' && mode !== 'hatching';
	const hung = mode === 'placed' ? placed : null;
	const bobbing = !reducedMo && activeWorld === 'aquarium';
	const crowned = hung === 'shiva' && (shivaPhase !== 'rest' || reducedMo);
	const eyeOpen = hung === 'shiva' && (shivaPhase === 'eye' || reducedMo);
	const rays = !worn || !away ? 0 : hung === 'shiva' ? (eyeOpen ? 1 : 0.6) : 0.34;
	const trainOffstage = hung === 'train' && !inRect(centre, slots.train ?? { x: 0, y: 0, w: 0, h: 0 });

	const moon = mounted
		? createPortal(
				<div className="stm-layer">
					<div ref={nightRef} className={`stm-night${away ? ' is-on' : ''}${alarmOn ? ' is-alarm' : ''}`} aria-hidden="true" />
					{worn && slots.shiva && slots.shiva.w > 0 && <GodRays slot={slots.shiva} level={rays} pulse={rayPulse} reduced={reducedMo} />}
					<button
						ref={moonRef}
						type="button"
						className={`stm-moon${mode === 'drag' || mode === 'pull' ? ' is-dragging' : ''}${away ? ' is-gone' : ''}${settling ? ' is-settling' : ''}${bobbing ? ' is-bobbing' : ''}${hung === 'shiva' && !crowned ? ' is-to-shiva' : ''}${crowned ? ' is-crowned' : ''}${born ? ' is-born' : ''}${mode === 'mouse' ? ` is-mouse-${mousePhase}` : ''}`}
						data-place={hung ?? undefined}
						style={{
							left: centre.x - dNow / 2,
							top: centre.y - dNow / 2,
							width: dNow,
							height: dNow,
							opacity: showMoon && !trainOffstage && !(mode === 'mouse' && mousePhase !== 'out') ? (placed === 'saturn' ? 0.75 + 0.25 * Math.sin(orbit) : 1) : 0,
							pointerEvents: trainOffstage ? 'none' : undefined,
							...(bobbing ? ({ '--bob': `${(dNow * 0.16).toFixed(1)}px`, '--bob-t': '3.6s' } as React.CSSProperties) : null),
						}}
						disabled={mode === 'pocket' || mode === 'hatching'}
						aria-label="The moon, in a painting in a museum at night. A guard with a torch walks the room. Drag the moon out of the painting and out of the room, or press an arrow key. Enter or Escape puts it back."
						onPointerDown={startDrag}
						onPointerMove={moveDrag}
						onPointerUp={endDrag}
						onPointerCancel={endDrag}
						onPointerEnter={() => setHover(true)}
						onPointerLeave={() => setHover(false)}
						onKeyDown={onKey}
					>
						<span className="stm-moon__halo" aria-hidden="true" />
						<canvas
							ref={canvasRef}
							className="stm-moon__disc"
							aria-hidden="true"
							style={{ transform: `rotate(${angle}deg) scaleX(${stretch}) scaleY(${1 / Math.sqrt(stretch)}) rotate(${-angle}deg)` }}
						/>
						<span className="stm-moon__orange" aria-hidden="true" />
					</button>
					{hatch && (
						<div className="stm-hatch" aria-hidden="true">
							{hatch.phase === 'crack' && (
								<img className="stm-hatch__crack" src={`${BASE}/moon-crack.webp`} alt="" style={{ left: hatch.at.x - d * 0.55, top: hatch.at.y - d * 0.55, width: d * 1.1 }} />
							)}
							{hatch.phase !== 'crack' && (
								<img
									className={`stm-hatch__shell${hatch.phase === 'after' ? ' is-fading' : ''}`}
									src={`${BASE}/moon-shell.webp`}
									alt=""
									style={{ left: hatch.at.x - d * 0.6, top: hatch.at.y - d * 0.35, width: d * 1.2 }}
								/>
							)}
							{hatch.phase === 'open' && (
								<img className="stm-hatch__bird-sit" src={`${BASE}/bird-sit.webp`} alt="" style={{ left: hatch.at.x - d * 0.55, top: hatch.at.y - d * 1.25, width: d * 1.1 }} />
							)}
							{hatch.phase === 'fly' && (
								<img
									className="stm-hatch__bird"
									src={`${BASE}/bird-fly.webp`}
									alt=""
									style={{
										left: hatch.bird.x - d * (1.3 - hatch.k * 0.8),
										top: hatch.bird.y - d * (0.9 - hatch.k * 0.5),
										width: d * (2.6 - hatch.k * 1.6),
										opacity: hatch.k > 0.85 ? (1 - hatch.k) / 0.15 : 1,
										transform: hatch.bird.x > hatch.at.x ? 'none' : 'scaleX(-1)',
									}}
								/>
							)}
						</div>
					)}
					{canPutBack && (
						<div className="stm-tools">
							<button type="button" className="stm-lights" onClick={() => glideHome()}>Put it back and turn the lights on</button>
							{mode !== 'mouse' && (
								<button ref={pocketRef} type="button" className="stm-lights stm-pocket" aria-pressed={mode === 'pocket'} onClick={togglePocket}>
									{mode === 'pocket' ? 'Empty pocket' : 'Pocket'}
								</button>
							)}
						</div>
					)}
				</div>,
				document.body
			)
		: null;

	return (
		<div className="stm">
			<div
				ref={sceneRef}
				className={`stm-scene${away ? ' is-dark' : ''}`}
				style={{ aspectRatio: `${SCENE_RATIO}` }}
				onPointerMove={(e) => onScenePointer(e, false)}
				onPointerDown={(e) => onScenePointer(e, true)}
				onClick={(e) => {
					const g = guard.current;
					const r = sceneRect.current;
					const x = ((e.clientX + window.scrollX - r.x) / r.w - g.x) / TORCH.rx;
					const y = ((e.clientY + window.scrollY - r.y) / r.h - g.y) / TORCH.ry;
					if (x * x + y * y < 1) tapGuard();
				}}
			>
				<img className="stm-plate" src={`${BASE}/plate.webp`} alt="" draggable={false} />
				<img className={`stm-plate stm-plate--nomoon${plate === 'nomoon' ? ' is-on' : ''}`} src={`${BASE}/plate-nomoon.webp`} alt="" draggable={false} />
				<img className={`stm-plate stm-plate--dark${plate === 'dark' ? ' is-on' : ''}`} src={`${BASE}/plate-moonless.webp`} alt="" draggable={false} />
				{/* the painted moon's own light, so it stays the brightest thing in the dark room */}
				<span className={`stm-glow${plate === 'lit' ? '' : ' is-off'}`} style={{ left: `${MOON_HOME.x * 100}%`, top: `${MOON_HOME.y * 100}%` }} aria-hidden="true" />
				{/* the torch: the same wall, fully lit, seen through a moving ellipse */}
				<img className="stm-torch" src={`${BASE}/${plate === 'lit' ? 'plate' : 'plate-nomoon'}.webp`} alt="" draggable={false} aria-hidden="true" />
				<svg className="stm-chalk" viewBox="0 0 1000 563" preserveAspectRatio="none" aria-hidden="true">
					<path d="M146 178q13-15 16 2q-11 1-16-2m6-11-6-6m20 15 8-2m-26 9-6 4" />
					<path d="M226 248q-11 16 10 18q-19 13-26-1q-5-13 16-17z" />
					<path d="M812 203l4-8 4 8 8 3-8 3-4 9-4-9-8-3zm18 20 4 4m-4 0 4-4" />
					<path d="M902 281q9-8 17 2q-9 10-17 0l-8 6v-13zm15 2h1" />
				</svg>
				<span className="stm-spot" aria-hidden="true" />
				<span ref={holeRef} className={`stm-mousehole${mode === 'mouse' && mousePhase === 'inside' ? ' is-occupied' : ''}`} aria-hidden="true">
					<span className="stm-mousehole__eyes" />
				</span>
				{sleeping && <span className="stm-zzz" aria-hidden="true">Zzz</span>}
				<span className="sr-only">
					A museum at night. One gold frame holds a painting of a moonlit garden; a brass plaque under it says do not
					touch. A man in black stands to the left. A guard's torch sweeps the room now and then.
				</span>
				{ripples.map((r) => (
					<span key={r.id} className={`stm-ripple${r.big ? ' is-big' : ''}`} style={{ left: r.x, top: r.y }} aria-hidden="true" />
				))}
				{pops > 0 && <span key={`pop-${pops}`} className="stm-pop" style={{ left: `${MOON_HOME.x * 100}%`, top: `${MOON_HOME.y * 100}%` }} aria-hidden="true" />}
				{scene.w > 0 && (
					<div
						ref={manRef}
						className={`stm-man${man.pose === 'walk' ? ' is-walking' : ''}`}
						style={{ left: `${man.x * 100}%`, top: `${MAN.groundY * 100}%`, transitionDuration: `${man.dur}s`, width: manW }}
						aria-hidden="true"
					>
						<img className="stm-man__img" src={`${BASE}/${pose.file}.webp`} alt="" draggable={false} style={{ height: manH, transform: man.left ? 'scaleX(-1)' : 'none' }} />
						<img className="stm-man__refl" src={`${BASE}/${pose.file}.webp`} alt="" draggable={false} style={{ height: manH, transform: `scaleY(-1)${man.left ? ' scaleX(-1)' : ''}` }} />
					</div>
				)}
				<div ref={beamRef} className="stm-beam" aria-hidden="true" />
				{alarmOn && <span key={`alarm-${alarm}`} className="stm-alarm" aria-hidden="true" />}
				<div className="stm-preload" aria-hidden="true">
					{['walk', 'point', 'hold', 'moon-crack', 'moon-shell', 'bird-sit', 'bird-fly', 'plate-nomoon', 'plate-moonless'].map((f) => (
						<img key={f} src={`${BASE}/${f}.webp`} alt="" />
					))}
				</div>
			</div>

			<div className="stm-bar">
				<p className="stm-hint" aria-hidden="true">
					{line || START_LINE}
				</p>
				<div className="stm-bar__right">
					<button ref={guardRef} type="button" className="stm-guard" data-state="quiet" onClick={tapGuard}>
						Quiet. Go now
					</button>
					<span className="stm-score" aria-hidden="true">
						Stolen {steals} · Caught {caughtN}
					</span>
					<button type="button" className="stm-chip" onClick={toggleSound} aria-pressed={sound}>
						{sound ? 'Sound on' : 'Sound off'}
					</button>
					<button type="button" className="stm-return" onClick={() => glideHome()} disabled={!canPutBack}>
						Put it back
					</button>
				</div>
			</div>

			<div className="stm-wall">
				<p className="stm-wall__label">Elsewhere in the gallery</p>
				{[PLACES.slice(0, 3), PLACES.slice(3, 7), PLACES.slice(7, 10), PLACES.slice(10, 12), PLACES.slice(12)].map((row, ri) => (
					<div key={ri} className={`stm-wall__row stm-wall__row--${['a', 'b', 'c', 'd', 'finale'][ri]}`}>
						{row.map((p) => {
							const Art = p.id in ART ? ART[p.id as keyof typeof ART] : null;
							return (
								<figure key={p.id} className={`stm-painting stm-painting--${p.id}${hung === p.id ? ' is-lit' : ''}${p.id === 'colour' && wink ? ' is-winking' : ''}${p.id === 'shiva' && worn ? ' is-worn' : ''}`}>
									<div className="stm-painting__frame">
										<div
											ref={(el) => {
												slotRefs.current[p.id] = el;
											}}
											className="stm-painting__canvas"
											style={{ aspectRatio: p.id === 'shiva' ? shivaAssets.closed ?? shivaAssets.open ?? p.ratio : p.ratio }}
										>
											{p.id === 'shiva' ? (
												<>
													<div className="stm-shiva-placeholder" aria-hidden="true"><span /></div>
													{SHIVA_IMAGES.map((state) => (
														<img
															key={state}
															ref={(el) => { shivaRefs.current[state] = el; }}
															className={`stm-shiva-image stm-shiva-image--${state}${shivaAssets[state] && (state === 'closed' || eyeOpen) ? ' is-visible' : ''}`}
															src={`${SHIVA_BASE}/shiva-${state}.webp`}
															alt={state === 'closed' ? 'Shiva' : ''}
															draggable={false}
															onLoad={(e) => measureShiva(state, e.currentTarget)}
														/>
													))}
													<img className={`stm-shiva-patch stm-shiva-patch--crescent${worn ? ' is-visible' : ''}`} src={`${SHIVA_PATCHES}/shiva-crescent.webp`} alt="" draggable={false} />
													{SHIVA_LIDS.map((l, i) => (
														<img key={l} className={`stm-shiva-patch stm-shiva-patch--eyes${lid === i + 1 ? ' is-visible' : ''}`} src={`${SHIVA_PATCHES}/shiva-eyes-${l}.webp`} alt="" draggable={false} />
													))}
													<span className={`stm-shiva-eye${eyeOpen ? ' is-visible' : ''}`} style={{ left: `${SHIVA_EYE.x * 100}%`, top: `${SHIVA_EYE.y * 100}%` }} aria-hidden="true" />
												</>
											) : Art ? (
												<Art />
											) : (
												<img src={`${BASE}/${p.img}`} alt={p.title} draggable={false} />
											)}
											{p.id === 'sea' && mounted && <SeaWater src={SEA_SRC} active={hung === 'sea'} reduced={reducedMo} moon={SEA_MOON} onRide={rideSea} />}
											{p.id === 'roof' && <span className="stm-painting__windows" aria-hidden="true" />}
											{p.id === 'roof' && <RoofLife src={`${BASE}/${p.img}`} />}
											{p.id === 'colour' && (
												<span className="stm-signature" onPointerEnter={waitForWink} onPointerLeave={stopWink}>Anyrvaan</span>
											)}
										</div>
									</div>
									<figcaption>
										{found.includes(p.id) ? p.title : ' '}
										{ri >= 2 && hung === p.id && <span className="stm-painting__line">{p.line}</span>}
									</figcaption>
									<span className="sr-only">Hang the moon here: {WORLD_LABEL[p.id]}.</span>
								</figure>
							);
						})}
					</div>
				))}
				<p className="stm-found">
					<span className="sr-only">
						Found {found.length} of {FINDS.length}.{' '}
					</span>
					{FINDS.map((f) => (
						<span key={f} className={`stm-found__dot${found.includes(f) ? ' is-found' : ''}`} aria-hidden="true" />
					))}
					<span aria-hidden="true">{found.length === FINDS.length ? 'All found' : `${found.length} of ${FINDS.length} found`}</span>
				</p>
			</div>

			<p className="sr-only" role="status" aria-live="polite">
				{announce}
			</p>
			{moon}
		</div>
	);
}
