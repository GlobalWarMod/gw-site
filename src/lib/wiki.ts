// Facts about the wiki for the site pages: articles per section and the recently updated ones.
// English pages live in docs/en/wiki/ (ids "en/wiki/..."); a page not translated yet counts with its Russian text.
import { getCollection } from 'astro:content';
import { wikiUpdated } from './wikiDates';
import type { Lang } from '../i18n';

export const SECTIONS = ['addons', 'plugins', 'features', 'develop'] as const;
export type Section = (typeof SECTIONS)[number];

// the short menu label of an article; section overviews (order 0) use the section title
const label = (d: { data: { title: string; sidebar?: { label?: string; order?: number } } }) =>
	d.data.sidebar?.order === 0 ? d.data.title : d.data.sidebar?.label || d.data.title;

/** Wiki articles of a language, keyed by the id without the locale ("wiki/addons/slots"). */
async function wikiDocs(lang: Lang) {
	const all = await getCollection('docs');
	const byId = new Map(all.filter((d) => d.id.startsWith('wiki/')).map((d) => [d.id, d]));
	if (lang === 'en') {
		for (const d of all) if (d.id.startsWith('en/wiki/')) byId.set(d.id.slice(3), d);
	}
	return [...byId.entries()].map(([id, d]) => ({ id, d }));
}

export async function wikiStats(lang: Lang = 'ru') {
	const docs = await wikiDocs(lang);
	const count: Record<Section, number> = { addons: 0, plugins: 0, features: 0, develop: 0 };
	for (const { id } of docs) {
		const s = id.split('/')[1] as Section;
		if (s in count) count[s]++;
	}
	const recent = docs
		.map(({ id, d }) => ({ id, title: label(d), date: wikiUpdated(d) }))
		.filter((d): d is { id: string; title: string; date: Date } => d.date instanceof Date && !Number.isNaN(d.date.getTime()))
		.sort((a, b) => b.date.getTime() - a.date.getTime() || a.id.localeCompare(b.id))
		.slice(0, 6);
	const titles = new Map(docs.map(({ id, d }) => [id, label(d)]));
	const translated = lang === 'en' ? docs.filter(({ d }) => d.id.startsWith('en/')).length : docs.length;
	return { total: docs.length, translated, count, recent, titles };
}
