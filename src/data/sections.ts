import { getCollection } from 'astro:content';

// Which sections have something real to show. A section with nothing live
// stays out of the nav, the footer and the homepage: no "coming soon" slots.
export async function getLive() {
	// On the dev server drafts count too, so a draft can be previewed in place.
	const journal = (await getCollection('journal', ({ data }) => import.meta.env.DEV || !data.draft)).sort(
		(a, b) => b.data.date.valueOf() - a.data.date.valueOf()
	);
	const lab = await getCollection('lab', ({ data }) => data.status === 'live');
	const tools = await getCollection('tools', ({ data }) => data.status === 'live');
	return { journal, lab, tools };
}

export interface NavLink {
	href: string;
	label: string;
}

export async function getNavLinks(): Promise<NavLink[]> {
	const live = await getLive();
	return [
		{ href: '/work/', label: 'Work' },
		// The Lab always has its archive, so it always has somewhere to land.
		{ href: '/experiments/', label: 'Lab' },
		...(live.tools.length ? [{ href: '/microtools/', label: 'Tools' }] : []),
		...(live.journal.length ? [{ href: '/journal/', label: 'Journal' }] : []),
		{ href: '/about/', label: 'Studio' },
		{ href: '/about/#contact', label: 'Contact' },
	];
}
