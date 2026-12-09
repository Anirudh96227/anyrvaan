import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './steal-the-moon.css';

// Steal the Moon v2. A museum wall from Moon Heist: one gold frame, a moonlit garden, a plaque that says
// DO NOT TOUCH. The moon is stuck to the painted sky: pull it hard enough and it pops free, the painting goes
// dark, and the man who came to steal it himself is not pleased. Three more paintings hang below. Put the
// moon in one of them and something different happens. Steal it three times and it hatches.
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

type PlaceId = 'sea' | 'roof' | 'saturn';
type Find = PlaceId | 'egg';
const PLACES: {
	id: PlaceId;
	title: string;
	img: string;
	ratio: number;
	spot: { x: number; y: number };
	size: number; // moon diameter, fraction of the painting width
	line: string;
}[] = [
	{ id: 'sea', title: 'Night sea', img: 'paint-sea.webp', ratio: 900 / 507, spot: { x: 0.76, y: 0.2 }, size: 0.11, line: 'The sea calms down under it.' },
	{ id: 'roof', title: 'Rooftops', img: 'paint-roof.webp', ratio: 900 / 874, spot: { x: 0.62, y: 0.22 }, size: 0.14, line: 'Somebody on those roofs has been waiting for this.' },
	{ id: 'saturn', title: 'Saturn', img: 'paint-saturn.webp', ratio: 532 / 428, spot: { x: 0.5, y: 0.5 }, size: 0.09, line: 'It found itself a new orbit.' },
];
const FINDS: Find[] = ['sea', 'roof', 'saturn', 'egg'];
const THEME = 'Some things are more beautiful when they don’t belong to us.';

type Mode = 'home' | 'pull' | 'drag' | 'free' | 'placed' | 'gliding' | 'hatching';
type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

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
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const inRect = (p: Pt, r: Rect) => p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
function pageRect(el: Element): Rect {
	const r = el.getBoundingClientRect();
	return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
}

export default function StealTheMoon() {
	const sceneRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const slotRefs = useRef<Record<PlaceId, HTMLDivElement | null>>({ sea: null, roof: null, saturn: null });
	const manRef = useRef<HTMLDivElement>(null);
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
	const [found, setFound] = useState<Find[]>([]);
	const [pops, setPops] = useState(0);
	const [ripples, setRipples] = useState<{ id: number; x: number; y: number; big: boolean }[]>([]);
	const [hatch, setHatch] = useState<{ phase: 'crack' | 'open' | 'fly' | 'after'; at: Pt; bird: Pt; k: number } | null>(null);
	const [man, setMan] = useState<{ x: number; dur: number; pose: Pose; left: boolean }>({ x: MAN.homeX, dur: 0, pose: 'look', left: false });
	const [line, setLine] = useState('');
	const [announce, setAnnounce] = useState('');
	const reduced = useRef(false);
	const drag = useRef<{ id: number; dx: number; dy: number; from: Mode } | null>(null);
	const lastPointer = useRef<Pt>({ x: 0, y: 0 });
	const rippleAt = useRef(0);
	const rippleId = useRef(0);
	const manX = useRef(MAN.homeX);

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
	const away = mode !== 'home' && mode !== 'pull'; // the garden has lost its moon
	const posRef = useRef(centre);
	posRef.current = centre;

	// ---- measure the scene and the paintings (page coordinates) -------------------------------------
	const measure = useCallback(() => {
		if (sceneRef.current) setScene(pageRect(sceneRef.current));
		const s: Partial<Record<PlaceId, Rect>> = {};
		for (const p of PLACES) {
			const el = slotRefs.current[p.id];
			if (el) s[p.id] = pageRect(el);
		}
		setSlots(s);
	}, []);
	useLayoutEffect(() => {
		setMounted(true);
		reduced.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
		measure();
		const ro = new ResizeObserver(measure);
		if (sceneRef.current) ro.observe(sceneRef.current);
		ro.observe(document.body);
		window.addEventListener('resize', measure);
		window.addEventListener('load', measure);
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', measure);
			window.removeEventListener('load', measure);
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
	}, [mode, pos, orbit, away, scene.x, scene.y, scene.w, scene.h]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		document.documentElement.classList.toggle('moon-stolen', away);
		return () => document.documentElement.classList.remove('moon-stolen');
	}, [away]);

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
	const glideHome = useCallback(() => {
		if (mode === 'home' || mode === 'pull' || mode === 'gliding' || mode === 'hatching') return;
		const from = { ...posRef.current };
		setPlaced(null);
		const arrive = () => {
			setMode('home');
			setLine('Back where it belongs. For now.');
			setAnnounce('The moon is back in the painting.');
		};
		if (reduced.current) {
			arrive();
			return;
		}
		setPos(from);
		setMode('gliding');
		const to = home;
		const dist = Math.hypot(to.x - from.x, to.y - from.y);
		const dur = clamp(dist * 0.9, 500, 1500);
		const t0 = performance.now();
		const step = (t: number) => {
			const k = easeInOut(clamp((t - t0) / dur, 0, 1));
			const lift = Math.sin(k * Math.PI) * Math.min(140, dist * 0.2);
			setPos({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - lift });
			if (k < 1) requestAnimationFrame(step);
			else arrive();
		};
		requestAnimationFrame(step);
	}, [mode, home.x, home.y]); // eslint-disable-line react-hooks/exhaustive-deps

	const place = useCallback(
		(id: PlaceId) => {
			setPlaced(id);
			setMode('placed');
			setSettling(true);
			window.setTimeout(() => setSettling(false), 420);
			addFind(id);
			const p = PLACES.find((q) => q.id === id)!;
			setLine(p.line);
			setAnnounce(`The moon is in the ${p.title} painting. ${p.line}`);
		},
		[addFind]
	);

	// the egg: on the third steal, a dropped moon cracks and something flies home
	const startHatch = useCallback(
		(at: Pt) => {
			if (reduced.current) {
				addFind('egg');
				setLine(THEME);
				setMode('home');
				return;
			}
			setMode('hatching');
			setLine('Wait.');
			setHatch({ phase: 'crack', at, bird: at, k: 0 });
			window.setTimeout(() => setHatch((h) => h && { ...h, phase: 'open' }), 1300);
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
						addFind('egg');
						setAnnounce('The moon hatched. A small bird flew back into the painting and became the moon again.');
						setHatch((h) => h && { ...h, phase: 'after' });
						window.setTimeout(() => setHatch(null), 1800);
					}
				};
				requestAnimationFrame(step);
			}, 2500);
		},
		[addFind, home.x, home.y] // eslint-disable-line react-hooks/exhaustive-deps
	);

	const pop = useCallback(() => {
		setSteals((n) => n + 1);
		setPops((n) => n + 1);
		ripple(home, true);
		setLine('Now you have done it.');
		setAnnounce('The moon came off the sky. The painting has gone dark.');
	}, [ripple, home.x, home.y]); // eslint-disable-line react-hooks/exhaustive-deps

	const pointerPage = (e: React.PointerEvent) => ({ x: e.clientX + window.scrollX, y: e.clientY + window.scrollY });

	const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		if (mode === 'gliding' || mode === 'hatching') return;
		e.preventDefault();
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
			setLine('Put it anywhere.');
		}
	};
	const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		const p = pointerPage(e);
		lastPointer.current = p;
		if (mode === 'pull') {
			const v = { x: p.x + g.dx - home.x, y: p.y + g.dy - home.y };
			if (Math.hypot(v.x, v.y) > d * 2.4) {
				// it comes off the sky
				setPos({ x: p.x + g.dx, y: p.y + g.dy });
				setMode('drag');
				setLine('Put it anywhere.');
				pop();
			} else setPullV(v);
			return;
		}
		const maxX = document.documentElement.scrollWidth - d / 2,
			maxY = document.documentElement.scrollHeight - d / 2;
		setPos({ x: clamp(p.x + g.dx, d / 2, maxX), y: clamp(p.y + g.dy, d / 2, maxY) });
	};
	const endDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		drag.current = null;
		if (mode === 'pull') {
			// let go too early: it snaps back onto the sky
			setPullV({ x: 0, y: 0 });
			setMode('home');
			setLine('Almost. It is stuck harder than it looks.');
			return;
		}
		const c = posRef.current;
		const p = lastPointer.current;
		const slot = PLACES.find((q) => slots[q.id] && inRect(p, slots[q.id]!));
		if (slot) place(slot.id);
		else if (inRect(c, canvasRect)) glideHome();
		else {
			setMode('free');
			setLine(steals >= 3 && !found.includes('egg') ? 'It feels warm.' : 'The garden is dark, and he has noticed.');
			setAnnounce('The moon is out of the painting.');
			if (steals >= 3 && !found.includes('egg')) window.setTimeout(() => startHatch({ ...c }), 1200);
		}
	};

	const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		const stepPx = e.shiftKey ? 90 : 26;
		const dirs: Record<string, [number, number]> = { ArrowLeft: [-stepPx, 0], ArrowRight: [stepPx, 0], ArrowUp: [0, -stepPx], ArrowDown: [0, stepPx] };
		if (dirs[e.key] && mode !== 'gliding' && mode !== 'hatching') {
			e.preventDefault();
			const c = posRef.current;
			if (mode === 'home') pop();
			setPlaced(null);
			setPos({ x: c.x + dirs[e.key][0], y: c.y + dirs[e.key][1] });
			setMode('free');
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

	const moon = mounted
		? createPortal(
				<div className="stm-layer">
					<button
						type="button"
						className={`stm-moon${mode === 'drag' || mode === 'pull' ? ' is-dragging' : ''}${away ? ' is-gone' : ''}${settling ? ' is-settling' : ''}`}
						style={{
							left: centre.x - dNow / 2,
							top: centre.y - dNow / 2,
							width: dNow,
							height: dNow,
							opacity: showMoon ? (placed === 'saturn' ? 0.75 + 0.25 * Math.sin(orbit) : 1) : 0,
						}}
						aria-label="The moon, in a painting above a plaque that says do not touch. Drag it out of the painting, or press an arrow key. Enter or Escape puts it back."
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
				<span className="sr-only">
					A museum wall. One gold frame holds a painting of a moonlit garden; a brass plaque under it says do not touch. A man in black stands to the left.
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
				<div className="stm-preload" aria-hidden="true">
					{['walk', 'point', 'hold', 'moon-crack', 'moon-shell', 'bird-sit', 'bird-fly', 'plate-nomoon', 'plate-moonless'].map((f) => (
						<img key={f} src={`${BASE}/${f}.webp`} alt="" />
					))}
				</div>
			</div>

			<div className="stm-bar">
				<p className="stm-hint" aria-hidden="true">
					{line || 'There is a sign under the painting.'}
				</p>
				<button type="button" className="stm-return" onClick={glideHome} disabled={!away || mode === 'gliding' || mode === 'hatching'}>
					Put it back
				</button>
			</div>

			<div className="stm-wall">
				<p className="stm-wall__label">Elsewhere in the gallery</p>
				<div className="stm-wall__row">
					{PLACES.map((p) => (
						<figure key={p.id} className={`stm-painting stm-painting--${p.id}${placed === p.id ? ' is-lit' : ''}`}>
							<div className="stm-painting__frame">
								<div ref={(el) => {
										slotRefs.current[p.id] = el;
									}} className="stm-painting__canvas" style={{ aspectRatio: `${p.ratio}` }}>
									<img src={`${BASE}/${p.img}`} alt={p.title} draggable={false} />
									{p.id === 'sea' && <span className="stm-painting__shimmer" aria-hidden="true" />}
									{p.id === 'roof' && <span className="stm-painting__windows" aria-hidden="true" />}
								</div>
							</div>
							<figcaption>{found.includes(p.id) ? p.title : ' '}</figcaption>
						</figure>
					))}
				</div>
				<p className="stm-found">
					<span className="sr-only">Found {found.length} of 4. </span>
					{FINDS.map((f) => (
						<span key={f} className={`stm-found__dot${found.includes(f) ? ' is-found' : ''}`} aria-hidden="true" />
					))}
					<span aria-hidden="true">{found.length === 4 ? 'All four. He is impressed.' : `${found.length} of 4 found`}</span>
				</p>
			</div>

			<p className="sr-only" role="status" aria-live="polite">
				{announce}
			</p>
			{moon}
		</div>
	);
}
