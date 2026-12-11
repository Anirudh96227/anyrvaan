import { useEffect, useRef, useState, type CSSProperties } from 'react';
import './how-we-make.css';

const boxWidth = 1280;
const boxHeight = 720;
const floor = 640;
const beatHeight = 0.65;
const pickBeat = 4;
const stopBeat = 3;

const chapters = [
	{ label: '', wall: '#f2c4cc', floor: '#bfe0cf', origin: [640, 230], copy: [
		'this is how/we make *things*', 'six rules/we follow *most* of them',
	] },
	{ label: '01  measure twice  render once', wall: '#f2d48c', floor: '#7d9cc9', origin: [960, 650], copy: [
		'measure *once*', 'measure *twice*', 'then *cross*', 'render only when/it gets *boring*',
	] },
	{ label: '02  the parrot talks  you pick one', wall: '#f6bfa6', floor: '#9ed1cd', origin: [0, 0], copy: [
		'*one* idea', '*ten* ideas', '*fifty* ideas', 'all of them/*brilliant*', '*you* pick one', 'the other forty nine/are still *talking*',
	] },
	{ label: '03  know when to stop', wall: '#bcdcc2', floor: '#86a56b', origin: [640, 270], copy: [
		'*faster*', '*faster*', '*faster*', '~~faster~~/*stop*', 'the answer was/right *above* us', 'it was there/the *whole* time',
	] },
	{ label: '04  show your seams', wall: '#cfc2e8', floor: '#f1e6d2', origin: [640, 410], copy: [
		'neat on the/*outside*', '*honest* on/the inside', 'it is not ~~perfect~~/it is *finished*',
	] },
	{ label: '05  play first', wall: '#a9cbe8', floor: '#f2c4cc', origin: [760, 640], copy: [
		'before the *plan*', 'before the *polish*', '*one* scribble', 'one *more*', 'ok *twelve*',
	] },
	{ label: '06  the human decides  the machines help', wall: '#1d2452', floor: '#3a2a55', origin: [0, 0], copy: [
		'the machines/*help*', 'the human/*decides*', 'made by hand/*mostly*',
	] },
];

const beats = chapters.flatMap(({ copy }, chapter) =>
	copy.map((_, local) => ({ chapter, local })),
);

const imageSrc = (name: string) => `/about/how-we-make/${name}.webp`;

function random(seed: number) {
	const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return value - Math.floor(value);
}

type CastMember = 'heron' | 'macaw' | 'owl' | 'otter';
type Sprite = {
	name: string;
	x: number;
	y: number;
	height: number;
	shadow?: boolean;
	mirror?: boolean;
	angle?: number;
	anchor?: 'top';
	pop?: number;
	glow?: boolean;
};

const cast = {
	heron: { x: 330, height: 400 },
	macaw: { x: 545, height: 300 },
	owl: { x: 735, height: 300 },
	otter: { x: 950, height: 210 },
};
const neutral = (['heron', 'macaw', 'owl', 'otter'] as const).map((name) => puppet(name));
const squawks = ['squawk-1', 'squawk-2', 'squawk-3', 'squawk-3', 'lean'];
const beaks = [{ x: 490, y: 400 }, { x: 490, y: 400 }, { x: 490, y: 410 }];

function puppet(member: CastMember, pose = 'neutral', overrides: Partial<Sprite> = {}): Sprite {
	return { name: `${member}-${pose}`, y: floor, shadow: true, ...cast[member], ...overrides };
}

function prop(name: string, x: number, y: number, height: number, overrides: Partial<Sprite> = {}): Sprite {
	return { name: `prop-${name}`, x, y, height, ...overrides };
}

const coins = Array.from({ length: 9 }, (_, index) => prop('coin', 380, floor - index * 13, 34));
const drawing = prop('drawing', 760, 700, 120);
const drawings = [drawing, ...Array.from({ length: 11 }, (_, index) => prop(
	'drawing',
	240 + (index % 4) * 245 + random(index * 5) * 70,
	350 + Math.floor(index / 4) * 160 + random(index * 5 + 1) * 45,
	90 + random(index * 5 + 2) * 40,
	{ angle: random(index * 5 + 3) * 28 - 14 },
))];
const slips = Array.from({ length: 50 }, (_, index) => ({
	x: 520 + 720 * random(index),
	y: 260 + 440 * random(index + 50),
	angle: random(index + 100) * 36 - 18,
}));
const stars = Array.from({ length: 40 }, (_, index) => ({
	x: random(index + 200),
	y: random(index + 240),
}));

type Scene = { beat: number; step: number; wipe: number; reveal: number; autoPick: boolean };

function sceneAt(position: number): Scene {
	const beat = Math.min(beats.length - 1, Math.floor(position));
	const progress = Math.min(1, position - beat);
	const { chapter, local } = beats[beat];
	const reveal = chapter === 2 && local < 3 ? Math.floor(progress * [2, 11, 42][local])
		: chapter === 5 && local === 4 ? Math.floor(progress * 13) : 0;
	return {
		beat, reveal,
		step: Math.floor(progress * 6),
		wipe: chapter > 0 && local === 0 ? Math.min(8, Math.floor(progress * 16)) : 8,
		autoPick: chapter === 2 && (local > pickBeat || (local === pickBeat && progress > 0.7)) || chapter > 2,
	};
}

// Multiplication has its own discrete reveal ticks. Poses and boil still use six steps per beat.
function slipCount(local: number, reveal: number) {
	return [1, 1 + Math.min(9, reveal), 10 + Math.min(40, reveal)][local] ?? 50;
}

function spritesFor(chapter: number, local: number, step: number, reveal: number, reduced: boolean): Sprite[] {
	switch (chapter) {
		case 0:
			return local === 0 ? neutral : [...neutral, prop('note', 640, 330, 210, {
				anchor: 'top', angle: -3, pop: reduced ? 1 : Math.min(1, 0.6 + step * 0.4),
			})];
		case 1:
			if (local < 2) return [puppet('heron', local === 0 ? 'measure-a' : 'measure-b', { x: 440 })];
			if (local === 2) return [{ name: 'cast-bridge', x: 640, y: 650, height: 230 }];
			return [
				prop('film-strip', 960, 700, 110),
				puppet('heron', 'neutral', { x: 900 }), puppet('macaw', 'neutral', { x: 1010 }),
				puppet('owl', 'neutral', { x: 1110 }), puppet('otter', 'neutral', { x: 1210, height: 180 }),
			];
		case 2:
			// After the pick the parrot is tiny in the far corner, still going.
			if (local > pickBeat) return [puppet('macaw', step % 2 === 0 ? 'squawk-1' : 'squawk-2', { x: 1215, height: 90 })];
			return [puppet('macaw', squawks[local], { x: 380, height: 320 })];
		case 3:
			if (local === 0) return [...coins.slice(0, 2), puppet('otter', 'skate-fast', { x: 820 }), puppet('owl', 'pour-coins', { x: 300 })];
			if (local === 1) return [...coins.slice(0, 5), puppet('otter', 'skate-fast', { x: 520, mirror: true }), puppet('macaw', 'grab-scissors', { x: 1000 })];
			if (local === 2) return [...coins, puppet('otter', 'skate-fast', { x: 1080 }), puppet('macaw', 'grab-scissors', { x: 700, mirror: true })];
			if (local === stopBeat) return [...coins, puppet('owl', 'whistle', { x: 640, height: 320 }), puppet('macaw', 'frozen', { x: 400 }), puppet('otter', 'neutral', { x: 900 })];
			return [...neutral.slice(0, 2), puppet('owl', 'lean'), neutral[3], prop('design', 640, 150, 230, {
				anchor: 'top', angle: reduced ? 0 : (step % 2 === 0 ? -4 : 4),
			})];
		case 4:
			return [puppet('heron', 'jacket', { x: 300 })];
		case 5: {
			const group = [puppet('otter', local === 0 ? 'scribble-a' : 'scribble-b', { x: 640, height: 230 })];
			if (local > 0) group.push(puppet('heron', 'lean'), puppet('macaw', 'lean', { x: 470 }), puppet('owl', 'lean', { x: 930 }));
			if (local === 2) return [drawing, ...group];
			if (local === 3) return [drawing, drawings[1], ...group];
			if (local === 4) {
				const papers = reduced ? drawings : drawings.slice(0, reveal + 1).map((paper, index) => ({
					...paper, pop: index === reveal && index > 0 ? 0.6 : 1,
				}));
				return [...papers, ...group];
			}
			return group;
		}
		case 6:
			if (local === 0) return [
				puppet('macaw', 'pins', { x: 470 }), puppet('heron', step % 2 === 0 ? 'sew-a' : 'sew-b', { x: 300 }),
				puppet('owl', 'beam-up'), neutral[3],
			];
			if (local === 1) return [
				puppet('heron', 'lean'), puppet('macaw', 'lean'), puppet('owl', 'lean'),
				puppet('otter', 'show', { height: 230 }), prop('drawing', 950, 430, 150, { glow: true }),
			];
			return [{ name: 'cast-float', x: 640, y: floor - (reduced ? 0 : step * 12), height: 260 }];
		default:
			return [];
	}
}

const chapterImages = chapters.map(({ copy }, chapter) => {
	const images = new Set(copy.flatMap((_, local) =>
		[0, 1, 6].flatMap((step) => spritesFor(chapter, local, step, 12, false).map(({ name }) => name)),
	));
	if (chapter === 2) ['prop-slip', 'prop-slip-circled', 'otter-boat'].forEach((name) => images.add(name));
	if (chapter === 4) ['prop-jacket-out', 'prop-jacket-in'].forEach((name) => images.add(name));
	return images;
});

function Art({ name, className, style }: { name: string; className?: string; style?: CSSProperties }) {
	return <img src={imageSrc(name)} loading="lazy" decoding="async" alt="" className={className} style={style} />;
}

function boil(globalStep: number, item: number, still: boolean) {
	const seed = (globalStep * 128 + item) * 3;
	return still ? { dx: 0, dy: 0, angle: 0 } : {
		dx: (random(seed) - 0.5) * 3,
		dy: (random(seed + 1) - 0.5) * 3,
		angle: (random(seed + 2) - 0.5) * 1.2,
	};
}

function SpriteImage({ sprite, motion }: { sprite: Sprite; motion: ReturnType<typeof boil> }) {
	const { name, height, shadow, mirror, angle = 0, pop = 1, glow, anchor } = sprite;
	const x = sprite.x + motion.dx;
	const y = sprite.y + motion.dy;
	const offset = anchor === 'top' ? '0%' : '-100%';
	return (
		<>
			{shadow && <div className="hwm-shadow" style={{ left: x, top: y, width: height * 0.42 }} />}
			<Art name={name} className={glow ? 'hwm-art hwm-glow' : 'hwm-art'} style={{
				left: x, top: y, height, transformOrigin: anchor === 'top' ? 'center top' : undefined,
				transform: `translate(-50%, ${offset}) rotate(${angle + motion.angle}deg) scale(${mirror ? -pop : pop}, ${pop})`,
			}} />
		</>
	);
}

function Sentence({ copy, reduced }: { copy: string; reduced: boolean }) {
	const parts = copy.split(/(\*[^*]+\*|~~[^~]+~~|\/)/).filter(Boolean);
	const length = parts.join('').replace(/[*~/]/g, '').length;
	const [count, setCount] = useState(0);

	useEffect(() => {
		if (reduced) return;
		const start = performance.now();
		let frame = requestAnimationFrame(function type(now) {
			const progress = Math.min(1, (now - start) / 420);
			setCount(Math.floor(progress * length));
			if (progress < 1) frame = requestAnimationFrame(type);
		});
		return () => cancelAnimationFrame(frame);
	}, [length, reduced]);

	let remaining = reduced ? length : count;
	return (
		<>
			{parts.map((part, index) => {
				if (remaining <= 0) return null;
				if (part === '/') return <br key={index} />;
				const word = part.replace(/[*~]/g, '');
				const shown = word.slice(0, remaining);
				remaining -= word.length;
				if (part.startsWith('*')) return <strong key={index} className="hwm-key">{shown}</strong>;
				if (part.startsWith('~~')) return <span key={index} className="hwm-strike" style={{
					'--hwm-strike': shown.length / word.length,
				} as CSSProperties}>{shown}</span>;
				return shown;
			})}
			{!reduced && <span className="hwm-caret" />}
		</>
	);
}

type Geometry = { width: number; height: number; scale: number; left: number; top: number };

function measure(width: number, height: number): Geometry {
	const narrow = width < 700;
	// Desktop: the box bottom sits at 84% of the stage so the floor reads as a real stage floor (about a quarter of the screen).
	const scale = narrow ? width / boxWidth * 1.35 : Math.min(width / boxWidth, height * 0.8 / boxHeight);
	return { width, height, scale, left: (width - boxWidth * scale) / 2, top: height * (narrow ? 0.74 : 0.84) - boxHeight * scale };
}

type Choice = { index: number; drifting: boolean };
const defaultChoice = 16;

function slipX(x: number, geometry: Geometry | null) {
	return geometry && geometry.width < 700 ? 520 + (x - 520) * (480 / 720) : x;
}

function Ideas({ local, reveal, globalStep, reduced, active, choice, pick, geometry }: {
	local: number;
	reveal: number;
	globalStep: number;
	reduced: boolean;
	active: boolean;
	choice: Choice | null;
	pick: (index: number) => void;
	geometry: Geometry | null;
}) {
	const choosing = local === pickBeat;
	const picked = local >= pickBeat ? choice : null;
	const count = slipCount(local, reduced ? 50 : reveal);
	const beak = beaks[local];
	const firstNew = [0, 1, 10][local] ?? count;
	const exit = geometry ? (geometry.width - geometry.left) / geometry.scale + 180 : boxWidth + 180;

	return slips.slice(0, count).map((slip, index) => {
		const selected = picked?.index === index;
		const leaving = picked !== null && !selected;
		if (leaving && (!picked.drifting || reduced)) return null;
		const motion = boil(globalStep, index + 32, reduced);
		const popping = !reduced && !!beak && index >= firstNew && index === count - 1
			&& (local === 0 ? reveal === 0 : reveal <= [1, 9, 40][local]);
		const { x, y } = popping ? beak : slip;
		const style = {
			left: leaving ? exit : (popping ? x : slipX(x, geometry)) + motion.dx,
			top: y + motion.dy,
			height: selected ? 100 : 60,
			transform: `translate(-50%, -50%) rotate(${slip.angle + motion.angle}deg) scale(${popping ? 0.6 : 1})`,
		};
		return (
			<div key={index} className="hwm-idea">
				{choosing && active ? (
					<button type="button" className="hwm-control hwm-slip" data-leaving={leaving}
						aria-label={`Pick idea ${index + 1}`} disabled={leaving} aria-hidden={leaving || undefined}
						aria-disabled={selected || undefined} style={style} onClick={() => pick(index)}>
						<Art name={selected ? 'prop-slip-circled' : 'prop-slip'} />
					</button>
				) : <Art name={selected ? 'prop-slip-circled' : 'prop-slip'} className="hwm-slip" style={style} />}
				{selected && <div className="hwm-boat" aria-hidden="true">
					<SpriteImage sprite={puppet('otter', 'boat', { x: slipX(slip.x, geometry), y: slip.y, height: 200, shadow: false })} motion={motion} />
				</div>}
			</div>
		);
	});
}

function Jacket({ inside, active, toggle, motion }: {
	inside: boolean; active: boolean; toggle: () => void; motion: ReturnType<typeof boil>;
}) {
	const style = {
		left: 640 + motion.dx, top: 560 + motion.dy,
		transform: `translate(-50%, -100%) rotate(${motion.angle}deg)`,
	};
	if (!active) return <Art name={inside ? 'prop-jacket-in' : 'prop-jacket-out'} className="hwm-art" style={{ ...style, height: 300 }} />;

	return (
		<button type="button" className="hwm-control hwm-jacket" style={style} aria-pressed={inside}
			aria-label="Turn the jacket inside out"
			onPointerEnter={(event) => { if (event.pointerType === 'mouse') toggle(); }}
			onPointerLeave={(event) => { if (event.pointerType === 'mouse') toggle(); }}
			onClick={toggle}>
			<Art name="prop-jacket-out" className="hwm-jacket-out" />
			<Art name="prop-jacket-in" className="hwm-jacket-in" />
		</button>
	);
}

function SetLayer({ chapter, local, step, reveal, globalStep, reduced, geometry, radius, active, choice, pick, jacketOverride, toggleJacket }: {
	chapter: number;
	local: number;
	step: number;
	reveal: number;
	globalStep: number;
	reduced: boolean;
	geometry: Geometry | null;
	radius?: string;
	active: boolean;
	choice: Choice | null;
	pick: (index: number) => void;
	jacketOverride: boolean;
	toggleJacket: () => void;
}) {
	const colors = chapters[chapter];
	const frozen = chapter === 3 && local === stopBeat;
	const still = frozen || reduced;
	const designMotion = boil(globalStep, 4, still);
	const final = chapter === 6 && local === 2;
	const sprites = spritesFor(chapter, local, step, reveal, reduced);
	const style = { '--hwm-wall': colors.wall, '--hwm-floor': colors.floor, clipPath: radius } as CSSProperties;

	return (
		<div className="hwm-set" style={style} aria-hidden={!active || undefined}>
			<div className="hwm-ground" data-canyon={chapter === 1} aria-hidden="true">
				<div className="hwm-bank" /><div className="hwm-bank" />
			</div>
			{final && <div className="hwm-stars" aria-hidden="true">
				{stars.map(({ x, y }, index) => <span key={index} className="hwm-star" style={{
					left: `${x * 100}%`, top: `${y * 100}%`,
					opacity: reduced || (index + step) % 2 === 0 ? 1 : 0.25,
				}} />)}
			</div>}
			{chapter === 3 && local >= 4 && <div className="hwm-thread" aria-hidden="true" style={{
				left: `calc(50% + var(--hwm-scale) * ${designMotion.dx}px)`,
				height: `calc(var(--hwm-box-top) + var(--hwm-scale) * ${150 + designMotion.dy}px)`,
			}} />}
			<div className="hwm-box">
				<div className="hwm-scenery" aria-hidden="true">
					{chapter === 6 && <div className="hwm-beam" style={{
						opacity: final ? (reduced ? 0 : 1 - Math.min(step, 5) / 5) : 1,
					}} />}
					{chapter === 4 && local === 2 && <svg className="hwm-seam" viewBox="0 0 1280 720">
						<defs><mask id="hwm-seam-mask">
							<path d="M0 200 C180 80 340 430 630 310 S980 145 1280 260" pathLength="1"
								fill="none" stroke="white" strokeWidth="8" strokeDasharray="1" strokeDashoffset={reduced ? 0 : 1 - Math.min(step, 5) / 5} />
						</mask></defs>
						<path d="M0 200 C180 80 340 430 630 310 S980 145 1280 260" mask="url(#hwm-seam-mask)"
							fill="none" stroke="#c8365a" strokeWidth="4" strokeDasharray="14 10" />
					</svg>}
					{sprites.map((sprite, index) => {
						// The growing pile is behind the cast. Keep each puppet in the same slot as papers appear.
						const item = chapter === 5 && sprite.shadow ? 16 + sprites.length - 1 - index : index;
						return <SpriteImage key={item} sprite={sprite} motion={boil(globalStep, item, still)} />;
					})}
				</div>
				{chapter === 2 && <Ideas {...{ local, reveal, globalStep, reduced, choice, pick, active, geometry }} />}
				{chapter === 4 && <Jacket inside={(local > 0) !== jacketOverride} active={active} toggle={toggleJacket} motion={boil(globalStep, 32, still)} />}
			</div>
			<div className="hwm-felt" aria-hidden="true" />
			{frozen && <div className="hwm-cool" aria-hidden="true" />}
		</div>
	);
}

export default function HowWeMake() {
	const track = useRef<HTMLDivElement>(null);
	const stage = useRef<HTMLDivElement>(null);
	const [geometry, setGeometry] = useState<Geometry | null>(null);
	const [scene, setScene] = useState(() => sceneAt(0));
	const [reduced, setReduced] = useState(false);
	const [choice, setChoice] = useState<Choice | null>(null);
	const [jacketOverride, setJacketOverride] = useState(false);
	const [whistling, setWhistling] = useState(false);
	const whistleTimer = useRef<number | undefined>(undefined);
	const preloaded = useRef(new Set<string>());

	const beat = beats[scene.beat];
	const { chapter } = beat;
	const local = whistling && chapter === 3 ? stopBeat : beat.local;
	const step = reduced ? 0 : scene.step;
	const previous = chapter - 1;
	const wiping = !reduced && geometry !== null && scene.wipe < 8;
	const selected = choice ?? (scene.autoPick ? { index: defaultChoice, drifting: chapter === 2 } : null);

	useEffect(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		const update = () => setReduced(preference.matches);
		update();
		preference.addEventListener('change', update);
		return () => preference.removeEventListener('change', update);
	}, []);

	useEffect(() => {
		const scrollTrack = track.current;
		const viewport = stage.current;
		if (!scrollTrack || !viewport) return;
		let frame = 0;
		let height = 0;
		const requestUpdate = () => {
			if (frame) return;
			frame = requestAnimationFrame(() => {
				frame = 0;
				if (!height) return;
				const next = sceneAt(Math.max(0, -scrollTrack.getBoundingClientRect().top / (height * beatHeight)));
				setScene((current) => current.beat === next.beat && current.step === next.step
					&& current.wipe === next.wipe && current.reveal === next.reveal
					&& current.autoPick === next.autoPick ? current : next);
			});
		};
		const resize = new ResizeObserver(([{ contentRect }]) => {
			height = contentRect.height;
			setGeometry(contentRect.width > 0 && height > 0 ? measure(contentRect.width, height) : null);
			requestUpdate();
		});
		resize.observe(viewport);
		window.addEventListener('scroll', requestUpdate, { passive: true });
		return () => {
			resize.disconnect();
			window.removeEventListener('scroll', requestUpdate);
			cancelAnimationFrame(frame);
			window.clearTimeout(whistleTimer.current);
		};
	}, []);

	useEffect(() => {
		for (const name of chapterImages[chapter + 1] ?? []) {
			if (preloaded.current.has(name)) continue;
			preloaded.current.add(name);
			const image = new Image();
			image.decoding = 'async';
			image.src = imageSrc(name);
		}
	}, [chapter]);

	useEffect(() => {
		if (scene.autoPick) setChoice((current) => current ?? { index: defaultChoice, drifting: chapter === 2 });
	}, [scene.autoPick, chapter]);

	useEffect(() => {
		if (!choice?.drifting) return;
		const timer = window.setTimeout(() => setChoice({ index: choice.index, drifting: false }), 600);
		return () => window.clearTimeout(timer);
	}, [choice]);

	function pick(index: number) {
		if (!selected) setChoice((current) => current ?? { index, drifting: !reduced });
	}

	function whistle() {
		setWhistling(true);
		window.clearTimeout(whistleTimer.current);
		whistleTimer.current = window.setTimeout(() => setWhistling(false), 1200);
	}

	const toggleJacket = () => setJacketOverride((value) => !value);
	const pickedSlip = slips[selected?.index ?? defaultChoice];
	const origin = previous === 2 ? [slipX(pickedSlip.x, geometry), pickedSlip.y] : chapters[previous]?.origin;
	const radius = wiping && geometry && origin && `circle(${Math.hypot(geometry.width, geometry.height) * scene.wipe / 7}px at ${geometry.left + origin[0] * geometry.scale}px ${geometry.top + origin[1] * geometry.scale}px)`;
	const hint = chapter === 2 && local === pickBeat ? 'tap a slip' : chapter === 4 && local === 1 ? 'turn it inside out' : '';
	const textScale = chapter === 3 && local < stopBeat ? [1, 1.35, 1.8][local] : 1;

	return (
		<div className="hwm-track" ref={track} style={{ height: `${100 + beats.length * 65}svh` }}>
			<ol className="hwm-sr-only">{chapters.slice(1).map(({ label }) => <li key={label}>{label}</li>)}</ol>
			<div className="hwm-stage" ref={stage} style={geometry ? {
				'--hwm-scale': geometry.scale,
				'--hwm-box-top': `${geometry.top}px`,
			} as CSSProperties : undefined}>
				{wiping && <SetLayer key={previous} chapter={previous} local={chapters[previous].copy.length - 1} step={5}
					reveal={50} globalStep={scene.beat * 6 - 1} active={false} {...{ reduced, geometry, choice: selected, pick, jacketOverride, toggleJacket }} />}
				<SetLayer key={chapter} {...{ chapter, local, step, reduced, geometry, pick, jacketOverride, toggleJacket }}
					reveal={scene.reveal} globalStep={scene.beat * 6 + step} active choice={selected} radius={radius || undefined} />
				<div className="hwm-text" data-night={chapter === 6} aria-hidden="true">
					{chapters[chapter].label && <p className="hwm-label">{chapters[chapter].label}</p>}
					<p className="hwm-sentence" style={{ '--hwm-text-scale': textScale } as CSSProperties}>
						<Sentence key={`${scene.beat}-${local}-${reduced}`} copy={chapters[chapter].copy[local]} reduced={reduced} />
					</p>
					{hint && <p className="hwm-hint">{hint}</p>}
						{chapter === 5 && local === 4 && <svg className="hwm-scrawl" viewBox="0 0 400 140" preserveAspectRatio="none" aria-hidden="true">
							{['M6 70 C60 10 90 130 150 60 S240 20 270 90 S350 120 394 40', 'M10 110 C80 60 120 120 200 80 S300 30 390 100', 'M20 30 C90 90 160 10 230 50 S330 80 380 20']
								.slice(0, reduced ? 3 : Math.min(3, Math.max(1, step - 1))).map((d, i) => <path key={i} d={d} stroke={['#e2803b', '#4f8fd6', '#7bb55a'][i]} />)}
						</svg>}
				</div>
				{chapter === 3 && (
					<button className="hwm-control hwm-whistle" type="button" aria-label="Blow the whistle" onClick={whistle}>
						<svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="currentColor"
							strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
							<path d="M10 10h15v5l-9 2a6.5 6.5 0 1 1-6-7ZM18 10v3h4" />
							<circle cx="9.5" cy="16.5" r="2.5" />
						</svg>
					</button>
				)}
			</div>
		</div>
	);
}
