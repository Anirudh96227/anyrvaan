import { useEffect, useState, type CSSProperties } from 'react';
import './page-fx.css';

// Steal the Moon v4: the whole page changes with the world the moon is hanging in.
// sea: water fills the screen from the bottom, then drains   snow: soft snow at the edges
// dunes: blowing sand haze                                   city: neon glow at the edges
// aquarium: drifting bubbles and caustic light
// All of it is fixed, pointer-events: none, aria-hidden, and moves with transform and opacity only.
// A layer that is leaving stays mounted for the length of its exit so the water can drain.

export type World = 'sea' | 'snow' | 'dunes' | 'city' | 'aquarium';
type Layer = { key: number; world: World; leaving: boolean };

const EXIT_MS = 3400;
const v = (o: Record<string, string | number>) => o as unknown as CSSProperties;

// small seeded generator, so the server and the browser draw the same particles
function rng(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const r1 = rng(5);
const SEA_BUBBLES = Array.from({ length: 9 }, (_, i) => ({ i, x: 6 + r1() * 88, s: 6 + r1() * 14, dur: 5 + r1() * 5, d: -r1() * 9, sway: (r1() - 0.5) * 60 }));
const SNOW_FLAKES = Array.from({ length: 34 }, (_, i) => {
	const left = i % 2 === 0;
	return { i, x: left ? r1() * 13 : 87 + r1() * 13, s: 2 + r1() * 4.5, dur: 9 + r1() * 9, d: -r1() * 18, dx: (r1() - 0.5) * 90, o: 0.45 + r1() * 0.45 };
});
const SAND = Array.from({ length: 16 }, (_, i) => ({ i, y: 8 + r1() * 86, w: 50 + r1() * 130, dur: 3.5 + r1() * 4, d: -r1() * 8, o: 0.25 + r1() * 0.4 }));
const AQUA_BUBBLES = Array.from({ length: 18 }, (_, i) => ({ i, x: r1() * 100, s: 6 + r1() * 18, dur: 8 + r1() * 8, d: -r1() * 16, sway: (r1() - 0.5) * 80 }));

// repeating textures drawn once by the browser from an SVG filter, then slid around with transform
const svgUrl = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const CAUSTIC = svgUrl(
	`<svg xmlns="http://www.w3.org/2000/svg" width="560" height="560"><filter id="c" x="0" y="0" width="560" height="560" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="0.02 0.028" numOctaves="2" seed="11" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.74  0 0 0 0 0.97  0 0 0 0 1  1 0 0 0 0"/><feComponentTransfer><feFuncA type="table" tableValues="0 0 0 0 0 0 0 0 0.2 1 0.2 0 0 0 0 0 0 0 0"/></feComponentTransfer></filter><rect width="560" height="560" filter="url(#c)"/></svg>`
);
const SANDHAZE = svgUrl(
	`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600"><filter id="s" x="0" y="0" width="1200" height="600" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency="0.0028 0.011" numOctaves="3" seed="3" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.95  0 0 0 0 0.68  0 0 0 0 0.38  2.2 0 0 0 -0.78"/></filter><rect width="1200" height="600" filter="url(#s)"/></svg>`
);

function Sea() {
	// one wavy edge, two periods wide; sliding it by half its width loops seamlessly
	const wave = 'M0,42Q300,6 600,42T1200,42T1800,42T2400,42V80H0Z';
	const wave2 = 'M0,46Q300,74 600,46T1200,46T1800,46T2400,46V80H0Z';
	return (
		<div className="fx-sea">
			<div className="fx-sea__surface">
				<svg className="fx-sea__wave fx-sea__wave--back" viewBox="0 0 2400 80" preserveAspectRatio="none" focusable="false">
					<path d={wave2} />
				</svg>
				<svg className="fx-sea__wave fx-sea__wave--front" viewBox="0 0 2400 80" preserveAspectRatio="none" focusable="false">
					<path d={wave} />
				</svg>
			</div>
			<div className="fx-sea__body" />
			<div className="fx-sea__caustic" style={{ backgroundImage: CAUSTIC }} />
			{SEA_BUBBLES.map((b) => (
				<span key={b.i} className="fx-bubble" style={{ left: `${b.x.toFixed(1)}%`, width: b.s, height: b.s, ...v({ '--dur': `${b.dur.toFixed(1)}s`, '--d': `${b.d.toFixed(1)}s`, '--sx': `${b.sway.toFixed(0)}px` }) }} />
			))}
		</div>
	);
}
function Snow() {
	return (
		<div className="fx-snow">
			<div className="fx-snow__veil" />
			<div className="fx-snow__drift" />
			{SNOW_FLAKES.map((s) => (
				<span key={s.i} className="fx-flake" style={{ left: `${s.x.toFixed(1)}%`, width: s.s, height: s.s, ...v({ '--dur': `${s.dur.toFixed(1)}s`, '--d': `${s.d.toFixed(1)}s`, '--dx': `${s.dx.toFixed(0)}px`, '--o': s.o.toFixed(2) }) }} />
			))}
		</div>
	);
}
function Dunes() {
	return (
		<div className="fx-dunes">
			<div className="fx-dunes__tint" />
			<div className="fx-dunes__haze fx-dunes__haze--a" style={{ backgroundImage: SANDHAZE }} />
			<div className="fx-dunes__haze fx-dunes__haze--b" style={{ backgroundImage: SANDHAZE }} />
			{SAND.map((g) => (
				<span key={g.i} className="fx-grain" style={{ top: `${g.y.toFixed(1)}%`, width: g.w, ...v({ '--dur': `${g.dur.toFixed(1)}s`, '--d': `${g.d.toFixed(1)}s`, '--o': g.o.toFixed(2) }) }} />
			))}
		</div>
	);
}
function City() {
	return (
		<div className="fx-city">
			<div className="fx-city__glow fx-city__glow--a" />
			<div className="fx-city__glow fx-city__glow--b" />
			<div className="fx-city__floor" />
		</div>
	);
}
function Aquarium() {
	return (
		<div className="fx-aqua">
			<div className="fx-aqua__tint" />
			<div className="fx-aqua__caustic fx-aqua__caustic--a" style={{ backgroundImage: CAUSTIC }} />
			<div className="fx-aqua__caustic fx-aqua__caustic--b" style={{ backgroundImage: CAUSTIC }} />
			{AQUA_BUBBLES.map((b) => (
				<span key={b.i} className="fx-bubble fx-bubble--tall" style={{ left: `${b.x.toFixed(1)}%`, width: b.s, height: b.s, ...v({ '--dur': `${b.dur.toFixed(1)}s`, '--d': `${b.d.toFixed(1)}s`, '--sx': `${b.sway.toFixed(0)}px` }) }} />
			))}
		</div>
	);
}

function FxLayer({ world, leaving }: { world: World; leaving: boolean }) {
	// mount in the "out" state, then flip to "in" so the entrance transitions actually run
	const [entered, setEntered] = useState(false);
	useEffect(() => {
		let a = 0,
			b = 0;
		a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setEntered(true))));
		return () => {
			cancelAnimationFrame(a);
			cancelAnimationFrame(b);
		};
	}, []);
	return (
		<div className={`stm-fx stm-fx--${world}`} data-in={entered && !leaving ? 'true' : 'false'} aria-hidden="true">
			{world === 'sea' && <Sea />}
			{world === 'snow' && <Snow />}
			{world === 'dunes' && <Dunes />}
			{world === 'city' && <City />}
			{world === 'aquarium' && <Aquarium />}
		</div>
	);
}

export default function PageFX({ active }: { active: World | null }) {
	const [layers, setLayers] = useState<Layer[]>([]);
	useEffect(() => {
		setLayers((ls) => {
			const next = ls.map((l) => (l.leaving ? l : { ...l, leaving: true }));
			if (active) next.push({ key: (ls.at(-1)?.key ?? 0) + 1, world: active, leaving: false });
			return next;
		});
		// whatever is leaving is removed once its exit has finished; one timer, always cleared
		const t = window.setTimeout(() => setLayers((ls) => ls.filter((l) => !l.leaving)), EXIT_MS);
		return () => clearTimeout(t);
	}, [active]);
	return (
		<>
			{layers.map((l) => (
				<FxLayer key={l.key} world={l.world} leaving={l.leaving} />
			))}
		</>
	);
}
