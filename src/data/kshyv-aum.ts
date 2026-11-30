export type MusicChannel = 'kshyv' | 'aum';

export interface Song {
	id: string;
	title: string;
	label?: string;
	subtitle?: string;
	channel: MusicChannel;
	rank: number;
	youtubeUrl: string;
	thumbnailVideoId?: string;
	coverTitle?: string;
	cover: string;
}

export const channels: Record<MusicChannel, { name: string; url?: string }> = {
	kshyv: { name: 'Kshyv', url: 'https://www.youtube.com/channel/UCBGcVLIzzhoIo_zV4ghUseQ' },
	aum: { name: 'Aum', url: 'https://www.youtube.com/channel/UCxbJpc0G2Y3OTyFn0460pRg' },
};

type Release = [id: string, video: string, title: string, label?: string | null, subtitle?: string];

function ranked(channel: MusicChannel, releases: Release[]): Song[] {
	return releases.map(([id, video, title, label, subtitle], index) => ({
		id, title, label: label ?? undefined, subtitle, channel, rank: index + 1,
		youtubeUrl: 'https://www.youtube.com/watch?v=' + video,
		cover: '/kshyv-aum/' + id + '.webp',
	}));
}

// Public views from regular devotional uploads, checked 29 November 2026.
export const kshyv = ranked('kshyv', [
	["ardhnarishwar","mUcfRkpGF48","Ardhnarishwar ","Ardhnarishwar"],
	["shiv-shankar-chalisa","0ACiSJnMNdQ","Shiv Shankar Chalisa | Remove Fear & Negativity","Shiv Shankar Chalisa"],
	["vishnu-sahasranama","eWKFfznc3js","Vishnu Sahasranama | Many Names, One Devotion | Sacred Vishnu Prayer","Vishnu Sahasranama"],
	["hare-krishna-melodic-house","9UxgiYfLSgo","Hare Krishna Melodic House | Kaleidoscope Visualizer","Hare Krishna Melodic House"],
	["aatmapanchakam","fsMTP8u_yiI","Aatmapanchakam | Ancient Mahadev Secret for Ego Death","Aatmapanchakam"],
	["rudra-hai-dharti-par","wZegGPkKn5o","Rudra Hai Dharti Par"],
	["achyuta-ashtakam","ATBkke02a2Y","Achyuta Ashtakam | When the World Fades, Krishna Remains | Divine Krishna Stotra","Achyuta Ashtakam"],
	["shiv-tandav-stotram","7rKJ-x8_k1s","Shiv Tandav Stotram 🔱 Feel the Power of Mahadev | A Fierce Reminder of Resolve","Shiv Tandav Stotram","A Fierce Reminder of Resolve"],
	["ganesha-atharvashirsha","5aQKvDDh2JA","Ganesha Atharvashirsha | Remove Doubt Before a New Beginning","Ganesha Atharvashirsha"],
	["shiv-tandav-stotram-remove-fear","3MwGrPrXY5Y","Shiv Tandav Stotram  |  Remove Fear & Obstacles","Shiv Tandav Stotram · Remove Fear & Obstacles"],
	["ganga-aarti-stotram","iea5XMBVOxQ","Ganga Aarti Stotram | Wash Away the Weight of Yesterday","Ganga Aarti Stotram","Wash Away the Weight of Yesterday"],
	["govinda-ashtakam","qYYnz1WLw4E","Govinda Ashtakam | When Your Heart Needs Happiness Again","Govinda Ashtakam"],
]);

// Highest-viewed track from each public album or single, checked 29 November 2026.
export const aum = ranked('aum', [
	["shri-shiv-chalisa-fusion","3_ouv_XY8A4","Shri Shiv Chalisa - Fusion","Shri Shiv Chalisa · Fusion"],
	["achyutastakam-powerful","p0SPeDJupC0","Achyutastakam - Powerful","Achyutastakam · Powerful"],
	["jai-jai-sri-ram-powerful","YgX6kFw8pfg","Jai Jai Sri Ram - Powerful","Jai Jai Sri Ram · Powerful"],
	["vasudeva-stotram-powerful","lQwj5Jw2l-I","Vasudeva Stotram - Powerful","Vasudeva Stotram · Powerful"],
	["hanuman-ashtottara-shatanamavali-powerful","Z2cA38Uqbdo","Hanuman Ashtottara Shatanamavali - Powerful","Hanuman Ashtottara Shatanamavali · Powerful"],
	["rama-raksha-stotram-lofi","JRTpkBQMrhY","Rama Raksha Stotram - Lofi","Rama Raksha Stotram · Lofi"],
	["sri-rudram-namakam-middle-powerful","sFnTM5--SMw","Sri Rudram - Namakam(Middle Part - Powerful)","Sri Rudram · Namakam (Middle Part, Powerful)"],
	["shiva-ashtottara-shatanama-stotram","R-cNe1IBZgE","Shiva Ashtottara Shatanama Stotram"],
	["sri-ganapati-moolamantra-powerful","MbylsBynUVE","Sri Ganapati Moolamantra - Powerful","Sri Ganapati Moolamantra · Powerful"],
	["saraswati-ashtottara-namavali-powerful","PYnyI8IV7Eo","Saraswati Ashtottara Namavali - Powerful","Saraswati Ashtottara Namavali · Powerful"],
	["shiva-ganga-stotram","r6dTOxbAQf4","Shiva Ganga Stotram"],
]);

export const songs = [...kshyv, ...aum].sort((a, b) => a.rank - b.rank);

export const featuredPosters: readonly string[] = [
	'shiv-tandav-stotram',
	'achyutastakam-powerful',
	'ganga-aarti-stotram',
	'jai-jai-sri-ram-powerful',
];

export const detailCover = (cover: string) => cover.replace(/\.webp$/, '-detail.webp');
