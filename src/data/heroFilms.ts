import type { CollectionEntry } from 'astro:content';

export const secondsPerFrame = 8 / 1.72;

const opening = ['fish-cursor', 'eterna', 'the-cook', 'ideas-into-living-systems', 'unchosen', 'twin-run'];
const priority = (project: CollectionEntry<'work'>) => {
	const slot = opening.indexOf(project.id);
	return slot >= 0 ? slot : opening.length + (project.data.order ?? 1000);
};
export const heroFilms = (projects: CollectionEntry<'work'>[]) => projects
	.filter(project => project.data.coverVideo && project.id !== 'safar')
	.sort((a, b) => priority(a) - priority(b) || a.id.localeCompare(b.id));
