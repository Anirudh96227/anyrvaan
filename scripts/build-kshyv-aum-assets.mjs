import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detailCover, featuredPosters, songs } from '../src/data/kshyv-aum.ts';

const primaryRoot = process.env.KSHYV_COVER_ROOT ?? 'D:/AUM KSHYV/AI Music Channel';
const defaultRoot = 'D:/AUM KSHYV/Music - Ready - 296 Songs';
const roots = [...new Set([primaryRoot, defaultRoot])];
const ffmpeg = process.env.KSHYV_FFMPEG ?? 'D:/Memory/Arcfield-UI-Exploration/reference-analysis/tools/ffmpeg.exe';
const output = fileURLToPath(new URL('../public/kshyv-aum/', import.meta.url));
const manifest = new URL('../src/data/kshyv-aum-atlas.json', import.meta.url);
const tile = 256;
const gutter = 4;
const coverSuffix = / - Cover\.(jpe?g|png|webp)$/i;
const ardhnarishwarDrawing = fileURLToPath(new URL(
	'../src/content/studies/_companions/04-ardhnarishwar-companion.jpeg', import.meta.url,
));

// Each thumbnail is composed around the devotional subject and away from promotional type.
const framing = {
	'vishnu-sahasranama': [1, 0.99, 0.5],
	'aatmapanchakam': [0.47, 0.02, 0.18],
	'achyuta-ashtakam': [0.81, 0, 0.74],
	'ganesha-atharvashirsha': [1, 0.08, 0.5],
	'shiv-tandav-stotram-remove-fear': [1, 0.96, 0.5],
	'govinda-ashtakam': [0.68, 0.5, 1],
	'shiv-tandav-stotram': [1, 0.04, 0.5],
	'ganga-aarti-stotram': [0.68, 0.89, 0],
	'shiv-shankar-chalisa': [0.88, 0.06, 0.42],
};

function run(args) {
	const result = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
		'-filter_threads', '1', '-filter_complex_threads', '1', ...args], { encoding: 'utf8' });
	if (result.status !== 0) throw new Error(result.error?.message || result.stderr || 'ffmpeg exited ' + result.status);
}

function dimensions(path) {
	const { stderr } = spawnSync(ffmpeg, ['-hide_banner', '-i', path], { encoding: 'utf8' });
	const match = stderr?.match(/Video:.*?\b(\d{2,5})x(\d{2,5})\b/);
	return match ? match.slice(1).map(Number) : [];
}

async function downloadThumbnail(id, path) {
	if (!/^[\w-]{11}$/.test(id ?? '')) throw new Error('Invalid YouTube video ID');
	const errors = [];
	for (const [name, minimum] of [['maxresdefault', 480], ['hqdefault', 240]]) {
		try {
			const response = await fetch(`https://i.ytimg.com/vi/${id}/${name}.jpg`, {
				signal: AbortSignal.timeout(12_000),
			});
			if (!response.ok) throw new Error('YouTube returned ' + response.status);
			await writeFile(path, Buffer.from(await response.arrayBuffer()));
			const [width, height] = dimensions(path);
			if (!(width >= minimum && height >= minimum)) throw new Error('Thumbnail is undersized');
			return { name, width, height };
		} catch (error) {
			errors.push(name + ': ' + error.message);
		}
	}
	throw new Error(errors.join(', '));
}

function encode(input, filter, quality, target) {
	run([...input, '-vf', filter, '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(quality), target]);
}

function compose(paths, layout, filter, target, quality = 85) {
	const inputs = paths.flatMap(path => ['-i', path]);
	const stack = paths.length === 1 ? 'null' : 'xstack=inputs=' + paths.length + ':layout=' + layout.join('|') + ':fill=0x0a0a0a';
	run([...inputs, '-filter_complex', stack + ',' + filter, '-frames:v', '1', '-c:v', 'libwebp', '-quality', String(quality), target]);
}

const normalize = value => value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
const filesByRoot = await Promise.all(roots.map(async root => {
	const entries = await readdir(root, { recursive: true, withFileTypes: true }).catch(error => {
		console.warn('Could not read cover library: ' + error.message);
		return [];
	});
	return entries.filter(entry => entry.isFile() && coverSuffix.test(entry.name)).map(entry => ({
		name: entry.name.replace(coverSuffix, ''), path: join(entry.parentPath, entry.name),
	}));
}));
const matched = roots.map(() => 0);
const used = new Set();

function libraryCover(song) {
	const title = normalize(song.coverTitle ?? song.label ?? song.title);
	for (const [i, covers] of filesByRoot.entries()) {
		const matches = covers.filter(file => normalize(file.name) === title
			|| (song.channel === 'kshyv' && !song.coverTitle && normalize(file.name.split(' - ')[0]) === title));
		matches.sort((a, b) => Number(normalize(b.name) === title) - Number(normalize(a.name) === title)
			|| Number(/\bUploaded\b/i.test(b.path)) - Number(/\bUploaded\b/i.test(a.path))
			|| a.path.localeCompare(b.path));
		for (const { path } of matches) {
			if (used.has(path)) continue;
			const [width, height] = dimensions(path);
			if (width < 256 || width !== height) continue;
			matched[i]++;
			used.add(path);
			console.log(`${song.id}: ${roots[i]} / ${basename(path)}`);
			return path;
		}
	}
}

const work = await mkdtemp(join(tmpdir(), 'kshyv-aum-'));
try {
	if (!songs.length || songs.length > 64 || new Set(songs.map(song => song.id)).size !== songs.length) {
		throw new Error('The atlas requires 1–64 songs with unique IDs.');
	}
	const tiles = [];
	const tileById = new Map();
	const files = [];
	const placeholders = [];
	for (const song of songs) {
		if (song.cover !== '/kshyv-aum/' + song.id + '.webp' || !/^[a-z0-9-]+$/.test(song.id)) {
			throw new Error('Use /kshyv-aum/<id>.webp for ' + song.id);
		}
		const drawing = song.id === 'ardhnarishwar';
		let source = drawing ? ardhnarishwarDrawing : libraryCover(song);
		if (drawing) console.log('ardhnarishwar: graphite companion drawing');
		let filter = '';
		let detailSize = 1024;
		if (!source) {
			try {
				const id = song.thumbnailVideoId ?? new URL(song.youtubeUrl).searchParams.get('v');
				const thumbnail = join(work, song.id + '.jpg');
				const { name, width, height } = await downloadThumbnail(id, thumbnail);
				const [zoom, x, y] = framing[song.id] ?? [1, 0.5, 0.5];
				const side = 2 * Math.floor(Math.min(width, height) * zoom / 2);
				detailSize = Math.min(detailSize, side);
				filter = 'crop=' + [side, side, Math.round((width - side) * x), Math.round((height - side) * y)].join(':') + ',';
				source = thumbnail;
				console.log(`${song.id}: YouTube thumbnail (${id}, ${name})`);
			} catch (error) {
				placeholders.push(song.id);
				console.warn('TODO ' + song.id + ': supply square artwork (' + error.message + ').');
			}
		}
		const input = source ? ['-i', source] :
			['-f', 'lavfi', '-i', 'gradients=s=1024x1024:c0=0x11101a:c1=0x513426:x0=0:y0=1024:x1=1024:y1=0'];
		const large = basename(detailCover(song.cover));
		const small = basename(song.cover);
		const tilePath = join(work, song.id + '-tile.png');
		const size = tile - gutter * 2;
		const edge = 'left=4:right=4:top=4:bottom=4:mode=smear';
		run([...input, '-vf', filter + 'scale=' + size + ':' + size + ':flags=lanczos,pad=256:256:4:4,fillborders=' + edge,
			'-frames:v', '1', tilePath]);
		encode(input, filter + 'scale=256:256:flags=lanczos', 84, join(work, small));
		const detailPath = join(work, large);
		for (const quality of [91, 86, 81, 76, 70, 64, 58]) {
			encode(input, filter + 'scale=' + detailSize + ':' + detailSize + ':flags=lanczos', quality, detailPath);
			if ((await stat(detailPath)).size <= 150_000) break;
		}
		if ((await stat(detailPath)).size > 150_000) throw new Error(large + ' exceeds 150 KB.');
		tiles.push(tilePath);
		tileById.set(song.id, tilePath);
		files.push(small, large);
	}

	const cols = Math.ceil(Math.sqrt(tiles.length));
	const rows = Math.ceil(tiles.length / cols);
	const atlas = join(work, 'atlas.webp');
	const layout = tiles.map((_, i) => [i % cols * tile, Math.floor(i / cols) * tile].join('_'));
	let atlasSize;
	for (const quality of [85, 80, 76]) {
		compose(tiles, layout, 'pad=' + cols * tile + ':' + rows * tile + ':0:0:color=0x0a0a0a', atlas, quality);
		atlasSize = (await stat(atlas)).size;
		console.log(`Atlas quality ${quality} produces ${atlasSize} bytes.`);
		if (atlasSize <= 900_000) break;
	}
	if (atlasSize > 900_000) throw new Error('Cover atlas exceeds 900 KB.');

	const ogTiles = [...new Set([...featuredPosters, ...songs.map(song => song.id)])]
		.map(id => tileById.get(id)).filter(Boolean).slice(0, 3);
	compose(ogTiles, ogTiles.map((_, i) => i * tile + '_0'),
		'scale=' + ogTiles.length * 396 + ':396:flags=lanczos,pad=1200:630:(ow-iw)/2:(oh-ih)/2:color=0x0a0a0a',
		join(work, 'og.webp'));

	await mkdir(output, { recursive: true });
	for (const file of [...files, 'atlas.webp', 'og.webp']) await copyFile(join(work, file), join(output, file));
	await writeFile(manifest, JSON.stringify({ tile, gutter, cols, rows, ids: songs.map(song => song.id),
		channels: songs.map(song => song.channel), featuredPosters, placeholders }, null, '\t') + '\n');
	roots.forEach((root, i) => console.log(`${root} matched ${matched[i]} releases.`));
	console.log('Atlas: ' + cols * tile + '×' + rows * tile + ', ' + atlasSize + ' bytes.');
} finally {
	await rm(work, { recursive: true, force: true });
}
