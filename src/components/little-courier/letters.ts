// Little Courier: the letters in the tray and where they are kept. Everything stays in this
// browser's localStorage, on this device. Nothing is sent anywhere.

export type Kind = 'text' | 'link' | 'image';
export type Letter = {
	id: string;
	kind: Kind;
	text?: string; // the copied text (text and links)
	img?: string; // a smaller copy of a pasted image, as a data URL
	w?: number;
	h?: number;
	at: number; // when it last arrived, ms since 1970
	pinned?: boolean;
};
export type Incoming = Pick<Letter, 'kind' | 'text' | 'img' | 'w' | 'h'>;
export type Mode = 'visible' | 'invisible';

export const MAX_LETTERS = 50; // unpinned letters kept; pinned ones stay until unpinned
export const MAX_IMAGES = 6; // images are heavy, so fewer of them
export const MAX_CHARS = 50_000;
const KEY = 'little-courier:letters';
const MODE_KEY = 'little-courier:mode';
export const STORAGE_KEYS = { letters: KEY, mode: MODE_KEY };

const URL_RE = /^https?:\/\/[^\s]+$/i;

export function fromText(raw: string): Incoming | 'too-long' | null {
	const text = raw.replace(/\r\n?/g, '\n');
	const t = text.trim();
	if (!t) return null;
	if (text.length > MAX_CHARS) return 'too-long';
	return URL_RE.test(t) ? { kind: 'link', text: t } : { kind: 'text', text };
}

// Two letters are the same if their text matches (ignoring outer spaces) or the image is identical.
const sig = (l: Incoming) => (l.kind === 'image' ? `i:${l.img}` : `t:${(l.text ?? '').trim()}`);

export type AddResult = { list: Letter[]; letter: Letter; result: 'new' | 'moved' | 'same' };

// Newest first. Copying the newest letter again changes nothing; copying an older one again
// moves it back to the top instead of filing a duplicate.
export function addLetter(list: Letter[], inc: Incoming, now = Date.now()): AddResult {
	const s = sig(inc);
	const i = list.findIndex((l) => sig(l) === s);
	if (i >= 0) {
		const letter: Letter = { ...list[i], at: now, text: inc.text ?? list[i].text };
		const rest = list.filter((_, k) => k !== i);
		return { list: [letter, ...rest], letter, result: i === 0 ? 'same' : 'moved' };
	}
	const letter: Letter = { id: newId(), at: now, ...inc };
	return { list: cap([letter, ...list]), letter, result: 'new' };
}

// Keep the newest MAX_LETTERS unpinned letters, and of those at most MAX_IMAGES images.
export function cap(list: Letter[]): Letter[] {
	let kept = 0;
	let images = 0;
	return list.filter((l) => {
		if (l.pinned) return true;
		if (l.kind === 'image' && ++images > MAX_IMAGES) return false;
		return ++kept <= MAX_LETTERS;
	});
}

function newId() {
	try {
		return crypto.randomUUID();
	} catch {
		return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	}
}

const valid = (l: unknown): l is Letter => {
	if (!l || typeof l !== 'object') return false;
	const o = l as Letter;
	if (typeof o.id !== 'string' || typeof o.at !== 'number') return false;
	if (o.kind === 'image') return typeof o.img === 'string' && o.img.startsWith('data:image/');
	return (o.kind === 'text' || o.kind === 'link') && typeof o.text === 'string';
};

export function loadLetters(): Letter[] {
	try {
		const raw = localStorage.getItem(KEY);
		if (!raw) return [];
		const d = JSON.parse(raw);
		return Array.isArray(d?.letters) ? d.letters.filter(valid) : [];
	} catch {
		return [];
	}
}

// Saves the tray. If the browser's storage is full, the oldest unpinned images go first, then
// the oldest unpinned letters, until it fits. Returns what was kept, or null if nothing could
// be saved at all (storage switched off, private mode on some browsers).
export function storeLetters(list: Letter[]): Letter[] | null {
	let l = list;
	for (let tries = 0; tries < 60; tries++) {
		try {
			localStorage.setItem(KEY, JSON.stringify({ v: 1, letters: l }));
			return l;
		} catch (e) {
			const full = e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
			if (!full) return null;
			let j = -1;
			for (let k = l.length - 1; k >= 0 && j < 0; k--) if (!l[k].pinned && l[k].kind === 'image') j = k;
			for (let k = l.length - 1; k >= 0 && j < 0; k--) if (!l[k].pinned) j = k;
			if (j < 0) return null;
			l = l.filter((_, k) => k !== j);
		}
	}
	return null;
}

export function loadMode(): Mode {
	try {
		return localStorage.getItem(MODE_KEY) === 'invisible' ? 'invisible' : 'visible';
	} catch {
		return 'visible';
	}
}

export function storeMode(m: Mode) {
	try {
		localStorage.setItem(MODE_KEY, m);
	} catch {
		/* the mode just will not be remembered */
	}
}

// A pasted image is kept as a smaller copy (720 px on its long side) so the tray fits in storage.
export async function fromImage(blob: Blob): Promise<Incoming | null> {
	try {
		const bmp = await createImageBitmap(blob);
		const k = Math.min(1, 720 / Math.max(bmp.width, bmp.height));
		const w = Math.max(1, Math.round(bmp.width * k));
		const h = Math.max(1, Math.round(bmp.height * k));
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		const ctx = c.getContext('2d');
		if (!ctx) return null;
		ctx.drawImage(bmp, 0, 0, w, h);
		bmp.close?.();
		let url = c.toDataURL('image/webp', 0.82);
		if (!url.startsWith('data:image/webp')) {
			// Safari cannot write WebP: use JPEG on white
			ctx.globalCompositeOperation = 'destination-over';
			ctx.fillStyle = '#fff';
			ctx.fillRect(0, 0, w, h);
			url = c.toDataURL('image/jpeg', 0.84);
		}
		return { kind: 'image', img: url, w, h };
	} catch {
		return null;
	}
}

// Most browsers only accept PNG images on the clipboard.
export async function toPng(src: string): Promise<Blob> {
	const blob = await (await fetch(src)).blob();
	if (blob.type === 'image/png') return blob;
	const bmp = await createImageBitmap(blob);
	const c = document.createElement('canvas');
	c.width = bmp.width;
	c.height = bmp.height;
	c.getContext('2d')!.drawImage(bmp, 0, 0);
	return await new Promise((r, j) => c.toBlob((x) => (x ? r(x) : j(new Error('png'))), 'image/png'));
}

export function ago(at: number, now: number): string {
	const s = Math.max(0, (now - at) / 1000);
	if (s < 45) return 'just now';
	const m = Math.round(s / 60);
	if (m < 60) return `${m} min`;
	const h = Math.round(m / 60);
	if (h < 24) return `${h} h`;
	return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function hostOf(url: string) {
	try {
		return new URL(url).host.replace(/^www\./, '');
	} catch {
		return url;
	}
}
