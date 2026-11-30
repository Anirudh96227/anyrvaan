// Data for the three Kshyv x Aum page concepts (/kshyv-aum/c1, c2, c3).
// Authored by hand. Codex: do NOT invent, reorder or "correct" any value in this file.
// - deva: the Sanskrit / Hindi name of the hymn in Devanagari.
// - hz:   the pitch this release is given on the cymatic plate (c1). Kshyv sits low, Aum higher.
// - hour: where the hymn falls in a day of worship (c3), as a decimal hour, 4.0 = 04:00.
// - why:  one line for c3 saying why it belongs at that hour.

export interface ConceptMeta {
	deva: string;
	hz: number;
	hour: number;
	why: string;
}

export const conceptMeta: Record<string, ConceptMeta> = {
	// ---- Kshyv ----
	'aatmapanchakam': {
		deva: 'आत्मपञ्चकम्', hz: 87.31, hour: 4.33,
		why: 'Brahma muhurta, the hour before light, when the self is easiest to set down.',
	},
	'ganesha-atharvashirsha': {
		deva: 'गणेश अथर्वशीर्ष', hz: 92.50, hour: 5.5,
		why: 'Nothing begins before Ganesha, so the day begins here.',
	},
	'shiv-shankar-chalisa': {
		deva: 'शिव शंकर चालीसा', hz: 98.00, hour: 7.33,
		why: 'The morning lamp, said for steadiness before the day asks anything.',
	},
	'ganga-aarti-stotram': {
		deva: 'गङ्गा आरती स्तोत्रम्', hz: 103.83, hour: 7.83,
		why: 'River aarti, when the first lamps go out on the water.',
	},
	'vishnu-sahasranama': {
		deva: 'विष्णु सहस्रनाम', hz: 110.00, hour: 13.0,
		why: 'Midday, the long recitation, a thousand names taken without hurry.',
	},
	'achyuta-ashtakam': {
		deva: 'अच्युताष्टकम्', hz: 116.54, hour: 14.5,
		why: 'The flat part of the afternoon, held by the one who never falls away.',
	},
	'govinda-ashtakam': {
		deva: 'गोविन्दाष्टकम्', hz: 123.47, hour: 17.0,
		why: 'The hour the light turns gold and the cattle come back.',
	},
	'rudra-hai-dharti-par': {
		deva: 'रुद्र है धरती पर', hz: 130.81, hour: 19.5,
		why: 'After dark, when Rudra is the one still walking the earth.',
	},
	'hare-krishna-melodic-house': {
		deva: 'हरे कृष्ण', hz: 138.59, hour: 20.0,
		why: 'Evening. The oldest sixteen words carried on a four-four floor.',
	},
	'shiv-tandav-stotram': {
		deva: 'शिव ताण्डव स्तोत्रम्', hz: 73.42, hour: 21.0,
		why: 'The night dance, taken at full force.',
	},
	'shiv-tandav-stotram-remove-fear': {
		deva: 'शिव ताण्डव स्तोत्रम्', hz: 77.78, hour: 22.0,
		why: 'The same dance, turned on whatever is keeping you awake.',
	},
	'ardhnarishwar': {
		deva: 'अर्धनारीश्वर', hz: 82.41, hour: 22.67,
		why: 'Last hour. Shiva and Shakti in one body, neither half complete alone.',
	},

	// ---- Aum ----
	'sri-rudram-namakam-middle-powerful': {
		deva: 'श्री रुद्रम् नमकम्', hz: 146.83, hour: 4.83,
		why: 'The Rudram taken before dawn, the way it is taken in temples.',
	},
	'shri-shiv-chalisa-fusion': {
		deva: 'श्री शिव चालीसा', hz: 155.56, hour: 6.17,
		why: 'First light. The chalisa kept whole, the ground beneath it rebuilt.',
	},
	'sri-ganapati-moolamantra-powerful': {
		deva: 'श्री गणपति मूलमन्त्र', hz: 164.81, hour: 6.67,
		why: 'The root mantra, repeated while the house wakes up.',
	},
	'saraswati-ashtottara-namavali-powerful': {
		deva: 'सरस्वती अष्टोत्तर नामावली', hz: 174.61, hour: 8.5,
		why: 'The study hour, given to the one who governs it.',
	},
	'jai-jai-sri-ram-powerful': {
		deva: 'जय जय श्री राम', hz: 185.00, hour: 9.17,
		why: 'Work hours. One line, repeated until it stops being a line.',
	},
	'rama-raksha-stotram-lofi': {
		deva: 'राम रक्षा स्तोत्रम्', hz: 196.00, hour: 9.83,
		why: 'Armour for the morning, set low enough to work under.',
	},
	'hanuman-ashtottara-shatanamavali-powerful': {
		deva: 'हनुमान अष्टोत्तर शतनामावली', hz: 207.65, hour: 11.0,
		why: 'One hundred and eight names, counted the way a mala is counted.',
	},
	'shiva-ashtottara-shatanama-stotram': {
		deva: 'शिव अष्टोत्तर शतनाम स्तोत्रम्', hz: 220.00, hour: 12.0,
		why: 'Noon, when the shadow is shortest and the list is longest.',
	},
	'vasudeva-stotram-powerful': {
		deva: 'वासुदेव स्तोत्रम्', hz: 233.08, hour: 16.0,
		why: 'Late afternoon. Praise to the one who dwells in all things.',
	},
	'shiva-ganga-stotram': {
		deva: 'शिव गङ्गा स्तोत्रम्', hz: 246.94, hour: 18.17,
		why: 'Sandhya, the joint of the day, where the river meets the one who holds it.',
	},
	'achyutastakam-powerful': {
		deva: 'अच्युताष्टकम्', hz: 261.63, hour: 18.67,
		why: 'The light turns and holds, for exactly as long as eight verses take.',
	},
};
