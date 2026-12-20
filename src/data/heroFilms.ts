import type { CollectionEntry } from 'astro:content';

export const secondsPerFrame = 8 / 1.72;

const opening = ['keyplay', 'fish-cursor', 'curlight', 'eterna', 'the-cook', 'ideas-into-living-systems', 'unchosen', 'twin-run'];
// Not in the hero: Safar, the Finn & Fuzz cartoons and TOSS! (user, 20 Dec 2026).
const hidden = ['safar', 'finn-and-fuzz', 'toss'];
const priority = (project: CollectionEntry<'work'>) => {
	const slot = opening.indexOf(project.id);
	return slot >= 0 ? slot : opening.length + (project.data.order ?? 1000);
};
export const heroFilms = (projects: CollectionEntry<'work'>[]) => projects
	.filter(project => project.data.coverVideo && !hidden.includes(project.id))
	.sort((a, b) => priority(a) - priority(b) || a.id.localeCompare(b.id));
