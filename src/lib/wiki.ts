// Facts about the wiki for the site pages: articles per section and the recently updated ones.
import { getCollection } from 'astro:content';
import { wikiUpdated } from './wikiDates';

export const SECTIONS = ['addons', 'plugins', 'features', 'develop'] as const;
export type Section = (typeof SECTIONS)[number];

// the short menu label of an article; section overviews (order 0) use the section title
const label = (d: { data: { title: string; sidebar?: { label?: string; order?: number } } }) =>
	d.data.sidebar?.order === 0 ? d.data.title : d.data.sidebar?.label || d.data.title;

export async function wikiStats() {
	const docs = (await getCollection('docs')).filter((d) => d.id.startsWith('wiki/'));
	const count: Record<Section, number> = { addons: 0, plugins: 0, features: 0, develop: 0 };
	for (const d of docs) {
		const s = d.id.split('/')[1] as Section;
		if (s in count) count[s]++;
	}
	const recent = docs
		.map((d) => ({ id: d.id, title: label(d), date: wikiUpdated(d) }))
		.filter((d): d is { id: string; title: string; date: Date } => d.date instanceof Date && !Number.isNaN(d.date.getTime()))
		.sort((a, b) => b.date.getTime() - a.date.getTime() || a.id.localeCompare(b.id))
		.slice(0, 6);
	const titles = new Map(docs.map((d) => [d.id, label(d)]));
	return { total: docs.length, count, recent, titles };
}
