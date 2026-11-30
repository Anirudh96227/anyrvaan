import type { MusicChannel } from '../data/kshyv-aum';
import type { Field } from './kshyv-aum-field';

type Filter = 'all' | MusicChannel;

class MusicPage extends HTMLElement {
	private cleanup?: () => void;

	connectedCallback() {
		this.cleanup?.();
		const controller = new AbortController();
		const { signal } = controller;
		const find = <T extends HTMLElement = HTMLElement>(selector: string) => this.querySelector<T>(selector)!;
		const story = find('[data-story]');
		const stage = find('[data-stage]');
		const library = find('[data-library]');
		const libraryLink = find<HTMLAnchorElement>('[data-library-link]');
		const canvas = find<HTMLCanvasElement>('[data-canvas]');
		const dialog = find<HTMLDialogElement>('[data-dialog]');
		const detail = find<HTMLImageElement>('[data-detail-image]');
		const phrase = find('.music-phrase');
		const motionToggle = find<HTMLButtonElement>('[data-motion-toggle]');
		const filters = find('[data-filters]');
		const buttons = Array.from(filters.querySelectorAll('button'));
		const links = Array.from(this.querySelectorAll<HTMLAnchorElement>('[data-channel-link]'));
		const rows = Array.from(this.querySelectorAll<HTMLElement>('[data-song]'));
		const byId = new Map(rows.map(row => [row.dataset.song!, row]));
		const covers = new Map(rows.map(row => [row.dataset.song!, row.querySelector<HTMLElement>('[data-open]')!]));
		const reduced = matchMedia('(prefers-reduced-motion: reduce)');
		let field: Field | undefined;
		let filter: Filter = 'all';
		let returnFocus: HTMLElement | null = null;
		let lift: Animation | undefined;
		let loadingTimer = 0;
		let attempted = false;
		let motionPaused = false;
		const syncPause = () => {
			this.toggleAttribute('data-motion-paused', motionPaused || dialog.open);
			field?.setPaused(motionPaused || dialog.open);
		};
		motionToggle.addEventListener('click', () => {
			motionPaused = !motionPaused;
			motionToggle.setAttribute('aria-pressed', String(motionPaused));
			motionToggle.textContent = motionPaused ? 'Resume motion' : 'Pause motion';
			syncPause();
		}, { signal });

		filters.hidden = false;
		this.dataset.interactive = '';
		for (const row of rows) {
			const link = row.querySelector('[data-open]');
			link?.setAttribute('aria-haspopup', 'dialog');
			link?.setAttribute('aria-label', `Open ${row.querySelector('[data-song-title]')?.textContent} details`);
		}
		const finishIntro = this.introduce(signal);
		const applyFilter = (next: Filter) => {
			if (next === filter) return;
			const before = new Map(rows.filter(row => !row.hidden).map(row => [row, row.getBoundingClientRect()]));
			filter = next;
			for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
			for (const row of rows) row.hidden = filter !== 'all' && row.dataset.channel !== filter;
			for (const link of links) link.hidden = filter !== 'all' && link.dataset.channelLink !== filter;
			field?.remeasure();
			if (!reduced.matches) {
				for (const row of rows.filter(row => !row.hidden)) {
					const previous = before.get(row);
					const current = row.getBoundingClientRect();
					const displacement = previous && `translate(${previous.left - current.left}px, ${previous.top - current.top}px)`;
					if (displacement === 'translate(0px, 0px)') continue;
					row.getAnimations().forEach(animation => animation.cancel());
					row.animate(displacement
						? [{ transform: displacement }, { transform: 'translate(0, 0)' }]
						: [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'translateY(0)' }],
						{ duration: 430, easing: 'cubic-bezier(.22,.7,.23,1)' });
				}
			}
		};

		filters.addEventListener('click', event => {
			const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-filter]');
			if (button && !button.disabled) applyFilter(button.dataset.filter as Filter);
		}, { signal });

		const openSong = (songId: string, source: DOMRectReadOnly, trigger: HTMLElement | null) => {
			const row = byId.get(songId);
			const link = row?.querySelector<HTMLAnchorElement>('[data-open]');
			if (!row || !link?.dataset.detail || dialog.open) return;
			const title = row.querySelector('[data-song-title]')?.textContent ?? '';
			finishIntro();
			returnFocus = trigger;
			find('[data-detail-meta]').textContent = row.querySelector('.music-song-meta')?.textContent ?? '';
			find('[data-detail-title]').textContent = title;
			const subtitle = find('[data-detail-subtitle]');
			subtitle.textContent = row.querySelector('.music-song-subtitle')?.textContent ?? '';
			subtitle.hidden = !subtitle.textContent;
			find<HTMLAnchorElement>('[data-listen]').href = link.href;
			const preview = `url("${link.querySelector('img')?.getAttribute('src')}")`;
			find('[data-wash]').style.backgroundImage = preview;
			detail.style.backgroundImage = preview;
			detail.alt = `${title} cover artwork`;
			detail.src = link.dataset.detail;
			dialog.showModal();
			if (!reduced.matches && source.width > 0) {
				const target = detail.getBoundingClientRect();
				const x = source.left + (source.width - target.width) / 2 - target.left;
				const y = source.top + (source.height - target.height) / 2 - target.top;
				const scale = Math.min(1, source.width / target.width);
				lift = detail.animate([
					{ transform: `translate(${x}px, ${y}px) scale(${scale})`, opacity: .55 },
					{ transform: 'translate(0, 0) scale(1)', opacity: 1 },
				], { duration: 520, easing: 'cubic-bezier(.16,1,.3,1)' });
				find('[data-panel]').animate([{ opacity: .35 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
			}
			syncPause();
		};

		library.addEventListener('click', event => {
			const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('[data-open]');
			if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			const id = link.closest<HTMLElement>('[data-song]')?.dataset.song;
			if (!id) return;
			event.preventDefault();
			openSong(id, link.getBoundingClientRect(), link);
		}, { signal });
		find('[data-close]').addEventListener('click', () => dialog.close(), { signal });
		dialog.addEventListener('click', event => {
			if (!(event.target as HTMLElement).closest('[data-panel]')) dialog.close();
		}, { signal });
		dialog.addEventListener('close', () => {
			lift?.cancel();
			detail.removeAttribute('src');
			syncPause();
			returnFocus?.focus({ preventScroll: true });
			returnFocus = null;
		}, { signal });

		libraryLink.addEventListener('click', event => {
			if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
			event.preventDefault();
			finishIntro();
			library.scrollIntoView({ behavior: 'instant' });
			field?.jump();
			find('#library-title').focus({ preventScroll: true });
		}, { signal });

		// Focusing a cover by Tab skips the decorative scroll distance and exposes
		// the HTML grid immediately, including its focus ring and addressable links.
		library.addEventListener('focusin', () => {
			if (this.hasAttribute('data-grid-pending')) {
				library.scrollIntoView({ behavior: 'instant' });
				field?.jump();
			}
		}, { signal });

		const wordVisibility = new IntersectionObserver(([entry]) => {
			phrase.toggleAttribute('data-paused', !entry.isIntersecting);
		});
		wordVisibility.observe(stage);

		const removeField = () => {
			field?.dispose();
			field = undefined;
			this.removeAttribute('data-motion');
			this.removeAttribute('data-hero-out');
			this.removeAttribute('data-grid-pending');
			delete this.dataset.formation;
			motionToggle.hidden = true;
			libraryLink.removeAttribute('tabindex');
			libraryLink.style.removeProperty('pointer-events');
		};

		const begin = async () => {
			if (attempted || signal.aborted || reduced.matches || document.hidden || dialog.open || location.hash || scrollY > 60) return;
			const rect = stage.getBoundingClientRect();
			if (rect.bottom <= 0 || rect.top >= innerHeight) return;
			attempted = true;
			try {
				const { default: fieldModule } = await import('./kshyv-aum-field');
				if (signal.aborted || reduced.matches || scrollY > 60 || dialog.open) return;
				field = await fieldModule.createField({ page: this, stage, story, library, canvas, signal, reduced, openSong,
					gridCovers: () => covers,
					setGridReady: ready => {
						this.toggleAttribute('data-grid-pending', !ready);
						libraryLink.tabIndex = ready ? -1 : 0;
						libraryLink.style.pointerEvents = ready ? 'none' : '';
					},
					introEnds: this.hasAttribute('data-introducing') ? this.introEnds : 0,
					onFailure: removeField,
				});
				motionToggle.hidden = !field;
				syncPause();
			} catch {
				removeField();
			}
		};

		const updateMotion = () => {
			this.toggleAttribute('data-animated', !reduced.matches);
			if (reduced.matches) {
				finishIntro();
				if (field) removeField();
				clearTimeout(loadingTimer);
				return;
			}
			clearTimeout(loadingTimer);
			// Let the server-rendered headline paint before requesting Three.js.
			loadingTimer = window.setTimeout(() => void begin(), 420);
		};
		reduced.addEventListener('change', updateMotion, { signal });
		document.addEventListener('visibilitychange', () => {
			if (!document.hidden && !attempted && !reduced.matches) void begin();
		}, { signal });
		updateMotion();

		this.cleanup = () => {
			controller.abort();
			clearTimeout(loadingTimer);
			wordVisibility.disconnect();
			finishIntro();
			removeField();
		};
	}

	disconnectedCallback() {
		this.cleanup?.();
		this.cleanup = undefined;
	}

	private introEnds = 0;

	private introduce(signal: AbortSignal) {
		const noop = () => {};
		// c4 ships no loader. The counter ran to 108 on a hardcoded 1180 ms timer: the number was
		// invented and nothing was waiting on it. The opening is now the plate forming and the
		// covers drifting in, which is what the page is actually about. Put `data-loader` back on
		// the element to restore the old intro.
		if (!this.hasAttribute('data-loader')) return noop;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches || location.hash || scrollY > 60 || document.hidden) return noop;
		try {
			if (sessionStorage.getItem('kshyv-aum-intro')) return noop;
			sessionStorage.setItem('kshyv-aum-intro', '1');
		} catch { return noop; }

		const intro = this.querySelector<HTMLElement>('[data-intro]')!;
		const mark = this.querySelector<HTMLElement>('[data-mark]')!;
		const movingMark = this.querySelector<HTMLElement>('[data-intro-mark]')!;
		const count = this.querySelector<HTMLElement>('[data-count]')!;
		const start = performance.now();
		this.introEnds = start + 1180;
		this.dataset.firstIntro = '';
		this.dataset.introducing = '';
		intro.hidden = false;
		let raf = 0;
		let flight = false;
		let shown = -1;
		const finish = () => {
			cancelAnimationFrame(raf);
			intro.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
			intro.hidden = true;
			this.removeAttribute('data-introducing');
		};
		const frame = (now: number) => {
			const elapsed = now - start;
			const next = Math.min(108, Math.floor(elapsed / 760 * 108));
			if (next !== shown) {
				shown = next;
				count.textContent = String(next);
			}
			if (!flight && elapsed >= 790) {
				flight = true;
				const from = movingMark.getBoundingClientRect();
				const to = mark.getBoundingClientRect();
				const x = to.left + (to.width - from.width) / 2 - from.left;
				const y = to.top + (to.height - from.height) / 2 - from.top;
				movingMark.animate([
					{ transform: 'translate(0, 0) scale(1) rotate(-35deg)' },
					{ transform: `translate(${x}px, ${y}px) scale(.5) rotate(-35deg)` },
				], { duration: 380, easing: 'cubic-bezier(.76,0,.24,1)', fill: 'forwards' });
				intro.querySelector('.music-intro-screen')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: 'forwards' });
				count.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
			}
			if (now >= this.introEnds) finish();
			else raf = requestAnimationFrame(frame);
		};
		window.addEventListener('scroll', finish, { once: true, passive: true, signal });
		raf = requestAnimationFrame(frame);
		return finish;
	}
}

if (!customElements.get('kshyv-aum-page')) customElements.define('kshyv-aum-page', MusicPage);
