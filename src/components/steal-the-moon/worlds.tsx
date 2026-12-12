import type { CSSProperties } from 'react';
import './worlds.css';

// Steal the Moon v4: four more paintings, drawn in code (no image files). Each one is two layers:
//   base  = a still SVG painted once, with brush-wobble, canvas grain and brush streaks from SVG filters
//   react = a light SVG on top that holds everything that moves when the moon is hung in the painting
// The react layer has no filters, so animating it never re-runs the painterly filters.
// Every moving part is driven from CSS: `.stm-painting.is-lit` (the moon is in this painting) switches it on.

// ---- tiny helpers -----------------------------------------------------------------------------------------
function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const f = (n: number) => Math.round(n * 10) / 10;
type P = [number, number];
/** a smooth curve through points (Catmull-Rom turned into Beziers) */
function smooth(pts: P[]): string {
	let d = `M${f(pts[0][0])},${f(pts[0][1])}`;
	for (let i = 0; i < pts.length - 1; i++) {
		const p0 = pts[i - 1] ?? pts[i],
			p1 = pts[i],
			p2 = pts[i + 1],
			p3 = pts[i + 2] ?? p2;
		d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)},${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)},${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])},${f(p2[1])}`;
	}
	return d;
}
/** a wavy ridge across the painting, closed down to the bottom edge */
function ridge(r: () => number, W: number, H: number, base: number, amp: number, step: number, k1: number, k2: number) {
	const ph1 = r() * 6.28,
		ph2 = r() * 6.28;
	const pts: P[] = [];
	for (let x = -step; x <= W + step * 1.01; x += step) pts.push([x, base + amp * (Math.sin(x * k1 + ph1) * 0.62 + Math.sin(x * k2 + ph2) * 0.38) + (r() - 0.5) * amp * 0.25]);
	const top = smooth(pts);
	return { top, area: `${top}L${W + step},${H}L${-step},${H}Z`, pts };
}
const v = (o: Record<string, string | number>) => o as unknown as CSSProperties;

// ---- the painterly finish: filters + a final glaze --------------------------------------------------------
function Defs({ id, w, h, wob = 6 }: { id: string; w: number; h: number; wob?: number }) {
	const gray = '0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1';
	return (
		<defs>
			{/* edges wobble like a hand-painted edge */}
			<filter id={`${id}-wob`} x="-4%" y="-4%" width="108%" height="108%">
				<feTurbulence type="fractalNoise" baseFrequency="0.022 0.03" numOctaves="2" seed="4" result="n" />
				<feDisplacementMap in="SourceGraphic" in2="n" scale={wob} xChannelSelector="R" yChannelSelector="G" />
				<feGaussianBlur stdDeviation="0.55" />
			</filter>
			<filter id={`${id}-streak`} x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency="0.005 0.085" numOctaves="3" seed="9" />
				<feColorMatrix type="matrix" values={gray} />
			</filter>
			<filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
				<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2" />
				<feColorMatrix type="matrix" values={gray} />
			</filter>
			<radialGradient id={`${id}-vig`} cx="50%" cy="46%" r="75%">
				<stop offset="55%" stopColor="#000" stopOpacity="0" />
				<stop offset="100%" stopColor="#000" stopOpacity="0.5" />
			</radialGradient>
			<radialGradient id={`${id}-sock`} cx="50%" cy="50%" r="50%">
				<stop offset="0%" stopColor="#000" stopOpacity="0.45" />
				<stop offset="78%" stopColor="#000" stopOpacity="0.5" />
				<stop offset="100%" stopColor="#f6edd2" stopOpacity="0.16" />
			</radialGradient>
			<clipPath id={`${id}-clip`}>
				<rect width={w} height={h} />
			</clipPath>
		</defs>
	);
}
function Finish({ id, w, h, grain = 0.2, streak = 0.2 }: { id: string; w: number; h: number; grain?: number; streak?: number }) {
	return (
		<g pointerEvents="none">
			<rect width={w} height={h} filter={`url(#${id}-streak)`} opacity={streak} style={{ mixBlendMode: 'soft-light' }} />
			<rect width={w} height={h} filter={`url(#${id}-grain)`} opacity={grain} style={{ mixBlendMode: 'overlay' }} />
			<rect width={w} height={h} fill={`url(#${id}-vig)`} />
		</g>
	);
}
/** the empty place where the moon hangs: a shallow hollow with a pale rim */
function Socket({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) {
	return (
		<g className="stm-socket">
			<circle cx={cx} cy={cy} r={r * 1.14} fill={`url(#${id}-sock)`} />
			<circle cx={cx} cy={cy} r={r * 1.03} fill="none" stroke="rgb(246 237 210 / 0.34)" strokeWidth="1.5" />
		</g>
	);
}

// =====================================================================================================
// SNOWY FOREST
// =====================================================================================================
const SW = 900,
	SH = 700;
function pine(x: number, base: number, h: number, w: number) {
	const T = 4;
	let body = '',
		snow = '';
	for (let t = 0; t < T; t++) {
		const top = base - h + t * h * 0.2;
		const yb = Math.min(base, top + h * 0.38);
		const bw = (w / 2) * (0.42 + 0.58 * ((t + 1) / T));
		const H = yb - top;
		body += `M${f(x)},${f(top)}L${f(x + bw)},${f(yb)}Q${f(x)},${f(yb - h * 0.045)} ${f(x - bw)},${f(yb)}Z`;
		snow += `M${f(x)},${f(top)}L${f(x + bw * 0.62)},${f(top + H * 0.62)}L${f(x + bw * 0.34)},${f(top + H * 0.5)}L${f(x + bw * 0.06)},${f(top + H * 0.66)}L${f(x - bw * 0.3)},${f(top + H * 0.52)}L${f(x - bw * 0.64)},${f(top + H * 0.62)}Z`;
	}
	body += `M${f(x - w * 0.04)},${f(base - h * 0.02)}h${f(w * 0.08)}v${f(h * 0.07)}h${f(-w * 0.08)}Z`;
	return { body, snow };
}
const SNOW = (() => {
	const r = rng(21);
	const stars = Array.from({ length: 54 }, () => ({ x: r() * SW, y: r() * 280, r: 0.5 + r() * 1.3, o: 0.35 + r() * 0.6 }));
	const mount = ridge(r, SW, SH, 300, 44, 70, 0.0085, 0.021);
	const mount2 = ridge(r, SW, SH, 345, 30, 60, 0.012, 0.03);
	const hillA = ridge(r, SW, SH, 395, 16, 80, 0.007, 0.018);
	const hillB = ridge(r, SW, SH, 470, 18, 80, 0.006, 0.016);
	const hillC = ridge(r, SW, SH, 560, 22, 90, 0.005, 0.012);
	const row = (n: number, y0: number, hMin: number, hMax: number, wMin: number, wMax: number, xs = 0) => {
		let bodyD = '',
			snowD = '';
		const list: { x: number; y: number; h: number }[] = [];
		for (let i = 0; i < n; i++) {
			const x = xs + (i + 0.5) * ((SW - xs * 2) / n) + (r() - 0.5) * 26;
			const h = hMin + r() * (hMax - hMin);
			const y = y0 + (r() - 0.5) * 12;
			const p = pine(x, y, h, wMin + (h / hMax) * (wMax - wMin));
			bodyD += p.body;
			snowD += p.snow;
			list.push({ x, y, h });
		}
		return { bodyD, snowD, list };
	};
	const far = row(30, 408, 56, 92, 26, 40);
	const mid = row(15, 478, 100, 150, 46, 62);
	// the big front pines frame the scene; two on the left, two on the right, one small near the middle
	const big = [
		{ x: 70, y: 640, h: 330, w: 150 },
		{ x: 214, y: 626, h: 250, w: 120 },
		{ x: 700, y: 636, h: 280, w: 128 },
		{ x: 834, y: 650, h: 360, w: 156 },
		{ x: 480, y: 598, h: 140, w: 70 },
	].map((b) => ({ ...b, ...pine(b.x, b.y, b.h, b.w) }));
	// fairy lights on the front pines, placed along each tree
	const lights = big.flatMap((b, bi) => {
		const rr = rng(100 + bi);
		return Array.from({ length: 9 }, (_, i) => {
			const k = 0.18 + (i / 9) * 0.72;
			const y = b.y - b.h + b.h * k;
			const half = (b.w / 2) * (0.2 + 0.8 * k) * 0.78;
			return { x: b.x + (rr() * 2 - 1) * half, y, d: rr() * 2.4, c: i % 3 };
		});
	});
	const flakes = Array.from({ length: 46 }, (_, i) => ({ x: r() * SW, y0: r() * SH, r: 1.1 + r() * 2.5, dur: 7 + r() * 7, dx: (r() - 0.5) * 120, o: 0.55 + r() * 0.45, i }));
	return { stars, mount, mount2, hillA, hillB, hillC, far, mid, big, lights, flakes };
})();
const LIGHT_COL = ['#ffe9a8', '#bfe8ff', '#ffc2d8'];

export function SnowArt() {
	const id = 'snow';
	const sock = { cx: 0.72 * SW, cy: 0.2 * SH, r: 0.1 * SW * 0.5 };
	return (
		<div className="stm-art stm-art--snow" role="img" aria-label="A snowy pine forest at night. An empty round hollow in the sky is where a moon would hang.">
			<svg className="stm-art__base" viewBox={`0 0 ${SW} ${SH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<Defs id={id} w={SW} h={SH} wob={7} />
				<defs>
					<linearGradient id="snow-sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#060a22" />
						<stop offset="0.38" stopColor="#13284f" />
						<stop offset="0.6" stopColor="#3a6285" />
						<stop offset="0.7" stopColor="#7fa7b8" />
					</linearGradient>
					<linearGradient id="snow-mount" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#9db6d0" />
						<stop offset="0.12" stopColor="#4c6a92" />
						<stop offset="1" stopColor="#1b2d52" />
					</linearGradient>
					<linearGradient id="snow-hill" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#e4eef8" />
						<stop offset="1" stopColor="#7f9cc0" />
					</linearGradient>
					<linearGradient id="snow-hill2" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#cddbec" />
						<stop offset="1" stopColor="#6d89b0" />
					</linearGradient>
					<linearGradient id="snow-hill3" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#f3f8fd" />
						<stop offset="0.5" stopColor="#bcd0e6" />
						<stop offset="1" stopColor="#5f7da5" />
					</linearGradient>
					<linearGradient id="snow-pine" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#1d4a55" />
						<stop offset="1" stopColor="#08202f" />
					</linearGradient>
				</defs>
				<rect width={SW} height={SH} fill="url(#snow-sky)" />
				<g fill="#fff">
					{SNOW.stars.map((s, i) => (
						<circle key={i} cx={f(s.x)} cy={f(s.y)} r={f(s.r)} opacity={s.o} />
					))}
				</g>
				<Socket id={id} {...sock} />
				<g filter={`url(#${id}-wob)`}>
					<path d={SNOW.mount.area} fill="url(#snow-mount)" />
					<path d={SNOW.mount.top} fill="none" stroke="#c9dcf0" strokeWidth="3" opacity="0.5" />
					<path d={SNOW.mount2.area} fill="#2c4872" opacity="0.9" />
					<path d={SNOW.hillA.area} fill="url(#snow-hill2)" />
					<path d={SNOW.far.bodyD} fill="#0f2c40" />
					<path d={SNOW.far.snowD} fill="#9fb8d2" opacity="0.7" />
					<path d={SNOW.hillB.area} fill="url(#snow-hill)" />
					<path d={SNOW.mid.bodyD} fill="url(#snow-pine)" />
					<path d={SNOW.mid.snowD} fill="#d9e6f4" opacity="0.88" />
					<path d={SNOW.hillC.area} fill="url(#snow-hill3)" />
					<path d={SNOW.hillC.top} fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.5" />
					{SNOW.big.map((b, i) => (
						<g key={i}>
							<path d={b.body} fill="url(#snow-pine)" />
							<path d={b.snow} fill="#e8f1fa" opacity="0.92" />
						</g>
					))}
				</g>
				<Finish id={id} w={SW} h={SH} grain={0.22} streak={0.2} />
			</svg>
			<svg className="stm-art__react" viewBox={`0 0 ${SW} ${SH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<defs>
					<radialGradient id="snow-glow">
						<stop offset="0" stopColor="#ffe7a6" stopOpacity="0.75" />
						<stop offset="0.45" stopColor="#ffc880" stopOpacity="0.25" />
						<stop offset="1" stopColor="#ffc880" stopOpacity="0" />
					</radialGradient>
				</defs>
				<g className="snow-glows">
					{SNOW.big.map((b, i) => (
						<ellipse key={i} className="snow-glow" cx={b.x} cy={b.y - b.h * 0.46} rx={b.w * 0.95} ry={b.h * 0.62} fill="url(#snow-glow)" style={v({ '--d': `${i * 0.35}s` })} />
					))}
				</g>
				<g className="snow-lights">
					{SNOW.lights.map((l, i) => (
						<circle key={i} className="snow-light" cx={f(l.x)} cy={f(l.y)} r="3.1" fill={LIGHT_COL[l.c]} style={v({ '--d': `${l.d}s` })} />
					))}
				</g>
				<g className="snow-flakes" fill="#fff">
					{SNOW.flakes.map((s) => (
						<circle key={s.i} className="snow-flake" cx={f(s.x)} cy="-12" r={f(s.r)} style={v({ '--dur': `${f(s.dur)}s`, '--dx': `${f(s.dx)}px`, '--y0': `${f(s.y0)}px`, '--o': s.o.toFixed(2), '--neg': `${-f(s.dur * (s.y0 / SH))}s` })} />
					))}
				</g>
			</svg>
		</div>
	);
}

// =====================================================================================================
// DESERT DUNES
// =====================================================================================================
const DW = 900,
	DH = 560;
const DUNES = (() => {
	const r = rng(33);
	const stars = Array.from({ length: 60 }, () => ({ x: r() * DW, y: r() * 230, r: 0.5 + r() * 1.2, o: 0.3 + r() * 0.6 }));
	// each row of dunes is a string of humps with a gentle lit slope on the moon side and a dark slip face
	const cfg = [
		{ base: 326, h: [20, 36], w: [230, 380], lit: ['#a2607c', '#5d3262'], shade: ['#3b2052', '#25143c'] },
		{ base: 364, h: [28, 54], w: [260, 420], lit: ['#c9786c', '#6e3a60'], shade: ['#482457', '#2a163e'] },
		{ base: 408, h: [40, 72], w: [300, 460], lit: ['#eaa066', '#8f4a58'], shade: ['#582b4c', '#321a3a'] },
		{ base: 458, h: [50, 88], w: [340, 520], lit: ['#f5b97a', '#92504f'], shade: ['#4a223e', '#2a1530'] },
		{ base: 516, h: [44, 74], w: [380, 560], lit: ['#e39562', '#6d3846'], shade: ['#35172c', '#1b0f21'] },
	];
	const layers = cfg.map((l) => {
		let shade = '',
			lit = '',
			crest = '';
		let x = -l.w[0] * 0.55;
		while (x < DW) {
			const w = l.w[0] + r() * (l.w[1] - l.w[0]);
			const h = l.h[0] + r() * (l.h[1] - l.h[0]);
			const x0 = x,
				xc = x + w * (0.42 + r() * 0.22),
				x1 = x + w,
				b = l.base;
			const wind: P[] = [[x0 - w * 0.3, b + 4], [x0 + (xc - x0) * 0.48, b - h * 0.4], [xc, b - h]];
			const lee: P[] = [[xc, b - h], [xc + (x1 - xc) * 0.14, b - h * 0.62], [xc + (x1 - xc) * 0.5, b - h * 0.18], [x1 + w * 0.3, b + 4]];
			shade += `${smooth(wind)}${smooth(lee).replace(/^M[^C]+/, '')}L${f(x1 + w * 0.3)},${DH}L${f(x0 - w * 0.3)},${DH}Z`;
			// the lit wedge: the windward slope down to a curved shadow line that leaves the crest
			lit += `${smooth(wind)}${smooth([[xc, b - h], [xc + w * 0.035, b - h * 0.5], [xc - w * 0.05, b + h * 0.05], [xc - w * 0.16, DH]])}L${f(x0 - w * 0.3)},${DH}Z`;
			crest += smooth(wind) + ' ';
			x += w * (0.62 + r() * 0.2);
		}
		return { ...l, shadeD: shade, litD: lit, crestD: crest };
	});
	// sand grains blowing along the dunes
	const grains = Array.from({ length: 46 }, (_, i) => ({ i, y: 330 + r() * 200, len: 5 + r() * 12, dur: 4 + r() * 5, o: 0.35 + r() * 0.5, d: -r() * 8 }));
	return { stars, layers, grains };
})();

export function DunesArt() {
	const id = 'dune';
	const sock = { cx: 0.28 * DW, cy: 0.24 * DH, r: 0.1 * DW * 0.5 };
	const shimmer = DUNES.layers[2];
	return (
		<div className="stm-art stm-art--dunes" role="img" aria-label="Sand dunes at dusk. An empty round hollow in the sky is where a moon would hang.">
			<svg className="stm-art__base" viewBox={`0 0 ${DW} ${DH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<Defs id={id} w={DW} h={DH} wob={9} />
				<defs>
					<linearGradient id="dune-sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#0e0a28" />
						<stop offset="0.34" stopColor="#2f1b4a" />
						<stop offset="0.52" stopColor="#8c3e5a" />
						<stop offset="0.62" stopColor="#e07d4f" />
						<stop offset="0.7" stopColor="#f3b06a" />
					</linearGradient>
					<radialGradient id="dune-horizon" cx="50%" cy="64%" r="55%">
						<stop offset="0" stopColor="#ffd08a" stopOpacity="0.55" />
						<stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
					</radialGradient>
					{DUNES.layers.map((l, i) => (
						<g key={i}>
							<linearGradient id={`dune-lit${i}`} gradientUnits="userSpaceOnUse" x1="0" y1={l.base - l.h[1]} x2="0" y2={l.base + 110}>
								<stop offset="0" stopColor={l.lit[0]} />
								<stop offset="1" stopColor={l.lit[1]} />
							</linearGradient>
							<linearGradient id={`dune-shade${i}`} gradientUnits="userSpaceOnUse" x1="0" y1={l.base - l.h[1]} x2="0" y2={DH}>
								<stop offset="0" stopColor={l.shade[0]} />
								<stop offset="1" stopColor={l.shade[1]} />
							</linearGradient>
						</g>
					))}
					<filter id="dune-ripple" x="0" y="0" width="100%" height="100%">
						<feTurbulence type="fractalNoise" baseFrequency="0.012 0.2" numOctaves="2" seed="5" />
						<feColorMatrix type="matrix" values="0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0.33 0.33 0.33 0 0  0 0 0 0 1" />
					</filter>
				</defs>
				<rect width={DW} height={DH} fill="url(#dune-sky)" />
				<rect width={DW} height={DH} fill="url(#dune-horizon)" />
				<g fill="#fff">
					{DUNES.stars.map((s, i) => (
						<circle key={i} cx={f(s.x)} cy={f(s.y)} r={f(s.r)} opacity={s.o} />
					))}
				</g>
				<Socket id={id} {...sock} />
				<g filter={`url(#${id}-wob)`}>
					{DUNES.layers.map((l, i) => (
						<g key={i}>
							<path d={l.shadeD} fill={`url(#dune-shade${i})`} />
							<path d={l.litD} fill={`url(#dune-lit${i})`} />
							<path d={l.crestD} fill="none" stroke={i > 1 ? '#ffe2b8' : '#e2a8b8'} strokeWidth={i > 1 ? 2.2 : 1.4} opacity={0.3 + i * 0.1} />
						</g>
					))}
				</g>
				{/* wind-ripples across the sand */}
				<g style={{ mixBlendMode: 'soft-light' }} opacity="0.5">
					<rect y={DH * 0.55} width={DW} height={DH * 0.45} filter="url(#dune-ripple)" />
				</g>
				<Finish id={id} w={DW} h={DH} grain={0.24} streak={0.16} />
			</svg>
			<svg className="stm-art__react" viewBox={`0 0 ${DW} ${DH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<defs>
					<clipPath id="dune-shim-clip">
						<path d={shimmer.litD} />
					</clipPath>
					<linearGradient id="dune-shim" x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="#ffe2b0" stopOpacity="0" />
						<stop offset="0.5" stopColor="#ffeccc" stopOpacity="0.7" />
						<stop offset="1" stopColor="#ffe2b0" stopOpacity="0" />
					</linearGradient>
					<linearGradient id="dune-haze" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#f0a868" stopOpacity="0" />
						<stop offset="0.55" stopColor="#f0a868" stopOpacity="0.32" />
						<stop offset="1" stopColor="#f0a868" stopOpacity="0" />
					</linearGradient>
				</defs>
				<g clipPath="url(#dune-shim-clip)">
					<g className="dune-shimmer">
						<rect x="-260" y="300" width="260" height={DH} fill="url(#dune-shim)" transform="skewX(-18)" />
					</g>
					<path className="dune-glint" d={shimmer.crestD} fill="none" stroke="#fff1d6" strokeWidth="3.4" />
				</g>
				<rect className="dune-haze" x="0" y="300" width={DW} height="150" fill="url(#dune-haze)" />
				<g className="dune-grains" stroke="#ffe1b0" strokeLinecap="round" strokeWidth="1.5">
					{DUNES.grains.map((g) => (
						<line key={g.i} className="dune-grain" x1="-20" y1={f(g.y)} x2={f(-20 + g.len)} y2={f(g.y - g.len * 0.1)} style={v({ '--dur': `${f(g.dur)}s`, '--d': `${f(g.d)}s`, '--o': g.o.toFixed(2) })} />
					))}
				</g>
			</svg>
		</div>
	);
}

// =====================================================================================================
// NIGHT CITY
// =====================================================================================================
const CW = 800,
	CH = 640;
const WIN_COL = ['#ffd27a', '#ff7ab6', '#6fe8ff', '#ffd27a', '#c6a2ff'];
const CITY = (() => {
	const r = rng(47);
	const stars = Array.from({ length: 34 }, () => ({ x: r() * CW, y: r() * 200, r: 0.5 + r() * 1.1, o: 0.3 + r() * 0.5 }));
	const layers = [
		{ y: 470, hMin: 80, hMax: 230, wMin: 34, wMax: 66, fill: '#2a1e52', win: false, dens: 0 },
		{ y: 515, hMin: 90, hMax: 290, wMin: 46, wMax: 84, fill: '#1a1238', win: true, dens: 0.3 },
		{ y: 565, hMin: 60, hMax: 210, wMin: 52, wMax: 100, fill: '#0e0a24', win: true, dens: 0.26 },
	];
	const blocks: { x: number; y: number; w: number; h: number; fill: string; ant: number }[] = [];
	const wins: { x: number; y: number; c: string }[] = [];
	layers.forEach((L) => {
		let x = -10;
		while (x < CW) {
			const w = L.wMin + r() * (L.wMax - L.wMin);
			const h = L.hMin + r() * (L.hMax - L.hMin);
			blocks.push({ x, y: L.y - h, w, h: h + (CH - L.y), fill: L.fill, ant: r() < 0.22 ? 10 + r() * 26 : 0 });
			if (L.win) {
				for (let wy = L.y - h + 16; wy < L.y - 14; wy += 24) for (let wx = x + 9; wx < x + w - 14; wx += 17) if (r() < L.dens) wins.push({ x: wx, y: wy, c: WIN_COL[Math.floor(r() * WIN_COL.length)] });
			}
			x += w + r() * 5;
		}
	});
	// lit order is scattered, so the city wakes up here and there rather than in a sweep
	const order = wins.map((_, i) => i);
	for (let i = order.length - 1; i > 0; i--) {
		const j = Math.floor(r() * (i + 1));
		[order[i], order[j]] = [order[j], order[i]];
	}
	const lit = order.slice(0, 120).map((wi, rank) => ({ ...wins[wi], rank }));
	return { stars, blocks, wins, lit };
})();

export function CityArt() {
	const id = 'city';
	const sock = { cx: 0.7 * CW, cy: 0.22 * CH, r: 0.12 * CW * 0.5 };
	return (
		<div className="stm-art stm-art--city" role="img" aria-label="A city skyline at night with dark windows. An empty round hollow in the sky is where a moon would hang.">
			<svg className="stm-art__base" viewBox={`0 0 ${CW} ${CH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<Defs id={id} w={CW} h={CH} wob={5} />
				<defs>
					<linearGradient id="city-sky" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#070518" />
						<stop offset="0.35" stopColor="#1c0f42" />
						<stop offset="0.58" stopColor="#6a2468" />
						<stop offset="0.74" stopColor="#c8487a" />
					</linearGradient>
					<linearGradient id="city-street" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#1a0f30" />
						<stop offset="1" stopColor="#07041a" />
					</linearGradient>
				</defs>
				<rect width={CW} height={CH} fill="url(#city-sky)" />
				<g fill="#fff">
					{CITY.stars.map((s, i) => (
						<circle key={i} cx={f(s.x)} cy={f(s.y)} r={f(s.r)} opacity={s.o} />
					))}
				</g>
				<Socket id={id} {...sock} />
				<g filter={`url(#${id}-wob)`}>
					{CITY.blocks.map((b, i) => (
						<g key={i}>
							{b.ant > 0 && <rect x={f(b.x + b.w / 2 - 1)} y={f(b.y - b.ant)} width="2" height={f(b.ant)} fill={b.fill} />}
							<rect x={f(b.x)} y={f(b.y)} width={f(b.w)} height={f(b.h)} fill={b.fill} />
							<rect x={f(b.x)} y={f(b.y)} width={f(b.w)} height="2.4" fill="#ffffff" opacity="0.08" />
						</g>
					))}
					<rect x="0" y="582" width={CW} height="58" fill="url(#city-street)" />
				</g>
				{/* every window, dark */}
				<g fill="#2c2158" opacity="0.8">
					{CITY.wins.map((w, i) => (
						<rect key={i} x={f(w.x)} y={f(w.y)} width="8" height="12" />
					))}
				</g>
				<Finish id={id} w={CW} h={CH} grain={0.2} streak={0.14} />
			</svg>
			<svg className="stm-art__react" viewBox={`0 0 ${CW} ${CH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<defs>
					<radialGradient id="city-wglow">
						<stop offset="0" stopColor="#fff" stopOpacity="0.5" />
						<stop offset="1" stopColor="#fff" stopOpacity="0" />
					</radialGradient>
					<linearGradient id="city-street-glow" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#ff5fae" stopOpacity="0.4" />
						<stop offset="1" stopColor="#ff5fae" stopOpacity="0" />
					</linearGradient>
				</defs>
				<rect className="city-street-glow" x="0" y="578" width={CW} height="62" fill="url(#city-street-glow)" />
				<g className="city-windows">
					{CITY.lit.map((w) => (
						<g key={w.rank} className="city-win" style={v({ '--i': w.rank })}>
							<circle cx={f(w.x + 4)} cy={f(w.y + 6)} r="13" fill={w.c} opacity="0.3" />
							<rect x={f(w.x)} y={f(w.y)} width="8" height="12" fill={w.c} />
						</g>
					))}
				</g>
				{/* neon signs wake last */}
				<g className="city-neon">
					<rect x="104" y="410" width="10" height="64" rx="3" fill="#ff4fa6" />
					<rect x="96" y="402" width="26" height="80" rx="8" fill="none" stroke="#ff4fa6" strokeWidth="2.5" opacity="0.4" />
					<rect x="352" y="428" width="44" height="9" rx="4.5" fill="#5fe6ff" />
					<rect x="346" y="422" width="56" height="21" rx="9" fill="none" stroke="#5fe6ff" strokeWidth="2.5" opacity="0.4" />
					<rect x="636" y="392" width="10" height="52" rx="3" fill="#ffd45e" />
					<rect x="628" y="384" width="26" height="68" rx="8" fill="none" stroke="#ffd45e" strokeWidth="2.5" opacity="0.4" />
				</g>
			</svg>
		</div>
	);
}

// =====================================================================================================
// AQUARIUM
// =====================================================================================================
const AW = 800,
	AH = 600;
const MOON_A = { x: 400, y: 122 };
const FISH = [
	{ x: 120, y: 300, s: 1.15, a: '#ff9c4a', b: '#e2491a', rest: 1, tx: 318, ty: 176, kind: 'clown' },
	{ x: 650, y: 250, s: 1.3, a: '#ffe36a', b: '#e69a1c', rest: -1, tx: 488, ty: 170, kind: 'angel' },
	{ x: 540, y: 400, s: 1.0, a: '#6fa6ff', b: '#2a3fb8', rest: 1, tx: 478, ty: 90, kind: 'tang' },
	{ x: 200, y: 450, s: 0.85, a: '#ff8fc0', b: '#c42f86', rest: -1, tx: 330, ty: 92, kind: 'plain' },
	{ x: 360, y: 350, s: 0.95, a: '#7ae6c4', b: '#13917c', rest: 1, tx: 372, ty: 214, kind: 'plain' },
	{ x: 710, y: 460, s: 0.78, a: '#c9a0ff', b: '#6f36c8', rest: -1, tx: 448, ty: 222, kind: 'plain' },
].map((fi, i) => ({ ...fi, i, tf: fi.tx < MOON_A.x ? -1 : 1, d: i * 0.22 }));
const AQUA = (() => {
	const r = rng(58);
	const pebbles = Array.from({ length: 46 }, () => ({ x: r() * AW, y: 520 + r() * 70, rx: 3 + r() * 8, ry: 2 + r() * 4, c: ['#d7c08a', '#b39b6a', '#8a7a58', '#e8d9a8'][Math.floor(r() * 4)] }));
	const weeds = [
		{ x: 70, h: 190, c: '#27b07a' },
		{ x: 96, h: 140, c: '#1f8f6a' },
		{ x: 612, h: 170, c: '#2cbf86' },
		{ x: 640, h: 220, c: '#1f9a72' },
		{ x: 700, h: 130, c: '#27b07a' },
	].map((w, i) => {
		const rr = rng(200 + i);
		const pts: P[] = [[w.x, 560]];
		for (let k = 1; k <= 5; k++) pts.push([w.x + (rr() - 0.5) * 36 * (k % 2 ? 1 : -1), 560 - (w.h * k) / 5]);
		return { ...w, d: smooth(pts), i };
	});
	const bubbles = Array.from({ length: 16 }, (_, i) => ({ i, x: 80 + r() * 640, r: 2.5 + r() * 5, dur: 5 + r() * 5, d: -r() * 8, sway: (r() - 0.5) * 40 }));
	return { pebbles, weeds, bubbles };
})();

function FishShape({ k, b, gid }: { k: string; b: string; gid: string }) {
	return (
		<g>
			<path d="M-8,-13Q6,-34 18,-11Z" fill={b} opacity="0.9" />
			<path d="M-34,0C-24,-18 8,-20 26,-4L42,-18L42,18L26,4C8,20 -24,18 -34,0Z" fill={`url(#${gid})`} />
			{k === 'clown' && (
				<g fill="#fff" opacity="0.92">
					<path d="M-12,-14Q-6,0 -12,15L-3,16Q2,0 -3,-16Z" />
					<path d="M14,-12Q18,0 14,11L20,9Q23,0 20,-9Z" />
				</g>
			)}
			{k === 'tang' && <path d="M-26,-4Q-4,-12 22,-3Q-4,4 -26,3Z" fill="#12163a" opacity="0.7" />}
			{k === 'angel' && <path d="M-4,-17L2,-30L10,-16ZM-2,17L4,31L12,16Z" fill={b} opacity="0.85" />}
			<circle cx="-23" cy="-3" r="3.4" fill="#fff" />
			<circle cx="-24" cy="-3" r="1.7" fill="#0b0e22" />
		</g>
	);
}

export function AquariumArt() {
	const id = 'aqua';
	const sock = { cx: MOON_A.x, cy: MOON_A.y, r: 0.12 * AW * 0.5 };
	return (
		<div className="stm-art stm-art--aqua" role="img" aria-label="A glass aquarium with six small fish, seaweed and coral. An empty round window in the back wall is where a moon would hang.">
			<svg className="stm-art__base" viewBox={`0 0 ${AW} ${AH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<Defs id={id} w={AW} h={AH} wob={6} />
				<defs>
					<linearGradient id="aqua-water" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#14788f" />
						<stop offset="0.45" stopColor="#0c4466" />
						<stop offset="1" stopColor="#061a38" />
					</linearGradient>
					<linearGradient id="aqua-sand" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#c9b27a" />
						<stop offset="1" stopColor="#6e5b3c" />
					</linearGradient>
					<linearGradient id="aqua-ray" x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="#bff3ff" stopOpacity="0.28" />
						<stop offset="1" stopColor="#bff3ff" stopOpacity="0" />
					</linearGradient>
					<radialGradient id="aqua-rock" cx="40%" cy="30%" r="80%">
						<stop offset="0" stopColor="#6f7a8c" />
						<stop offset="1" stopColor="#272d3e" />
					</radialGradient>
				</defs>
				<rect width={AW} height={AH} fill="url(#aqua-water)" />
				<g fill="url(#aqua-ray)">
					<path d="M90,0L170,0L330,560L190,560Z" />
					<path d="M300,0L360,0L470,560L380,560Z" opacity="0.8" />
					<path d="M500,0L590,0L690,560L560,560Z" opacity="0.9" />
					<path d="M690,0L730,0L790,560L730,560Z" opacity="0.6" />
				</g>
				<Socket id={id} {...sock} />
				<g filter={`url(#${id}-wob)`}>
					<path d={`M-10,526Q120,498 260,520T560,516T820,524L820,${AH}L-10,${AH}Z`} fill="url(#aqua-sand)" />
					<ellipse cx="170" cy="528" rx="62" ry="40" fill="url(#aqua-rock)" />
					<ellipse cx="130" cy="520" rx="44" ry="30" fill="url(#aqua-rock)" />
					<ellipse cx="520" cy="534" rx="76" ry="38" fill="url(#aqua-rock)" />
					{/* coral */}
					<g stroke="#ff7a9a" strokeWidth="9" strokeLinecap="round" fill="none">
						<path d="M515,506L515,462M515,480L494,452M515,486L538,456M494,452L488,434M538,456L546,436" />
					</g>
					<g fill="#ffb0c4">
						<circle cx="488" cy="432" r="7" />
						<circle cx="546" cy="434" r="7" />
						<circle cx="515" cy="460" r="7" />
					</g>
					<path d="M196,520Q172,470 200,438Q214,470 240,456Q252,490 232,520Z" fill="#ff9d5c" />
					<circle cx="388" cy="540" r="20" fill="#d9695a" />
					<path d="M372,538q16,-14 32,0M374,546q14,-12 28,0" stroke="#8a3a3a" strokeWidth="3" fill="none" />
					{AQUA.pebbles.map((p, i) => (
						<ellipse key={i} cx={f(p.x)} cy={f(p.y)} rx={f(p.rx)} ry={f(p.ry)} fill={p.c} opacity="0.85" />
					))}
				</g>
				{/* the glass: a rim, a bright water line and a long reflection */}
				<rect x="6" y="6" width={AW - 12} height={AH - 12} rx="14" fill="none" stroke="#d9f6ff" strokeWidth="3" opacity="0.28" />
				<rect x="0" y="0" width={AW} height="26" fill="#bdf2ff" opacity="0.16" />
				<path d={`M0,26Q100,18 200,26T400,26T600,26T800,26`} fill="none" stroke="#eafcff" strokeWidth="2.5" opacity="0.55" />
				<path d="M44,70L44,300" stroke="#fff" strokeWidth="9" strokeLinecap="round" opacity="0.12" />
				<Finish id={id} w={AW} h={AH} grain={0.18} streak={0.12} />
			</svg>
			<svg className="stm-art__react" viewBox={`0 0 ${AW} ${AH}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
				<defs>
					{FISH.map((fi) => (
						<linearGradient key={fi.i} id={`aqua-fish-${fi.i}`} x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" stopColor={fi.a} />
							<stop offset="1" stopColor={fi.b} />
						</linearGradient>
					))}
					<linearGradient id="aqua-weed" x1="0" y1="1" x2="0" y2="0">
						<stop offset="0" stopColor="#0f6e55" />
						<stop offset="1" stopColor="#37d79a" />
					</linearGradient>
				</defs>
				<g className="aqua-weeds" fill="none" strokeLinecap="round">
					{AQUA.weeds.map((w) => (
						<path key={w.i} className="aqua-weed" d={w.d} stroke={w.c} strokeWidth="9" style={{ ...v({ '--d': `${w.i * -0.7}s` }), transformOrigin: `${w.x}px 560px` }} />
					))}
				</g>
				<g className="aqua-fishes">
					{FISH.map((fi) => (
						<g key={fi.i} className="aqua-fish" style={v({ '--x': fi.x, '--y': fi.y, '--tx': fi.tx, '--ty': fi.ty, '--d': `${fi.d}s` })}>
							<g className="aqua-fish__flip" style={v({ '--f': fi.rest, '--tf': fi.tf })}>
								<g className="aqua-fish__bob" style={v({ '--i': fi.i })}>
									<g transform={`scale(${fi.s})`}>
										<FishShape k={fi.kind} b={fi.b} gid={`aqua-fish-${fi.i}`} />
									</g>
								</g>
							</g>
						</g>
					))}
				</g>
				<g className="aqua-bubbles" fill="rgb(220 248 255 / 0.12)" stroke="#e6fbff" strokeWidth="1.2">
					{AQUA.bubbles.map((b) => (
						<circle key={b.i} className="aqua-bubble" cx={f(b.x)} cy="560" r={f(b.r)} style={v({ '--dur': `${f(b.dur)}s`, '--d': `${f(b.d)}s`, '--sx': `${f(b.sway)}px` })} />
					))}
				</g>
			</svg>
		</div>
	);
}

// =====================================================================================================
// THE SEA: the existing painting, cut into rows that roll against each other
// =====================================================================================================
const SEA_ROWS = 18;
const SEA_TOP = 0.13;
export function SeaSwell({ src }: { src: string }) {
	const rows = Array.from({ length: SEA_ROWS }, (_, i) => {
		const step = (1 - SEA_TOP) / SEA_ROWS;
		const t = SEA_TOP + i * step;
		const h = step + 0.008;
		const depth = i / (SEA_ROWS - 1);
		return { i, t, h, depth };
	});
	return (
		<div className="stm-swell" aria-hidden="true">
			<div className="stm-swell__stage">
				{rows.map((r) => (
					<div key={r.i} className="stm-swell__row" style={{ top: `${(r.t * 100).toFixed(3)}%`, height: `${(r.h * 100).toFixed(3)}%` }}>
						<img
							src={src}
							alt=""
							draggable={false}
							style={{
								height: `${(100 / r.h).toFixed(3)}%`,
								top: `${(-(r.t / r.h) * 100).toFixed(3)}%`,
								...v({ '--i': r.i, '--a': `${(0.5 + r.depth * 1.5).toFixed(2)}%`, '--v': `${(0.4 + r.depth * 0.9).toFixed(2)}%` }),
							}}
						/>
					</div>
				))}
				<span className="stm-swell__light" />
			</div>
			<svg className="stm-swell__rings" viewBox="0 0 900 507" preserveAspectRatio="none">
				{[0, 1, 2].map((i) => (
					<ellipse key={i} cx="576" cy="304" rx="65" ry="12" style={{ animationDelay: `${i * 0.24}s` }} />
				))}
			</svg>
		</div>
	);
}

// ---- colour field, still life, railway, stairs and a canvas in progress ----
export function ColourArt() {
	return (
		<div className="stm-art" aria-hidden="true">
			<svg className="stm-art__base" viewBox="0 0 400 300">
				<Defs id="colour" w={400} h={300} wob={11} />
				<rect width="400" height="300" fill="#a28570" />
				<g filter="url(#colour-wob)">
					<path d="M13 24Q150 9 383 21L387 153Q220 169 14 153Z" fill="#80758e" />
					<path d="M14 174Q204 156 382 176L387 282Q105 292 16 280Z" fill="#4f5357" />
					<path className="colour-blush" d="M13 24Q150 9 383 21L387 153Q220 169 14 153Z" fill="#c87873" />
				</g>
				<Finish id="colour" w={400} h={300} grain={0.2} streak={0.22} />
			</svg>
		</div>
	);
}

export function FruitArt() {
	return (
		<div className="stm-art" aria-hidden="true">
			<svg className="stm-art__base" viewBox="0 0 400 300">
				<Defs id="fruit" w={400} h={300} />
				<defs>
					<linearGradient id="fruit-wall" x2="0" y2="1">
						<stop stopColor="#35282c" />
						<stop offset="1" stopColor="#765544" />
					</linearGradient>
					<linearGradient id="fruit-bowl" x2="0" y2="1">
						<stop stopColor="#9d9794" />
						<stop offset="1" stopColor="#494f55" />
					</linearGradient>
					<radialGradient id="fruit-pear" cx="33%" cy="27%" r="77%">
						<stop stopColor="#c2a854" />
						<stop offset="1" stopColor="#5d633d" />
					</radialGradient>
					<radialGradient id="fruit-plum" cx="32%" cy="28%" r="76%">
						<stop stopColor="#b37268" />
						<stop offset="1" stopColor="#572c38" />
					</radialGradient>
				</defs>
				<rect width="400" height="300" fill="url(#fruit-wall)" />
				<g filter="url(#fruit-wob)">
					<path d="M0 209L400 194V300H0Z" fill="#805945" />
					<path d="M14 251Q112 219 226 239L400 254V300H19Z" fill="#a38475" opacity=".53" />
					<ellipse cx="197" cy="254" rx="147" ry="19" fill="#3b2928" opacity=".62" />
					<ellipse cx="195" cy="203" rx="119" ry="27" fill="#383637" stroke="#aa9b89" strokeWidth="5" />
					<path d="M107 188c0-22 14-27 22-42c5-13 8-22 19-19c12 3 11 15 15 28c6 17 22 29 15 43c-9 21-63 13-71-10Z" fill="url(#fruit-pear)" />
					<path d="M145 132q-1-10 7-18" fill="none" stroke="#47382b" strokeWidth="4" />
					<path d="M252 180c4-21 28-29 46-19c20 12 16 40-5 51c-25 8-46-4-41-32Z" fill="url(#fruit-plum)" />
					<path d="M278 164q-1-11-9-15" fill="none" stroke="#4e3732" strokeWidth="4" />
					<circle cx="132" cy="201" r="20" fill="url(#fruit-plum)" />
					<path d="M77 202Q193 238 315 202Q280 263 196 264Q106 259 77 202Z" fill="url(#fruit-bowl)" />
					<path d="M104 228Q189 261 285 226" fill="none" stroke="#c4b2a0" strokeWidth="3" opacity=".5" />
				</g>
				<Finish id="fruit" w={400} h={300} grain={0.17} streak={0.2} />
			</svg>
		</div>
	);
}

export function TrainArt() {
	return (
		<div className="stm-art" aria-hidden="true">
			<svg className="stm-art__base" viewBox="0 0 500 300">
				<Defs id="train" w={500} h={300} />
				<rect width="500" height="300" fill="#232c45" />
				<g filter="url(#train-wob)">
					<path d="M0 153Q62 112 127 133T243 148T399 126L500 119V300H0Z" fill="#394353" />
					<path d="M0 167Q118 139 173 181T352 154T500 148V300H0Z" fill="#25343d" />
					<path d="M0 230Q124 205 272 239T500 220V300H0Z" fill="#4c5a63" />
					<path d="M0 189H500V205H0Z" fill="#564b4b" />
					<path d="M22 195V276M170 195V276M326 195V276M477 195V276M22 260Q96 148 170 260Q248 148 326 260Q401 148 477 260" fill="none" stroke="#423c41" strokeWidth="12" />
					<path d="M0 188H500" stroke="#9c8170" strokeWidth="3" />
				</g>
				<Finish id="train" w={500} h={300} grain={0.16} streak={0.18} />
			</svg>
			<svg className="stm-art__react" viewBox="0 0 500 300">
				<defs>
					<linearGradient id="train-lamp">
						<stop stopColor="#ffeac4" stopOpacity=".46" />
						<stop offset="1" stopColor="#ffeac4" stopOpacity="0" />
					</linearGradient>
				</defs>
				<g className="train-crossing">
					<g id="train-carriages">
						<path d="M140 171L229 153V190Z" fill="url(#train-lamp)" className="train-lamp" />
						<path d="M16 182V165H58V182ZM62 182V163H100V182ZM103 182V158H119V166H137V159H142V182Z" fill="#23222b" stroke="#6d6262" strokeWidth="2" />
						<path d="M24 170h6m6 0h6m6 0h5m15-2h7m5 0h7m5 0h4m11-4h6" stroke="#b49163" strokeWidth="3" className="train-windows" />
						<path d="M13 183H143" stroke="#342c31" strokeWidth="4" />
						{[23, 52, 70, 94, 110, 132].map((x) => <circle key={x} cx={x} cy="185" r="3" fill="#292730" />)}
					</g>
					<use href="#train-carriages" x="-560" />
				</g>
			</svg>
		</div>
	);
}

export const STAIR_STEPS = 7;
export function StairsArt() {
	return (
		<div className="stm-art" aria-hidden="true">
			<svg className="stm-art__base" viewBox="0 0 400 300">
				<Defs id="stairs" w={400} h={300} />
				<rect width="400" height="300" fill="#50505e" />
				<g filter="url(#stairs-wob)">
					<path d="M0 47L400 2V106L0 162Z" fill="#6d6877" />
					<path d="M66 94V44q0-54 53-46h18V94Z" fill="#373745" />
					<path d="M285 300V121q0-63 72-67h43V300Z" fill="#353746" />
					<path d="M0 88L64 50V67L0 108Z" fill="#898393" opacity=".5" />
					{Array.from({ length: STAIR_STEPS + 1 }, (_, i) => {
						const x = 48 + i * 40;
						const y = 94 + i * 27;
						return (
							<g key={i}>
								<path d={`M${x - 58} ${y + 23}l58-23h40l-58 23Z`} fill={i % 2 ? '#a49288' : '#aa988c'} />
								<path d={`M${x - 58} ${y + 23}h40v32h-40Z`} fill="#63595f" />
								<path d={`M${x - 18} ${y + 23}l58-23v27l-58 23Z`} fill="#7c6d70" />
								<path d={`M${x} ${y}h40`} stroke="#cfb8a0" strokeWidth="2" opacity=".48" />
							</g>
						);
					})}
				</g>
				<Finish id="stairs" w={400} h={300} grain={0.17} streak={0.21} />
			</svg>
		</div>
	);
}

const LANDSCAPE_STROKES = [
	{ d: 'M31 162Q85 153 123 117T211 123T298 144T370 113', color: '#9c9c89', width: 14 },
	{ d: 'M13 191Q104 146 168 180T282 182T397 158', color: '#66796e', width: 25 },
	{ d: 'M8 215Q83 185 157 212T279 208T400 188', color: '#829283', width: 26 },
	{ d: 'M147 217Q220 209 270 220T383 216', color: '#adbcac', width: 13 },
	{ d: 'M33 268Q82 244 169 262T302 259T403 235', color: '#899783', width: 37 },
	{ d: 'M45 126Q91 115 128 124M217 102Q285 89 342 102', color: '#c3aa94', width: 5 },
	{ d: 'M61 246l10-14m-2 14 13-7m240 14 13-14m-4 12 14-6', color: '#54675d', width: 3 },
];
export function BlankArt() {
	return (
		<div className="stm-art" aria-hidden="true">
			<svg className="stm-art__base" viewBox="0 0 400 300">
				<Defs id="blank" w={400} h={300} wob={4} />
				<defs>
					<pattern id="blank-grid" width="32" height="32" patternUnits="userSpaceOnUse">
						<path d="M32 0H0V32" fill="none" stroke="#604e42" strokeWidth=".7" opacity=".3" />
					</pattern>
				</defs>
				<rect width="400" height="300" fill="#c5b9a1" />
				<rect x="20" y="12" width="360" height="276" fill="url(#blank-grid)" className="blank-grid" />
				<Finish id="blank" w={400} h={300} grain={0.25} streak={0.12} />
			</svg>
			<svg className="stm-art__react" viewBox="0 0 400 300">
				<g fill="none" strokeLinecap="round" opacity=".84">
					{LANDSCAPE_STROKES.map(({ d, color, width }, i) => (
						<path key={d} className="blank-stroke" d={d} pathLength="1" stroke={color} strokeWidth={width} style={{ transitionDelay: `${i * 0.36}s` }} />
					))}
				</g>
			</svg>
		</div>
	);
}
