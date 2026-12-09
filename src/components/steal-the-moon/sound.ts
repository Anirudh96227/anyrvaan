// Steal the Moon: every sound is made here with Web Audio, so there are no audio files to load.
// Nothing plays until the first pointer or key press (browsers require that anyway).

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let on = true;

export function soundOn() {
	return on;
}
export function setSound(v: boolean) {
	on = v;
	try {
		localStorage.setItem('stm-sound', v ? '1' : '0');
	} catch {}
	if (master && ctx) master.gain.setTargetAtTime(v ? 0.9 : 0, ctx.currentTime, 0.05);
	if (!v) stretchStop();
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
	o.connect(g).connect(p).connect(master!);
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
	s.connect(f).connect(g).connect(p).connect(master!);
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
export function chime(kind: 'sea' | 'roof' | 'saturn') {
	const c = ready();
	if (!c) return;
	const t = c.currentTime;
	const chords = { sea: [392, 494, 587], roof: [440, 554, 659], saturn: [349, 523, 698] };
	chords[kind].forEach((f, i) => tone('sine', f, f, t + i * 0.09, 1.4, 0.07));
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
