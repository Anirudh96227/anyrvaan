import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import * as sfx from './sound';
import PageFX from './PageFX';
import { AquariumArt, CityArt, DunesArt, SeaSwell, SnowArt } from './worlds';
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

type PlaceId = 'sea' | 'roof' | 'saturn' | 'snow' | 'dunes' | 'city' | 'aquarium';
type Find = PlaceId | 'egg';
type WorldId = 'sea' | 'snow' | 'dunes' | 'city' | 'aquarium'; // paintings that change the whole page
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
];
const FINDS: Find[] = ['sea', 'roof', 'saturn', 'snow', 'dunes', 'city', 'aquarium', 'egg'];
const SEA_SRC = `${BASE}/paint-sea.webp`;
const ART = { snow: SnowArt, dunes: DunesArt, city: CityArt, aquarium: AquariumArt } as const;
const WORLD_LABEL: Record<PlaceId, string> = {
	sea: 'the sea painting: waves rise and the moon rides them',
	roof: 'the rooftops painting',
	saturn: 'the Saturn painting',
	snow: 'the snow forest: snow falls and the pines glow',
	dunes: 'the dunes: sand drifts and a dune shimmers',
	city: 'the night city: the windows light up one by one',
	aquarium: 'the aquarium: the fish swim to the moon and bubbles rise',
};
const THEME = 'Some things are more beautiful when they don’t belong to us.';
const START_LINE = 'A guard walks this room with a torch. Take the moon while he is away, and keep it out of his light.';
const ESCAPE_LINES = [
	'Out of the room. And the whole place has gone dark.',
	'Again. He walks faster now.',
	'Three times. It feels warm in your hand. Let it go somewhere.',
	'He has stopped pretending not to notice.',
];

type Mode = 'home' | 'pull' | 'drag' | 'free' | 'placed' | 'gliding' | 'hatching';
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
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const slotRefs = useRef<Record<PlaceId, HTMLDivElement | null>>({ sea: null, roof: null, saturn: null, snow: null, dunes: null, city: null, aquarium: null });
	const manRef = useRef<HTMLDivElement>(null);
	const beamRef = useRef<HTMLDivElement>(null);
	const nightRef = useRef<HTMLDivElement>(null);
	const guardRef = useRef<HTMLSpanElement>(null);
	const [mounted, setMounted] = useState(false);
	const [scene, setScene] = useState<Rect>({ x: 0, y: 0, w: 0, h: 0 });
	const [slots, setSlots] = useState<Partial<Record<PlaceId, Rect>>>({});
	const [mode, setMode] = useState<Mode>('home');
	const [pos, setPos] = useState<Pt>({ x: 0, y: 0 }); // moon centre (page px) for drag / free / gliding
	const [pullV, setPullV] = useState<Pt>({ x: 0, y: 0 }); // how far it has been pulled while still stuck
	const [placed, setPlaced] = useState<PlaceId | null>(null);
	const [settling, setSettling] = useState(false);
	const [orbit, setOrbit] = useState(0);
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
		const c = { x: r.x + r.w * p.spot.x, y: r.y + r.h * p.spot.y };
		if (id === 'saturn') {
			// an ellipse around the planet; smaller and dimmer on the far side
			c.x += Math.cos(orbit) * r.w * 0.36;
			c.y += Math.sin(orbit) * r.h * 0.13;
		}
		return { c, d: r.w * p.size };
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
	const away = mode !== 'home' && mode !== 'pull'; // the garden has lost its moon, and the lights are out
	const posRef = useRef(centre);
	posRef.current = centre;
	// the painting the moon hangs in, if that painting changes the whole page
	const activeWorld: WorldId | null = mode === 'placed' && placed && (WORLDS as string[]).includes(placed) ? (placed as WorldId) : null;
	const worldReach = activeWorld && slots[activeWorld] ? slots[activeWorld]!.w * 0.95 : 0; // the painting glows as a whole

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
		measure();
		const ro = new ResizeObserver(measure);
		if (sceneRef.current) ro.observe(sceneRef.current);
		ro.observe(document.body);
		window.addEventListener('resize', measure);
		window.addEventListener('load', measure);
		// sound can only start after a gesture
		const wake = () => sfx.unlock();
		window.addEventListener('pointerdown', wake);
		window.addEventListener('keydown', wake);
		// a hidden tab pauses every animation of the paintings and the page weather, and quiets the painting's sound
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
	}, [measure]);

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
			g.t += dt;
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
			const vis = clamp((1.2 - g.x) / 0.14, 0, 1);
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
				const inRoom = clamp((1.1 - g.x) / 0.12, 0, 1) * clamp((g.x + 0.1) / 0.12, 0, 1);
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
			if (leg.walk && now >= g.nextStep) {
				const near = 1 - clamp(Math.abs(g.x - moonFx) / 1.5, 0, 1);
				sfx.step(0.25 + near * near * (vulnerable ? 1 : 0.55), clamp((g.x - 0.5) * 1.3, -1, 1));
				g.nextStep = now + 520 / (1 + lvl * 0.18);
			}
			// what he is doing, in words
			const state: GuardState = g.x > 1.12 ? (leg.walk ? 'near' : 'quiet') : 'here';
			if (state !== g.state) {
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
		let raf = 0;
		const lit = Array.from(document.querySelectorAll<HTMLElement>('[data-moonlit]'));
		const paint = () => {
			raf = 0;
			const m = posRef.current;
			const vx = m.x - window.scrollX,
				vy = m.y - window.scrollY;
			root.style.setProperty('--moon-vx', `${vx.toFixed(1)}px`);
			root.style.setProperty('--moon-vy', `${vy.toFixed(1)}px`);
			root.style.setProperty('--moon-r', `${Math.max(190, dNow * 6, worldReach).toFixed(0)}px`);
			root.style.setProperty('--moon-glow', away && mode !== 'hatching' ? '0.16' : '0');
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
	}, [mode, pos, orbit, away, dNow, worldReach, scene.x, scene.y, scene.w, scene.h]); // eslint-disable-line react-hooks/exhaustive-deps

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

	// ---- moving the moon ----------------------------------------------------------------------------
	const glideHome = (opts?: { line?: string; fast?: boolean }) => {
		if (mode === 'home' || mode === 'gliding' || mode === 'hatching') return;
		if (mode === 'pull') {
			setPullV({ x: 0, y: 0 });
			setMode('home');
			if (opts?.line) setLine(opts.line);
			return;
		}
		const from = { ...posRef.current };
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
		setPlaced(id);
		setMode('placed');
		setSettling(true);
		window.setTimeout(() => setSettling(false), 420);
		addFind(id);
		sfx.chime(id);
		const p = PLACES.find((q) => q.id === id)!;
		setLine(p.line);
		setAnnounce(`The moon is in the ${p.title} painting. ${p.line}`);
	};

	// the egg: after the third steal, a moon let go of outside the room cracks and something flies home
	const startHatch = (at: Pt) => {
		if (reduced.current) {
			addFind('egg');
			setLine(THEME);
			setMode('home');
			return;
		}
		setMode('hatching');
		setLine('Wait.');
		sfx.crack();
		setHatch({ phase: 'crack', at, bird: at, k: 0 });
		window.setTimeout(() => {
			setHatch((h) => h && { ...h, phase: 'open' });
			sfx.chirp();
		}, 1300);
		window.setTimeout(() => {
			setHatch((h) => h && { ...h, phase: 'fly' });
			setLine(THEME);
			const to = home;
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
					setAnnounce('The moon hatched. A small bird flew back into the painting and became the moon again.');
					setHatch((h) => h && { ...h, phase: 'after' });
					window.setTimeout(() => setHatch(null), 1800);
				}
			};
			requestAnimationFrame(step);
		}, 2500);
	};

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

	const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		if (mode === 'gliding' || mode === 'hatching') return;
		e.preventDefault();
		sfx.unlock();
		const p = pointerPage(e);
		lastPointer.current = p;
		const c = posRef.current;
		drag.current = { id: e.pointerId, dx: c.x - p.x, dy: c.y - p.y, from: mode };
		e.currentTarget.setPointerCapture(e.pointerId);
		if (mode === 'home') {
			setPullV({ x: 0, y: 0 });
			setMode('pull');
			setLine('It is stuck to the sky. Pull harder.');
		} else {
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
		const p = lastPointer.current;
		const slot = PLACES.find((q) => slots[q.id] && inRect(p, slots[q.id]!));
		if (slot) place(slot.id);
		else if (inRect(c, canvasRect)) glideHome();
		else {
			setMode('free');
			const inRoom = inRect(c, sceneRect.current);
			const egg = !inRoom && stealsRef.current >= 3 && !found.includes('egg');
			setLine(inRoom ? 'You left it in the room. He will find it.' : egg ? 'It is getting warmer.' : 'In the dark the moon is the only light. Read by it.');
			setAnnounce(inRoom ? 'The moon is loose in the room.' : 'The moon is out on the page.');
			if (egg) window.setTimeout(() => startHatch({ ...c }), 1200);
		}
	};

	const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		const stepPx = e.shiftKey ? 90 : 26;
		const dirs: Record<string, [number, number]> = { ArrowLeft: [-stepPx, 0], ArrowRight: [stepPx, 0], ArrowUp: [0, -stepPx], ArrowDown: [0, stepPx] };
		if (dirs[e.key] && mode !== 'gliding' && mode !== 'hatching') {
			e.preventDefault();
			const c0 = posRef.current;
			if (mode === 'home') pop();
			setPlaced(null);
			const c = { x: c0.x + dirs[e.key][0], y: c0.y + dirs[e.key][1] };
			setPos(c);
			setMode('free');
			checkEscape(c);
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			const c = posRef.current;
			const slot = PLACES.find((q) => slots[q.id] && inRect(c, slots[q.id]!));
			if (slot && mode === 'free') place(slot.id);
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
	const showMoon = mode !== 'home' && !(hatch && hatch.phase !== 'after');
	const canPutBack = away && mode !== 'gliding' && mode !== 'hatching';
	// the moon rides the swell in the sea and floats in the tank; reduced motion keeps it still (also in CSS)
	const bobbing = !reducedMo && (activeWorld === 'sea' || activeWorld === 'aquarium');

	const moon = mounted
		? createPortal(
				<div className="stm-layer">
					<div ref={nightRef} className={`stm-night${away ? ' is-on' : ''}${alarmOn ? ' is-alarm' : ''}`} data-world={activeWorld ?? undefined} aria-hidden="true" />
					<PageFX active={activeWorld} />
					<button
						type="button"
						className={`stm-moon${mode === 'drag' || mode === 'pull' ? ' is-dragging' : ''}${away ? ' is-gone' : ''}${settling ? ' is-settling' : ''}${bobbing ? ' is-bobbing' : ''}`}
						data-world={activeWorld ?? undefined}
						style={{
							left: centre.x - dNow / 2,
							top: centre.y - dNow / 2,
							width: dNow,
							height: dNow,
							opacity: showMoon ? (placed === 'saturn' ? 0.75 + 0.25 * Math.sin(orbit) : 1) : 0,
							...(bobbing ? ({ '--bob': `${(dNow * (activeWorld === 'sea' ? 0.34 : 0.16)).toFixed(1)}px`, '--bob-t': activeWorld === 'sea' ? '2.7s' : '3.6s' } as React.CSSProperties) : null),
						}}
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
						<button type="button" className="stm-lights" onClick={() => glideHome()}>
							Put it back and turn the lights on
						</button>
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
			>
				<img className="stm-plate" src={`${BASE}/plate.webp`} alt="" draggable={false} />
				<img className={`stm-plate stm-plate--nomoon${plate === 'nomoon' ? ' is-on' : ''}`} src={`${BASE}/plate-nomoon.webp`} alt="" draggable={false} />
				<img className={`stm-plate stm-plate--dark${plate === 'dark' ? ' is-on' : ''}`} src={`${BASE}/plate-moonless.webp`} alt="" draggable={false} />
				{/* the painted moon's own light, so it stays the brightest thing in the dark room */}
				<span className={`stm-glow${plate === 'lit' ? '' : ' is-off'}`} style={{ left: `${MOON_HOME.x * 100}%`, top: `${MOON_HOME.y * 100}%` }} aria-hidden="true" />
				{/* the torch: the same wall, fully lit, seen through a moving ellipse */}
				<img className="stm-torch" src={`${BASE}/${plate === 'lit' ? 'plate' : 'plate-nomoon'}.webp`} alt="" draggable={false} aria-hidden="true" />
				<span className="stm-spot" aria-hidden="true" />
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
					<span ref={guardRef} className="stm-guard" data-state="quiet" aria-hidden="true">
						Quiet. Go now
					</span>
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
				{[PLACES.slice(0, 3), PLACES.slice(3)].map((row, ri) => (
					<div key={ri} className={`stm-wall__row${ri ? ' stm-wall__row--b' : ''}`}>
						{row.map((p) => {
							const Art = p.id in ART ? ART[p.id as keyof typeof ART] : null;
							return (
								<figure key={p.id} className={`stm-painting stm-painting--${p.id}${placed === p.id && mode === 'placed' ? ' is-lit' : ''}`}>
									<div className="stm-painting__frame">
										<div
											ref={(el) => {
												slotRefs.current[p.id] = el;
											}}
											className="stm-painting__canvas"
											style={{ aspectRatio: `${p.ratio}` }}
										>
											{Art ? (
												<Art />
											) : (
												<img src={`${BASE}/${p.img}`} alt={p.title} draggable={false} />
											)}
											{p.id === 'sea' && <SeaSwell src={SEA_SRC} />}
											{p.id === 'sea' && <span className="stm-painting__shimmer" aria-hidden="true" />}
											{p.id === 'roof' && <span className="stm-painting__windows" aria-hidden="true" />}
										</div>
									</div>
									<figcaption>{found.includes(p.id) ? p.title : ' '}</figcaption>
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
					<span aria-hidden="true">{found.length === FINDS.length ? 'All eight. He is impressed.' : `${found.length} of ${FINDS.length} found`}</span>
				</p>
			</div>

			<p className="sr-only" role="status" aria-live="polite">
				{announce}
			</p>
			{moon}
		</div>
	);
}
