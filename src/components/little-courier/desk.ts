// Little Courier: the desk. The courier's poses, his walk, his hop in and out of the tray, and
// the letters that drop through the slot. It runs outside React and writes transforms straight
// to the DOM, so nothing re-renders while he moves.
//
// The walk. The pose sheet has one standing pose and two stride poses. Both strides have the
// same leg forward, so swapping them made him flicker on the spot while he slid across the floor.
// They are in fact two moments of one step: walk-b has the front foot still in the air, walk-a
// has the front heel down. So one step is: passing (stand) -> reach (walk-b) -> contact (walk-a).
// Each pose is placed so the foot that carries his weight stays on the same spot of floor. Like a
// stop-motion puppet, he holds each pose and the body moves on with the next one; the pose he
// just left fades out where it stood, so the move reads as motion and the feet never slide.
// Travel per step comes from the stride in the art, so the step rate always matches the speed.

export type Pose = 'stand' | 'walk-a' | 'walk-b' | 'carry';

export type DeskEls = {
	desk: HTMLElement; // the stage, a size container
	courier: HTMLElement; // moves along the floor (translateX from his home spot)
	dive: HTMLElement; // hops and dives
	gesture: HTMLElement; // nods
	body: HTMLElement; // flips, leans and bobs; data-pose picks the image
	flap: HTMLElement; // the flap of the letter slot
	fall: HTMLElement; // layer for letters on their way down
	stack: HTMLElement; // the letters already in the tray
};

// Pose art is 400 x 520. He flips around x = 208, where the planted heel of the standing pose
// sits, so turning on the spot never moves his feet. Measured from the alpha of each image.
const IMG_W = 400;
const IMG_H = 520;
const STEP = 222; // image px travelled per step (front heel to the same foot's ball, one stride)
// Where the pivot sits within a step (image px), so the weight-bearing foot never slides.
const KEYS: { pose: Pose; at: number; ms: number; phase: number }[] = [
	{ pose: 'stand', at: 0, ms: 200, phase: 0 },
	{ pose: 'walk-b', at: 106, ms: 75, phase: 200 },
	{ pose: 'walk-a', at: 115, ms: 125, phase: 275 },
];
const STEP_MS = 400;
const TRAIL_MS = 80; // the pose he just left fades out over this long
const SETTLE_MS = 90; // the last standing beat of a walk, while the lean eases off
const BOB = 0.018; // stretch at passing, squash at contact (scaleY, feet stay on the floor)
const LEAN = 1.6; // degrees forward while walking
const HOP_MS = 760;
const NAP_AFTER = 42000;

const ENVELOPE =
	'<svg viewBox="0 0 64 44" aria-hidden="true"><rect x="1" y="1" width="62" height="42" rx="3" fill="#f3ead6" stroke="#cdbf9f" stroke-width="1.2"/><path d="M2 3 L32 25 L62 3" fill="none" stroke="#c8b892" stroke-width="1.4"/><circle cx="32" cy="25" r="4.2" fill="#2c4fd1"/></svg>';

// The tray stack: each letter sits 3 px above the one under it, at its own small angle. The
// falling letter ends exactly where its place in the stack is, so the hand-over is seamless.
export const STACK_MAX = 6;
export const stackTilt = (i: number) => [-3, 2, -1, 3, -2, 1][i % 6];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (u: number) => {
	const t = clamp(u, 0, 1);
	return t * t * (3 - 2 * t);
};

// Same numbers as the CSS custom properties on .lc-desk.
export function geometry(desk: HTMLElement) {
	const w = desk.clientWidth;
	const h = desk.clientHeight;
	const ch = Math.min(h * 0.34, w * 0.3); // courier height
	const cw = (ch * IMG_W) / IMG_H;
	const tw = Math.min(h * 0.42, w * 0.26); // tray width
	const th = tw / 2;
	const tx = w - tw / 2 - Math.max(20, w * 0.05); // tray centre
	const home = tx - tw / 2 - cw * 0.36; // where he stands
	return { w, h, ch, cw, tw, th, tx, home, floor: h * 0.12, scale: ch / IMG_H };
}

export class Desk {
	private els: DeskEls;
	private reduced: boolean;
	private x = 0; // offset from his home spot, px
	private face: 1 | -1 = 1;
	private pose: Pose = 'stand';
	private act = 0; // every new action bumps this; an older one stops where it is
	private running = 0; // the act that owns him right now (0: free, negative: cannot be interrupted)
	private raf = 0;
	private abort: (() => void) | null = null; // tidy-up for the frame loop that is running
	private timers = new Set<number>();
	private waits = new Map<number, (ok: boolean) => void>();
	private hidden = false;
	private napping = false;
	private active = false;
	private everActive = false;
	private lastActivity = performance.now();
	private nextStroll = 0;
	private nextBlink = 0;
	private idle = 0;

	constructor(els: DeskEls, reduced: boolean) {
		this.els = els;
		this.reduced = reduced;
		this.applyX();
		this.applyBody();
		this.setPose('stand');
		if (!reduced) this.idle = window.setInterval(() => this.tick(), 400);
	}

	destroy() {
		this.stopCurrent();
		this.act++;
		clearInterval(this.idle);
		this.clearTimers();
	}

	// ---- public: what the page asks of him -------------------------------------------------

	// On screen, tab visible, visible mode. Only then does he stroll, blink and nap.
	setActive(on: boolean) {
		if (on && !this.everActive) {
			this.everActive = true;
			this.lastActivity = performance.now();
			this.nextStroll = performance.now() + 2400; // show the walk early, once
		}
		this.active = on;
	}

	// Something happened on the page: he is not alone, so no nap.
	activity() {
		this.lastActivity = performance.now();
		if (this.napping) this.wake();
	}

	// A letter is on its way. He never goes to fetch it; if he is out on a stroll, he heads back.
	mail() {
		this.activity();
		if (this.hidden || this.running < 0) return;
		if (Math.abs(this.x) > 2) {
			const my = this.begin();
			this.walk(0, my).then(async (ok) => {
				if (ok && (await this.turnTo(1, my))) this.end(my);
			});
		} else if (this.face !== 1 && !this.running) {
			const my = this.begin();
			this.turnTo(1, my).then(() => this.end(my));
		}
	}

	// Drop a letter through the slot into the tray. `index` is its place in the stack.
	drop(index: number, onLanded: () => void) {
		if (this.reduced || this.hidden) {
			onLanded();
			return;
		}
		const g = geometry(this.els.desk);
		const w = g.tw * 0.58;
		const eh = (w * 44) / 64;
		const slotBottom = g.h * 0.18 + g.tw * 0.16;
		const i = Math.min(index, STACK_MAX - 1);
		const ex = g.tx - w / 2;
		const ey = g.h - g.floor - g.th * 0.24 - eh - i * 3;
		const sx = ex;
		const sy = slotBottom - eh * 0.5;
		const el = document.createElement('div');
		el.className = 'lc-drop';
		el.style.width = `${w}px`;
		el.innerHTML = ENVELOPE;
		this.els.fall.appendChild(el);
		this.els.flap.animate(
			[
				{ transform: 'perspective(120px) rotateX(0deg)' },
				{ transform: 'perspective(120px) rotateX(-72deg)', offset: 0.25 },
				{ transform: 'perspective(120px) rotateX(-60deg)', offset: 0.45 },
				{ transform: 'perspective(120px) rotateX(0deg)' },
			],
			{ duration: 560, easing: 'ease-out' }
		);
		const a = el.animate(
			[
				{ transform: `translate(${sx}px, ${sy - eh * 0.45}px) scale(0.92, 0.25)`, opacity: 0 },
				{ transform: `translate(${sx}px, ${sy}px) rotate(-2deg) scale(0.95)`, opacity: 1, offset: 0.16, easing: 'cubic-bezier(.45,0,.9,.55)' },
				{ transform: `translate(${ex + w * 0.04}px, ${ey - eh * 0.16}px) rotate(4deg)`, offset: 0.66, easing: 'ease-out' },
				{ transform: `translate(${ex}px, ${ey + 2}px) rotate(${stackTilt(i) - 1.5}deg) scale(1.02, 0.95)`, offset: 0.84, easing: 'ease-out' },
				{ transform: `translate(${ex}px, ${ey}px) rotate(${stackTilt(i)}deg)`, opacity: 1 },
			],
			{ duration: 780, fill: 'forwards' }
		);
		a.onfinish = () => {
			onLanded();
			// let React draw the letter into the stack first, then drop the stand-in
			requestAnimationFrame(() => el.remove());
			this.nod();
		};
		// cut short: the letter still counts as delivered, so the tray count stays right
		a.oncancel = () => {
			el.remove();
			onLanded();
		};
	}

	// The same thing was copied again: the top letter shuffles and he nods. No new letter.
	bump() {
		this.activity();
		if (this.reduced || this.hidden) return;
		this.els.stack.animate(
			[{ transform: 'rotate(0deg)' }, { transform: 'rotate(-2.5deg)', offset: 0.3 }, { transform: 'rotate(1.5deg)', offset: 0.65 }, { transform: 'rotate(0deg)' }],
			{ duration: 420, easing: 'ease-in-out' }
		);
		this.nod();
	}

	// A letter was copied back out: he holds one up for a moment. Interrupts a stroll.
	deliver() {
		this.activity();
		if (this.reduced || this.hidden || this.running < 0) return;
		const my = this.begin();
		this.els.courier.classList.add('is-busy');
		this.setPose('carry');
		this.els.dive.animate(
			[{ transform: 'translateY(0)' }, { transform: 'translateY(-6%)', offset: 0.3, easing: 'ease-in' }, { transform: 'translateY(0)', offset: 0.55 }, { transform: 'translateY(0)' }],
			{ duration: 950, easing: 'ease-out' }
		);
		this.wait(950, my).then(async (ok) => {
			if (!ok) return;
			this.setPose('stand');
			this.els.courier.classList.remove('is-busy');
			// caught out on a stroll: back to his spot, facing the tray
			if (Math.abs(this.x) > 2 && !(await this.walk(0, my))) return;
			if (!(await this.turnTo(1, my))) return;
			this.end(my);
		});
	}

	// Invisible mode: he hops into the tray and is gone. `instant` skips the hop.
	async hide(instant = false) {
		const my = this.begin(true);
		this.wake(true);
		this.setPose('stand'); // he may have been holding a letter up
		this.applyBody();
		const g = geometry(this.els.desk);
		const target = g.tx - g.home;
		if (instant || this.reduced) {
			this.x = target;
			this.applyX();
			this.setHidden(true);
			this.end(my);
			return;
		}
		if (!(await this.turnTo(1, my))) return;
		if (!(await this.hop(target - this.x, false, my))) return;
		this.x = target;
		this.applyX();
		this.setHidden(true);
		this.els.dive.style.transform = '';
		this.end(my);
	}

	// Visible mode: he springs out of the tray and lands on his spot.
	async show(instant = false) {
		const my = this.begin(true);
		this.setPose('stand');
		const g = geometry(this.els.desk);
		const from = g.tx - g.home;
		if (instant || this.reduced || !this.hidden) {
			this.x = 0;
			this.face = 1;
			this.applyX();
			this.applyBody();
			this.els.dive.style.transform = '';
			this.els.courier.classList.remove('in-tray');
			this.setHidden(false);
			this.end(my);
			this.activity();
			return;
		}
		// start sunk in the tray, behind its rim, then spring out
		this.x = from;
		this.face = -1;
		this.applyX();
		this.applyBody();
		this.els.dive.style.transform = `translate(0px, ${(1.12 * g.ch).toFixed(2)}px)`;
		this.els.courier.classList.add('in-tray');
		this.setHidden(false);
		if (!(await this.hop(-from, true, my))) return;
		this.x = 0;
		this.applyX();
		this.els.dive.style.transform = '';
		await this.wait(160, my);
		if (!(await this.turnTo(1, my))) return;
		this.end(my);
		this.activity();
	}

	// ---- idle life: blink, stroll, nap ------------------------------------------------------

	private tick() {
		if (!this.active || this.hidden || this.running) return;
		const now = performance.now();
		if (!this.napping && now - this.lastActivity > NAP_AFTER && Math.abs(this.x) < 2) {
			this.nap();
			return;
		}
		if (this.napping) return;
		if (now >= this.nextBlink) {
			this.blink();
			this.nextBlink = now + 2600 + Math.random() * 3800;
		}
		if (this.nextStroll && now >= this.nextStroll) {
			this.nextStroll = now + 16000 + Math.random() * 9000;
			this.stroll();
		}
	}

	private async stroll() {
		const idleSince = this.lastActivity; // his own stroll is not company: the nap clock keeps running
		const my = this.begin();
		this.lastActivity = idleSince;
		const g = geometry(this.els.desk);
		const steps = 2 + Math.round(Math.random());
		const left = -(g.home - g.cw * 0.62); // keep his scarf on the desk
		const to = Math.max(left, -steps * STEP * g.scale);
		if (to > -STEP * g.scale * 0.8) return this.end(my); // no room to walk
		if (!(await this.walk(to, my))) return;
		if (!(await this.wait(650, my))) return;
		this.blink();
		if (!(await this.wait(350, my))) return;
		if (!(await this.turnTo(1, my))) return;
		if (!(await this.wait(700, my))) return;
		if (!(await this.walk(0, my))) return;
		this.end(my);
	}

	private blink() {
		if (this.reduced || this.pose !== 'stand' || this.napping) return;
		const b = this.els.body;
		b.classList.add('is-blink');
		this.later(140, () => b.classList.remove('is-blink'));
	}

	private nap() {
		this.napping = true;
		if (this.face !== 1) {
			this.face = 1;
			this.applyBody();
		}
		this.els.courier.classList.add('is-napping');
	}

	private wake(quiet = false) {
		if (!this.napping) return;
		this.napping = false;
		this.els.courier.classList.remove('is-napping');
		if (quiet || this.reduced || this.hidden) return;
		this.els.dive.animate(
			[{ transform: 'translateY(0)' }, { transform: 'translateY(-5%)', offset: 0.35 }, { transform: 'translateY(0)' }],
			{ duration: 300, easing: 'ease-out' }
		);
	}

	private nod() {
		if (this.reduced || this.hidden || this.running || this.pose !== 'stand') return;
		this.els.gesture.animate(
			[{ transform: 'rotate(0deg)' }, { transform: `rotate(${this.face * 6}deg)`, offset: 0.4 }, { transform: 'rotate(0deg)' }],
			{ duration: 420, easing: 'ease-in-out' }
		);
	}

	// ---- movement ---------------------------------------------------------------------------

	// Walk to `to` (offset from home, px). Resolves false if something newer took over.
	private async walk(to: number, my: number): Promise<boolean> {
		const dist = to - this.x;
		if (Math.abs(dist) < 1) return true;
		const dir: 1 | -1 = dist > 0 ? 1 : -1;
		if (this.reduced) {
			this.face = dir;
			this.x = to;
			this.applyX();
			this.applyBody();
			return true;
		}
		if (!(await this.turnTo(dir, my))) return false;
		const g = geometry(this.els.desk);
		const stride = STEP * g.scale;
		const n = Math.max(1, Math.round(Math.abs(dist) / stride));
		const k = Math.abs(dist) / (n * stride); // stretch steps a touch so he stops on the spot
		const from = this.x;
		type Key = { pose: Pose; x: number; t: number; ms: number; key: number };
		const keys: Key[] = [];
		let t = 0;
		for (let i = 0; i < n; i++)
			KEYS.forEach((q, j) => {
				const ms = i === 0 && j === 0 ? 110 : q.ms; // already standing: a short first beat
				keys.push({ pose: q.pose, x: from + dir * k * g.scale * (i * STEP + q.at), t, ms, key: j });
				t += ms;
			});
		keys.push({ pose: 'stand', x: to, t, ms: SETTLE_MS, key: -1 });
		const end = t + SETTLE_MS;
		this.els.courier.classList.add('is-walking');
		return new Promise((resolve) => {
			const t0 = performance.now();
			let shown = 0;
			this.onAbort(() => {
				this.stopWalking();
				resolve(false);
			});
			const frame = (now: number) => {
				if (this.act !== my) return resolve(false);
				const e = now - t0;
				let j = 0;
				while (j + 1 < keys.length && keys[j + 1].t <= e) j++;
				const kk = keys[j];
				// a new pose: the body moves on with it, and the old one fades where it stood
				if (j !== shown) {
					if (keys[shown].pose !== kk.pose) this.trail(keys[shown].pose, keys[shown].x - kk.x);
					shown = j;
				}
				// bob: highest while passing, lowest at contact; eased in and out with the lean
				const phase = kk.key < 0 ? 0 : (KEYS[kk.key].phase + clamp((e - kk.t) / kk.ms, 0, 1) * KEYS[kk.key].ms) / STEP_MS;
				const ramp = clamp(Math.min(e / 160, (end - e) / 160), 0, 1);
				const sy = 1 + BOB * ramp * Math.cos(2 * Math.PI * (phase - 0.25));
				this.x = kk.x;
				this.setPose(kk.pose);
				this.applyX();
				this.applyBody(dir * LEAN * ramp, sy);
				if (e >= end) {
					this.abort = null;
					this.x = to;
					this.applyX();
					this.stopWalking();
					resolve(true);
					return;
				}
				this.raf = requestAnimationFrame(frame);
			};
			this.raf = requestAnimationFrame(frame);
		});
	}

	private stopWalking() {
		this.setPose('stand');
		this.applyBody();
		this.els.courier.classList.remove('is-walking');
	}

	// The pose he just left stays a moment where it stood, behind the new one, and fades. Both
	// poses have the weight-bearing foot on the same spot, so his feet stay solid through it.
	private trail(pose: Pose, dx: number) {
		const img = this.els.body.querySelector<HTMLElement>(`.lc-pose--${pose}`);
		if (!img || pose === 'carry') return;
		img.getAnimations().forEach((a) => a.cancel());
		img.style.visibility = 'visible';
		img.style.zIndex = '-1';
		img.style.translate = `${(dx * this.face).toFixed(2)}px 0`; // the body is flipped when he faces left
		const a = img.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: TRAIL_MS, easing: 'ease-out', fill: 'forwards' });
		const clean = () => {
			img.style.visibility = '';
			img.style.zIndex = '';
			img.style.translate = '';
		};
		a.oncancel = clean;
		a.onfinish = () => {
			clean();
			a.cancel();
		};
	}

	// Turn on the spot: a quick squeeze through edge-on, like a puppet spun on its pin.
	private turnTo(f: 1 | -1, my: number): Promise<boolean> {
		if (this.face === f) return Promise.resolve(true);
		if (this.reduced) {
			this.face = f;
			this.applyBody();
			return Promise.resolve(true);
		}
		const from = this.face;
		return new Promise((resolve) => {
			const t0 = performance.now();
			// cut short: he finishes the turn at once, so he never stays squeezed edge-on
			this.onAbort(() => {
				this.face = f;
				this.applyBody();
				resolve(false);
			});
			const frame = (now: number) => {
				if (this.act !== my) return resolve(false);
				const u = clamp((now - t0) / 170, 0, 1);
				let sx = from * Math.cos(Math.PI * smooth(u));
				if (Math.abs(sx) < 0.06) sx = 0.06 * (u < 0.5 ? from : f);
				this.applyBody(0, 1, sx);
				if (u >= 1) {
					this.abort = null;
					this.face = f;
					this.applyBody();
					resolve(true);
					return;
				}
				this.raf = requestAnimationFrame(frame);
			};
			this.raf = requestAnimationFrame(frame);
		});
	}

	// A hop along a parabola, from the floor into the tray (or, reversed, out of it). While his
	// feet are above the rim the tray's front can hide whatever drops below it.
	private hop(dx: number, out: boolean, my: number): Promise<boolean> {
		const g = geometry(this.els.desk);
		const rim = g.h * 0.02 + g.th * 0.52; // tray rim above his feet, px
		const ch = g.ch;
		// y(v) in courier heights, + is down: starts on the floor, peaks 0.45 up, ends 1.12 down
		const Y1 = 1.12;
		const H = 0.45;
		const b = -2 * H - 2 * Math.sqrt(H * H + H * Y1);
		const a = Y1 - b;
		const yAt = (v: number) => a * v * v + b * v;
		const c = this.els.courier;
		const dive = this.els.dive;
		if (out) c.classList.add('in-tray');
		c.classList.add('is-busy');
		return new Promise((resolve) => {
			const t0 = performance.now();
			// cut short in mid-air (the mode was switched again): he is set back on his spot
			this.onAbort(() => {
				c.classList.remove('is-busy', 'in-tray');
				dive.style.transform = '';
				this.x = 0;
				this.applyX();
				resolve(false);
			});
			const frame = (now: number) => {
				if (this.act !== my) return resolve(false);
				const p = clamp((now - t0) / HOP_MS, 0, 1);
				// u runs along the path from the floor end (0) to the tray end (1); coming out plays it backwards
				const u = out ? 1 - p : p;
				const v = u < 0.2 ? 0 : (u - 0.2) / 0.8; // flight, after the crouch
				let sx = 1;
				let sy = 1;
				// crouch before the jump (and the landing squash, when reversed)
				const squash = u < 0.2 ? Math.sin((u / 0.2) * Math.PI * 0.5) : v < 0.12 ? 1 - v / 0.12 : 0;
				if (squash > 0) {
					sy = 1 - 0.09 * squash;
					sx = 1 + 0.035 * squash;
				}
				// x is measured from where the courier box sits: home when going in, the tray when coming out
				const x = out ? dx * (1 - v) : dx * v;
				const y = u < 0.2 ? 0 : yAt(v) * ch;
				dive.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;
				// the rim clips him only while he is over (or inside) the tray: switched on once his
				// feet clear the rim going in, and off once they clear it coming out
				if (!out && -y >= rim) c.classList.add('in-tray');
				if (out && -y >= rim) c.classList.remove('in-tray');
				if (p >= 1) {
					this.abort = null;
					c.classList.remove('is-busy');
					if (out) c.classList.remove('in-tray');
					resolve(true);
					return;
				}
				this.raf = requestAnimationFrame(frame);
			};
			this.raf = requestAnimationFrame(frame);
		});
	}

	// ---- plumbing ---------------------------------------------------------------------------

	// The frame loop that is running now (walk, turn or hop) leaves its tidy-up here, so whatever
	// starts next can stop it cleanly first.
	private onAbort(fn: () => void) {
		this.abort = fn;
	}

	// Stop the current frame loop and tidy up after it: pose, lean, classes, and its promise.
	private stopCurrent() {
		cancelAnimationFrame(this.raf);
		const fn = this.abort;
		this.abort = null;
		fn?.();
	}

	// Start an action. `exclusive` actions (hide/show) cannot be interrupted by idle life.
	private begin(exclusive = false) {
		this.stopCurrent();
		const my = ++this.act;
		this.running = exclusive ? -my : my;
		this.clearTimers();
		this.els.dive.getAnimations().forEach((a) => a.cancel());
		this.els.gesture.getAnimations().forEach((a) => a.cancel());
		this.els.body.classList.remove('is-blink');
		this.els.courier.classList.remove('is-busy');
		this.lastActivity = performance.now();
		return my;
	}

	private clearTimers() {
		this.timers.forEach((t) => clearTimeout(t));
		this.timers.clear();
		// a superseded action's pending waits resolve as "stop"
		this.waits.forEach((resolve, id) => {
			clearTimeout(id);
			resolve(false);
		});
		this.waits.clear();
	}

	private end(my: number) {
		if (this.act !== my) return;
		this.running = 0;
		this.els.courier.classList.remove('is-busy');
	}

	private setHidden(on: boolean) {
		this.hidden = on;
		this.els.courier.classList.toggle('is-hidden', on);
	}

	private wait(ms: number, my: number): Promise<boolean> {
		return new Promise((resolve) => {
			const id = window.setTimeout(() => {
				this.waits.delete(id);
				resolve(this.act === my);
			}, ms);
			this.waits.set(id, resolve);
		});
	}

	private later(ms: number, fn: () => void) {
		const id = window.setTimeout(() => {
			this.timers.delete(id);
			fn();
		}, ms);
		this.timers.add(id);
	}

	private setPose(p: Pose) {
		if (p === this.pose && this.els.body.dataset.pose === p) return;
		this.pose = p;
		this.els.body.dataset.pose = p;
		// if this pose was still fading out as a trail, it is back in full
		this.els.body.querySelector(`.lc-pose--${p}`)?.getAnimations().forEach((a) => a.cancel());
	}

	private applyX() {
		this.els.courier.style.transform = `translate3d(${this.x.toFixed(2)}px, 0, 0)`;
	}

	private applyBody(lean = 0, sy = 1, sx: number = this.face) {
		this.els.body.style.transform = `rotate(${lean.toFixed(2)}deg) scale(${sx.toFixed(3)}, ${sy.toFixed(4)})`;
	}
}
