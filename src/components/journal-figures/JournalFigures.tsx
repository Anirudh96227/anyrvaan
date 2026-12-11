import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import poseMetrics from '../steal-the-moon/poses.json';
import './journal-figures.css';
import { rainFigures } from './RainBench';

const assets = '/lab/steal-the-moon';
const poses = ['watch', 'look-up', 'rise-reach', 'stop', 'deadpan', 'smile-camera', 'pat', 'half-turn'] as const;

const poseSrc = (pose: (typeof poses)[number]) => `${assets}/poses/${pose}.webp`;

interface Playback {
	visible: boolean;
	reduced: boolean;
}

function Figure({ slot, FigureBody }: { slot: HTMLElement; FigureBody: ComponentType<Playback> }) {
	const [visible, setVisible] = useState(false);
	const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

	useEffect(() => {
		const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
		const update = () => setReduced(preference.matches);
		preference.addEventListener('change', update);
		return () => preference.removeEventListener('change', update);
	}, []);

	useEffect(() => {
		const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
		observer.observe(slot);
		return () => observer.disconnect();
	}, [slot]);

	return <FigureBody visible={visible} reduced={reduced} />;
}

function Card({ label, caption, children }: { label: string; caption: string; children: ReactNode }) {
	return (
		<div className="jf-card" role="figure" aria-label={label}>
			{children}
			<div className="jf-caption">{caption}</div>
		</div>
	);
}

function Middleman({ visible, reduced }: Playback) {
	const [trips, setTrips] = useState(0);
	const [copied, setCopied] = useState(false);
	const [skipped, setSkipped] = useState(false);
	const [connected, setConnected] = useState(reduced);
	const [step, setStep] = useState(reduced ? poses.length * 2 : 0);
	const canConnect = skipped || trips === 3;
	const filled = connected ? Math.floor(step / 2) : trips;
	const complete = connected && filled === poses.length;
	const current = Math.min(filled, poses.length - 1);
	const pose = poses[current];
	const delivered = connected && (step % 2 === 1 || complete);
	const folders = ['poses', 'garden/poses', 'moon-heist/shot-tests/garden/poses'];
	const path = connected ? `garden/poses/${pose}.webp` : `${folders[Math.min(trips, 2)]}/${pose}.webp`;
	const action = useRef<HTMLButtonElement>(null);
	const restoreFocus = useRef(false);

	useEffect(() => {
		if (!visible || !connected || complete || reduced) return;
		const timer = window.setTimeout(() => setStep(step + 1), 270);
		return () => window.clearTimeout(timer);
	}, [visible, connected, complete, reduced, step]);

	useEffect(() => {
		if (reduced && connected) setStep(poses.length * 2);
	}, [reduced, connected]);

	useEffect(() => {
		if (action.current && restoreFocus.current) {
			if (document.activeElement === document.body || document.activeElement?.matches('.jf-card button:disabled')) {
				action.current.focus({ preventScroll: true });
			}
			restoreFocus.current = false;
		}
	}, [copied, canConnect, connected, complete]);

	function reset() {
		restoreFocus.current = true;
		setConnected(false);
		setStep(0);
		setTrips(0);
		setCopied(false);
		setSkipped(false);
	}

	function connect() {
		restoreFocus.current = true;
		setStep(reduced ? poses.length * 2 : 0);
		setCopied(false);
		setConnected(true);
	}

	return (
		<Card label="Passing an image from Codex to Claude" caption="Try carrying the path by hand, then let Claude send the brief directly.">
			<div className="jf-pair">
				<div className="jf-pane">
					<div className="jf-label jf-codex">Codex</div>
					<div className="jf-file">
						<img src={poseSrc(pose)} alt="" />
						<span>{path}{delivered && <span className="jf-check" aria-label="File saved"> ✓</span>}</span>
					</div>
					{connected ? (
						<span className="jf-note">{delivered ? 'At the destination' : 'Making the picture'}</span>
					) : (
						<button ref={!copied && !canConnect ? action : undefined} type="button" disabled={copied || canConnect} onClick={() => {
							restoreFocus.current = true;
							setCopied(true);
						}}>
							{copied ? 'Path copied' : 'Copy path'}
						</button>
					)}
				</div>
				<div className="jf-pane">
					<div className="jf-label jf-claude">Claude</div>
					<div className="jf-inbox jf-note">
						{connected ? (complete ? 'Files on the timeline' : 'Brief sent to Codex') : (
							copied ? 'Path ready to paste' : 'Waiting for the path'
						)}
					</div>
					{!connected && (
						<button ref={copied && !canConnect ? action : undefined} type="button" disabled={!copied || canConnect} onClick={() => {
							restoreFocus.current = true;
							setCopied(false);
							setTrips(trips + 1);
						}}>
							Paste
						</button>
					)}
				</div>
			</div>
			<div className="jf-timeline" aria-label={`Remotion timeline, ${filled} of ${poses.length} frames`}>
				<div className="jf-label">Remotion</div>
				<div className="jf-frames" aria-hidden="true">
					{poses.map((frame, i) => (
						<span key={frame}>{i < filled && <img src={poseSrc(frame)} alt="" />}</span>
					))}
				</div>
			</div>
			<div className="jf-actions jf-handoff-actions">
				<div className="jf-handoff-status" role="status">
					<span className="jf-note">Trips by hand: {trips}</span>
					{complete && <span className="jf-review">Review</span>}
				</div>
				{connected ? (
					complete && <button ref={action} type="button" onClick={reset}>Reset</button>
				) : canConnect ? (
					<button ref={action} type="button" onClick={connect}>Let them talk to each other</button>
				) : (
					<button type="button" className="jf-quiet" onClick={() => {
						restoreFocus.current = true;
						setCopied(false);
						setSkipped(true);
					}}>Skip</button>
				)}
			</div>
			<div className="jf-sigh jf-note">
				{connected ? (complete ? 'Your seat is at the end of the timeline.' : 'Claude → Codex → Remotion') : (
					['Copy the path, then paste it.', 'Back for the next path.', 'That path is getting longer.', 'There must be an easier way.'][trips]
				)}
			</div>
		</Card>
	);
}

const credits = [
	{ name: 'Claude', role: 'Direction, story, critique and orchestration', color: 'jf-claude' },
	{ name: 'Codex', role: 'Images, assets and assigned code', color: 'jf-codex' },
	{ name: 'Remotion', role: 'Animation written as code', color: '' },
	{ name: 'Me', role: 'Supervision and the final call', color: 'jf-person' },
];

function Cast({ visible, reduced }: Playback) {
	const [started, setStarted] = useState(false);
	useEffect(() => {
		if (visible) setStarted(true);
	}, [visible]);

	return (
		<Card label="The credits" caption="The roles we settled into.">
			<div className="jf-credits" data-started={started || reduced}>
				{credits.map(({ name, role, color }) => (
					<div className="jf-credit" key={name}>
						<span className={`jf-credit-name ${color}`}>{name}</span>
						<span className="jf-note">{role}</span>
					</div>
				))}
			</div>
		</Card>
	);
}

const switches = ['Makes images', 'Writes code', 'Decides how', 'Works on the film'];
const jobs = [
	{
		date: '17 Nov', active: [true, false, false, true],
		quote: 'option 1, how to set up, what to tell codex',
		note: 'A Codex image becomes a Remotion clip.',
	},
	{
		date: '18 Nov', active: [true, true, true, true],
		quote: 'can you save your usage by utilizing codex… is it possible',
		note: 'Code jobs go over too, to stretch Claude’s usage.',
	},
	{
		date: '21 Nov', active: [true, false, false, true],
		quote: 'give the task of images to codex, you take over the coding of this',
		note: 'Images go to Codex. The coding comes back to Claude.',
	},
	{
		date: '~25 Nov', active: [true, true, false, true],
		note: 'Exact edits only. Codex was deciding things that needed a review first.',
	},
	{
		date: '27 Nov', active: [false, true, true, false],
		quote: 'you tell codex a handover of the complete website and you focus only on video now',
		note: 'Codex takes the whole website. Claude stays on video.',
	},
	{
		date: 'Early Dec', active: [true, true, true, true],
		quote: 'start building, use codex to do half the work', quoteDate: '5 Dec',
		note: 'Codex chooses how to build the scenes. Claude checks.',
	},
	{
		date: '6 Dec 05:13', active: [false, false, false, false],
		note: 'usage limit reached',
	},
];

function Jobs({ visible, reduced }: Playback) {
	const end = jobs.length - 1;
	const [index, setIndex] = useState(reduced ? end : 0);
	const [scrubbed, setScrubbed] = useState(false);
	const job = jobs[index];

	useEffect(() => {
		if (scrubbed) return;
		if (reduced) {
			setIndex(end);
			return;
		}
		if (!visible || index === end) return;
		const timer = window.setTimeout(() => setIndex(index + 1), 2100);
		return () => window.clearTimeout(timer);
	}, [visible, reduced, scrubbed, index, end]);

	return (
		<Card label="Codex’s jobs over time" caption="Scrub the dates to see how the job changed.">
			<div className="jf-jobs">
				<label className="jf-label" htmlFor="jf-job-date">{job.date}</label>
				<input id="jf-job-date" type="range" min="0" max={end} value={index}
					aria-label="Job date" aria-valuetext={job.date}
					onFocus={() => setScrubbed(true)} onChange={(event) => {
						setScrubbed(true);
						setIndex(event.currentTarget.valueAsNumber);
					}} />
				<div className="jf-switches" data-limited={index === end}>
					{switches.map((label, i) => (
						<div key={label} className="jf-switch-row" data-on={job.active[i]}>
							<span>{label}</span>
							<span className="jf-toggle" aria-hidden="true" />
							<span className="jf-toggle-state">{job.active[i] ? 'On' : 'Off'}</span>
						</div>
					))}
				</div>
				<div className="jf-job-detail">
					<span>{job.note}</span>
					{job.quote && <span className="jf-note">“{job.quote}”{job.quoteDate && ` · ${job.quoteDate}`}</span>}
				</div>
			</div>
		</Card>
	);
}

const codexLog = [
	'scene job · report ✓',
	'scene job · report ✓',
	'05:13 usage limit reached',
	...Array<string>(4).fill('scene job · no report'),
];
const claudeLog = ['picking up from disk', 'typecheck ✓', 'finishing the four scene jobs', 'V5 build complete'];
const logLength = codexLog.length + claudeLog.length;

function Terminal({ name, color, lines, count, active }: {
	name: string; color: string; lines: string[]; count: number; active: boolean;
}) {
	return (
		<div className="jf-pane jf-terminal">
			<div className={`jf-label ${color}`}>{name}</div>
			<div className="jf-log">
				{lines.map((line, i) => (
					<div key={i} data-pending={i >= count} aria-hidden={i >= count}>
						{line}{active && i + 1 === count && <span className="jf-cursor" aria-hidden="true" />}
					</div>
				))}
			</div>
		</div>
	);
}

function Relay({ visible, reduced }: Playback) {
	const [line, setLine] = useState(reduced ? logLength : 0);
	const finished = line === logLength;
	const claudeActive = line > codexLog.length;

	useEffect(() => {
		if (reduced) {
			setLine(logLength);
			return;
		}
		if (!visible || finished) return;
		const timer = window.setTimeout(() => setLine(line + 1), line === 3 ? 900 : 460);
		return () => window.clearTimeout(timer);
	}, [visible, reduced, finished, line]);

	return (
		<Card label="The V5 build changes hands" caption="The code on disk gave Claude a place to pick up.">
			<div className="jf-pair">
				<Terminal name="codex" color="jf-codex" lines={codexLog} count={line} active={visible && !claudeActive} />
				<Terminal name="claude" color="jf-claude" lines={claudeLog} count={line - codexLog.length} active={visible && claudeActive && !finished} />
			</div>
			{!reduced && <div className="jf-actions"><button type="button" onClick={() => setLine(0)}>Replay</button></div>}
		</Card>
	);
}

const plateShifts = [
	'none', 'hue-rotate(6deg) brightness(1.08)', 'hue-rotate(-6deg) brightness(.94)', 'brightness(1.04)',
];

function Plate({ visible, reduced }: Playback) {
	const [painted, setPainted] = useState(false);
	const [index, setIndex] = useState(0);
	const pose = poses[index];
	const shift = index % plateShifts.length;
	const nextPose = () => setIndex((current) => (current + 1) % poses.length);

	useEffect(() => {
		if (!visible || reduced) return;
		const timer = window.setTimeout(() => setIndex((current) => (current + 1) % poses.length), 1250);
		return () => window.clearTimeout(timer);
	}, [visible, reduced, index]);

	return (
		<Card label="Two ways to animate the garden" caption="By V5 there were 387 cut-outs.">
			<div className="jf-garden" role="img" aria-label={painted ? 'A man in a moonlit garden, with simulated flicker' : 'A man in a moonlit garden'}>
				<img className="jf-garden-bg" src={`${assets}/garden.webp`} alt="" style={painted ? {
					filter: plateShifts[shift],
					transform: shift === 0 ? undefined : `scale(1.035) translateX(${shift % 2 ? 1 : -1}%)`,
				} : undefined} />
				{poses.map((name) => {
					const { h, w, hipX, soleY } = poseMetrics[name];
					return <img className="jf-garden-pose" src={poseSrc(name)} alt="" key={name} hidden={name !== pose}
						style={{ height: `${h / 12}%`, bottom: `${7 - (h - soleY) / 12}%`, transform: `translateX(${-100 * hipX / w}%)` }} />;
				})}
				{painted && <span className="jf-simulated">Simulated</span>}
			</div>
			<div className="jf-actions jf-plate-actions">
				<div className="jf-modes" role="group" aria-label="Garden layering">
					<button type="button" aria-pressed={painted} onClick={() => setPainted(true)}>Painted in every time</button>
					<button type="button" aria-pressed={!painted} onClick={() => setPainted(false)}>One plate, cut-outs on top</button>
				</div>
				<button type="button" onClick={nextPose}>Next pose</button>
			</div>
		</Card>
	);
}

const figures = new Map<string, ComponentType<Playback>>([
	['middleman', Middleman], ['cast', Cast], ['jobs', Jobs], ['relay', Relay], ['plate', Plate],
	...rainFigures,
]);

export default function JournalFigures() {
	const anchor = useRef<HTMLSpanElement>(null);
	const [slots, setSlots] = useState<HTMLElement[]>([]);

	useEffect(() => {
		const article = anchor.current?.closest('[data-journal-figures]');
		if (article) setSlots(Array.from(article.querySelectorAll<HTMLElement>('[data-fig]')));
	}, []);

	return (
		<>
			<span ref={anchor} hidden />
			{slots.map((slot, index) => {
				const FigureBody = figures.get(slot.dataset.fig ?? '');
				return FigureBody && createPortal(<Figure slot={slot} FigureBody={FigureBody} />, slot, String(index));
			})}
		</>
	);
}
