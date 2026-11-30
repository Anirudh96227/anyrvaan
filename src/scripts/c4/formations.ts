import type { MusicChannel } from '../../data/kshyv-aum';
import atlas from '../../data/kshyv-aum-atlas.json';

export type GridTarget = [id: string, x: number, y: number, size: number];
export type Point = [x: number, y: number];
export type Metrics = {
	width: number;
	height: number;
	travel: number;
	ratio: number;
	compact: boolean;
	constrained: boolean;
	canvasInsets: Point;
	targets: GridTarget[];
};
export type FieldInput = {
	metrics?: Metrics;
	raw: number;
	visible: boolean;
	paused: boolean;
	hover: Point | null;
	click?: Point;
	snap: boolean;
};

const tau = 2 * Math.PI;
export const clamp = (n: number) => Math.min(1, Math.max(0, n));

// The same standing wave the plate draws, sampled in card space so the covers answer to it.
export function plateWave(x: number, y: number, span: number, mode: number, elapsed: number) {
	const r = Math.hypot(x, y) / Math.max(1, span) * 2;
	const theta = Math.atan2(y, x);
	const arg = Math.max(Math.abs(mode * r * 3.4), .9);
	const bessel = Math.sqrt(2 / (Math.PI * arg)) * Math.cos(arg - mode * 1.5707963 - .7853982);
	return bessel * Math.cos(mode * theta) * Math.cos(elapsed * .9);
}

// How many covers drift in the opening. The rest arrive as the figure gathers.
export const driftCount = (compact: boolean) => compact ? 8 : 14;

// The opening pose: a jittered grid, not a random scatter. Each cover owns a cell and may wander
// only inside that cell's slack, so two can drift close enough to almost graze but never overlap.
// Deterministic per index, so the field never reshuffles between loads.
export function driftPose(i: number, w: number, h: number, compact: boolean, elapsed: number, mode: number) {
	const hashA = Math.sin((i + 1) * 12.9898) * 43758.5453;
	const hashB = Math.sin((i + 1) * 78.233) * 12345.6789;
	const rx = hashA - Math.floor(hashA);
	const ry = hashB - Math.floor(hashB);

	const cols = compact ? 2 : 5;
	const rows = Math.max(1, Math.ceil(driftCount(compact) / cols));
	const col = i % cols;
	const row = Math.floor(i / cols) % rows;
	const cellW = w / cols;
	const cellH = h / rows;

	const size = Math.min(cellW, cellH) * (compact ? .60 : .54) * (.80 + ry * .30);
	// Every offset below is bounded by the slack left in the cell, so neighbours cannot meet.
	const slackX = Math.max(0, cellW - size);
	const slackY = Math.max(0, cellH - size);
	const baseX = (col + .5) * cellW - w / 2
		+ (rx - .5) * slackX * .58 + Math.sin(elapsed * .13 + i) * slackX * .16;
	const baseY = h / 2 - (row + .5) * cellH
		+ (ry - .5) * slackY * .54 + Math.cos(elapsed * .11 + i * 1.7) * slackY * .15;

	const wave = plateWave(baseX, baseY, Math.min(w, h) * .5, mode, elapsed);
	return {
		// the wave moves each cover only within what is left of its slack, so the spacing survives
		x: baseX + wave * slackX * .05,
		y: baseY + wave * slackY * .05,
		z: (rx + ry - 1) * Math.min(w, h) * .62 + wave * 26,
		size: size * (1 + wave * .045),
		rx, ry,
	};
}

// The figure tightens as you scroll through it: three lobes become seven.
export function cymaticMode(p: number) {
	const t = clamp((p - 0.06) / 0.26);
	return 3 + t * 4;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (p: number, a: number, b: number) => {
	const t = clamp((p - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const blendAngle = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
// Devotional artwork never hangs upside down. A ring position is expressed as a
// bounded lean, not as a full radial roll, which would invert the upper half.
const uprightLean = (angle: number, scale = .18, limit = .34) => {
	const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
	return Math.max(-limit, Math.min(limit, wrapped * scale));
};

export function follow(p: number, velocity: number, target: number, delta: number): Point {
	// Analytic critically damped response with a 120 ms time constant.
	const rate = 1 / .12;
	const distance = p - target;
	const impulse = velocity + rate * distance;
	const decay = Math.exp(-rate * delta);
	const next = target + (distance + impulse * delta) * decay;
	if (Math.abs(next - target) < .0005) return [target, 0];
	return [clamp(next), (velocity - rate * impulse * delta) * decay];
}

const releaseEnd = .12;
export const thresholdEnd = .24;
export const gateRestAngle = 20 * Math.PI / 180;
export const gateOpenAngle = 80 * Math.PI / 180;
export const maxGateCards = 48;

export function storyState(p: number) {
	const hero = 1 - ease(p, .012, .049);
	const handoff = ease(p, .975, 1);
	const captions = (a: number, b: number, c: number, d: number) => ease(p, a, b) * (1 - ease(p, c, d));
	return {
		name: p < releaseEnd ? 'threshold' : p < .36 ? 'mandala' : p < .52 ? 'drum'
			: p < .69 ? 'channels' : p < .88 ? 'ribbon' : 'library',
		hero, handoff,
		mandala: captions(.15, .22, .29, .41),
		drum: captions(.37, .43, .48, .56),
		channels: captions(.53, .59, .65, .73),
	};
}

export function thresholdCamera(metrics: Metrics, p: number, elapsed: number) {
	const { width, height, compact } = metrics;
	const across = compact ? height : width;
	const distance = height / (2 * Math.tan(42 * Math.PI / 360));
	const returnToStage = ease(p, .15, thresholdEnd);
	const time = Math.max(0, elapsed);
	const push = clamp(p / releaseEnd);
	const creep = across * (.010 * (1 - Math.exp(-time * .21)) + .018 * push * push);
	const sway = height * .005 * Math.sin(time * .52) * (1 - returnToStage);
	// c4 has no gate to pull back for: a plain perspective with a slow push-in, as the drift wants.
	const focal = distance;
	return {
		x: compact ? sway : 0, y: compact ? 0 : sway,
		z: focal - creep * (1 - returnToStage), zoom: focal / distance, focal,
	};
}

function thresholdGap(width: number, height: number, compact: boolean) {
	return compact ? Math.min(height * .38, 320) : Math.min(width * .38, 560);
}

// A capped opening creates wider leaves on ultrawide viewports. Give their
// inner edges more room to swing forward without crossing the camera plane.
const gateDistance = (across: number, gap: number) => across * (.54 + Math.max(0, .34 - gap / across) * .65);

export function cardLayout(count: number) {
	// The builder writes Kshyv and Aum in interleaved channel-rank order.
	return Array.from({ length: count }, (_, index) => {
		const tile = index % atlas.ids.length;
		return { id: atlas.ids[tile], channel: atlas.channels[tile] as MusicChannel, tile };
	});
}

type Card = ReturnType<typeof cardLayout>[number];

function channelOrder(cards: Card[]) {
	const totals: Record<MusicChannel, number> = { kshyv: 0, aum: 0 };
	const indices = cards.map(card => totals[card.channel]++);
	return { totals, indices };
}

export function stageGeometry(width: number, height: number, compact: boolean) {
	return [compact ? 0 : width * .252, compact ? height * .18 : 0,
		compact ? height * .125 : Math.min(height * .22, 210)];
}

export function gateLayout({ width, height, compact, constrained }: Metrics) {
	const across = compact ? height : width;
	const along = compact ? width : height;
	const lip = thresholdGap(width, height, compact) / 2;
	const focal = gateDistance(across, lip * 2);
	const hingeZ = -across * .045;
	const hinge = across / 2 * (1 - hingeZ / focal);
	const columns = (compact ? along / across < .65 : !constrained && width >= 1180) ? 3 : 2;
	const faceDepth = .6;
	const gutter = .12;
	const sine = Math.sin(gateRestAngle);
	const cosine = Math.cos(gateRestAngle);
	const direction = (edge: number) => cosine - edge / focal * sine;
	const offset = (edge: number) => faceDepth * (sine + edge / focal * cosine) / direction(edge);
	// The pivot projects at the viewport edge. Inset the front plane from its axle
	// and solve for card size so the inner edge opens onto the headline.
	const inset = offset(across / 2);
	const span = columns + (columns - 1) * gutter;
	const reach = (hinge - lip * (1 - hingeZ / focal)) / direction(lip);
	const size = reach / (span + inset - offset(lip));
	const pitch = size * (1 + gutter);
	const maxDepth = hingeZ + (span + inset) * size * sine + faceDepth * size * cosine;
	const maxProjection = focal / (focal - across * .01 - maxDepth);
	const available = compact ? along : Math.max(0, along - 152);
	const budget = constrained ? 12 : maxGateCards / 2;
	const rows = Math.min(Math.floor((budget - 2) / columns), Math.max(2,
		Math.floor((available / maxProjection + size * gutter) / pitch)));
	const slots: { side: number; layer: number; u: number; v: number; z: number }[] = [];
	const rearSlots = budget - rows * columns;
	for (let layer = 0; layer < 3; layer++) {
		const layerColumns = layer === 0 ? columns : 1;
		const layerRows = layer === 0 ? rows : Math.min(rows + 1, Math.floor((rearSlots + 2 - layer) / 2));
		for (let row = 0; row < layerRows; row++) {
			for (let column = 0; column < layerColumns; column++) {
				const u = size * (.5 + inset) + pitch * (column + (layer === 1 ? .5 : 0));
				const v = pitch * (row - (layerRows - 1) / 2 + (layerRows % 2 === rows % 2 && layer ? .5 : 0));
				for (const side of [-1, 1]) slots.push({ side, layer, u, v, z: (faceDepth - layer * .6) * size });
			}
		}
	}
	return { hinge, hingeZ, size, slots };
}

export function gateMotion(p: number, elapsed: number) {
	const swing = ease(p, 0, releaseEnd);
	const drift = Math.sin(Math.max(0, elapsed) * .38) * (1 - swing) * Math.PI / 180;
	return { angle: lerp(gateRestAngle, gateOpenAngle, swing) + drift, detach: ease(p, releaseEnd, .18) };
}

export function formation(cards: Card[], metrics: Metrics, p: number, raw: number, elapsed: number, hover: Point | null) {
	const { width: w, height: h, compact, travel } = metrics;
	const count = cards.length;
	const { totals, indices } = channelOrder(cards);
	// c4 opens on the drifting field rather than behind a gate, so there is no collapse to centre.
	// `open` hands the opening back to the ring before the drum; `settle` resolves drift into the figure.
	const open = 1 - ease(p, .234, .275);
	const figure = ease(p, .07, .26);
	const drum = ease(p, .32, .42);
	const split = totals.kshyv && totals.aum ? ease(p, .49, .60) : 0;
	const ribbon = ease(p, .65, .77);
	const shelf = ease(p, .83, 1);
	const exit = ease(p, .83, .985);
	const fieldSize = compact ? Math.min(w * .245, h * .145, 112) : Math.min(w * .17, h * .19, 158);
	const radius = Math.min(w * .34, h * .3, 340);
	const yantra = Math.min(w * .36, h * .34, 320);
	const innerCount = count >= 18 ? Math.floor(count / 3) : 0;
	const outerCount = count - innerCount;
	const [splitX, splitY] = stageGeometry(w, h, compact);
	const splitRadius = compact ? Math.min(w * .29, h * .135) : Math.min(w * .178, h * .22, 205);
	const rotation = elapsed * .12;
	const cameraZ = h / (2 * Math.tan(42 * Math.PI / 360));

	return cards.map((card, i) => {
		const inner = i >= outerCount;
		const a = (inner ? (i - outerCount) / innerCount : i / outerCount) * tau + rotation * (inner ? -.56 : .38);
		const ring = yantra * (inner ? .55 : 1);
		const b = i / count * tau + rotation;
		// The two channels share one lemniscate. Each owns a lobe, and every card streams out
		// from the crossing, round its lobe and back through the centre, so the figure reads as one
		// infinity rather than two separate orbits.
		const lane = (indices[i] + .5) / Math.max(1, totals[card.channel]);
		const loop = (card.channel === 'aum' ? 0 : Math.PI) + ((lane + rotation * .45) % 1) * Math.PI;
		let x = lerp(Math.cos(a) * ring, Math.cos(b) * radius, drum);
		let y = lerp(Math.sin(a) * ring, (Math.sin(b) * .34 + Math.cos(b) * .18) * radius, drum);
		let z = lerp(inner ? 22 : -22, Math.sin(b) * radius * .8, drum);
		let size = lerp(ring * (inner ? .42 : .29), radius * .56, drum);
		let pitch = lerp(0, -.24, drum);
		let yaw = blendAngle(0, Math.PI / 2 - b, drum);
		let roll = blendAngle(uprightLean(a + Math.PI / 2), -.12, drum);

		if (p < .275) {
			// Cards sit on the antinodes of a circular plate: n lobes around, two rings out.
			const mode = cymaticMode(p);
			const lobes = Math.max(3, Math.round(mode));
			const band = i % 2;                       // which ring this card belongs to
			const seat = Math.floor(i / 2);
			const perBand = Math.max(1, Math.ceil(count / 2));
			const seatAngle = (seat / perBand) * tau + (band ? Math.PI / lobes : 0) + rotation * .22;
			const bandRadius = (band ? .40 : .215) * Math.min(w, h * 1.25);
			// the lattice breathes with the wave rather than spinning
			const swell = Math.sin(lobes * seatAngle) * Math.cos(elapsed * .9) * .06;
			const nodeX = Math.cos(seatAngle) * bandRadius * (1 + swell);
			const nodeY = Math.sin(seatAngle) * bandRadius * (1 + swell);
			const nodeZ = Math.sin(lobes * seatAngle + elapsed * .9) * 46;
			const nodeSize = Math.min(w * (compact ? .20 : .098), h * .15);

			// The opening the page actually starts on: covers drifting free in 3D.
			const d = driftPose(i, w, h, compact, elapsed, mode);
			// Only a handful drift. The rest of the catalogue grows in as the figure gathers,
			// so the opening stays uncrowded without losing a single release.
			const drifting = i < driftCount(compact) ? 1 : 0;

			x = lerp(x, lerp(d.x, nodeX, figure), open);
			y = lerp(y, lerp(d.y, nodeY, figure), open);
			z = lerp(z, lerp(d.z, nodeZ, figure), open);
			size = lerp(size, lerp(d.size * drifting, nodeSize, figure), open);
			pitch = lerp(pitch, (d.ry - .5) * .22 * (1 - figure), open);
			yaw = blendAngle(yaw, (d.rx - .5) * .5 * (1 - figure), open);
			roll = blendAngle(roll, uprightLean(seatAngle + Math.PI / 2, .10, .18), open * figure);
		}

		const lemMain = Math.sin(loop);                     // -1..1 along the long axis
		const lemCross = Math.sin(loop) * Math.cos(loop) * 2;  // the cross-over swing, +/-1
		const throat = Math.abs(lemMain);                   // 0 at the crossing, 1 at the far end
		const reachMain = (compact ? splitY : splitX) * 1.6 + splitRadius * .5;
		const reachCross = splitRadius * (compact ? .62 : .78);
		x = lerp(x, compact ? lemCross * reachCross : lemMain * reachMain, split);
		y = lerp(y, compact ? -lemMain * reachMain : lemCross * reachCross, split);
		// Depth separates the two channels exactly where they meet, so they pass instead of collide.
		z = lerp(z, Math.cos(loop) * splitRadius * .95, split);
		size = lerp(size, splitRadius * (.46 + .34 * throat), split);
		yaw = blendAngle(yaw, Math.cos(loop) * .55, split);

		const across = i / Math.max(1, count - 1);
		const waveAngle = across * tau * 1.15 + rotation;
		x = lerp(x, (across - .5) * w * (compact ? 1.9 : 1.35), ribbon);
		y = lerp(y, Math.sin(waveAngle) * h * .16, ribbon);
		z = lerp(z, Math.cos(waveAngle) * Math.min(w * .18, 210), ribbon);
		size = lerp(size, fieldSize * .95, ribbon);
		pitch = lerp(pitch, Math.sin(waveAngle) * .4, ribbon);
		yaw = blendAngle(yaw, Math.cos(waveAngle) * .65, ribbon);
		roll = blendAngle(roll, Math.cos(waveAngle) * .3, ribbon);

		const target = shelf > 0 ? metrics.targets.find(entry => entry[0] === card.id) : undefined;
		const settle = target ? shelf : exit;
		x = lerp(x, target?.[1] ?? x * .4, settle);
		y = lerp(y, target ? target[2] - travel * (1 - raw) : y * .4, settle);
		z = lerp(z, target ? 0 : -350, settle);
		size = lerp(size, target?.[3] ?? 0, settle);
		pitch *= 1 - settle;
		yaw = blendAngle(yaw, 0, settle);
		roll = blendAngle(roll, 0, settle);
		if (hover && p >= thresholdEnd && shelf === 0) {
			const projection = cameraZ / (cameraZ - z);
			const dx = hover[0] - (w / 2 + x * projection);
			const dy = hover[1] - (h / 2 - y * projection);
			const reach = clamp(1 - Math.hypot(dx, dy) / Math.min(190, w * .23));
			pitch += dy * reach * .0024;
			yaw += dx * reach * .0024;
			z += 26 * reach;
		}
		return [x, y, z, size, pitch, yaw, roll];
	});
}

