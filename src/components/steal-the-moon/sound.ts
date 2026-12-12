// Steal the Moon: every sound is made here with Web Audio, so there are no audio files to load.
// Nothing plays until the first pointer or key press (browsers require that anyway).

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let on = true;
// While a painting's sound is being scheduled, everything is routed through that painting's own bus, so the
// whole thing can be faded out in one move when the moon is taken out again.
let out: AudioNode | null = null;
let bus: GainNode | null = null;

export function soundOn() {
	return on;
}
export function setSound(v: boolean) {
	on = v;
	try {
		localStorage.setItem('stm-sound', v ? '1' : '0');
	} catch {}
	if (master && ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.05);
	if (!v) {
		stretchStop();
		stopWorld();
	}
}
export function loadSoundPref() {
	try {
		on = localStorage.getItem('stm-sound') !== '0';
	} catch {}
	return on;
}

export function unlock() {
	if (typeof window === 'undefined') return;
	if (!ctx) {
		const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
		if (!AC) return;
		ctx = new AC();
		master = ctx.createGain();
		master.gain.value = on ? 0.9 : 0;
		master.connect(ctx.destination);
		noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
		const d = noise.getChannelData(0);
		for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
	}
	if (ctx.state === 'suspended') ctx.resume();
}

const ready = () => (ctx && master && on && ctx.state === 'running' ? ctx : null);

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
	g.gain.setValueAtTime(0.0001, t);
	g.gain.exponentialRampToValueAtTime(peak, t + attack);
	g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}
function tone(type: OscillatorType, f0: number, f1: number, t: number, dur: number, peak: number, pan = 0) {
	const c = ctx!;
	const o = c.createOscillator();
	const g = c.createGain();
	const p = c.createStereoPanner();
	o.type = type;
	o.frequency.setValueAtTime(f0, t);
	if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
	p.pan.value = pan;
	env(g, t, peak, Math.min(0.02, dur * 0.2), dur);
	o.connect(g).connect(p).connect(out ?? master!);
	o.start(t);
	o.stop(t + dur + 0.05);
}
function hiss(t: number, dur: number, peak: number, freq: number, q: number, pan = 0) {
	const c = ctx!;
	const s = c.createBufferSource();
	s.buffer = noise;
	const f = c.createBiquadFilter();
	f.type = 'bandpass';
	f.frequency.value = freq;
	f.Q.value = q;
	const g = c.createGain();
	const p = c.createStereoPanner();
	p.pan.value = pan;
	env(g, t, peak, 0.005, dur);
	s.connect(f).connect(g).connect(p).connect(out ?? master!);
	s.start(t, Math.random() * 0.5);
	s.stop(t + dur + 0.05);
}

// a shoe on a museum floor; loud = how close the torch is to the moon
export function step(loud: number, pan: number) {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	const k = Math.max(0.05, Math.min(1, loud));
	tone('sine', 95, 55, t, 0.09, 0.22 * k, pan);
	hiss(t, 0.05, 0.08 * k, 900, 1.2, pan);
}

// the sky holding on: a rising creak while it is pulled
let stretchOsc: OscillatorNode | null = null;
let stretchGain: GainNode | null = null;
let stretchTimer = 0;
export function stretch(k: number) {
	const c = ready();
	if (!c) return;
	if (!stretchOsc) {
		stretchOsc = c.createOscillator();
		stretchOsc.type = 'triangle';
		stretchGain = c.createGain();
		stretchGain.gain.value = 0.0001;
		const f = c.createBiquadFilter();
		f.type = 'lowpass';
		f.frequency.value = 1400;
		stretchOsc.connect(f).connect(stretchGain).connect(master!);
		stretchOsc.start();
	}
	const t = c.currentTime;
	stretchOsc.frequency.setTargetAtTime(110 + k * k * 520, t, 0.04);
	stretchGain!.gain.setTargetAtTime(0.02 + k * 0.07, t, 0.03);
	clearTimeout(stretchTimer);
	stretchTimer = window.setTimeout(stretchStop, 160);
}
export function stretchStop() {
	if (!stretchOsc || !ctx) return;
	const o = stretchOsc,
		g = stretchGain!;
	stretchOsc = null;
	stretchGain = null;
	g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
	o.stop(ctx.currentTime + 0.2);
}

// it comes off the sky, then the lights go out
export function pop() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	tone('sine', 520, 90, t, 0.25, 0.35);
	hiss(t, 0.12, 0.18, 2400, 0.8);
	// the breaker
	tone('square', 60, 40, t + 0.18, 0.12, 0.12);
	hiss(t + 0.18, 0.08, 0.25, 300, 0.7);
	tone('sine', 48, 30, t + 0.2, 0.9, 0.18);
}

export function lightsOn() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	hiss(t, 0.06, 0.2, 500, 0.7);
	tone('square', 80, 60, t, 0.06, 0.08);
	tone('sine', 220, 220, t + 0.05, 0.5, 0.03);
}

// out of the room: two small notes
export function escaped() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	tone('sine', 660, 660, t, 0.35, 0.12);
	tone('sine', 990, 990, t + 0.12, 0.5, 0.1);
}

export function alarm() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	for (let i = 0; i < 4; i++) {
		tone('square', 880, 880, t + i * 0.36, 0.17, 0.07);
		tone('square', 660, 660, t + i * 0.36 + 0.18, 0.17, 0.07);
	}
	tone('sine', 140, 60, t, 0.4, 0.25);
}

// hung in a painting: a soft chord that fits the room
export type Kind = 'sea' | 'roof' | 'saturn' | 'snow' | 'dunes' | 'city' | 'aquarium' | 'colour' | 'fruit' | 'train' | 'stairs' | 'blank' | 'shiva';
export function chime(kind: Kind) {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	switch (kind) {
		case 'colour':
			tone('sine', 392, 415, t, 0.8, 0.055);
			tone('sine', 523, 523, t + 0.22, 0.75, 0.035);
			return;
		case 'fruit':
			tone('sine', 318, 158, t, 0.19, 0.085);
			tone('triangle', 235, 210, t + 0.14, 0.17, 0.021);
			return;
		case 'train':
			tone('sine', 348, 327, t + 0.12, 0.64, 0.046);
			tone('sine', 433, 409, t + 0.16, 0.54, 0.023);
			hiss(t, 0.8, 0.04, 290, 1.4);
			return;
		case 'stairs':
			[587, 494, 440, 349].forEach((f, i) => tone('sine', f, f * 0.97, t + 0.14 * i, 0.22, 0.05 - i * 0.006));
			return;
		case 'blank':
			[0, 0.32, 0.69].forEach((d, i) => hiss(t + d, 0.25, 0.03, 850 + 260 * i, 1.1));
			tone('sine', 466, 466, t + 0.58, 0.78, 0.034);
			return;
		case 'shiva':
			tone('sine', 147, 147, t, 1.9, 0.043);
			tone('sine', 294, 294, t + 0.35, 1.5, 0.026);
			return;
	}
	const chords = {
		sea: [392, 494, 587],
		roof: [440, 554, 659],
		saturn: [349, 523, 698],
		snow: [523, 659, 784],
		dunes: [330, 392, 494],
		city: [466, 587, 698],
		aquarium: [392, 466, 622],
	};
	chords[kind].forEach((f, i) => tone('sine', f, f, t + i * 0.09, 1.4, 0.07));
}

// ---- the painting's own sound: a short flourish, then a quiet bed that fades away by itself ---------------
// Everything is scheduled in one go with Web Audio, so there is no timer or loop to leak. The bed ends on its
// own after BED seconds; taking the moon out fades it right away.
const BED = 24;
function noiseBed(t: number, freq: number, q: number, peak: number, lfoHz: number, depth: number, type: BiquadFilterType = 'bandpass') {
	const c = ctx!;
	const s = c.createBufferSource();
	s.buffer = noise;
	s.loop = true;
	const f = c.createBiquadFilter();
	f.type = type;
	f.frequency.value = freq;
	f.Q.value = q;
	const g = c.createGain();
	g.gain.value = peak * (1 - depth);
	const lfo = c.createOscillator();
	lfo.frequency.value = lfoHz;
	const lg = c.createGain();
	lg.gain.value = peak * depth;
	lfo.connect(lg).connect(g.gain);
	s.connect(f).connect(g).connect(out!);
	s.start(t, Math.random() * 0.5);
	lfo.start(t);
	s.stop(t + BED + 0.2);
	lfo.stop(t + BED + 0.2);
}
export function world(kind: 'sea' | 'snow' | 'dunes' | 'city' | 'aquarium') {
	const c = ready();
	if (!c) return;
	stopWorld();
	const t = c.currentTime;
	const b = c.createGain();
	b.gain.setValueAtTime(0.0001, t);
	b.gain.exponentialRampToValueAtTime(1, t + 0.5);
	b.gain.setValueAtTime(1, t + BED - 4);
	b.gain.exponentialRampToValueAtTime(0.0001, t + BED);
	b.connect(master!);
	bus = b;
	out = b;
	try {
		if (kind === 'sea') {
			// the waves rise: a wash that swells, then slow breathing surf
			hiss(t, 1.8, 0.1, 480, 0.5);
			tone('sine', 196, 330, t, 1.6, 0.04);
			noiseBed(t, 420, 0.5, 0.075, 0.17, 0.85);
			noiseBed(t, 2600, 0.6, 0.018, 0.17, 0.9, 'highpass');
		} else if (kind === 'snow') {
			// glass bells, and a thin wind
			[1319, 1568, 1976, 1760, 2349, 1568].forEach((f, i) => tone('sine', f, f, t + 0.1 + i * 0.3 + Math.random() * 0.08, 1.8, 0.03, (i % 2 ? 1 : -1) * 0.4));
			noiseBed(t, 900, 0.45, 0.022, 0.11, 0.7);
		} else if (kind === 'dunes') {
			// wind over sand, and a shimmer of fast high notes
			noiseBed(t, 1300, 0.35, 0.05, 0.09, 0.9);
			noiseBed(t, 3200, 0.5, 0.012, 0.13, 0.8, 'highpass');
			for (let i = 0; i < 9; i++) tone('sine', 1800 + Math.random() * 900, 1500 + Math.random() * 600, t + 0.3 + i * 0.07, 0.35, 0.016, Math.random() * 2 - 1);
		} else if (kind === 'city') {
			// a power hum, then soft clicks as the windows come on, one by one
			tone('sine', 100, 100, t, 3.2, 0.012);
			tone('sine', 200, 200, t + 0.1, 3, 0.006);
			for (let i = 0; i < 16; i++) tone('square', 880 + (i % 5) * 150, 880 + (i % 5) * 150, t + 0.3 + i * 0.16 + Math.random() * 0.05, 0.05, 0.008, Math.random() * 1.2 - 0.6);
			tone('sawtooth', 118, 118, t + 3.2, 1.1, 0.006);
		} else {
			// water, and bubbles
			noiseBed(t, 320, 0.4, 0.05, 0.3, 0.55, 'lowpass');
			hiss(t, 0.9, 0.06, 900, 0.5);
			let at = t + 0.25;
			for (let i = 0; i < 16; i++) {
				const f0 = 320 + Math.random() * 420;
				tone('sine', f0, f0 * 1.9, at, 0.08, 0.03, Math.random() * 1.6 - 0.8);
				at += 0.16 + Math.random() * 0.32;
			}
		}
	} finally {
		out = null;
	}
}
export function stopWorld() {
	if (!bus || !ctx) return;
	const b = bus;
	bus = null;
	const now = ctx.currentTime;
	b.gain.cancelScheduledValues(now);
	b.gain.setValueAtTime(Math.max(0.0001, b.gain.value), now);
	b.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
	window.setTimeout(() => b.disconnect(), 700);
}

export function crack() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	[0, 0.35, 0.6, 0.85, 1.0, 1.12].forEach((d, i) => hiss(t + d, 0.04, 0.12 + i * 0.03, 3000 + i * 300, 2));
}
export function chirp() {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	[0, 0.18, 0.5].forEach((d) => tone('sine', 2200, 3400, t + d, 0.09, 0.06));
}
