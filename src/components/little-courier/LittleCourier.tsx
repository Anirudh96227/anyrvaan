import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import './little-courier.css';
import { Desk, STACK_MAX, stackTilt } from './desk';
import {
	addLetter,
	ago,
	cap,
	fromImage,
	fromText,
	hostOf,
	loadLetters,
	loadMode,
	MAX_CHARS,
	STORAGE_KEYS,
	storeLetters,
	storeMode,
	toPng,
	type Incoming,
	type Letter,
	type Mode,
} from './letters';

// Little Courier, web demo. Whatever is copied on this page (or pasted into it) drops through a
// slot into a wooden tray as a letter, by itself: the courier never walks off to fetch anything.
// The tray is a real clipboard history: click a letter to copy it again, pin it, delete it, search.
// Visible mode keeps the courier on the desk; invisible mode hides him and keeps saving, with a
// tiny indicator in the corner. Letters stay in this browser's localStorage. Nothing is uploaded.

const ART = '/microtools/little-courier';
const POSES = ['stand', 'walk-a', 'walk-b', 'carry'] as const;
const SAMPLES: { label: string; text: string; swatch?: string }[] = [
	{ label: 'Call the printer before noon', text: 'Call the printer before noon' },
	{ label: 'anyrvaan.com/journal', text: 'https://anyrvaan.com/journal/' },
	{ label: '#2C4FD1', text: '#2C4FD1', swatch: '#2c4fd1' },
];

// What Undo puts back: only the letters that were removed, each with the place it had.
type Removed = { letter: Letter; at: number }[];
type Toast = { id: number; text: string; undo?: Removed };
const sameContent = (a: Letter, b: Letter) => a.kind === b.kind && a.text === b.text && a.img === b.img;
const removedFrom = (list: Letter[], gone: (l: Letter) => boolean): Removed =>
	list.flatMap((letter, at) => (gone(letter) ? [{ letter, at }] : []));

const editable = (t: EventTarget | null) =>
	!!(t as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).trimEnd()}…` : s);
const plural = (n: number, one: string, many: string) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

function Envelope({ className = '' }: { className?: string }) {
	return (
		<svg className={className} viewBox="0 0 64 44" aria-hidden="true">
			<rect x="1" y="1" width="62" height="42" rx="3" fill="#f3ead6" stroke="#cdbf9f" strokeWidth="1.2" />
			<path d="M2 3 L32 25 L62 3" fill="none" stroke="#c8b892" strokeWidth="1.4" />
			<circle cx="32" cy="25" r="4.2" fill="#2c4fd1" />
		</svg>
	);
}
const Icon = ({ d, className = 'lc-icon' }: { d: string; className?: string }) => (
	<svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
		<path d={d} />
	</svg>
);
const COPY = 'M9 9h10v11H9zM5 15V4h10';
const PASTE = 'M9 4h6v3H9zM8 5.5H6v14.5h12V5.5h-2M9 12h6M9 15.5h4';
const PIN = 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7';
const CROSS = 'M7 7l10 10M17 7L7 17';
const SEARCH = 'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM15.5 15.5L20 20';
const CHECK = 'M5 12.5l4.5 4.5L19 7.5';

export default function LittleCourier() {
	const [letters, setLetters] = useState<Letter[]>([]);
	const [mode, setMode] = useState<Mode>('visible');
	const [stageOpen, setStageOpen] = useState(true);
	const [ready, setReady] = useState(false);
	const [query, setQuery] = useState('');
	const [copied, setCopied] = useState<string | null>(null);
	const [fresh, setFresh] = useState<string | null>(null);
	const [inFlight, setInFlight] = useState(0);
	const [toast, setToast] = useState<Toast | null>(null);
	const [say, setSay] = useState('');
	const [now, setNow] = useState(() => Date.now());
	const [tick, setTick] = useState(0);
	const [flash, setFlash] = useState(false);
	const [kept, setKept] = useState(true); // false when the browser will not store anything

	const root = useRef<HTMLDivElement>(null);
	const bar = useRef<HTMLDivElement>(null);
	const deskEl = useRef<HTMLDivElement>(null);
	const courierEl = useRef<HTMLDivElement>(null);
	const diveEl = useRef<HTMLDivElement>(null);
	const gestureEl = useRef<HTMLDivElement>(null);
	const bodyEl = useRef<HTMLDivElement>(null);
	const flapEl = useRef<HTMLSpanElement>(null);
	const fallEl = useRef<HTMLDivElement>(null);
	const stackEl = useRef<HTMLDivElement>(null);
	const trayTitle = useRef<HTMLHeadingElement>(null);
	const searchRef = useRef<HTMLInputElement>(null);

	const desk = useRef<Desk | null>(null);
	const lettersRef = useRef<Letter[]>([]);
	const modeRef = useRef<Mode>('visible');
	const stageOpenRef = useRef(true);
	const deskSeen = useRef(false);
	const barSeen = useRef(true);
	const reduced = useRef(false);
	const suppress = useRef(false);
	const modeAct = useRef(0);
	const timers = useRef(new Map<string, number>());
	const toastAt = useRef(0);

	modeRef.current = mode;
	stageOpenRef.current = stageOpen;

	// ---- small helpers ---------------------------------------------------------------------
	const after = (name: string, ms: number, fn: () => void) => {
		clearTimeout(timers.current.get(name));
		timers.current.set(name, window.setTimeout(fn, ms));
	};
	const announce = (text: string) => {
		// re-announce identical messages too
		setSay('');
		requestAnimationFrame(() => setSay(text));
	};
	const notice = (text: string, undo?: Removed) => {
		toastAt.current = Date.now();
		setToast({ id: toastAt.current, text, undo });
		after('toast', undo ? 7000 : 4500, () => setToast(null));
	};
	const commit = (list: Letter[]) => {
		const stored = storeLetters(list);
		setKept(stored !== null);
		const next = stored ?? list;
		lettersRef.current = next;
		setLetters(next);
	};
	const updateActive = () => {
		desk.current?.setActive(
			modeRef.current === 'visible' && stageOpenRef.current && deskSeen.current && document.visibilityState === 'visible'
		);
	};
	const signal = () => {
		setTick((t) => t + 1);
		// visible mode, but the desk is out of view: show the corner indicator for a moment
		if (modeRef.current === 'visible' && !deskSeen.current) {
			setFlash(true);
			after('flash', 2600, () => setFlash(false));
		}
	};

	// ---- saving ------------------------------------------------------------------------------
	const take = (inc: Incoming | 'too-long' | null) => {
		if (inc === 'too-long') {
			notice(`That is too long for the demo tray. The limit is ${MAX_CHARS.toLocaleString('en-GB')} characters.`);
			return;
		}
		if (!inc) return;
		const before = lettersRef.current.length;
		const r = addLetter(lettersRef.current, inc);
		commit(r.list);
		signal();
		const d = desk.current;
		if (r.result !== 'new') {
			announce(r.result === 'same' ? 'Already in the tray.' : 'Already in the tray. Moved to the top.');
			setFresh(r.letter.id);
			after('fresh', 1200, () => setFresh(null));
			d?.mail();
			d?.bump();
			return;
		}
		announce(inc.kind === 'image' ? 'Image saved to the tray.' : inc.kind === 'link' ? 'Link saved to the tray.' : 'Saved to the tray.');
		setFresh(r.letter.id);
		after('fresh', 1200, () => setFresh(null));
		if (d && modeRef.current === 'visible' && stageOpenRef.current && deskSeen.current && !reduced.current) {
			setInFlight((n) => n + 1);
			d.mail();
			d.drop(before, () => setInFlight((n) => Math.max(0, n - 1)));
		} else d?.activity();
	};

	const writeText = async (text: string) => {
		try {
			await navigator.clipboard.writeText(text);
			return;
		} catch {
			/* older browsers: fall back to the copy command below */
		}
		const ta = document.createElement('textarea');
		ta.value = text;
		ta.setAttribute('readonly', '');
		ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
		document.body.appendChild(ta);
		ta.select();
		suppress.current = true; // this copy is ours: do not file it again
		const ok = document.execCommand('copy');
		suppress.current = false;
		ta.remove();
		if (!ok) throw new Error('copy');
	};

	const copySample = async (text: string) => {
		let wrote = true;
		try {
			await writeText(text);
		} catch {
			wrote = false;
		}
		take(fromText(text));
		if (!wrote) notice('Saved to the tray. The browser did not let the page change the clipboard.');
	};

	const pasteIn = async () => {
		try {
			if (navigator.clipboard?.read) {
				const items = await navigator.clipboard.read();
				for (const it of items) {
					const type = it.types.find((t) => t.startsWith('image/'));
					if (type) {
						const inc = await fromImage(await it.getType(type));
						if (inc) return take(inc);
					}
					if (it.types.includes('text/plain')) return take(fromText(await (await it.getType('text/plain')).text()));
				}
				notice('The clipboard is empty.');
			} else if (navigator.clipboard?.readText) {
				const t = await navigator.clipboard.readText();
				if (t) take(fromText(t));
				else notice('The clipboard is empty.');
			} else throw new Error('no clipboard');
		} catch {
			notice('The browser did not let the page read the clipboard. Pressing Ctrl+V on this page works too.');
		}
	};

	// ---- giving letters back -----------------------------------------------------------------
	const copyBack = async (l: Letter) => {
		try {
			if (l.kind === 'image' && l.img) {
				// hand the clipboard a promise and write straight away: Safari drops the click's
				// permission if the page waits for the PNG before it calls write()
				await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(l.img) })]);
			} else await writeText(l.text ?? '');
			setCopied(l.id);
			after('copied', 1600, () => setCopied(null));
			announce('Copied to the clipboard.');
			if (modeRef.current === 'visible' && stageOpenRef.current && deskSeen.current) desk.current?.deliver();
		} catch {
			notice(
				l.kind === 'image'
					? 'This browser would not copy the image. Right click it, or press and hold it, and copy it from there.'
					: 'The browser blocked the clipboard. Select the text and copy it instead.'
			);
		}
	};

	const rowButtons = () => Array.from(root.current?.querySelectorAll<HTMLButtonElement>('.lc-row__main') ?? []);

	const remove = (id: string) => {
		const before = lettersRef.current;
		const at = rowButtons().findIndex((b) => b.dataset.id === id);
		commit(before.filter((l) => l.id !== id));
		notice('Letter deleted.', removedFrom(before, (l) => l.id === id));
		// keep the keyboard in the list: the next letter, or the one above, or the heading
		requestAnimationFrame(() => {
			const rows = rowButtons();
			(rows[Math.min(Math.max(at, 0), rows.length - 1)] ?? trayTitle.current)?.focus();
		});
	};

	const togglePin = (id: string) => {
		let pinned = false;
		commit(
			lettersRef.current.map((l) => {
				if (l.id !== id) return l;
				pinned = !l.pinned;
				return { ...l, pinned };
			})
		);
		announce(pinned ? 'Pinned. It stays until it is unpinned.' : 'Unpinned.');
	};

	const clearAll = () => {
		const before = lettersRef.current;
		const keep = before.filter((l) => l.pinned);
		const n = before.length - keep.length;
		if (!n) return;
		commit(keep);
		notice(
			keep.length ? `Cleared ${plural(n, 'letter', 'letters')}. Pinned ones stay.` : `Cleared ${plural(n, 'letter', 'letters')}.`,
			removedFrom(before, (l) => !l.pinned)
		);
		trayTitle.current?.focus();
	};

	// Puts back only what was removed, at its old place. Anything that changed since stays as it
	// is now, and a letter copied again in the meantime is not added twice.
	const undo = () => {
		const removed = toast?.undo;
		if (!removed) return;
		const list = [...lettersRef.current];
		const back = removed.filter((r) => !list.some((l) => l.id === r.letter.id || sameContent(l, r.letter)));
		// letters saved since then went in on top, so the old places shift down by that many
		const newer = list.filter((l) => l.at > toast!.id).length;
		for (const r of back) list.splice(Math.min(r.at + newer, list.length), 0, r.letter);
		commit(cap(list));
		notice(back.length ? 'Back in the tray.' : 'Already back in the tray.');
		// the Undo button is gone now: keep the keyboard on the letter that came back, or the tray
		requestAnimationFrame(() => {
			const id = back[0]?.letter.id;
			const row = rowButtons().find((b) => b.dataset.id === id);
			(row ?? trayTitle.current)?.focus();
		});
	};

	// ---- modes -------------------------------------------------------------------------------
	// `remote`: another tab made the change and already stored it, so it is not written back
	const switchMode = (m: Mode, remote = false) => {
		if (m === modeRef.current) return;
		modeRef.current = m;
		setMode(m);
		if (!remote) storeMode(m);
		const d = desk.current;
		const my = ++modeAct.current;
		const animate = !reduced.current && barSeen.current && document.visibilityState === 'visible';
		if (m === 'invisible') {
			announce('Invisible mode. The courier is hidden and still saving.');
			if (d && animate)
				d.hide().then(() => {
					if (modeAct.current === my) setStageOpen(false);
				});
			else {
				d?.hide(true);
				setStageOpen(false);
			}
		} else {
			announce('Visible mode.');
			setStageOpen(true);
			if (d && animate) after('show', 430, () => modeAct.current === my && d.show());
			else d?.show(true);
		}
	};

	const goToTray = () => {
		const t = trayTitle.current;
		if (!t) return;
		t.scrollIntoView({ behavior: reduced.current ? 'auto' : 'smooth', block: 'start' });
		t.focus({ preventScroll: true });
	};

	// Latest versions of the handlers, for listeners attached once.
	const api = useRef({ take, switchMode });
	api.current = { take, switchMode };

	// ---- mount: the desk, the stored tray, and the page-wide listeners ------------------------
	useEffect(() => {
		reduced.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const d = new Desk(
			{
				desk: deskEl.current!,
				courier: courierEl.current!,
				dive: diveEl.current!,
				gesture: gestureEl.current!,
				body: bodyEl.current!,
				flap: flapEl.current!,
				fall: fallEl.current!,
				stack: stackEl.current!,
			},
			reduced.current
		);
		desk.current = d;

		const stored = loadLetters();
		lettersRef.current = stored;
		setLetters(stored);
		if (loadMode() === 'invisible') {
			modeRef.current = 'invisible';
			stageOpenRef.current = false;
			setMode('invisible');
			setStageOpen(false);
			d.hide(true);
		}
		const raf = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));

		const io = new IntersectionObserver((es) => {
			for (const e of es) {
				if (e.target === deskEl.current) deskSeen.current = e.isIntersecting;
				if (e.target === bar.current) barSeen.current = e.isIntersecting;
			}
			updateActive();
		});
		io.observe(deskEl.current!);
		io.observe(bar.current!);

		const onCopy = (e: ClipboardEvent) => {
			if (suppress.current) return;
			let text = '';
			try {
				text = e.clipboardData?.getData('text/plain') ?? ''; // set by a script during this copy
			} catch {
				/* not readable here */
			}
			if (!text) {
				const a = document.activeElement;
				if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) {
					if (a.type !== 'password') text = a.value.slice(a.selectionStart ?? 0, a.selectionEnd ?? 0);
				} else text = document.getSelection()?.toString() ?? '';
			}
			if (text) api.current.take(fromText(text));
		};
		const onPaste = (e: ClipboardEvent) => {
			if (editable(e.target)) return; // a paste into a field belongs to that field
			const dt = e.clipboardData;
			if (!dt) return;
			const file = Array.from(dt.files ?? []).find((f) => f.type.startsWith('image/'));
			if (file) {
				e.preventDefault();
				fromImage(file).then((inc) => api.current.take(inc));
				return;
			}
			const text = dt.getData('text/plain');
			if (text) {
				e.preventDefault();
				api.current.take(fromText(text));
			}
		};
		// H switches modes and / finds, while the demo (or nothing in particular) has focus
		const onKey = (e: KeyboardEvent) => {
			if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || editable(e.target)) return;
			const a = document.activeElement;
			if (a && a !== document.body && !root.current?.contains(a)) return;
			if (e.key === 'h' || e.key === 'H') {
				e.preventDefault();
				api.current.switchMode(modeRef.current === 'visible' ? 'invisible' : 'visible');
			} else if (e.key === '/' && searchRef.current) {
				e.preventDefault();
				searchRef.current.focus();
			}
		};
		// another tab saved something, or switched modes
		// (key null: the site's storage was cleared, so both go back to their defaults)
		const onStorage = (e: StorageEvent) => {
			if (e.storageArea !== localStorage) return;
			if (e.key === STORAGE_KEYS.letters || e.key === null) {
				const l = loadLetters();
				lettersRef.current = l;
				setLetters(l);
			}
			if (e.key === STORAGE_KEYS.mode || e.key === null) api.current.switchMode(loadMode(), true);
		};
		const onVis = () => updateActive();
		document.addEventListener('copy', onCopy);
		document.addEventListener('cut', onCopy);
		window.addEventListener('paste', onPaste);
		window.addEventListener('keydown', onKey);
		window.addEventListener('storage', onStorage);
		document.addEventListener('visibilitychange', onVis);
		const clock = window.setInterval(() => setNow(Date.now()), 30000);
		const t = timers.current;
		return () => {
			cancelAnimationFrame(raf);
			io.disconnect();
			document.removeEventListener('copy', onCopy);
			document.removeEventListener('cut', onCopy);
			window.removeEventListener('paste', onPaste);
			window.removeEventListener('keydown', onKey);
			window.removeEventListener('storage', onStorage);
			document.removeEventListener('visibilitychange', onVis);
			clearInterval(clock);
			t.forEach((id) => clearTimeout(id));
			d.destroy();
			desk.current = null;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(updateActive, [mode, stageOpen]);

	// ---- drawing -------------------------------------------------------------------------------
	const count = letters.length;
	const pinnedCount = letters.filter((l) => l.pinned).length;
	const onDesk = Math.max(0, count - inFlight);
	const stack = Math.min(STACK_MAX, onDesk);
	const q = query.trim().toLowerCase();
	const shown = q ? letters.filter((l) => (l.text ?? '').toLowerCase().includes(q) || l.kind.startsWith(q)) : letters;
	const pinned = shown.filter((l) => l.pinned);
	const latest = shown.filter((l) => !l.pinned);
	const visible = mode === 'visible';

	const describe = (l: Letter) =>
		l.kind === 'image' ? `image, ${l.w} by ${l.h} pixels` : `${l.kind === 'link' ? 'link' : 'text'}, ${clip(l.text ?? '', 140)}`;
	const meta = (l: Letter) => {
		const when = ago(l.at, now);
		if (l.kind === 'image') return `Image · ${l.w} × ${l.h} · ${when}`;
		if (l.kind === 'link') return `Link · ${hostOf(l.text ?? '')} · ${when}`;
		const n = (l.text ?? '').length;
		return n > 160 ? `Text · ${plural(n, 'character', 'characters')} · ${when}` : `Text · ${when}`;
	};
	const onRowKey = (e: ReactKeyboardEvent<HTMLButtonElement>, l: Letter) => {
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			const rows = rowButtons();
			const i = rows.indexOf(e.currentTarget);
			rows[Math.min(rows.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
		} else if (e.key === 'Delete') {
			e.preventDefault();
			remove(l.id);
		}
	};
	const row = (l: Letter) => (
		<li key={l.id} className={`lc-row${l.pinned ? ' is-pinned' : ''}${copied === l.id ? ' is-copied' : ''}${fresh === l.id ? ' is-fresh' : ''}`}>
			<button type="button" className="lc-row__main" data-id={l.id} onClick={() => copyBack(l)} onKeyDown={(e) => onRowKey(e, l)} aria-label={`Copy ${describe(l)}`}>
				<Envelope className="lc-row__env" />
				<span className="lc-row__body">
					{l.kind === 'image' ? (
						<img className="lc-row__img" src={l.img} alt="" />
					) : (
						<span className={`lc-row__text${l.kind === 'link' ? ' is-link' : ''}`}>
							{l.kind === 'link' ? (l.text ?? '').replace(/^https?:\/\//i, '').replace(/\/$/, '') : clip(l.text ?? '', 600)}
						</span>
					)}
					<span className="lc-row__meta">{meta(l)}</span>
				</span>
				<span className="lc-row__act" aria-hidden="true">
					{copied === l.id ? (
						<>
							<Icon d={CHECK} /> Copied
						</>
					) : (
						'Copy'
					)}
				</span>
			</button>
			<button type="button" className="lc-row__tool lc-row__pin" aria-pressed={!!l.pinned} aria-label="Pin" title={l.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(l.id)}>
				<Icon d={PIN} />
			</button>
			<button type="button" className="lc-row__tool" aria-label="Delete" title="Delete" onClick={() => remove(l.id)}>
				<Icon d={CROSS} />
			</button>
		</li>
	);

	return (
		<div ref={root} className={`lc${ready ? ' is-ready' : ''}${visible ? '' : ' is-invisible'}`}>
			<div ref={bar} className="lc-bar">
				<div className="lc-mode" role="group" aria-label="Courier">
					<button type="button" className="lc-mode__btn" aria-pressed={visible} aria-keyshortcuts="H" onClick={() => switchMode('visible')}>
						Visible
					</button>
					<button type="button" className="lc-mode__btn" aria-pressed={!visible} aria-keyshortcuts="H" onClick={() => switchMode('invisible')}>
						Invisible
					</button>
				</div>
				<p className="lc-bar__key" aria-hidden="true">
					<kbd>H</kbd> to switch
				</p>
				<p className="lc-bar__live">
					<span key={tick} className={`lc-dot${tick ? ' is-tick' : ''}`} aria-hidden="true" />
					{visible ? 'Saving copies' : 'Hidden, still saving'}
				</p>
			</div>

			<div className={`lc-stagewrap${stageOpen ? '' : ' is-closed'}`}>
				<div className="lc-stageclip" inert={!stageOpen}>
					<div ref={deskEl} className="lc-desk" aria-hidden="true">
						<div className="lc-wall" />
						<div className="lc-floor" />
						<div className="lc-slot">
							<span className="lc-slot__slit" />
							<span ref={flapEl} className="lc-slot__flap" />
						</div>
						<div ref={stackEl} className="lc-stack">
							{Array.from({ length: stack }, (_, i) => (
								<div key={i} className="lc-stack__env" style={{ bottom: i * 3, rotate: `${stackTilt(i)}deg` }}>
									<Envelope />
								</div>
							))}
						</div>
						<div ref={courierEl} className="lc-courier">
							<div ref={diveEl} className="lc-courier__dive">
								<div ref={gestureEl} className="lc-courier__gesture">
									<div className="lc-courier__breath">
										<div ref={bodyEl} className="lc-courier__body" data-pose="stand">
											{POSES.map((p) => (
												<img key={p} className={`lc-pose lc-pose--${p}`} src={`${ART}/courier-${p}.webp`} alt="" draggable={false} decoding="async" />
											))}
											<span className="lc-eye lc-eye--near" />
											<span className="lc-eye lc-eye--far" />
										</div>
									</div>
									<span className="lc-z">
										<span>z</span>
										<span>z</span>
										<span>z</span>
									</span>
								</div>
							</div>
						</div>
						<div ref={fallEl} className="lc-fall" />
						<div className="lc-trayfront" />
						{onDesk > 0 && (
							<span key={onDesk} className="lc-badge">
								{onDesk}
							</span>
						)}
						{count === 0 && <p className="lc-desk__hint">Copy something. It drops in here.</p>}
					</div>
				</div>
			</div>

			<div className="lc-try">
				<p className="lc-try__label">Copy one to try</p>
				<div className="lc-try__chips">
					{SAMPLES.map((s) => (
						<button key={s.text} type="button" className="lc-chip" onClick={() => copySample(s.text)} aria-label={`Copy ${s.label}`}>
							{s.swatch && <span className="lc-chip__swatch" style={{ background: s.swatch }} aria-hidden="true" />}
							<span>{s.label}</span>
							<Icon d={COPY} />
						</button>
					))}
					<button type="button" className="lc-chip lc-chip--quiet" onClick={pasteIn}>
						<Icon d={PASTE} />
						<span>Paste from clipboard</span>
					</button>
				</div>
				<p className="lc-try__note">
					Or select any text on this page and copy it. This demo saves copies made on this page and anything pasted here. The
					desktop version will save every copy on the computer.
				</p>
			</div>

			<section className="lc-tray" aria-labelledby="lc-tray-title">
				<div className="lc-tray__head">
					<h2 ref={trayTitle} id="lc-tray-title" className="lc-tray__title" tabIndex={-1}>
						The tray
						<span className="lc-tray__count">
							{count === 0 ? 'Empty' : plural(count, 'letter', 'letters')}
							{pinnedCount > 0 && ` · ${pinnedCount} pinned`}
						</span>
					</h2>
					{count > 0 && (
						<div className="lc-tray__tools">
							<label className="lc-search">
								<Icon d={SEARCH} />
								<span className="sr-only">Search the tray</span>
								<input
									ref={searchRef}
									type="search"
									placeholder="Search"
									value={query}
									onChange={(e) => setQuery(e.target.value)}
									onKeyDown={(e) => {
										if (e.key === 'Escape') setQuery('');
									}}
								/>
								<kbd aria-hidden="true">/</kbd>
							</label>
							<button type="button" className="lc-btn" onClick={clearAll} disabled={count === pinnedCount}>
								Clear
							</button>
						</div>
					)}
				</div>

				{count === 0 ? (
					<p className="lc-empty">Nothing here yet. Copy something on this page, or try a sample above.</p>
				) : shown.length === 0 ? (
					<p className="lc-empty">No letters match.</p>
				) : (
					<>
						{pinned.length > 0 && (
							<>
								<p className="lc-group">Pinned</p>
								<ul className="lc-list">{pinned.map(row)}</ul>
							</>
						)}
						{latest.length > 0 && (
							<>
								{pinned.length > 0 && <p className="lc-group">Latest</p>}
								<ul className="lc-list">{latest.map(row)}</ul>
							</>
						)}
						<p className="lc-hint">Click or tap a letter to copy it again. Arrow keys move through the tray, and Delete removes a letter.</p>
					</>
				)}
				<p className="lc-privacy">
					{kept
						? 'Letters are kept in this browser only, on this device. Nothing is uploaded.'
						: 'This browser is not letting the page keep letters, so they go when the tab closes. Nothing is uploaded.'}
				</p>
			</section>

			{(!visible || flash) && (
				<button
					type="button"
					className={`lc-pill${visible ? ' is-flash' : ''}`}
					onClick={goToTray}
					aria-label={
						visible
							? `Saved. ${plural(count, 'letter', 'letters')} in the tray. Go to the tray.`
							: `Little Courier is hidden and still saving. ${plural(count, 'letter', 'letters')}. Go to the tray.`
					}
				>
					<Envelope className="lc-pill__env" />
					<span className="lc-pill__n">{count}</span>
					<span key={tick} className={`lc-pill__dot${tick ? ' is-tick' : ''}`} aria-hidden="true" />
				</button>
			)}

			<div className={`lc-toastzone${!visible || flash ? ' is-raised' : ''}`} role="status" aria-live="polite">
				{toast && (
					<div key={toast.id} className="lc-toast">
						<span>{toast.text}</span>
						{toast.undo && (
							<button type="button" onClick={undo}>
								Undo
							</button>
						)}
					</div>
				)}
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				{say}
			</p>
		</div>
	);
}
