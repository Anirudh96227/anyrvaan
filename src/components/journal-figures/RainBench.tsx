import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
	actions, clipById, clips, formatCost, formatTime, privateReason, source, stepPairs, storyLabel,
	totalWithOverheads, type Clip,
} from './rain-bench';
import './rain-bench.css';

type Playback = { visible: boolean; reduced: boolean };

function Card({ className, label, caption, visible, reduced, children }: Playback & {
	className: string; label: string; caption: string; children: ReactNode;
}) {
	return (
		<div className={`jf-card ${className}`} role="figure" aria-label={label}
			data-visible={visible} data-reduced={reduced}>
			{children}
			<div className="jf-caption">{caption}</div>
		</div>
	);
}

function Poster({ src, alt, className, active }: {
	src?: string; alt: string; className?: string; active?: boolean;
}) {
	return <img src={src} alt={alt} className={className} aria-hidden={active === false}
		data-active={active} loading="lazy" decoding="async" width={1280} height={720} />;
}

function Notes({ notes }: { notes: string[] }) {
	return (
		<ul className="jf-note rb-notes" role="list">
			{notes.map((note) => <li key={note}>{note}</li>)}
		</ul>
	);
}

function Source({ visible, reduced }: Playback) {
	const [lit, setLit] = useState(1);

	useEffect(() => {
		if (!visible || reduced) return;
		const timer = window.setTimeout(() => {
			setLit(lit === actions.length ? 0 : lit + 1);
		}, lit === actions.length ? 2000 : 1200);
		return () => window.clearTimeout(timer);
	}, [visible, reduced, lit]);

	return (
		<Card className="rb-source" label="Source image and prompt actions"
			caption="The same picture and prompt for every model." visible={visible} reduced={reduced}>
			<div className="rb-source-frame">
				<div className="rb-media">
					<Poster src={source.image} alt={source.alt} className={visible && !reduced ? 'rb-source-zoom' : undefined} />
				</div>
				<ol className="rb-action-chips" role="list">
					{actions.map((action, index) => (
						<li key={action} data-lit={reduced || (visible && index < lit)}>
							<span aria-hidden="true">{index + 1}</span>{action}
						</li>
					))}
				</ol>
			</div>
			<div className="jf-note rb-source-note">
				{['1 image', '1 prompt', `seed ${source.seed}`, `${source.seconds} s per clip`].join('\u00a0'.repeat(3))}
			</div>
		</Card>
	);
}

const clipsCost = clips.reduce((sum, clip) => sum + clip.cost, 0);
const receiptLines = clips.length + 3;

function Receipt({ visible, reduced }: Playback) {
	const [printed, setPrinted] = useState(0);
	const [height, setHeight] = useState<number>();
	const content = useRef<HTMLDivElement>(null);
	const shown = reduced ? receiptLines : printed;

	useEffect(() => {
		if (reduced) {
			setPrinted(receiptLines);
			return;
		}
		if (!visible || printed === receiptLines) return;
		const timer = window.setTimeout(() => setPrinted(printed + 1), 380);
		return () => window.clearTimeout(timer);
	}, [visible, reduced, printed]);

	useLayoutEffect(() => {
		const paper = content.current;
		if (!paper || reduced) return;
		const header = paper.querySelector('header')!;
		const rows = Array.from(paper.querySelectorAll('tr'));
		const footer = paper.querySelector('footer')!;
		function measure() {
			const printedLines = [...rows, footer].slice(0, shown);
			setHeight(printedLines.reduce((sum, line) => sum + line.offsetHeight, header.offsetHeight));
		}
		measure();
		const observer = new ResizeObserver(measure);
		[header, ...rows, footer].forEach((line) => observer.observe(line));
		return () => observer.disconnect();
	}, [reduced, shown]);

	return (
		<Card className="rb-receipt" label="GPU bill receipt" visible={visible} reduced={reduced}
			caption="Billed by the second. The two private clips ran too, they just can’t be shown.">
			<div className="rb-printer">
				<div className="rb-printer-slot" aria-hidden="true" />
				<div className="rb-paper-shadow">
					<div className="rb-paper" style={{ height: reduced ? undefined : height }}>
						<div ref={content}>
							<header className="rb-paper-header">
								<strong>MODAL</strong>
								<div>RENTED GPU</div>
								<div>10 DEC 2026</div>
							</header>
							<table>
								<caption className="rb-visually-hidden">GPU bill for the six clips</caption>
								<tbody>
									{clips.map((clip, index) => (
										<tr key={clip.id} aria-hidden={index >= shown}>
											<td>
												{clip.model} {clip.steps} steps{!clip.public && <span className="rb-private-tag">PRIVATE</span>}
												<div className="rb-gpu-detail">{clip.gpu}{'\u00a0\u00a0'}{formatTime(clip.seconds)}</div>
											</td>
											<td>{formatCost(clip.cost)}</td>
										</tr>
									))}
								</tbody>
								<tfoot>
									<tr aria-hidden={shown <= clips.length}>
										<td>{clips.length} CLIPS</td>
										<td>{formatCost(clipsCost)}</td>
									</tr>
									<tr aria-hidden={shown <= clips.length + 1}>
										<td>WITH DOWNLOADS AND TESTS</td>
										<td>about {formatCost(totalWithOverheads)}</td>
									</tr>
								</tfoot>
							</table>
							<footer className="rb-paper-footer" aria-hidden={shown < receiptLines}>NO SUBSCRIPTION</footer>
						</div>
					</div>
				</div>
			</div>
			{!reduced && (
				<div className="jf-actions rb-print-actions">
					<button type="button" onClick={() => setPrinted(0)}>Print again</button>
				</div>
			)}
		</Card>
	);
}

const stepChoices = [{ key: 'few', label: 'Few steps' }, { key: 'many', label: 'Many steps' }] as const;
type StepChoice = (typeof stepChoices)[number]['key'];

function Meter({ label, value, max, format, animate }: {
	label: string; value: number; max: number; format: (n: number) => string; animate: boolean;
}) {
	const current = useRef(value);
	const [displayed, setDisplayed] = useState(value);

	useEffect(() => {
		const from = current.current;
		if (!animate || from === value) {
			current.current = value;
			setDisplayed(value);
			return;
		}
		const start = performance.now();
		let frame = requestAnimationFrame(function tick(now) {
			const progress = Math.min((now - start) / 600, 1);
			current.current = from + (value - from) * progress;
			setDisplayed(current.current);
			if (progress < 1) frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	}, [value, animate]);

	return (
		<div className="rb-meter">
			<div className="rb-meter-label">
				<span className="jf-label">{label}</span><span>{format(animate ? displayed : value)}</span>
			</div>
			<div className="rb-meter-track" aria-hidden="true">
				<div style={{ width: `${value / max * 100}%` }} />
			</div>
		</div>
	);
}

function Steps({ visible, reduced }: Playback) {
	const [pair, setPair] = useState<(typeof stepPairs)[number]>(stepPairs[0]);
	const [choice, setChoice] = useState<StepChoice>('few');
	const [touched, setTouched] = useState(false);
	const selected = reduced && !touched ? 'many' : choice;
	const takes = { few: clipById(pair.few), many: clipById(pair.many) };
	const { few, many } = takes;
	const clip = takes[selected];

	useEffect(() => {
		if (!visible || reduced || touched) return;
		const timer = window.setInterval(() => setChoice((current) => current === 'few' ? 'many' : 'few'), 3000);
		return () => window.clearInterval(timer);
	}, [visible, reduced, touched]);

	return (
		<Card className="rb-steps" label="Few and many steps compared" visible={visible} reduced={reduced}
			caption="Both frames are the last moment of each clip, when she looks back.">
			<div className="jf-modes" role="group" aria-label="Model">
				{stepPairs.map((option) => (
					<button key={option.model} type="button" aria-pressed={pair === option} onClick={() => {
						setTouched(true);
						setChoice(selected);
						setPair(option);
					}}>{option.model}</button>
				))}
			</div>
			<div className="jf-modes" role="group" aria-label="Step count">
				{stepChoices.map(({ key, label }) => (
					<button key={key} type="button" aria-pressed={selected === key} onClick={() => {
						setTouched(true);
						setChoice(key);
					}}>{label}{'\u00a0\u00a0'}{takes[key].steps}</button>
				))}
			</div>
			<div className="rb-media rb-step-media">
				{stepChoices.map(({ key }) => {
					const take = takes[key];
					return <Poster key={key} src={take.poster} active={selected === key}
						alt={`${take.model}, ${take.steps} steps, last frame`} />;
				})}
				<span className="rb-step-badge">{clip.steps} steps</span>
			</div>
			<div className="rb-meters">
				<Meter label="Cost" value={clip.cost} max={many.cost} format={formatCost} animate={visible && !reduced} />
				<Meter label="GPU time" value={clip.seconds} max={many.seconds}
					format={(seconds) => formatTime(Math.round(seconds))} animate={visible && !reduced} />
			</div>
			<div className="jf-note">
				One {many.stepsLabel} take costs about the same as {Math.floor(many.cost / few.cost)} drafts at {few.steps} steps.
			</div>
			<Notes notes={clip.notes} />
		</Card>
	);
}

function getYouTubeId(url: string) {
	if (/^[a-zA-Z0-9_-]{11}$/.test(url)) return url;
	return url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1];
}

function ClipMedia({ clip }: { clip: Clip }) {
	const [playing, setPlaying] = useState(false);
	const player = useRef<HTMLIFrameElement>(null);

	useEffect(() => {
		if (playing) player.current?.focus();
	}, [playing]);

	if (!clip.public) {
		return (
			<div className="rb-media rb-private-media">
				<div className="rb-private-copy">
					<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="#ddd" strokeWidth="1.5" aria-hidden="true">
						<rect x="4.5" y="8.5" width="11" height="9" rx="2" />
						<path d="M7 8.5V6a3 3 0 0 1 6 0v2.5M10 12v2.5" />
					</svg>
					<strong>Kept private</strong>
					<span className="jf-note">{privateReason}</span>
				</div>
			</div>
		);
	}
	const videoId = getYouTubeId(clip.youtube);
	const title = `${clip.model} ${clip.steps} steps`;
	return (
		<div className="rb-media">
			{playing && videoId ? (
				<iframe ref={player} src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0&modestbranding=1`}
					title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
					allowFullScreen />
			) : (
				<>
					<Poster src={clip.poster} alt={`${clip.model}, ${clip.steps} steps, last frame`} />
					{videoId ? (
						<button className="rb-play" type="button" aria-label={`Play ${title}`} onClick={() => setPlaying(true)}>
							<svg width="20" height="20" viewBox="0 0 20 20" fill="white" aria-hidden="true">
								<path d="M6 3l11 7-11 7z" />
							</svg>
						</button>
					) : <span className="rb-coming-soon">Video coming soon</span>}
				</>
			)}
		</div>
	);
}

function Lineup({ visible, reduced }: Playback) {
	const [reveal, setReveal] = useState<'waiting' | 'animate' | 'shown'>(reduced ? 'shown' : 'waiting');
	useEffect(() => {
		if (reduced) setReveal('shown');
		else if (visible && reveal === 'waiting') setReveal('animate');
	}, [visible, reduced, reveal]);

	return (
		<Card className="rb-lineup" label="Lineup of rain clips" visible={visible} reduced={reduced}
			caption="Wan and LTX clips will play here once they are on YouTube.">
			<div className="rb-lineup-grid" data-reveal={reveal}>
				{clips.map((clip, index) => (
					<div className="rb-clip" key={clip.id} style={{ animationDelay: `${index * 90}ms` }}>
						<ClipMedia clip={clip} />
						<div className="rb-clip-body">
							<div className="rb-clip-title">
								<strong>{clip.model} <span className="jf-note">{clip.steps} steps</span></strong>
								{clip.mark && <span className="rb-mark">{clip.mark}</span>}
							</div>
							<div className="rb-clip-chips">
								<span>{formatCost(clip.cost)}</span>
								<span>{formatTime(clip.seconds)}</span>
								<span data-story={clip.story}>{storyLabel[clip.story]}</span>
								<span>{clip.sound ? 'Sound' : 'No sound'}</span>
							</div>
							<Notes notes={clip.notes} />
						</div>
					</div>
				))}
			</div>
		</Card>
	);
}

export const rainFigures: [string, ComponentType<Playback>][] = [
	['rain-source', Source],
	['rain-receipt', Receipt],
	['rain-steps', Steps],
	['rain-lineup', Lineup],
];
