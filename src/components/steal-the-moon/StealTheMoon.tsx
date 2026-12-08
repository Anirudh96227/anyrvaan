import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import POSES from './poses.json';
import './steal-the-moon.css';

// Steal the Moon. One moon for the whole page: it rests over the sky of a still
// from Moon Heist, and it can be dragged out of the picture onto the page. The
// garden goes dark without it, the page picks up its light, and the man in the
// garden reacts. Drop it back inside the picture (or press the button) and it
// glides home.
//
// The moon lives in a layer on <body>, in page coordinates, so nothing is ever
// handed between the picture and the page: there is only ever one moon.

const BASE = '/lab/steal-the-moon';
type PoseName = keyof typeof POSES;

// Where things sit inside the picture, as fractions of the frame.
const MOON_HOME = { x: 0.735, y: 0.19 };
const MOON_D = 0.082; // diameter, fraction of frame width
const MAN = { hipX: 0.36, groundY: 0.93, height: 0.5 }; // standing height = half the frame
const STAND_REF = 600; // poses were scaled to a 600 px standing height

type Mode = 'home' | 'drag' | 'free' | 'gliding';

// ---- the moon itself: NASA's lunar map wrapped onto a lit sphere -------------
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
				for (let i = 0; i < w * h; i++)
					px[i] = (0.3 * raw[i * 4] + 0.59 * raw[i * 4 + 1] + 0.11 * raw[i * 4 + 2]) / 255;
				resolve({ w, h, px });
			};
			img.onerror = reject;
			img.src = `${BASE}/moon-lroc-1k.jpg`;
		});
	}
	return mapPromise;
}

const LIGHT = (() => {
	const v = [-0.32, -0.22, 0.92]; // a gibbous moon lit from the upper left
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
			const lit = mu0 > 0 ? (2 * mu0) / (mu0 + nz) : 0; // Lommel-Seeliger: the flat, bright full-moon look
			const term = Math.min(1, Math.max(0, (mu0 + 0.08) / 0.3)); // soft terminator
			const a = 0.35 + 0.95 * albedo;
			const key = lit * term;
			const fill = 0.05 + 0.06 * (1 - nz); // a little earthshine on the dark side
			let r = a * (key * 1.0 + fill * 0.6);
			let g = a * (key * 0.98 + fill * 0.65);
			let b = a * (key * 0.94 + fill * 1.1);
			const rim = Math.pow(1 - nz, 3) * 0.25;
			r += rim * 0.5;
			g += rim * 0.6;
			b += rim * 1.0;
			const edge = Math.min(1, (1 - Math.sqrt(rr)) * N * 0.8); // anti-aliased limb
			const o = (py * N + px) * 4;
			out[o] = Math.min(255, r * 235);
			out[o + 1] = Math.min(255, g * 235);
			out[o + 2] = Math.min(255, b * 240);
			out[o + 3] = edge * 255;
		}
	}
	ctx.putImageData(img, 0, 0);
}

// ---- helpers -------------------------------------------------------------------
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function pageRect(el: Element) {
	const r = el.getBoundingClientRect();
	return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
}

export default function StealTheMoon() {
	const frameRef = useRef<HTMLDivElement>(null);
	const moonRef = useRef<HTMLButtonElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [mounted, setMounted] = useState(false);
	const [frame, setFrame] = useState({ x: 0, y: 0, w: 0, h: 0 });
	const [mode, setMode] = useState<Mode>('home');
	const [pos, setPos] = useState({ x: 0, y: 0 }); // moon centre, page px (used when not home)
	const [hover, setHover] = useState(false);
	const [pose, setPose] = useState<PoseName>('watch');
	const [prevPose, setPrevPose] = useState<PoseName | null>(null);
	const [steals, setSteals] = useState(0);
	const [announce, setAnnounce] = useState('');
	const reduced = useRef(false);
	const drag = useRef<{ id: number; dx: number; dy: number; lastX: number; vx: number } | null>(null);
	const wobble = useRef(0);
	const posRef = useRef(pos);
	posRef.current = pos;

	const d = Math.max(36, frame.w * MOON_D);
	const home = { x: frame.x + frame.w * MOON_HOME.x, y: frame.y + frame.h * MOON_HOME.y };
	const centre = mode === 'home' ? home : pos;
	const inside =
		centre.x > frame.x && centre.x < frame.x + frame.w && centre.y > frame.y && centre.y < frame.y + frame.h;
	const gone = mode !== 'home' && mode !== 'gliding' && !inside; // the garden has lost its moon

	// ---- measure the frame (page coordinates) -------------------------------------
	const measure = useCallback(() => {
		if (frameRef.current) setFrame(pageRect(frameRef.current));
	}, []);
	useLayoutEffect(() => {
		setMounted(true);
		reduced.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
		measure();
		const ro = new ResizeObserver(measure);
		if (frameRef.current) ro.observe(frameRef.current);
		ro.observe(document.body);
		window.addEventListener('resize', measure);
		window.addEventListener('load', measure);
		return () => {
			ro.disconnect();
			window.removeEventListener('resize', measure);
			window.removeEventListener('load', measure);
		};
	}, [measure]);

	// ---- paint the moon, and turn it slowly while it's on screen --------------------
	useEffect(() => {
		let raf = 0,
			alive = true,
			yaw = 0.6,
			last = 0,
			visible = true;
		const N = Math.round(clamp(d * Math.min(2, window.devicePixelRatio || 1), 48, 260));
		const cv = canvasRef.current;
		if (!cv) return;
		cv.width = cv.height = N;
		const io = new IntersectionObserver((e) => (visible = e[0]?.isIntersecting ?? true));
		io.observe(cv);
		loadMap().then((map) => {
			if (!alive) return;
			paintSphere(cv, map, yaw, 0.12);
			if (reduced.current) return;
			const tick = (t: number) => {
				raf = requestAnimationFrame(tick);
				if (!visible || document.hidden || t - last < 50) return; // ~20 fps is plenty for a slow turn
				const dt = last ? (t - last) / 1000 : 0;
				last = t;
				wobble.current *= 0.9;
				yaw += dt * 0.05 + wobble.current * 0.02;
				paintSphere(cv, map, yaw, 0.12 + wobble.current * 0.05);
			};
			raf = requestAnimationFrame(tick);
		});
		return () => {
			alive = false;
			cancelAnimationFrame(raf);
			io.disconnect();
		};
	}, [d]);

	// ---- the man's acting --------------------------------------------------------------
	const changePose = useCallback((p: PoseName) => {
		setPose((cur) => {
			if (cur !== p) setPrevPose(cur);
			return p;
		});
	}, []);
	useEffect(() => {
		let t1 = 0,
			t2 = 0;
		if (mode === 'gliding') changePose('look-up');
		else if (mode === 'drag' && inside) changePose('rise-reach');
		else if (gone) {
			// each steal gets a different first reaction, then he holds out his hand for it
			const first: PoseName = steals <= 1 ? 'stop' : steals === 2 ? 'pat' : 'half-turn';
			changePose(first);
			t1 = window.setTimeout(() => changePose('deadpan'), steals >= 3 ? 2200 : 1300);
		} else if (mode === 'home') changePose(hover ? 'look-up' : 'watch');
		return () => {
			clearTimeout(t1);
			clearTimeout(t2);
		};
	}, [mode, inside, gone, hover, steals, changePose]);

	// ---- moonlight on the page ---------------------------------------------------------
	useEffect(() => {
		const root = document.documentElement;
		let raf = 0;
		const lit = Array.from(document.querySelectorAll<HTMLElement>('[data-moonlit]'));
		const paint = () => {
			raf = 0;
			const c = posRef.current;
			const m = mode === 'home' ? home : c;
			const vx = m.x - window.scrollX,
				vy = m.y - window.scrollY;
			root.style.setProperty('--moon-vx', `${vx.toFixed(1)}px`);
			root.style.setProperty('--moon-vy', `${vy.toFixed(1)}px`);
			root.style.setProperty('--moon-glow', gone ? '0.2' : '0.07');
			for (const el of lit) {
				const r = el.getBoundingClientRect();
				const lx = vx - r.left,
					ly = vy - r.top;
				const cx = clamp(lx, 0, r.width),
					cy = clamp(ly, 0, r.height);
				const dist = Math.hypot(lx - cx, ly - cy); // distance to the element's box
				const reach = Number(el.dataset.moonlit) || 260;
				const amt = gone || el.dataset.moonlitHome === 'yes' ? clamp(1 - dist / reach, 0, 1) : 0;
				el.style.setProperty('--lx', `${lx.toFixed(0)}px`);
				el.style.setProperty('--ly', `${ly.toFixed(0)}px`);
				el.style.setProperty('--lit', amt.toFixed(3));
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
	}, [mode, pos, gone, frame.x, frame.y, frame.w, frame.h]); // eslint-disable-line react-hooks/exhaustive-deps

	useEffect(() => {
		document.documentElement.classList.toggle('moon-stolen', gone);
		return () => document.documentElement.classList.remove('moon-stolen');
	}, [gone]);

	// ---- moving the moon ---------------------------------------------------------------
	const glideHome = useCallback(() => {
		const from = mode === 'home' ? null : { ...posRef.current };
		if (!from) return;
		if (reduced.current) {
			setMode('home');
			changePose('smile-camera');
			setAnnounce('The moon is back in the sky.');
			window.setTimeout(() => changePose('watch'), 2400);
			return;
		}
		setMode('gliding');
		const to = { x: frame.x + frame.w * MOON_HOME.x, y: frame.y + frame.h * MOON_HOME.y };
		const dist = Math.hypot(to.x - from.x, to.y - from.y);
		const dur = clamp(dist * 0.9, 500, 1400);
		const t0 = performance.now();
		const step = (t: number) => {
			const k = easeInOut(clamp((t - t0) / dur, 0, 1));
			// a shallow arc, like something thrown gently back up into the sky
			const lift = Math.sin(k * Math.PI) * Math.min(120, dist * 0.18);
			setPos({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k - lift });
			if (k < 1) requestAnimationFrame(step);
			else {
				setMode('home');
				changePose('smile-camera');
				setAnnounce('The moon is back in the sky.');
				window.setTimeout(() => changePose('watch'), 2400);
			}
		};
		requestAnimationFrame(step);
	}, [mode, frame, changePose]);

	const startDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		if (mode === 'gliding') return;
		e.preventDefault();
		const c = mode === 'home' ? home : pos;
		const px = e.clientX + window.scrollX,
			py = e.clientY + window.scrollY;
		drag.current = { id: e.pointerId, dx: c.x - px, dy: c.y - py, lastX: px, vx: 0 };
		e.currentTarget.setPointerCapture(e.pointerId);
		setPos(c);
		setMode('drag');
	};
	const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		const px = e.clientX + window.scrollX,
			py = e.clientY + window.scrollY;
		g.vx = px - g.lastX;
		g.lastX = px;
		wobble.current = clamp(wobble.current + g.vx * 0.02, -2, 2);
		const maxX = document.documentElement.scrollWidth - d / 2,
			maxY = document.documentElement.scrollHeight - d / 2;
		setPos({ x: clamp(px + g.dx, d / 2, maxX), y: clamp(py + g.dy, d / 2, maxY) });
	};
	const endDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
		const g = drag.current;
		if (!g || g.id !== e.pointerId) return;
		drag.current = null;
		const c = posRef.current;
		const isIn = c.x > frame.x && c.x < frame.x + frame.w && c.y > frame.y && c.y < frame.y + frame.h;
		if (isIn) glideHome();
		else {
			setMode('free');
			setSteals((n) => n + 1);
			setAnnounce('The moon is out of the picture. The garden has gone dark.');
		}
	};

	const onKey = (e: React.KeyboardEvent<HTMLButtonElement>) => {
		const stepPx = e.shiftKey ? 80 : 24;
		const dirs: Record<string, [number, number]> = {
			ArrowLeft: [-stepPx, 0],
			ArrowRight: [stepPx, 0],
			ArrowUp: [0, -stepPx],
			ArrowDown: [0, stepPx],
		};
		if (dirs[e.key]) {
			e.preventDefault();
			const c = mode === 'home' ? home : pos;
			const n = { x: c.x + dirs[e.key][0], y: c.y + dirs[e.key][1] };
			const within = (p: { x: number; y: number }) =>
				p.x > frame.x && p.x < frame.x + frame.w && p.y > frame.y && p.y < frame.y + frame.h;
			const isIn = within(n);
			if (within(c) && !isIn) {
				// keyboard: the move that crosses the frame edge counts as the steal
				setSteals((s) => s + 1);
				setAnnounce('The moon is out of the picture. The garden has gone dark.');
			}
			setPos(n);
			setMode(isIn ? 'drag' : 'free');
			wobble.current = clamp(wobble.current + dirs[e.key][0] * 0.01, -2, 2);
		} else if (e.key === 'Escape' || ((e.key === 'Enter' || e.key === ' ') && mode !== 'home')) {
			e.preventDefault();
			glideHome();
		}
	};

	// ---- layout of the man inside the frame ---------------------------------------------
	const scale = (frame.h * MAN.height) / STAND_REF;
	const manStyle = (p: PoseName) => {
		const m = POSES[p];
		return {
			width: m.w * scale,
			height: m.h * scale,
			left: frame.w * MAN.hipX - m.hipX * scale,
			top: frame.h * MAN.groundY - m.soleY * scale,
		};
	};

	const moon = mounted
		? createPortal(
				<div className="stm-layer" aria-hidden={false}>
					<button
						ref={moonRef}
						type="button"
						className={`stm-moon${mode === 'drag' ? ' is-dragging' : ''}${gone ? ' is-gone' : ''}`}
						style={{ left: centre.x - d / 2, top: centre.y - d / 2, width: d, height: d }}
						aria-label="The moon. Drag it out of the picture, or use the arrow keys. Press Escape to put it back."
						onPointerDown={startDrag}
						onPointerMove={moveDrag}
						onPointerUp={endDrag}
						onPointerCancel={endDrag}
						onPointerEnter={() => setHover(true)}
						onPointerLeave={() => setHover(false)}
						onKeyDown={onKey}
					>
						<span className="stm-moon__halo" aria-hidden="true" />
						<canvas ref={canvasRef} className="stm-moon__disc" aria-hidden="true" />
					</button>
				</div>,
				document.body
			)
		: null;

	return (
		<div className="stm">
			<div ref={frameRef} className={`stm-frame${gone ? ' is-dark' : ''}`}>
				<img
					className="stm-plate"
					src={`${BASE}/garden.webp`}
					alt="A garden of glowing flowers under a violet night sky, a stone path in front."
					draggable={false}
				/>
				<div className="stm-sky-glow" style={{ left: `${MOON_HOME.x * 100}%`, top: `${MOON_HOME.y * 100}%` }} />
				<div className="stm-night" aria-hidden="true" />
				{frame.w > 0 && (
					<div className="stm-man">
						{prevPose && prevPose !== pose && (
							<img
								key={`prev-${prevPose}`}
								className="stm-pose is-leaving"
								src={`${BASE}/poses/${prevPose}.webp`}
								alt=""
								style={manStyle(prevPose)}
								onAnimationEnd={() => setPrevPose(null)}
								draggable={false}
							/>
						)}
						<img
							key={pose}
							className="stm-pose"
							src={`${BASE}/poses/${pose}.webp`}
							alt="A man in a black suit and sunglasses."
							style={manStyle(pose)}
							draggable={false}
						/>
					</div>
				)}
				{/* preload every pose so a reaction never waits on the network */}
				<div className="stm-preload" aria-hidden="true">
					{(Object.keys(POSES) as PoseName[]).map((p) => (
						<img key={p} src={`${BASE}/poses/${p}.webp`} alt="" />
					))}
				</div>
				<div className="stm-vignette" aria-hidden="true" />
			</div>
			<div className="stm-bar">
				<p className="stm-hint">{gone ? 'The garden is dark. He wants it back.' : 'Take the moon out of the picture.'}</p>
				<button type="button" className="stm-return" onClick={glideHome} disabled={mode === 'home' || mode === 'gliding'}>
					Return the moon
				</button>
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				{announce}
			</p>
			{moon}
		</div>
	);
}
