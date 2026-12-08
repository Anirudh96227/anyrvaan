import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './little-courier.css';

// Little Courier, web demo. Paste or drop something (text, a link, an image, a
// file) and a small courier walks over, picks it up as an envelope and files
// it in the tray. Open an envelope to copy its contents back or drag them out.
// Everything stays in this tab: nothing is uploaded, nothing is stored.

const ART = '/microtools/little-courier';
type Kind = 'text' | 'link' | 'image' | 'file';
type Item = { id: number; kind: Kind; label: string; text?: string; url?: string; blob?: Blob; size?: number };
type Phase = 'idle' | 'to-item' | 'pickup' | 'to-tray' | 'drop' | 'home';

const SPEED = 230; // px per second
const STEP_MS = 150; // walk-cycle frame time
const COURIER_H = 0.34; // fraction of the desk height
// tray size and centre (px): never wider than a quarter of the desk, always inside it
const trayOf = (d: { w: number; h: number }) => {
	const w = Math.min(d.h * 0.42, d.w * 0.26);
	return { w, x: d.w - w / 2 - Math.max(20, d.w * 0.05) };
};
// home: just left of the tray, waiting
const homeOf = (d: { w: number; h: number }) => {
	const t = trayOf(d);
	return Math.min(d.w * 0.7, t.x - t.w / 2 - d.h * 0.14);
};

let nextId = 1;
const fmtSize = (n: number) =>
	n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

function itemFromText(t: string): Item | null {
	const s = t.trim();
	if (!s) return null;
	if (isUrl(s)) {
		let host = s;
		try {
			host = new URL(s).host;
		} catch {
			/* keep the raw text */
		}
		return { id: nextId++, kind: 'link', label: host, url: s, text: s };
	}
	return { id: nextId++, kind: 'text', label: s.length > 70 ? `${s.slice(0, 70)}…` : s, text: s };
}
function itemFromFile(f: File): Item {
	const kind: Kind = f.type.startsWith('image/') ? 'image' : 'file';
	return { id: nextId++, kind, label: f.name || (kind === 'image' ? 'Pasted image' : 'File'), blob: f, size: f.size };
}

function Envelope({ className = '' }: { className?: string }) {
	return (
		<svg className={className} viewBox="0 0 64 44" aria-hidden="true">
			<rect x="1" y="1" width="62" height="42" rx="3" fill="#f3ead6" stroke="#cdbf9f" strokeWidth="1.2" />
			<path d="M2 3 L32 25 L62 3" fill="none" stroke="#c8b892" strokeWidth="1.4" />
			<circle cx="32" cy="25" r="4.2" fill="#2c4fd1" />
		</svg>
	);
}

const KIND_NAME: Record<Kind, string> = { text: 'Text', link: 'Link', image: 'Image', file: 'File' };

export default function LittleCourier() {
	const deskRef = useRef<HTMLDivElement>(null);
	const [desk, setDesk] = useState({ w: 0, h: 0 });
	const [queue, setQueue] = useState<{ item: Item; x: number }[]>([]); // parcels waiting on the floor
	const [tray, setTray] = useState<Item[]>([]);
	const [open, setOpen] = useState<number | null>(null);
	const [cx, setCx] = useState(-1); // courier x (px, centre)
	const [facing, setFacing] = useState<1 | -1>(-1);
	const [phase, setPhase] = useState<Phase>('idle');
	const [frame, setFrame] = useState(0);
	const [flying, setFlying] = useState<{ from: number; key: number } | null>(null);
	const [hot, setHot] = useState(false);
	const [status, setStatus] = useState('');
	const [copied, setCopied] = useState<number | null>(null);
	const reduced = useRef(false);
	const busy = useRef(false);
	const cxRef = useRef(cx);
	cxRef.current = cx;
	const queueRef = useRef(queue);
	queueRef.current = queue;
	const walkId = useRef(0);
	const urls = useRef(new Map<number, string>());

	useLayoutEffect(() => {
		reduced.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const el = deskRef.current;
		if (!el) return;
		const ro = new ResizeObserver(() => setDesk({ w: el.clientWidth, h: el.clientHeight }));
		ro.observe(el);
		setDesk({ w: el.clientWidth, h: el.clientHeight });
		return () => ro.disconnect();
	}, []);
	useEffect(() => {
		if (cx < 0 && desk.w > 0) setCx(homeOf(desk));
	}, [desk.w, cx]);
	useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

	const objUrl = (it: Item) => {
		if (!it.blob) return '';
		let u = urls.current.get(it.id);
		if (!u) {
			u = URL.createObjectURL(it.blob);
			urls.current.set(it.id, u);
		}
		return u;
	};

	// ---- walking ----------------------------------------------------------------
	const walkTo = useCallback(
		(x: number) =>
			new Promise<void>((resolve) => {
				const my = ++walkId.current; // a newer walk cancels this one
				const from = cxRef.current;
				const dist = x - from;
				if (Math.abs(dist) < 2 || reduced.current) {
					setCx(x);
					resolve();
					return;
				}
				setFacing(dist > 0 ? 1 : -1);
				const dur = (Math.abs(dist) / SPEED) * 1000;
				const t0 = performance.now();
				let lastStep = t0;
				const tick = (t: number) => {
					if (walkId.current !== my) return resolve();
					const k = Math.min(1, (t - t0) / dur);
					setCx(from + dist * k);
					if (t - lastStep > STEP_MS) {
						setFrame((f) => 1 - f);
						lastStep = t;
					}
					if (k < 1) requestAnimationFrame(tick);
					else resolve();
				};
				requestAnimationFrame(tick);
			}),
		[]
	);
	const wait = (ms: number) => new Promise((r) => setTimeout(r, reduced.current ? 0 : ms));

	// ---- one delivery at a time ----------------------------------------------------
	useEffect(() => {
		if (busy.current || queue.length === 0 || desk.w === 0) return;
		busy.current = true;
		const { item, x } = queue[0];
		(async () => {
			setPhase('to-item');
			await walkTo(x + (x > cxRef.current ? -desk.h * 0.06 : desk.h * 0.06));
			setPhase('pickup');
			await wait(380);
			setQueue((q) => q.slice(1));
			setPhase('to-tray');
			const tr = trayOf(desk);
			await walkTo(tr.x - tr.w / 2 - desk.h * 0.06);
			setFacing(1);
			setPhase('drop');
			setFlying({ from: cxRef.current, key: item.id });
			await wait(520);
			setFlying(null);
			setTray((t) => [item, ...t]);
			setStatus(`${KIND_NAME[item.kind]} filed in the tray.`);
			await wait(260);
			busy.current = false;
			setPhase('home');
			// the next parcel (if any) starts from here; otherwise stroll back
			if (queueRef.current.length === 0) {
				walkTo(homeOf(desk)).then(() => {
					if (!busy.current && queueRef.current.length === 0) {
						setPhase('idle');
						setFacing(-1);
					}
				});
			} else setQueue((q) => [...q]);
		})();
	}, [queue, desk.w, desk.h, walkTo]);

	// ---- receiving things ----------------------------------------------------------
	const receive = useCallback(
		(items: Item[], at?: number) => {
			if (!items.length || desk.w === 0) return;
			const waiting = queueRef.current.length;
			const lo = desk.h * 0.2;
			const tr = trayOf(desk);
			const hi = tr.x - tr.w / 2 - desk.h * 0.25; // keep parcels clear of the tray
			const span = Math.max(1, hi - lo);
			const step = desk.h * 0.24;
			setQueue((q) => [
				...q,
				...items.map((item, i) => {
					// dropped: where the pointer was; pasted or sampled: next free spot from the left
					const raw = at != null ? at + i * step : lo + (waiting + i) * step;
					return { item, x: lo + (((raw - lo) % span) + span) % span };
				}),
			]);
			setStatus(`The courier is on the way.`);
		},
		[desk.w, desk.h]
	);

	const fromTransfer = (dt: DataTransfer | null): Item[] => {
		if (!dt) return [];
		const files = Array.from(dt.files || []);
		if (files.length) return files.slice(0, 6).map(itemFromFile);
		const uri = dt.getData('text/uri-list');
		const txt = dt.getData('text/plain') || uri;
		const it = txt ? itemFromText(txt) : null;
		return it ? [it] : [];
	};

	useEffect(() => {
		const onPaste = (e: ClipboardEvent) => {
			const t = e.target as HTMLElement | null;
			if (t && (t.closest('input, textarea, [contenteditable="true"]') as HTMLElement | null)) return;
			const items = fromTransfer(e.clipboardData);
			if (items.length) {
				e.preventDefault();
				receive(items);
			}
		};
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	}, [receive]);

	const onDrop = (e: React.DragEvent) => {
		e.preventDefault();
		setHot(false);
		const r = deskRef.current!.getBoundingClientRect();
		receive(fromTransfer(e.dataTransfer), e.clientX - r.left);
	};

	const SAMPLES: { label: string; make: () => Promise<Item | null> }[] = [
		{ label: 'A sentence', make: async () => itemFromText('The moon goes everywhere with him.') },
		{ label: 'A link', make: async () => itemFromText('https://anyrvaan.com/experiments/steal-the-moon/') },
		{
			label: 'A photo',
			make: async () => {
				const res = await fetch('/lab/steal-the-moon/garden.webp');
				const b = await res.blob();
				return { id: nextId++, kind: 'image', label: 'garden.webp', blob: b, size: b.size };
			},
		},
	];

	// ---- giving things back ----------------------------------------------------------
	const copyBack = async (it: Item) => {
		try {
			if ((it.kind === 'text' || it.kind === 'link') && it.text) await navigator.clipboard.writeText(it.text);
			else if (it.kind === 'image' && it.blob && 'ClipboardItem' in window) {
				// most browsers only accept PNG on the clipboard
				const png = await toPng(it.blob);
				await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
			} else return;
			setCopied(it.id);
			setStatus('Copied back to the clipboard.');
			setTimeout(() => setCopied((c) => (c === it.id ? null : c)), 1400);
		} catch {
			setStatus('The browser blocked the clipboard. Drag the envelope out instead.');
		}
	};
	const dragOut = (e: React.DragEvent, it: Item) => {
		if (it.text) e.dataTransfer.setData('text/plain', it.text);
		if (it.url) e.dataTransfer.setData('text/uri-list', it.url);
		if (it.blob) {
			const u = objUrl(it);
			e.dataTransfer.setData('DownloadURL', `${it.blob.type || 'application/octet-stream'}:${it.label}:${u}`);
		}
		e.dataTransfer.effectAllowed = 'copy';
	};
	const remove = (id: number) => {
		setTray((t) => t.filter((x) => x.id !== id));
		const u = urls.current.get(id);
		if (u) URL.revokeObjectURL(u);
		urls.current.delete(id);
		setOpen(null);
	};

	// ---- drawing ------------------------------------------------------------------------
	const ch = Math.min(desk.h * COURIER_H, desk.w * 0.3);
	const tray_ = trayOf(desk);
	const walking = phase === 'to-item' || phase === 'to-tray' || (phase === 'home' && queue.length === 0);
	const carrying = phase === 'to-tray' || phase === 'drop';
	const sprite = carrying
		? 'carry'
		: walking
			? frame
				? 'walk-b'
				: 'walk-a'
			: phase === 'pickup'
				? 'stand'
				: 'stand';

	return (
		<div className="lc">
			<div className="lc-samples" role="group" aria-label="Try a sample">
				<span className="lc-samples__label">Try one:</span>
				{SAMPLES.map((s) => (
					<button
						key={s.label}
						type="button"
						className="lc-chip"
						onClick={async () => {
							const it = await s.make();
							if (it) receive([it]);
						}}
					>
						{s.label}
					</button>
				))}
				<span className="lc-samples__or">or paste (Ctrl+V) or drop anything onto the desk</span>
			</div>

			<div
				ref={deskRef}
				className={`lc-desk${hot ? ' is-hot' : ''}`}
				onDragOver={(e) => {
					e.preventDefault();
					e.dataTransfer.dropEffect = 'copy';
					setHot(true);
				}}
				onDragLeave={() => setHot(false)}
				onDrop={onDrop}
				aria-label="The desk. Paste or drop text, links, images or files here."
			>
				<div className="lc-desk__wall" aria-hidden="true" />
				<div className="lc-desk__floor" aria-hidden="true" />
				{queue.map(({ item, x }, i) =>
					i === 0 && phase === 'pickup' ? null : (
						<div
							key={item.id}
							className={`lc-parcel lc-parcel--${item.kind}`}
							style={{ left: x, bottom: desk.h * 0.12, width: desk.h * 0.2 }}
						>
							{item.kind === 'image' && item.blob ? (
								<img src={objUrl(item)} alt="" draggable={false} />
							) : (
								<span>{item.kind === 'link' ? '↗' : item.kind === 'file' ? '▤' : 'Aa'}</span>
							)}
						</div>
					)
				)}

				<div className="lc-tray" style={{ left: tray_.x, width: tray_.w }} aria-hidden="true">
					<div className="lc-tray__stack">
						{tray
							.slice(0, 5)
							.reverse()
							.map((it, i) => (
								<div key={it.id} style={{ transform: `translateY(${-i * 3}px) rotate(${(it.id % 2 ? -1 : 1) * (2 + (it.id % 3))}deg)` }}>
									<Envelope className="lc-tray__env" />
								</div>
							))}
					</div>
					<div className="lc-tray__front" />
					{tray.length > 0 && <span className="lc-tray__count">{tray.length}</span>}
				</div>

				{flying && (
					<div
						key={flying.key}
						className="lc-fly"
						style={
							{
								'--fx': `${flying.from}px`,
								'--tx': `${tray_.x}px`,
								'--fy': `${desk.h * 0.12 + ch * 0.95}px`,
								'--ty': `${desk.h * 0.2}px`,
								width: desk.h * 0.16,
							} as React.CSSProperties
						}
					>
						<Envelope />
					</div>
				)}

				{cx >= 0 && (
					<div
						className={`lc-courier${walking ? ' is-walking' : ''}${phase === 'pickup' ? ' is-bending' : ''}`}
						style={{ left: cx, bottom: desk.h * 0.1, height: ch }}
					>
						<img
							src={`${ART}/courier-${sprite}.webp`}
							alt=""
							draggable={false}
							style={{ transform: `scaleX(${facing})` }}
						/>
					</div>
				)}
				<div className="lc-preload" aria-hidden="true">
					{['stand', 'walk-a', 'walk-b', 'carry'].map((p) => (
						<img key={p} src={`${ART}/courier-${p}.webp`} alt="" />
					))}
				</div>
				{tray.length === 0 && queue.length === 0 && (
					<p className="lc-desk__hint" aria-hidden="true">
						Paste or drop something here
					</p>
				)}
			</div>

			<div className="lc-trayview">
				<div className="lc-trayview__head">
					<p className="lc-trayview__title">The tray</p>
					<p className="lc-trayview__note">Stays in this tab. Nothing is uploaded.</p>
				</div>
				{tray.length === 0 ? (
					<p className="lc-trayview__empty">Empty for now.</p>
				) : (
					<ul className="lc-list">
						{tray.map((it) => (
							<li key={it.id} className={`lc-card${open === it.id ? ' is-open' : ''}`}>
								<button
									type="button"
									className="lc-card__head"
									draggable
									onDragStart={(e) => dragOut(e, it)}
									onClick={() => setOpen((o) => (o === it.id ? null : it.id))}
									aria-expanded={open === it.id}
								>
									<Envelope className="lc-card__env" />
									<span className="lc-card__kind">{KIND_NAME[it.kind]}</span>
									<span className="lc-card__label">{it.label}</span>
									{it.size != null && <span className="lc-card__size">{fmtSize(it.size)}</span>}
								</button>
								{open === it.id && (
									<div className="lc-card__body">
										{it.kind === 'image' && it.blob && <img src={objUrl(it)} alt={it.label} />}
										{(it.kind === 'text' || it.kind === 'link') && <p className="lc-card__text">{it.text}</p>}
										{it.kind === 'file' && <p className="lc-card__text">{it.label}</p>}
										<div className="lc-card__actions">
											{it.kind !== 'file' && (
												<button type="button" onClick={() => copyBack(it)}>
													{copied === it.id ? 'Copied' : 'Copy back'}
												</button>
											)}
											{it.blob && (
												<a href={objUrl(it)} download={it.label}>
													Save
												</a>
											)}
											<button type="button" onClick={() => remove(it.id)}>
												Remove
											</button>
										</div>
										<p className="lc-card__tip">Or drag the envelope out of the tray.</p>
									</div>
								)}
							</li>
						))}
					</ul>
				)}
			</div>
			<p className="sr-only" role="status" aria-live="polite">
				{status}
			</p>
		</div>
	);
}

async function toPng(b: Blob): Promise<Blob> {
	if (b.type === 'image/png') return b;
	const bmp = await createImageBitmap(b);
	const c = document.createElement('canvas');
	c.width = bmp.width;
	c.height = bmp.height;
	c.getContext('2d')!.drawImage(bmp, 0, 0);
	return await new Promise((r) => c.toBlob((x) => r(x!), 'image/png'));
}
